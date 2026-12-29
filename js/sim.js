// The park itself: building, guests, money, weather, breakdowns, saving. No drawing code here.
import { GW, GH, CX, CZ, OLD, OX, OZ, XMAX, ZMIN, ZMAX, GATE, wx, wz, cellX, cellZ, DAY, ITEMS, LOAN_START, LOAN_MAX, LOAN_STEP, INTEREST, FREE_DAYS, RENT, STAFF, SHOW, dusk, RED_TIME, MAX_GUESTS, NAMES, COASTER_NAMES, PAINT, GOALS, SHAPES, TOP, LIFT } from './data.js';
import { Track, connect, extend, loop, flip, speeds, LOW, STATION_LEN, LOOP_SPEED } from './track.js';
import { jobsTick, jobPaid, SWEEP_TIP, FIX_TIP } from './jobs.js';
import { asksTick } from './asks.js';

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const N = GW * GH, idx = (x, z) => z * GW + x, inside = (x, z) => x >= 0 && z >= 0 && x < GW && z < GH, D4 = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), GATE_I = idx(...GATE), PATH = -1;
const books = () => ({ gate: 0, rides: 0, shops: 0, goals: 0, build: 0, upkeep: 0, stock: 0, wages: 0, interest: 0, jobs: 0 });
// What running the park earned, leaving out building and rewards.
export const profit = b => b.gate + b.rides + b.shops + b.upkeep + b.wages + b.stock + b.interest + (b.jobs || 0);
export const money = v => (v < 0 ? '-$' : '$') + Math.abs(Math.round(v)).toLocaleString('en-US');
// Early versions could turn the cash into "not a number" (a price on the restrooms, then an upgrade). Puts a saved
// park like that right: works the cash out again from the go-back points and the books, never leaving less than there was.
export function mend(o) {
  const fin = Number.isFinite; if (!o || !o.things || !o.today) return o; const days = (o.past || []).concat(o.today), first = o.day - days.length + 1, lost = !fin(o.cash), hole = days.findIndex(d => Object.values(d).some(v => !fin(v)));
  let odd = lost || hole >= 0; for (const t of o.things) { const e = t[5]; if (!e) continue; if (!fin(e.p)) { e.p = (ITEMS[t[0]] || {}).price || 1; odd = true; } for (const d of [e.t, e.y]) for (const k in d) if (!fin(d[k])) d[k] = 0; } if (!odd) return o;
  for (const d of days) for (const k in d) if (!fin(d[k])) { const l = days.map(q => q[k]).filter(fin); d[k] = l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0; } // a lost number is taken to be like the other days
  const S = (o.snaps || []).filter(s => fin(s.cash) && s.day >= first).map(s => ({ s, v: s.cash + o.loan - JSON.parse(s.data).loan + days.slice(s.day - first).reduce((a, d) => a + Object.values(d).reduce((x, y) => x + y, 0), 0) }));
  const last = lost ? S[S.length - 1] : hole >= 0 && S.filter(q => q.s.day <= first + hole).pop(), best = Math.max(...S.map(q => q.v)), v = Math.round(Math.max(best, last ? last.s.cash : -Infinity, lost ? S.length ? 0 : LOAN_START : o.cash));
  if (lost || v > o.cash + 1) { o.cash = v; o.red = 0; o.closed = false; o.mended = true; o.snaps = S.filter(q => q.v > best - 500).map(q => q.s); } return o;
}
const TRACK_COST = 0.4; // upkeep for each metre of coaster track, per day
const HELP = 1500; // a relaxed park is lifted back to this much cash
export const BOX = 1.3; // half width kept clear around track

export const at = (p, cx, cz) => inside(cx, cz) ? p.grid[idx(cx, cz)] : 0;

export class Park {
  constructor(seed = 1, bare = false) {
    this.R = rng(seed); this.seed = seed; this.grid = new Int32Array(N); this.things = new Map(); this.list = []; this.nextId = 1; this.guests = []; this.staff = []; this.litter = []; this.events = [];
    this.cash = LOAN_START; this.loan = LOAN_START; this.day = 1; this.clock = 0; this.time = 0; this.entry = 5; this.rating = 50; this.happy = 65; this.red = 0; this.closed = false;
    this.today = books(); this.past = []; this.goals = {}; this.flags = {}; this.weather = 'sun'; this.wt = 240; this.arrive = 0; this.tick = 0; this.snaps = []; this.fields = new Map();
    this.pathV = 1; this.thingV = 1; this.trackV = 1; this.low = new Float32Array(N).fill(99); this.hold = new Float32Array(N).fill(99); this.hash = new Map(); this.pretty = new Float32Array(N); this.bins = new Uint8Array(N); this.seats = new Uint8Array(N); this.mess = new Uint8Array(N); this.maxGuests = 0;
    this.jobs = []; this.jobT = 25; this.jobN = 0; this.J = rng(seed + 4242); this.askT = 40; this.folk = [null, null]; this.hops = [-9, -99]; this.flow = 0; // folk: where the two builders are walking. hops: when they last jumped
    this.flows = [];
    if (!bare) this.start();
  }
  start() {
    const [gx, gz] = GATE; for (let z = gz; z > gz - 9; z--) this.grid[idx(gx, z)] = PATH;
    for (let x = gx - 4; x <= gx + 4; x++) this.grid[idx(x, gz - 8)] = PATH;
    this.woods(this.R); this.links();
  }
  say(text, kind = 'info', x, z) { this.events.push({ text, kind, x, z }); }
  // Things to unlock: some with the best rating the park has had, some with stickers.
  can(type) { const t = ITEMS[type]; return !(t.star > (this.flags.best || 0) / 20 || t.stick > (this.flags.stickers || []).length) || this.list.some(b => b.type === type); }
  news() { const f = this.flags, seen = f.open = f.open || {}, l = []; for (const k in ITEMS) if ((ITEMS[k].star || ITEMS[k].stick) && !seen[k] && this.can(k)) { seen[k] = 1; l.push(ITEMS[k].name); } if (l.length) this.say(`Surprise! You can now build: ${l.length > 4 ? `${l.slice(0, 3).join(', ')} and ${l.length - 3} more` : l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0]}. Press X to see`, 'goal'); }
  nextStar(cat) { return Object.values(ITEMS).filter(t => t.cat === cat && t.star && !this.can(t.id)).sort((a, b) => a.star - b.star)[0]; }
  nextStick() { return Object.values(ITEMS).filter(t => t.stick && !this.can(t.id)).sort((a, b) => a.stick - b.stick)[0]; }
  has(type) { return this.list.some(b => b.type === type && b.ent); }
  pay(v, key, b) { if (!Number.isFinite(v)) { this.odd = `${key} ${b ? b.type : ''}`; return; } /* one bad number would spoil the cash for good */ this.cash += v; this.today[key] += v; if (key !== 'build' && key !== 'goals') this.flow += v; if (b) { if (v > 0) b.today.in += v; else if (key !== 'build') b.today.out -= v; } }

  // ---------- Building ----------
  size(type, rot) { const t = ITEMS[type]; return rot & 1 ? [t.d, t.w] : [t.w, t.d]; }
  // Can this go here? Returns {ok, msg, cost, cells}.
  check(type, cx, cz, rot = 0, mv = null) { // mv: the thing being moved, which is never in its own way
    if (mv && mv.cx === cx && mv.cz === cz && mv.rot === rot) return { ok: true, msg: '', cost: 0, cells: [] };
    const it = ITEMS[type], [w, d] = this.size(type, rot), cells = []; let msg = '';
    for (let z = cz; z < cz + d; z++) for (let x = cx; x < cx + w; x++) {
      cells.push([x, z]); if (!inside(x, z)) { msg = msg || 'That is outside the park'; continue; }
      const g = this.grid[idx(x, z)], b = g > 0 ? this.things.get(g) : null;
      if (g === PATH) msg = msg || (type === 'path' ? 'There is already a path here' : 'There is a path in the way');
      else if (b && !b.wild && b !== mv) msg = msg || `The ${b.name} is in the way`;
      else if (this.low[idx(x, z)] < it.h + 1.2) msg = msg || 'Coaster track is in the way';
      else if (this.hold[idx(x, z)] < it.h + 1.2) msg = msg || 'Leave room here for the coaster track';
    }
    if (!msg && type !== 'path' && z0gate(cx, cz, w, d)) msg = 'Keep the gate clear';
    if (!msg && type === 'coaster') { const b = { id: -9, rot, x: wx(cx + (w - 1) / 2), z: wz(cz + (d - 1) / 2), F: [], B: [] }, s = this.station(b); if (!turnRoom(s.out) || !turnRoom(flip(s.in))) msg = 'Leave room for the track to turn at both ends'; else if (!this.ramp(b, 'F') || !this.ramp(b, 'B')) msg = 'Something blocks the way out for the track. Try another spot'; }
    if (!msg && !mv && !this.can(type)) msg = 'You have not earned this one yet';
    if (!msg && !mv && this.cash < it.cost) msg = `You need ${money(it.cost)}`;
    return { ok: !msg, msg, cost: mv ? 0 : it.cost, cells };
  }
  put(type, cx, cz, rot) {
    const it = ITEMS[type], [w, d] = this.size(type, rot), b = { id: this.nextId++, type, it, cx, cz, rot, w, d, x: wx(cx + (w - 1) / 2), z: wz(cz + (d - 1) / 2), name: it.name, born: this.time };
    if (it.cat === 'ride' || it.cat === 'shop') Object.assign(b, { price: it.price, age: 0, wear: 0, q: [], riders: [], state: 'load', t: 0, broken: false, fix: 0, open: type !== 'coaster', today: { in: 0, out: 0 }, yest: null, served: 0, s: 0, v: 0, players: 0, spent: it.cost, charm: 0, lv: 0, up: 0 });
    for (let z = cz; z < cz + d; z++) for (let x = cx; x < cx + w; x++) this.grid[idx(x, z)] = b.id;
    this.things.set(b.id, b); this.list.push(b); this.thingV++; return b;
  }
  build(type, cx, cz, rot = 0) {
    const c = this.check(type, cx, cz, rot); if (!c.ok) return c;
    for (const [x, z] of c.cells) { const g = this.grid[idx(x, z)]; if (g > 0) this.take(this.things.get(g)); }
    this.pay(-c.cost, 'build');
    if (type === 'path') { this.grid[idx(cx, cz)] = PATH; this.pathV++; } else c.b = this.put(type, cx, cz, rot);
    if (type === 'coaster') { const b = c.b; b.paint = this.R() * PAINT.length | 0; b.name = this.coasterName(); b.F = []; b.B = []; b.L = []; b.track = null; b.credit = b.used = 0; this.indexTracks(); }
    this.links(); return c;
  }
  // Everyone off a ride and out of its line. Riders get their ticket money back.
  empty(b) { for (const g of b.riders) { g.cash += b.price; this.pay(-b.price, 'rides', b); } for (const g of b.q.concat(b.riders)) this.release(g, b); b.q = []; b.riders = []; b.state = 'load'; b.t = b.v = 0; }
  // A builder picks a ride or stall up (or puts it back). While it is in the air nobody can use it.
  lift(b, up) { if (!b.q || !!b.lifted === up || !this.things.has(b.id)) return; if (up) this.empty(b); b.lifted = up; this.links(); }
  // Moves something, for free. A wild tree becomes one of the park's own, but is never worth money.
  shift(b, cx, cz, rot = b.rot) {
    if (b.type === 'coaster') return { ok: false, msg: 'A coaster is stuck to its track' }; if (b.players) return { ok: false, msg: 'Someone is riding it' }; const c = this.check(b.type, cx, cz, rot, b); if (!c.ok) return c; if (b.q) { this.empty(b); b.lifted = false; } const fill = v => { for (let z = b.cz; z < b.cz + b.d; z++) for (let x = b.cx; x < b.cx + b.w; x++) this.grid[idx(x, z)] = v; };
    for (const [x, z] of c.cells) { const g = this.grid[idx(x, z)]; if (g > 0 && g !== b.id) this.take(this.things.get(g)); }
    fill(0); const [w, d] = this.size(b.type, rot); Object.assign(b, { cx, cz, rot, w, d, x: wx(cx + (w - 1) / 2), z: wz(cz + (d - 1) / 2) }); fill(b.id); if (b.wild) { b.wild = false; b.free = true; }
    for (const j of this.jobs) if (j.b === b) { j.x = b.x; j.z = b.z; } this.thingV++; this.links(); return c;
  }
  coasterName() { const r = a => a[this.R() * a.length | 0]; let n; do n = `${r(COASTER_NAMES[0])} ${r(COASTER_NAMES[1])}`; while (this.list.some(b => b.name === n)); return n; }
  // Would it be next to a path?
  touches(type, cx, cz, rot) { const [w, d] = this.size(type, rot), p = (x, z) => inside(x, z) && this.grid[idx(x, z)] === PATH; for (let x = cx; x < cx + w; x++) if (p(x, cz - 1) || p(x, cz + d)) return true; for (let z = cz; z < cz + d; z++) if (p(cx - 1, z) || p(cx + w, z)) return true; return false; }
  take(b) { for (let z = b.cz; z < b.cz + b.d; z++) for (let x = b.cx; x < b.cx + b.w; x++) this.grid[idx(x, z)] = 0; this.things.delete(b.id); this.list.splice(this.list.indexOf(b), 1); this.fields.delete(b.id); this.thingV++; }
  refund(b) { if (b.wild || b.free) return 0; const full = this.time - b.born < 25 || b.type === 'coaster' && !b.open && !b.F.concat(b.B).some(q => q.old), /* a coaster that never opened gives everything back */ v = b.spent || b.it.cost, u = b.up || 0; return Math.round(full ? v + u : (v + u * 0.6) * this.keeps(b)); }
  keeps(b) { return 0.5 * (b.age ? Math.max(0.4, 1 - b.age / 40) : 1); } // how much of its price a used thing still has
  // Removes whatever is on a square. Returns the refund, or null if there was nothing to take.
  clear(cx, cz) {
    if (!inside(cx, cz)) return null; const i = idx(cx, cz), g = this.grid[i]; if (!g) return null;
    if (g === PATH) { if (cx === GATE[0] && cz > GATE[1] - 3) { this.say('The entrance path has to stay', 'no'); return null; } this.grid[i] = 0; this.pathV++; this.pay(5, 'build'); this.links(); return 5; }
    return this.sell(this.things.get(g));
  }
  sell(b) {
    const v = this.refund(b); if (b.q) for (const g of b.q.concat(b.riders)) this.release(g, b);
    this.take(b); this.pay(v, 'build'); if (b.type === 'coaster') this.indexTracks(); this.links(); return v;
  }
  // Works out which path square each ride or stall is reached from, and how pretty each square is.
  links() {
    this.fields.clear();
    for (const b of this.list) {
      if (!b.q) continue; let best = null, bd = 1e9; const fx = b.x + Math.sin(b.rot * Math.PI / 2) * b.w * 2, fz = b.z + Math.cos(b.rot * Math.PI / 2) * b.d * 2, tryC = (x, z) => { if (!inside(x, z) || this.grid[idx(x, z)] !== PATH) return; const d = Math.hypot(wx(x) - fx, wz(z) - fz); if (d < bd - 0.01) { bd = d; best = [x, z]; } };
      for (let x = b.cx; x < b.cx + b.w; x++) { tryC(x, b.cz + b.d); tryC(x, b.cz - 1); } for (let z = b.cz; z < b.cz + b.d; z++) { tryC(b.cx + b.w, z); tryC(b.cx - 1, z); }
      const was = b.ent; b.ent = null; if (best && !b.lifted) { const hx = b.w * 2 - 0.5, hz = b.d * 2 - 0.5, ex = clamp(wx(best[0]), b.x - hx, b.x + hx), ez = clamp(wz(best[1]), b.z - hz, b.z + hz); b.ent = { i: idx(...best), cx: best[0], cz: best[1], x: ex, z: ez, s: perim(b, ex, ez) }; if (this.field(b)[GATE_I] < 0) b.ent = null; }
      if (was && !b.ent) { for (const g of b.q) this.release(g, b); b.q = []; }
    }
    this.pretty.fill(0); this.bins.fill(0); this.seats.fill(0);
    for (const b of this.list) { const near = (r, f) => { for (let z = Math.max(0, b.cz - r); z < Math.min(GH, b.cz + b.d + r); z++) for (let x = Math.max(0, b.cx - r); x < Math.min(GW, b.cx + b.w + r); x++) f(idx(x, z)); }; if (b.it.pretty) near(2, i => { this.pretty[i] += b.it.pretty; }); if (b.type === 'bin') near(3, i => { this.bins[i] = 1; }); if (b.type === 'bench') near(1, i => { this.seats[i] = 1; }); }
    for (const b of this.list) if (b.q) { let s = 0, n = 0; for (let z = b.cz - 1; z <= b.cz + b.d; z++) for (let x = b.cx - 1; x <= b.cx + b.w; x++) if (inside(x, z)) { s += this.pretty[idx(x, z)]; n++; } b.charm = clamp(s / n / 5, 0, 1); }
  }
  // Walking distance from every path square to a building (or the gate).
  field(b) {
    const key = b ? b.id : 0; let f = this.fields.get(key); if (f) return f; f = new Int16Array(N).fill(-1); const q = [b ? b.ent.i : GATE_I]; if (this.grid[q[0]] === PATH) f[q[0]] = 0;
    for (let h = 0; h < q.length; h++) { const i = q[h], x = i % GW, z = i / GW | 0; for (const [dx, dz] of D4) { if (!inside(x + dx, z + dz)) continue; const j = i + dx + dz * GW; if (f[j] < 0 && this.grid[j] === PATH) { f[j] = f[i] + 1; q.push(j); } } }
    this.fields.set(key, f); return f;
  }

  // ---------- Coaster track ----------
  station(b) { // start and end of the station, looking the way the train goes
    const th = b.rot * Math.PI / 2, c = Math.cos(th), s = Math.sin(th), at = (lx, lz) => ({ x: b.x + lx * c + lz * s, z: b.z - lx * s + lz * c }), w = th + Math.PI / 2;
    return { in: { ...at(-12, -1.4), y: LOW, w, p: 0, k: 0 }, out: { ...at(12, -1.4), y: LOW, w, p: 0, k: 0 } };
  }
  stationPts(b) { const { in: a, out: z } = this.station(b), r = []; for (let i = 0; i < STATION_LEN; i++) { const t = i / STATION_LEN; r.push({ ...a, x: a.x + (z.x - a.x) * t, z: a.z + (z.z - a.z) * t }); } return r; }
  head(b, end) { const l = b[end]; return l.length ? l[l.length - 1] : end === 'F' ? this.station(b).out : flip(this.station(b).in); }
  metre(q) { return 11 + q.y * 0.7; }
  costOf(pts) { let c = 0, w = 0; for (const q of pts) { c += this.metre(q); if (q.loop && !w) c += 400; w = q.loop; } return c; }
  indexTracks() { // where track is, for collisions and for building underneath
    this.low.fill(99); const H = this.hash = new Map();
    for (const b of this.list) if (b.type === 'coaster') { const add = (l, tag) => l.forEach((q, i) => { const k = (q.x >> 2) * 1000 + (q.z >> 2); let c = H.get(k); if (!c) H.set(k, c = []); c.push([q, b.id, tag, i]); for (const ox of [-BOX, BOX]) for (const oz of [-BOX, BOX]) { const x = cellX(q.x + ox), z = cellZ(q.z + oz); if (inside(x, z)) this.low[idx(x, z)] = Math.min(this.low[idx(x, z)], q.y); } }); add(this.stationPts(b), 'S'); add(b.F, 'F'); add(b.L, 'L'); add(b.B, 'B'); }
    // Until a coaster is joined up, keep a way out of its station free at both ends.
    this.hold.fill(99); for (const b of this.list) if (b.type === 'coaster' && !b.open && !b.L.length) for (const e of ['F', 'B']) if (!b[e].length) for (const q of this.ramp(b, e) || []) for (const ox of [-BOX, BOX]) for (const oz of [-BOX, BOX]) { const x = cellX(q.x + ox), z = cellZ(q.z + oz); if (inside(x, z)) this.hold[idx(x, z)] = Math.min(this.hold[idx(x, z)], q.y); }
    this.trackV++;
  }
  // Is this new track clear? skip(tag, index) ignores the bit it grows out of.
  clearFor(b, pts, skip) {
    const X = XMAX - 1.5, Z0 = ZMIN + 1.5, Z1 = ZMAX - 1.5;
    for (const q of pts) {
      if (Math.abs(q.x) > X || q.z < Z0 || q.z > Z1) return 'That is the edge of the park. Turn!';
      if (q.y < LOW - 0.3) return 'Too low';
      for (const ox of [-BOX, BOX]) for (const oz of [-BOX, BOX]) { const x = cellX(q.x + ox), z = cellZ(q.z + oz); if (!inside(x, z)) continue; const g = this.grid[idx(x, z)]; if (!g || g === b.id) continue; const t = g > 0 ? this.things.get(g) : null; if (t && t.wild) continue; const h = t ? t.it.h : ITEMS.path.h; if (q.y < h + 1.2) return t ? `Too close to the ${t.name}` : 'Too low over the path. Go higher'; }
      const kx = q.x >> 2, kz = q.z >> 2;
      for (let i = kx - 1; i <= kx + 1; i++) for (let j = kz - 1; j <= kz + 1; j++) for (const [o, id, tag, n] of this.hash.get(i * 1000 + j) || []) if (Math.abs(o.y - q.y) < 3.5 && Math.hypot(o.x - q.x, o.z - q.z) < 2.6 && !(id === b.id && skip && skip(tag, n))) return 'Too close to other track';
    }
    return '';
  }
  skipFor(b, end) { const n = b[end].length; return (tag, i) => (tag === end && i > n - 9) || (n < 9 && tag === 'S' && (end === 'F' ? i > 14 : i < 10)); }
  felling(pts) { for (const q of pts) if (q.y < 8) for (const ox of [-BOX, BOX]) for (const oz of [-BOX, BOX]) { const x = cellX(q.x + ox), z = cellZ(q.z + oz), t = inside(x, z) && this.things.get(this.grid[idx(x, z)]); if (t && t.wild) this.take(t); } }
  // A clear stretch that climbs away from the end of the track and levels off above paths and stalls.
  ramp(b, end) {
    const skip = this.skipFor(b, end); for (const sx of [0, 0.5, -0.5, 1, -1]) { let h = this.head(b, end); const r = []; for (let i = 0; i < 32 && (i < 10 || Math.abs(h.p) > 0.04); i++) r.push(h = extend(h, sx, i < 10 ? 1 : 0)); if (!this.clearFor(b, r, skip) && turnRoom(h)) return r; }
    return null;
  }
  // Speed the train would have at the growing front end.
  headSpeed(b) { const p = this.stationPts(b).concat(b.F, [this.head(b, 'F')]); return speeds(p).v[p.length - 1]; }
  // Lays one metre. Returns '' or why not.
  draw(b, end, sx, sy) {
    const h = this.head(b, end); let q = extend(h, sx, sy);
    if (!turnRoom(q)) { const l = extend(h, -1, sy), r = extend(h, 1, sy); q = sx <= 0 ? (turnRoom(l) ? l : r) : (turnRoom(r) ? r : l); } // steer away from the park edge by itself
    return this.lay(b, end, [q]);
  }
  drawLoop(b) { // levels out by itself first
    let h = this.head(b, 'F'); const r = []; for (let i = 0; i < 24 && (Math.abs(h.p) > 0.02 || Math.abs(h.k) > 0.02); i++) r.push(h = extend(h, 0, 0));
    const all = this.stationPts(b).concat(b.F, r, [h]); if (speeds(all).v[all.length - 1] < LOOP_SPEED) return 'Not fast enough for a loop. Make a bigger drop first'; return this.lay(b, 'F', r.concat(loop({ ...h, p: 0 })));
  }
  // Paying for track. Changing an older coaster gives part of its track back as credit for new track on the same ride.
  charge(b, c) { const u = Math.min(b.credit, c); b.credit -= u; b.used += u; this.pay(u - c, 'build'); b.spent += c; }
  giveBack(b, pts) {
    const now = this.costOf(pts.filter(q => !q.old)), old = this.costOf(pts.filter(q => q.old)), u = Math.min(b.used, now), k = this.keeps(b);
    b.used -= u; b.credit += u + old * (1 - k); b.spent -= now + old; this.pay(now - u + old * k, 'build');
  }
  lay(b, end, pts) {
    const why = this.clearFor(b, pts, this.skipFor(b, end)); if (why) return why;
    const c = this.costOf(pts); if (this.cash + b.credit < c) return `Out of money! Hold B to take some back, or press RB and borrow in the Park book`;
    this.charge(b, c); b[end].push(...pts); this.felling(pts); this.indexTracks(); return '';
  }
  undraw(b, end) { const l = b[end]; if (!l.length) return false; let pts = [l.pop()]; if (pts[0].loop) while (l.length && l[l.length - 1].loop) pts.push(l.pop()); this.giveBack(b, pts); this.indexTracks(); return true; }
  // Looks for a clear way home from where the track ends now, climbing out over things if it has to.
  route(b, ways, detours) {
    const s1 = this.skipFor(b, 'F'), s2 = this.skipFor(b, 'B'), skip = (t, i) => s1(t, i) || s2(t, i), a = this.head(b, 'F'), z = this.head(b, 'B');
    const rf = ways.some(w => w[0]) && this.ramp(b, 'F'), rb = ways.some(w => w[1]) && this.ramp(b, 'B');
    for (const [f, e] of ways) {
      if (f && !rf || e && !rb) continue; const A = f ? rf : [], Z = e ? rb.slice().reverse().map(flip) : [];
      const L = connect(f ? rf[rf.length - 1] : a, flip(e ? rb[rb.length - 1] : z), p => !this.clearFor(b, p, skip) && !selfHit(A.concat(p, Z)), rng(b.id * 77 + b.F.length), detours); if (L) return A.concat(L, Z);
    }
    return null;
  }
  // Works out a ready-made coaster for this empty station without building it. Returns {F, L, cost, stats, length, upkeep}, or null if it does not fit.
  plan(b, size) { const g = this.planner(b, size); for (;;) { const r = g.next(); if (r.done) return r.value; } }
  *planner(b, size, quick) { // the same in small steps, so the search can be spread over many frames. quick leaves out the long detours
    const skip = this.skipFor(b, 'F'), was = b.F; let best = null, more = 24; const enough = SHAPES[size].cost * 1.15;
    // Tried in turn until one is clear and not much dearer than planned: a bend first, mirrored, a longer or shorter top, half the turn.
    search: for (const detours of quick ? [false] : [false, true]) for (const [n, x] of [[0, 0], [8, 0.8], [15, 1], [30, 1], [8, -0.8], [15, -1]]) for (const longer of [0, 8, 16]) for (const half of [1, 0.5]) for (const side of [1, -1]) {
      yield; if (best && --more < 0) break search;
      let h = this.head(b, 'F'); const F = []; for (let i = 0; i < n; i++) F.push(h = extend(h, x * side, i < 12 ? 0.5 : 0));
      SHAPES[size].steps.forEach(([m, x, y], k) => { for (let i = 0; i < (k === 3 ? m * half : m) + (k === 2 ? longer : 0); i++) F.push(h = extend(h, x * side, y)); });
      if (this.clearFor(b, F.slice(0, 9), skip) || this.clearFor(b, F.slice(9)) || selfHit(F) || !turnRoom(h)) continue;
      let L = null; for (const way of [[0, 0], [1, 0], [0, 1], [1, 1]]) { yield; const v = this.trackV; b.F = F; this.indexTracks(); L = this.route(b, [way], detours); b.F = was; this.indexTracks(); this.trackV = v; if (L) break; } if (!L) continue;
      const cost = this.costOf(F) + this.costOf(L); if (best && best.cost <= cost) continue;
      const t = new Track(this.stationPts(b).concat(F, L), true); best = { F, L, cost, stats: t.score(), length: t.length, upkeep: b.it.upkeep + t.length * TRACK_COST }; if (cost <= enough) break search;
    }
    return best;
  }
  // Would this coaster fit with its station here? Nothing is built. dig() works on the answer for some milliseconds: a plan, null if it does not fit, undefined if not known yet.
  scout(size, cx, cz, rot) { const [w, d] = this.size('coaster', rot), b = { id: -9, type: 'coaster', it: ITEMS.coaster, cx, cz, rot, w, d, x: wx(cx + (w - 1) / 2), z: wz(cz + (d - 1) / 2), F: [], B: [], L: [] }; return { b, g: this.planner(b, size, true) }; }
  dig(s, ms) {
    const v = this.trackV, end = performance.now() + ms; let r; this.list.push(s.b); this.indexTracks();
    try { do r = s.g.next(); while (!r.done && performance.now() < end); } finally { this.list.splice(this.list.indexOf(s.b), 1); this.indexTracks(); this.trackV = v; } return r.done ? r.value : undefined;
  }
  fits(q) { const b = { id: -9 }; return !this.clearFor(b, q.F) && !this.clearFor(b, q.L); } // is this plan still clear?
  buildPlan(b, q) {
    if (b.open || b.F.length || b.B.length) return 'There is track here already'; if (this.cash + b.credit < q.cost) return `You need ${money(q.cost)}`; const own = () => true, why = this.clearFor(b, q.F, own) || this.clearFor(b, q.L, own); if (why) return why;
    this.charge(b, q.cost); b.F = q.F; b.L = q.L; this.felling(q.F); this.felling(q.L); this.openCoaster(b); this.indexTracks(); return '';
  }
  // How many guests in ten are brave enough for this much thrill.
  dare(thrill) { const f = (lo, w) => clamp((lo + w + 1.5 - thrill) / w, 0, 1); return Math.round((f(1.5, 4) * 0.3 + f(2.5, 7.5) * 0.7) * 10); }
  // About what it still costs to join the track up from here.
  toFinish(b) { const a = this.head(b, 'F'), z = this.head(b, 'B'), up = Math.abs(a.y - z.y), L = Math.max(Math.hypot(a.x - z.x, a.z - z.z), up * 1.9) + 30; return 1.2 * L * (11 + (a.y + z.y) / 2 * 0.7); }
  // Finds a clear way to close the circuit, and opens the ride. Asks before taking a lot of track away.
  finish(b, sure) {
    if (b.F.length + b.B.length < 12) return 'Draw some more track first'; const { F, B } = b, k = F.length + '/' + B.length, all = [[0, 0], [1, 0], [0, 1], [1, 1]]; let L = null, back = [];
    // Try from where the track ends now. If that is boxed in, take a little off and try again.
    const tries = []; for (const c of [0, 8, 16, 28]) tries.push([c, all, false]); for (const c of [0, 16]) tries.push([c, [[0, 0], [1, 1]], true]); for (const c of [42, 60, 90, 130, 180, 260]) tries.push([c, all, false]); for (const c of [42, 90, 180, 1e4]) tries.push([c, all, true]);
    search: for (const [cut, ways, detours] of tries) for (const end of ['F', 'B']) {
      const l = b[end]; if (cut === 1e4 ? !l.length : cut ? l.length < cut : end === 'B') continue; let n = Math.max(0, l.length - cut); while (n > 0 && cut && l[n].loop && l[n - 1].loop) n--;
      b[end] = l.slice(0, n); if (cut) this.indexTracks(); L = this.route(b, ways, detours); if (L && l.length - n > 40 && !sure && b.ask !== k) { b.ask = k; b[end] = l; this.indexTracks(); return `Take back ${Math.round((l.length - n) * 0.328) * 10} ft of track to make it fit? Press Y again`; }
      if (L) { back = l.slice(n); break search; } b[end] = l; if (cut) this.indexTracks();
    }
    if (!L) return 'No way home from here. Hold B to take some back, then climb higher and press Y';
    this.giveBack(b, back); const c = this.costOf(L); if (this.cash + b.credit < c) return `You need ${money(c - b.credit)} to finish. Press RB, then borrow in the Park book`;
    this.charge(b, c); b.L = L; this.felling(L); this.openCoaster(b); this.indexTracks(); return '';
  }
  openCoaster(b) {
    const pts = this.stationPts(b).concat(b.F, b.L, b.B.slice().reverse().map(flip)); b.track = new Track(pts, true); b.stats = b.track.score(); b.open = true; b.state = 'load'; b.t = 0; b.s = 20; b.used = 0; b.ask = ''; for (const l of [b.F, b.L, b.B]) for (const q of l) q.old = true;
    b.price = clamp(Math.round(b.stats.fun * 1.3 * (1 + b.lv * LIFT)), 3, 22); this.links();
  }
  reopenTrack(b) { for (const g of b.q.concat(b.riders)) this.release(g, b); b.q = []; b.riders = []; this.giveBack(b, b.L); b.L = []; b.open = false; b.track = null; b.stats = null; this.indexTracks(); this.links(); }

  // ---------- What a ride is like right now ----------
  quality(b) { return clamp(1.04 - b.age * 0.012, 0.55, 1) * (1 + b.charm * 0.22); }
  fun(b) { return Math.min(10, (b.stats ? b.stats.fun : b.it.fun || 3) * this.quality(b)) * (1 + (b.lv || 0) * LIFT); }
  thrill(b) { return b.stats ? b.stats.thrill : b.it.thrill; }
  fair(b) { return Math.round(b.it.price * (1 + b.lv * 0.28)); } // what a stall can ask without anyone minding
  worth(b) { return b.it.cat === 'ride' ? 1.2 + this.fun(b) * 1.4 : this.fair(b) * 1.35 + 1 + (b.it.price ? 0 : b.lv); }
  upkeep(b) { return (b.it.upkeep || 0) * (1 + Math.min(1, (b.age || 0) * 0.012)) * (1 + (b.lv || 0) * 0.15) + (b.track ? b.track.length * TRACK_COST : 0); }
  get easy() { return !!this.flags.easy; } // a relaxed park: no interest, no rent, and the bank never closes it
  rate() { return this.easy || this.day <= FREE_DAYS ? 0 : INTEREST; }
  rent() { return this.easy ? 0 : RENT; }
  // What the park is making per day, going by the last minute. null until there is enough to go on.
  earning() { const n = this.flows.length; return n < 25 ? null : this.flows.reduce((s, v) => s + v, 0) / n * DAY; }
  dailyCost() { let c = this.rent() + this.loan * this.rate() + this.staff.reduce((s, m) => s + STAFF[m.job].wage, 0); for (const b of this.list) if (b.q) c += this.upkeep(b); return c; }
  renewCost(b) { return Math.round((b.type === 'coaster' ? b.spent : b.it.cost) * 0.3); }
  renew(b) { const c = this.renewCost(b); if (this.cash < c) return false; this.pay(-c, 'build'); b.age = 0; b.wear = 0; b.broken = false; b.fix = 0; return true; }
  // ---------- Upgrades: every ride and stall goes from one star to three ----------
  upgradeCost(b) { if (b.lv >= TOP) return 0; const ride = b.it.cat === 'ride', v = (b.type === 'coaster' ? b.spent : b.it.cost) * (ride ? [0.45, 0.6] : [1.5, 3])[b.lv]; return Math.round(v / 10) * 10; }
  upgrade(b) { // '' when done, or why not
    if (b.lv >= TOP) return 'This is already the best there is'; if (b.type === 'coaster' && !b.open) return 'Finish the track first'; const c = this.upgradeCost(b); if (this.cash < c) return `You need ${money(c)}`;
    const was = b.it.cat === 'ride' ? this.worth(b) : this.fair(b); this.pay(-c, 'build'); b.up += c; b.lv++; b.age = 0; b.wear = 0; b.broken = false; b.fix = 0; this.flags.ups = (this.flags.ups || 0) + 1; this.thingV++;
    if (b.price && was) b.price = clamp(Math.round(b.price * (b.it.cat === 'ride' ? this.worth(b) : this.fair(b)) / was), b.price, 30); return '';
  }
  borrow() { if (this.loan >= LOAN_MAX) return false; this.loan += LOAN_STEP; this.cash += LOAN_STEP; return true; }
  repay() { const v = Math.min(LOAN_STEP, this.loan); if (v <= 0 || this.cash < v) return false; this.loan -= v; this.cash -= v; return true; }
  hire(job) { if (this.staff.filter(s => s.job === job).length >= 6) return false; this.staff.push({ job, x: 0, z: wz(GATE[1]) - 6, yaw: Math.PI, t: 0, work: 0, target: null, walk: 0 }); return true; }
  fire(job) { const i = this.staff.findIndex(s => s.job === job); if (i < 0) return false; this.staff.splice(i, 1); return true; }
  repair(b, dt, byHand) { if (!b.broken) return true; b.fix += dt; if (b.fix < 1) return false; b.broken = false; b.fix = 0; b.wear *= 0.5; b.state = 'load'; b.t = 0; if (byHand) jobPaid(this, FIX_TIP, b.x, b.z); this.say(`The ${b.name} is working again${byHand ? `. ${money(FIX_TIP)} in tips!` : ''}`, 'good', b.x, b.z); return true; }

  // ---------- Guests ----------
  spawn(at) {
    const R = this.R, kid = R() < 0.3, g = { name: NAMES[R() * NAMES.length | 0], kid, size: kid ? 0.74 : 0.95 + R() * 0.14, look: R() * 1e6 | 0, cash: 50 + R() * 110, happy: 58 + R() * 14, hunger: R() * 45, thirst: R() * 45, loo: R() * 25, energy: 75 + R() * 25, sick: 0, brave: kid ? 1.5 + R() * 4 : 2.5 + R() * 7.5, sp: 1.9 + R() * 0.9, off: (R() - 0.5) * 2.5, state: 'walk', from: GATE_I + GW, to: GATE_I, t: 0, dest: 0, x: 0, z: wz(GATE[1]) + 5, yaw: Math.PI, ph: R() * 6, thought: '', icon: 0, show: 0, wander: 0, rode: {}, trash: 0, gift: 0, spent: 0, stay: 0, v: 1 };
    if (at !== undefined) { g.from = g.to = at; g.x = wx(at % GW); g.z = wz(at / GW | 0); g.t = 1; }
    this.guests.push(g); return g;
  }
  think(g, text, icon, always) { g.thought = text; g.icon = icon; g.show = always || this.R() < 0.6 ? 4 : 0; }
  mood(g, v) { g.happy = clamp(g.happy + v, 0, 100); }
  spend(g, b, v, key) { if (!Number.isFinite(v)) { this.odd = `${key} ${b ? b.type : ''}`; return; } g.cash -= v; g.spent += v; this.pay(v, key, b); if (v > 0) this.events.push({ kind: 'cash', x: g.x, z: g.z, v }); }
  release(g, b) { // back onto the path outside
    if (g.state === 'gone') return; const e = b.ent; g.state = 'walk'; g.dest = 0; g.wander = 2; g.v = 1;
    if (e) { g.from = g.to = e.i; g.x = e.x; g.z = e.z; } else { const i = this.nearPath(g.x, g.z); g.from = g.to = i; } g.t = 1; g.fx = g.x; g.fz = g.z;
  }
  nearPath(x, z) { let b = GATE_I, bd = 1e9; const f = this.field(null); for (let i = 0; i < N; i++) if (f[i] >= 0) { const d = (wx(i % GW) - x) ** 2 + (wz(i / GW | 0) - z) ** 2; if (d < bd) { bd = d; b = i; } } return b; }
  leave(g) { g.dest = -1; g.leaving = true; }
  choose(g) {
    if (g.leaving) return; const at = g.to, R = this.R;
    if (g.happy < 14) { this.think(g, 'I want to go home', 'sad', true); this.flags.unhappy = (this.flags.unhappy || 0) + 1; return this.leave(g); }
    if (!this.show && (g.energy < 8 || g.cash < 4)) { this.think(g, g.happy > 65 ? 'What a great day out!' : 'Time to go home', g.happy > 65 ? 'heart' : 'home', true); return this.leave(g); }
    const near = need => { let best = null, bs = 1e9; for (const b of this.list) if (b.it.need === need && b.ent && b.q.length < 8) { const d = this.field(b)[at]; if (d < 0) continue; const s = d + b.q.length * 2 + Math.max(0, b.price - this.fair(b)) * 4 - b.lv * 3; if (b.price <= Math.min(g.cash, this.worth(b)) && s < bs) { bs = s; best = b; } } return best; };
    for (const [need, lim, text, icon] of [['loo', 62, 'I really need a restroom!', 'loo'], ['thirst', 60, "I'm thirsty", 'drink'], ['hunger', 60, "I'm hungry", 'food']]) if (g[need] > lim) { const b = near(need); if (b) { g.dest = b.id; return; } if (g[need] > 100) { this.think(g, need === 'loo' ? 'No restrooms! I am going home' : need === 'thirst' ? 'Nothing to drink! I am going home' : 'Nothing to eat! I am going home', icon, true); this.flags.unhappy = (this.flags.unhappy || 0) + 1; return this.leave(g); } if (R() < 0.5) this.think(g, text, icon); this.mood(g, -2.2); }
    if (g.sick > 60) { this.think(g, 'I feel a bit sick', 'sick'); g.wander = 5; g.dest = 0; return; }
    if (!g.gift && g.happy > 72 && R() < 0.16) { const b = near('gift'); if (b) { g.dest = b.id; return; } }
    if (g.happy < 90 && R() < 0.12) { const b = near('treat'); if (b) { g.dest = b.id; return; } }
    let best = null, bs = 0, dear = null, scary = null, full = null;
    for (const b of this.list) {
      if (b.it.cat !== 'ride' || !b.open || !b.ent || b.broken) continue; const d = this.field(b)[at]; if (d < 0) continue;
      const th = this.thrill(b), fun = this.fun(b);
      if (th > g.brave + 1.5) { scary = b; continue; } if (b.price > this.worth(b) * (0.8 + R() * 0.4) || b.price > g.cash) { dear = b; continue; }
      if (b.q.length >= this.qMax(b)) { full = b; continue; }
      const s = fun - Math.max(0, g.brave - th - 4) * 0.35 - (g.rode[b.id] || 0) * 1.5 - d * 0.07 - b.q.length / b.it.cap * 1.3 - b.price * 0.12 + R() * 3; if (s > bs) { bs = s; best = b; }
    }
    if (best) { g.dest = best.id; return; }
    g.wander = 4 + (R() * 4 | 0); g.dest = 0; this.mood(g, -2.5);
    if (R() < 0.6) { if (dear) this.think(g, `The ${dear.name} costs too much`, 'money'); else if (full) this.think(g, `The line for the ${full.name} is too long`, 'wait'); else if (scary) this.think(g, `The ${scary.name} looks too scary`, 'scared'); else this.think(g, 'I want more things to do', 'bored'); }
  }
  qMax(b) { return b.it.cat === 'ride' ? Math.min(Math.round(b.it.cap * 1.8), Math.floor((b.w + b.d) * 8 / 0.95) - 2) : 8; }
  queueSpot(b, i) { return spot(b, b.ent.s + 0.6 + i * 0.95); }
  walk(g, dt) {
    const ax = g.fx !== undefined ? g.fx : wx(g.from % GW), az = g.fx !== undefined ? g.fz : wz(g.from / GW | 0), bx = wx(g.to % GW), bz = wz(g.to / GW | 0), dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 0.01;
    g.t += g.sp * dt * (g.energy < 25 ? 0.75 : 1) / len; const t = Math.min(1, g.t), k = Math.min(1, dt * 4), ox = -dz / len * g.off, oz = dx / len * g.off;
    if (len > 0.1) { g.x += (ax + dx * t + ox - g.x) * k; g.z += (az + dz * t + oz - g.z) * k; let a = Math.atan2(dx, dz) - g.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); g.yaw += a * k; }
    if (g.t < 1) return; g.t = 0; g.fx = undefined; const i = g.to, x = i % GW, z = i / GW | 0;
    if (this.grid[i] !== PATH) { g.fx = g.x; g.fz = g.z; g.to = this.nearPath(g.x, g.z); g.dest = g.leaving ? -1 : 0; return; }
    // What this square is like
    this.mood(g, Math.min(0.5, this.pretty[i] * 0.09) - Math.min(3, this.mess[i]) * 0.9); if (this.mess[i] > 1 && this.R() < 0.12) this.think(g, 'This path is filthy', 'litter');
    if (this.seats[i] && g.energy < 55 && this.R() < 0.5) g.energy += 9;
    if (g.trash > 0 && --g.trash === 0 && !(this.bins[i] && this.R() < 0.92)) { if (this.litter.length < 220) { this.litter.push({ x: g.x, z: g.z, i, r: this.R() * 6 }); this.mess[i]++; } }
    if (!g.dest) { if (g.wander > 0) g.wander--; else this.choose(g); }
    let f = null; if (g.dest === -1) { if (i === GATE_I) { g.state = 'gone'; this.flags.left = (this.flags.left || 0) + 1; return; } f = this.field(null); }
    else if (g.dest) { const b = this.things.get(g.dest); if (!b || !b.ent || b.broken || !b.open) { g.dest = 0; } else { if (i === b.ent.i) return this.join(g, b); f = this.field(b); if (f[i] < 0) { f = null; g.dest = 0; } } }
    const opts = []; for (const [ddx, ddz] of D4) { if (!inside(x + ddx, z + ddz)) continue; const j = i + ddx + ddz * GW; if (this.grid[j] !== PATH) continue; if (f ? f[j] === f[i] - 1 : j !== g.from) opts.push(j); }
    g.from = i; if (opts.length) g.to = opts[this.R() * opts.length | 0]; else { const back = D4.map(([a, c]) => inside(x + a, z + c) ? i + a + c * GW : -1).filter(j => j >= 0 && this.grid[j] === PATH); g.to = back.length ? back[0] : i; }
  }
  join(g, b) { if (b.q.length >= this.qMax(b)) { g.dest = 0; this.mood(g, -2); this.think(g, 'That line is too long', 'wait'); g.wander = 2; g.from = g.to; g.t = 0.5; return; } g.state = 'queue'; g.wait = 0; b.q.push(g); }
  serve(g, b) {
    if (g.cash < b.price) { this.release(g, b); return; } this.spend(g, b, b.price, 'shops'); if (b.it.stock) this.pay(-b.it.stock, 'stock', b); b.served++;
    const n = b.it.need, good = b.price <= this.fair(b); if (b.lv) this.mood(g, b.lv * 2);
    if (n === 'hunger') { g.hunger = 0; g.thirst += 12; g.trash = 4 + (this.R() * 6 | 0); this.mood(g, 5); this.think(g, b.type === 'pizza' ? 'Mmm, so much cheese!' : 'Yum! That burger was great', 'food'); }
    if (n === 'thirst') { g.thirst = 0; g.loo += 22; g.trash = 4 + (this.R() * 6 | 0); this.mood(g, 4); }
    if (n === 'treat') { g.hunger -= 15; g.trash = 5; this.mood(g, 9); this.think(g, b.type === 'floss' ? 'It is so fluffy!' : 'I love ice cream', 'heart'); }
    if (n === 'loo') { g.loo = 0; this.mood(g, b.price ? 1 : 5); }
    if (n === 'gift') { g.gift = 1 + (this.R() * 5 | 0); this.mood(g, 10); this.think(g, 'Look at my balloon!', 'heart'); }
    if (!good) this.mood(g, -2); this.release(g, b);
  }
  afterRide(g, b) {
    const th = this.thrill(b), fun = this.fun(b), n = g.rode[b.id] = (g.rode[b.id] || 0) + 1; g.energy -= 5; g.sick += (b.stats ? b.stats.sick : b.it.sick) * (g.brave < 5 ? 5 : 2.5);
    if (th > g.brave + 0.5) { this.mood(g, -5); this.think(g, `The ${b.name} was too scary!`, 'scared'); }
    else { this.mood(g, fun * (n > 1 ? 0.8 : 1.35)); if (b.price < this.worth(b) * 0.55) { this.mood(g, 2); this.think(g, `The ${b.name} is great value`, 'heart'); } else this.think(g, fun > 5.5 ? `I loved the ${b.name}!` : `The ${b.name} was fun`, 'heart'); }
    b.served++; this.release(g, b);
  }

  // ---------- Fireworks ----------
  noShow(b) { return this.show ? 'The show is on!' : b.lifted ? 'It is being moved right now' : this.flags.lastShow === this.day ? 'One show a night. Come back tomorrow evening' : dusk(this.clock) < 0.35 ? 'Come back when the sun goes down' : this.cash < SHOW.cost ? `A show costs ${money(SHOW.cost)}` : ''; }
  startShow(b) { this.pay(-SHOW.cost, 'upkeep', null); this.flags.lastShow = this.day; this.show = { id: b.id, x: b.x, z: b.z, t: 0, n: 0, hearts: 0, hands: 0 }; for (const g of this.guests) if (g.state !== 'ride' && this.R() < 0.5) this.think(g, 'Ooh! Fireworks!', 'heart', true); }
  showTick(dt) {
    const s = this.show; if (!s) return; s.t += dt; if (s.t < SHOW.len) { if (this.R() < dt * 2 && this.guests.length) { const g = this.guests[this.R() * this.guests.length | 0]; this.think(g, ['Wow!', 'So pretty!', 'Look at that one!', 'Best night ever!'][this.R() * 4 | 0], 'heart', true); } return; }
    this.show = null; const k = Math.min(1, (s.n + s.hearts * 3) / 45); let tips = 0; for (const g of this.guests) { this.mood(g, 7 + 11 * k); g.energy = Math.min(100, g.energy + 15 + 15 * k); if (g.cash > 8) { const t = Math.round(40 + 90 * k) / 100; g.cash -= t; tips += t; } }
    tips = Math.round(tips); this.pay(tips, 'jobs'); this.flags.shows = (this.flags.shows || 0) + 1; this.say(`${k > 0.7 ? 'What a show!' : 'Lovely fireworks!'} Everyone is happier and staying later. Tips: ${money(tips)}`, 'goal');
  }
  // ---------- Every step ----------
  update(dt) {
    if (this.closed) return; this.time += dt; if (!this.show) this.clock += dt; this.tick += dt; // the night waits for the fireworks
    for (const g of this.guests) {
      g.stay += dt; g.hunger += dt * 0.28; g.thirst += dt * 0.36; g.loo += dt * 0.17; g.energy -= dt * (this.weather === 'rain' ? 0.32 : 0.24); g.sick = Math.max(0, g.sick - dt * 1.1); if (g.show > 0) g.show -= dt;
      this.mood(g, -dt * (0.075 + (g.hunger > 85 ? 0.12 : 0) + (g.thirst > 85 ? 0.12 : 0) + (g.loo > 85 ? 0.16 : 0) + (this.weather === 'rain' ? 0.06 : 0)));
      if (g.state === 'walk') this.walk(g, dt);
    }
    for (const b of this.list) if (b.q) this.run(b, dt);
    if (this.guests.some(g => g.state === 'gone')) this.guests = this.guests.filter(g => g.state !== 'gone');
    for (const s of this.staff) this.work(s, dt);
    jobsTick(this, dt); asksTick(this, dt); this.showTick(dt);
    if (this.tick >= 1) { this.tick -= 1; this.second(); }
    if (this.clock >= DAY) { this.clock -= DAY; this.newDay(); }
  }
  run(b, dt) {
    if (b.ent) for (let i = 0; i < b.q.length; i++) { const g = b.q[i], p = this.queueSpot(b, i), dx = p.x - g.x, dz = p.z - g.z, d = Math.hypot(dx, dz), m = Math.min(d, 2.6 * dt); g.wait += dt; g.v = d > 0.12 ? 1 : 0; if (d > 0.05) { g.x += dx / d * m; g.z += dz / d * m; } const a = Math.atan2(d > 0.2 ? dx : b.x - g.x, d > 0.2 ? dz : b.z - g.z) - g.yaw; g.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 6); if (g.wait > 75) { b.q.splice(i--, 1); this.mood(g, -6); this.think(g, 'I waited far too long', 'wait'); this.release(g, b); } }
    if (b.it.cat === 'shop') { b.t -= dt; if (b.t <= 0 && b.q.length && b.ent) { const g = b.q[0], p = this.queueSpot(b, 0); if (Math.hypot(p.x - g.x, p.z - g.z) < 0.6) { b.q.shift(); this.serve(g, b); b.t = (b.type === 'toilets' ? 1.4 : 2) * [1, 0.7, 0.5][b.lv]; } } return; }
    if (!b.open) return; b.age += dt / 60;
    if (b.broken) return; if (b.hurry && !b.players && b.state === 'run') dt *= 5; b.t += dt; // hurry: a builder is waiting to get on
    if (b.state === 'load') {
      b.v = 0; while (b.q.length && b.riders.length < b.it.cap - b.players && b.ent) { const g = b.q[0]; if (g.cash < b.price) { b.q.shift(); this.release(g, b); continue; } const p = this.queueSpot(b, 0); if (Math.hypot(p.x - g.x, p.z - g.z) > 1.6 && b.riders.length) break; if (Math.hypot(p.x - g.x, p.z - g.z) > 3) break; b.q.shift(); g.state = 'ride'; g.v = 0; this.spend(g, b, b.price, 'rides'); b.riders.push(g); }
      const full = b.riders.length >= b.it.cap - b.players; if (b.hold > 0) b.hold -= dt; else if ((b.riders.length || b.players) && b.t > (full ? 3 : b.players ? 4 : 8)) { b.state = 'run'; b.t = 0; b.lap = 0; b.laps = (b.laps || 0) + 1; }
    } else if (b.track) {
      const v = b.track.speed(b.s); b.v += clamp(v - b.v, -30 * dt, 14 * dt); if (b.s < 24 && b.lap < 40) b.v = Math.min(b.v, 2.5 + b.lap * 0.9); const ds = Math.max(b.v, 1.5) * dt; b.s += ds; b.lap += ds; if (b.s >= b.track.length) b.s -= b.track.length;
      if (b.lap > b.track.length - 1 && b.s > 19 && b.s < 60) { b.s = 20; this.unload(b); }
    } else if (b.t >= b.it.time) this.unload(b);
  }
  unload(b) {
    const r = b.riders; b.riders = []; b.state = 'load'; b.t = 0; b.v = 0; for (const g of r) this.afterRide(g, b); b.wear += 0.0035;
    if (this.R() < (0.004 + b.wear * 0.35 + b.age * 0.0007) * [1, 0.6, 0.35][b.lv]) { b.broken = true; b.fix = 0; this.say(`The ${b.name} has broken down`, 'bad', b.x, b.z); for (const g of b.q) { this.mood(g, -4); this.release(g, b); } b.q = []; }
  }
  work(s, dt) {
    s.t -= dt; const go = (x, z, near) => { const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz); if (d <= near) return true; const m = Math.min(d, 3.6 * dt); s.x += dx / d * m; s.z += dz / d * m; s.walk += m; s.yaw = Math.atan2(dx, dz); return false; };
    if (s.job === 'cleaner') {
      if (!s.target || !this.litter.includes(s.target)) { s.target = null; let bd = 1e9; if (s.t <= 0) { s.t = 0.5; for (const l of this.litter) { if (this.staff.some(o => o !== s && o.target === l)) continue; const d = Math.hypot(l.x - s.x, l.z - s.z); if (d < bd) { bd = d; s.target = l; } } } }
      if (s.target && go(s.target.x, s.target.z, 0.6)) { this.sweep(s.target); s.target = null; }
    } else {
      if (!s.target || !this.things.has(s.target.id) || !s.target.broken) s.target = this.list.find(b => b.broken && !this.staff.some(o => o !== s && o.target === b)) || null;
      if (s.target) { const b = s.target, x = clamp(s.x, b.x - b.w * 2, b.x + b.w * 2), z = clamp(s.z, b.z - b.d * 2, b.z + b.d * 2); if (go(x, z, 0.8)) { s.work += dt; this.repair(b, dt / 10); } }
    }
    if (!s.target) { if (!s.home || s.t <= -6) { const i = this.nearPath(s.x + (this.R() - 0.5) * 40, s.z + (this.R() - 0.5) * 40); s.home = [wx(i % GW), wz(i / GW | 0)]; s.t = 0; } go(s.home[0], s.home[1], 0.5); }
  }
  sweep(l, byHand) { const i = this.litter.indexOf(l); if (i < 0) return; if (byHand) this.pay(SWEEP_TIP, 'jobs'); this.litter.splice(i, 1); this.mess[l.i] = Math.max(0, this.mess[l.i] - 1); }
  appeal() { const n = {}; let a = 0; for (const b of this.list) if (b.it.cat === 'ride' && b.ent && b.open) { n[b.type] = (n[b.type] || 0) + 1; a += this.fun(b) / (b.type === 'coaster' ? 1 : n[b.type]) * (b.broken ? 0.4 : 1); } return a; }
  // Word gets around: a park with nowhere to eat, drink or go pulls in fewer guests after the first two days.
  missing() { return this.day < 3 ? 0 : ['hunger', 'thirst', 'loo'].filter(n => !this.list.some(b => b.it.need === n && b.ent)).length; }
  wanted() { // how many guests the park pulls in
    const a = this.appeal(); if (!a) return 5; const fair = 4 + a * 0.32, p = clamp(1.35 - 0.5 * this.entry / fair, 0.08, 1.2);
    return Math.min(MAX_GUESTS, (6 + a * 5.4) * p * (0.45 + this.rating / 100 * 1.05) * (this.weather === 'rain' ? 0.45 : 1) * 0.86 ** this.missing());
  }
  second() {
    if (this.flags.eve !== this.day && dusk(this.clock) >= 0.35 && this.clock < DAY * 0.9) { this.flags.eve = this.day; if (this.has('rockets') && this.flags.lastShow !== this.day && !this.show) this.say('The sun is going down. Time for fireworks at your stage!', 'info'); }
    const G = this.guests, day = 1 / DAY;
    for (const b of this.list) if (b.q) this.pay(-this.upkeep(b) * day, 'upkeep', b);
    this.pay(-this.rent() * day, 'upkeep'); for (const s of this.staff) this.pay(-STAFF[s.job].wage * day, 'wages'); this.pay(-this.loan * this.rate() * day, 'interest');
    const w = this.wanted(); if (G.length < w) this.arrive += clamp((w - G.length) / 22, 0.12, 2.2); while (this.arrive >= 1) { this.arrive--; if (G.length < MAX_GUESTS) { const g = this.spawn(); g.cash += this.entry; this.spend(g, null, this.entry, 'gate'); } }
    this.maxGuests = Math.max(this.maxGuests, G.length); this.flows.push(this.flow); this.flow = 0; if (this.flows.length > 60) this.flows.shift();
    this.happy = G.length ? G.reduce((s, g) => s + g.happy, 0) / G.length : this.happy; const types = new Set(); let pretty = 0, paths = 0; for (const b of this.list) if (b.q && b.ent && b.open) types.add(b.type); for (let i = 0; i < N; i++) if (this.grid[i] === PATH) { paths++; pretty += Math.min(3, this.pretty[i]); }
    const target = clamp(this.happy * 0.44 + Math.min(1, types.size / 13) * 22 + clamp(pretty / paths / 2.2, 0, 1) * 13 + clamp(1 - this.litter.length / (12 + G.length * 0.25), 0, 1) * 8 + Math.min(1, this.appeal() / 65) * 13, 0, 100); this.rating += (target - this.rating) * 0.03; if (G.length >= 30 && this.rating > (this.flags.best || 0)) { this.flags.best = this.rating; this.news(); }
    if (--this.wt <= 0) { this.weather = this.weather === 'sun' && this.R() < 0.75 ? 'rain' : 'sun'; this.wt = this.weather === 'rain' ? 45 + this.R() * 35 : 220 + this.R() * 220; this.say(this.weather === 'rain' ? 'It is starting to rain. Fewer guests will come' : 'The sun is out again', 'info'); }
    for (const q of GOALS) if (!this.goals[q.id]) { if (q.done(this)) { this.goals[q.id] = true; this.pay(q.pay, 'goals'); this.say(`${q.text.replace(/\..*/, '')}: done! You get ${money(q.pay)}`, 'goal'); } }
    if (this.cash < 0) { if (!this.red) { this.red = this.easy ? 30 : RED_TIME; this.say(this.easy ? 'You are out of cash! The bank will help in a moment' : 'You are out of cash! The bank will wait 2 minutes', 'red'); } else if (--this.red <= 0 && this.easy) { this.red = 0; const v = HELP - this.cash; this.pay(v, 'goals'); this.say(`The bank likes your park and gave you ${money(v)}`, 'good'); } else if (this.red <= 0) { this.closed = true; this.say('The bank has closed the park', 'closed'); } }
    else if (this.red) { this.red = 0; this.say('Phew! You are out of trouble', 'good'); }
  }
  newDay() {
    this.day++; this.past.push(this.today); if (this.past.length > 12) this.past.shift(); this.today = books(); if (this.day === FREE_DAYS + 1 && this.loan > 0 && !this.easy) this.say(`The bank now charges ${money(this.loan * INTEREST)} a day for your loan. Pay some back in the Park book`, 'info');
    for (const b of this.list) if (b.q) { b.yest = b.today; b.today = { in: 0, out: 0 }; }
    if (!this.red && this.cash > 0) { this.snaps.push({ day: this.day, cash: Math.round(this.cash), data: JSON.stringify(this.save(true)) }); if (this.snaps.length > 8) this.snaps.shift(); }
    this.events.push({ kind: 'day' });
  }
  // The best moment to go back to after failing: healthy, and a few days before the end.
  rescue() { const ok = this.snaps.filter(s => s.day <= this.day - 3); return ok.filter(s => s.cash >= 1500).pop() || ok.sort((a, b) => b.cash - a.cash)[0] || this.snaps[0] || null; }

  woods(R, skip) { // wild trees, thicker towards the edges
    for (let i = 0; i < 560; i++) { const x = R() * GW | 0, z = R() * GH | 0, e = Math.max(Math.abs(x - CX) / CX, z < CZ ? (CZ - z) / CZ : (z - CZ) / (GH - 1 - CZ)), pine = R() >= 0.55, rot = R() * 4 | 0; if (R() > e * e || Math.abs(x - CX) < 3 && z > GH - 12 || this.grid[idx(x, z)] || skip && skip(x, z)) continue; this.put(pine ? 'pine' : 'tree', x, z, rot).wild = true; }
  }
  // ---------- Saving ----------
  save(small) {
    const pk = l => l.map(q => [Math.round(q.x * 100), Math.round(q.y * 100), Math.round(q.z * 100), Math.round(q.w * 1000), Math.round(q.p * 1000), (q.loop ? 1 : 0) + (q.old ? 2 : 0)]).flat(), r2 = v => Math.round(v * 1000) / 1000;
    const o = { ver: 2, grid: [GW, GH, CX, CZ], seed: this.seed, cash: r2(this.cash), loan: this.loan, day: this.day, clock: r2(this.clock), time: r2(this.time), entry: this.entry, rating: r2(this.rating), happy: r2(this.happy), goals: this.goals, flags: this.flags, weather: this.weather, wt: this.wt, red: this.red, closed: this.closed, staff: this.staff.map(s => s.job), guests: this.guests.length, max: this.maxGuests, today: this.today, past: this.past, paths: [], things: [], litter: this.litter.map(l => [r2(l.x), r2(l.z), l.i]) };
    for (let i = 0; i < N; i++) if (this.grid[i] === PATH) o.paths.push(i);
    for (const b of this.list) { const t = [b.type, b.cx, b.cz, b.rot, b.wild ? 1 : b.free ? 2 : 0]; if (b.q) { const e = { p: b.price, a: r2(b.age), w: r2(b.wear), s: Math.round(b.spent), n: b.name, b: b.broken ? 1 : 0, t: b.today, y: b.yest, v: b.served }; if (b.lv) { e.u = b.lv; e.up = b.up; } if (b.paint) e.c = b.paint; if (b.type === 'coaster') Object.assign(e, { c: b.paint, o: b.open ? 1 : 0, cr: r2(b.credit), us: r2(b.used), F: pk(b.F), B: pk(b.B), L: pk(b.L) }); t.push(e); } o.things.push(t); }
    if (!small) o.snaps = this.snaps; return o;
  }
  static load(o) {
    mend(o);
    if (!o || o.ver !== 1 && o.ver !== 2) throw new Error('unknown save'); const [ow, , ocx, ocz] = o.ver === 1 ? OLD : o.grid, sx = CX - ocx, sz = CZ - ocz, at = i => idx(i % ow + sx, (i / ow | 0) + sz); if (sx || sz) o = { ...o, paths: o.paths.map(at), things: o.things.map(([t, x, z, ...r]) => [t, x + sx, z + sz, ...r]), litter: o.litter.map(([x, z, i]) => [x, z, at(i)]) }; const p = new Park((o.seed + o.day * 7919) >>> 0, true), un = a => { const r = []; for (let i = 0; i < a.length; i += 6) r.push({ x: a[i] / 100, y: a[i + 1] / 100, z: a[i + 2] / 100, w: a[i + 3] / 1000, p: a[i + 4] / 1000, k: 0, ...(a[i + 5] & 1 ? { loop: true } : {}), ...(a[i + 5] & 2 ? { old: true } : {}) }); return r; };
    Object.assign(p, { seed: o.seed, cash: o.cash, loan: o.loan, day: o.day, clock: o.clock, time: o.time, entry: o.entry, rating: o.rating, happy: o.happy, goals: o.goals, flags: o.flags, weather: o.weather, wt: o.wt, red: o.red, closed: !!o.closed, maxGuests: o.max, today: { ...books(), ...o.today }, past: o.past.map(b => ({ ...books(), ...b })), snaps: o.snaps || [] });
    for (const i of o.paths) p.grid[i] = PATH;
    for (const [type, cx, cz, rot, wild, e] of o.things) { if (!ITEMS[type]) continue; const b = p.put(type, cx, cz, rot); b.born = -99; if (wild === 2) b.free = true; else if (wild) b.wild = true; if (e) { Object.assign(b, { price: e.p, age: e.a, wear: e.w, spent: e.s, name: String(e.n || b.it.name).replace(/[<>&"]/g, '').slice(0, 40), broken: !!e.b, today: e.t, yest: e.y, served: e.v, lv: clamp(e.u | 0, 0, TOP), up: e.up || 0 }); if (e.c) b.paint = clamp(e.c | 0, 0, PAINT.length); if (type === 'coaster') { b.paint = clamp(e.c | 0, 0, PAINT.length - 1); b.F = un(e.F); b.B = un(e.B); b.L = un(e.L); b.open = false; b.credit = e.cr || 0; b.used = e.us || 0; if (e.o) { p.openCoaster(b); b.price = e.p; } } } }
    if (o.ver === 1) p.woods(rng(o.seed * 31 + 7), (x, z) => x >= OX && x < OX + OLD[0] && z >= OZ); // trees for the land that was added
    p.indexTracks(); p.links(); for (const j of o.staff) p.hire(j); const f = p.field(null), cells = o.paths.filter(i => f[i] >= 0);
    for (const [x, z, i] of o.litter) { p.litter.push({ x, z, i, r: x }); p.mess[i]++; }
    for (let i = 0; i < o.guests && cells.length; i++) { const g = p.spawn(cells[p.R() * cells.length | 0]); g.happy = clamp(o.happy + (p.R() - 0.5) * 20, 20, 100); g.energy = 20 + p.R() * 75; } return p;
  }
}
function turnRoom(q) { // can the track still turn round before the park edge?
  const X = XMAX - 2, Z0 = ZMIN + 2, Z1 = ZMAX - 2; for (const s of [-1, 1]) { let h = q, good = true; for (let i = 0; i < 34 && good; i++) { good = Math.abs(h.x) < X && h.z > Z0 && h.z < Z1; h = extend(h, s, 0); } if (good) return true; } return false;
}
function z0gate(cx, cz, w, d) { return cx <= GATE[0] && cx + w > GATE[0] && cz + d > GH - 3; }
// Distance round the edge of a building's plot, and back to a spot.
function perim(b, x, z) { const hx = b.w * 2 - 0.5, hz = b.d * 2 - 0.5, X = x - b.x, Z = z - b.z; if (Math.abs(Z - hz) < 0.02) return X + hx; if (Math.abs(X - hx) < 0.02) return 2 * hx + hz - Z; if (Math.abs(Z + hz) < 0.02) return 2 * hx + 2 * hz + hx - X; return 4 * hx + 2 * hz + Z + hz; }
function spot(b, s) { const hx = b.w * 2 - 0.5, hz = b.d * 2 - 0.5, P = 4 * (hx + hz); s = ((s % P) + P) % P; if (s < 2 * hx) return { x: b.x - hx + s, z: b.z + hz }; s -= 2 * hx; if (s < 2 * hz) return { x: b.x + hx, z: b.z + hz - s }; s -= 2 * hz; if (s < 2 * hx) return { x: b.x + hx - s, z: b.z - hz }; return { x: b.x - hx, z: b.z - hz + s - 2 * hx }; }
function selfHit(p) { for (let i = 0; i < p.length; i += 2) for (let j = i + 12; j < p.length; j += 2) if (Math.abs(p[i].y - p[j].y) < 3.5 && Math.abs(p[i].x - p[j].x) < 2.6 && Math.abs(p[i].z - p[j].z) < 2.6) return true; return false; }
