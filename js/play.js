// What each player is doing: walking, placing things, drawing coaster track, waiting for a ride, riding.
import * as THREE from '../lib/three.module.js';
import { ITEMS, SHAPES, SHOW, XMAX, ZMIN, ZMAX, GW, GH, GATE, wx, wz, cellX, cellZ } from './data.js';
import { at, money } from './sim.js';
import { pairOf } from './view.js';
import { newFrame } from './rails.js';
import { idle, buzz } from './input.js';
import { DEFAULT_LOOK } from './models.js';
import { JOBS, jobDone, held, hold, blow } from './jobs.js';
import { accept, askDone } from './asks.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), M = new THREE.Matrix4(), fr = newFrame(), P3 = new THREE.Vector3();
const EDGE = 1.2, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const key = (b, t) => `<span><b class="${b.toLowerCase()}">${b === 'S' ? '●' : b}</b>${t}</span>`;

export class Player {
  constructor(G, n) { this.G = G; this.n = n; this.dev = null; this.d = idle(); this.look = { ...DEFAULT_LOOK[n] }; this.cam = null; this.fresh(); }
  fresh() { // back to standing at the gate
    Object.assign(this, { x: this.n ? 2.5 : -2.5, z: wz(GATE[1]) - 15, y: 0, vx: 0, vz: 0, vy: 0, yaw: Math.PI, work: false, mode: 'walk', panel: null, tool: null, held: null, lifted: null, b: null, end: 'F', ride: null, on: false, near: null, err: '', errT: 0, stuck: 0, hands: 0, camMode: 0, away: 0, acc: 0, carry: null, job: null, frame: null, yay: '', yayT: 0, hopT: 0, snap: true });
  }
  get joined() { return this.dev !== null; }
  get mate() { const o = this.G.players[1 - this.n]; return o.joined ? o : null; }
  buzz(ms, s) { buzz(this.d, ms, s); }
  fail(msg, quiet) { if (this.errT < 1.2 || this.err !== msg) { this.err = msg; if (!quiet) { this.G.sound.play('no'); this.buzz(90, 0.3); } } this.errT = 2.6 + Math.max(0, msg.length - 40) * 0.05; }

  update(dt) {
    const d = this.d; if (this.away > 1 && this.mode === 'draw') this.stopDraw(); this.plan = null; if (this.errT > 0) this.errT -= dt; if (this.yayT > 0) this.yayT -= dt; this.work = false; if (this.mode !== 'walk') this.carry = this.job = null; if (this.mode !== 'place' || this.tool !== 'move') this.held = null; if (this.b && !this.G.p.things.has(this.b.id)) { this.b = null; if (this.mode === 'draw') this.mode = 'walk'; }
    if (this.panel && this.panel.kind === 'pick') this.choosing();
    if (this.panel) { this.move(0, 0, dt); this.G.ui.input(this, d); }
    else this[this.mode === 'ride' ? 'aboard' : this.mode](dt, d);
    if (this.lifted !== this.held) { const p = this.G.p; if (this.lifted) p.lift(this.lifted, false); if (this.held) p.lift(this.held, true); this.lifted = this.held; }
    this.G.p.folk[this.n] = this.mode === 'walk' || this.mode === 'place' ? this : null;
    const v = this.G.view, n = this.n; v.lift[n] = this.held; if (this.mode !== 'place' && this.mode !== 'draw') v.ghost(n, null);
    const P = this.panel, q = P ? P.kind === 'pick' && P.plans && P.plans[P.show || P.hi] || null : this.mode === 'place' ? this.plan : null; this.frame = v.outline(n, q, q && this.G.p.cash + (P ? P.b.credit : -ITEMS.coaster.cost) >= q.cost);
    const ringed = P ? P.b : this.mode === 'walk' ? this.carry ? this.carry.b : this.near : null; v.ring(n, ringed && this.G.p.things.has(ringed.id) ? ringed : null);
  }

  // ---------- Walking ----------
  move(x, y, dt, run) {
    const sp = run ? 14 : 8.5, k = Math.min(1, dt * 12); this.vx += (x * sp - this.vx) * k; this.vz += (y * sp - this.vz) * k; this.x += this.vx * dt; this.z += this.vz * dt;
    if (Math.hypot(this.vx, this.vz) > 0.6) { const a = Math.atan2(this.vx, this.vz) - this.yaw; this.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 14); }
    if (this.y > 0 || this.vy > 0) { this.vy -= 24 * dt; this.y += this.vy * dt; if (this.y <= 0) { this.y = 0; this.vy = 0; this.G.view.puff(this.x, 0.2, this.z, 0xf3e6c8, 4, 0.3, 0.8, 0.4); } }
    if (this.mode === 'walk') this.bump(dt); this.x = clamp(this.x, EDGE - XMAX, XMAX - EDGE); this.z = clamp(this.z, ZMIN + EDGE, ZMAX - EDGE);
  }
  bump(dt) {
    const p = this.G.p, cx = cellX(this.x), cz = cellZ(this.z), seen = new Set(); let inside = false;
    for (let j = cz - 1; j <= cz + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) {
      const g = at(p, i, j); if (g <= 0 || seen.has(g)) continue; seen.add(g); const b = p.things.get(g); if (!b || b.type === 'flowers' || this.G.players.some(q => q.held === b)) continue;
      if (b.q || b.it.w > 1) { const hx = b.w * 2 + 0.2, hz = b.d * 2 + 0.2, dx = this.x - b.x, dz = this.z - b.z, ox = hx - Math.abs(dx), oz = hz - Math.abs(dz); if (ox <= 0 || oz <= 0) continue; const o = Math.min(ox, oz), m = o < 0.7 ? o : Math.min(o, 14 * dt); if (o > 0.7) inside = true; if (ox < oz) this.x += (dx < 0 ? -m : m); else this.z += (dz < 0 ? -m : m); }
      else { const r = b.wild ? 0.9 : b.it.near || b.type === 'lamp' ? 0.7 : 1.2, dx = this.x - b.x, dz = this.z - b.z, q = Math.hypot(dx, dz) || 0.01; if (!b.wild && q < r) { this.x += dx / q * (r - q); this.z += dz / q * (r - q); } }
    }
    this.stuck = inside ? this.stuck + dt : 0; if (this.stuck > 1.5) { const i = p.nearPath(this.x, this.z); this.x = wx(i % GW); this.z = wz(i / GW | 0); this.stuck = 0; }
  }
  findNear() {
    let best = null, bd = 2.7; for (const b of this.G.p.list) { if (!b.q && b.type !== 'rockets') continue; const d = Math.hypot(Math.max(0, Math.abs(this.x - b.x) - b.w * 2), Math.max(0, Math.abs(this.z - b.z) - b.d * 2)) - (b.broken ? 0.6 : 0); if (d < bd) { bd = d; best = b; } } this.near = best;
  }
  // Something my partner is doing that I can join with RB.
  invite() {
    const o = this.mate; if (!o) return null; if (o.mode === 'draw' && o.b && !(this.mode === 'draw' && this.b === o.b)) return { b: o.b, kind: 'draw' }; if (o.mode === 'boom' && this.mode !== 'boom' && this.G.p.show && o.b) return { b: o.b, kind: 'boom' }; if ((o.mode === 'ride' || o.mode === 'wait') && o.ride && this.ride !== o.ride) return { b: o.ride, kind: 'ride' }; return null;
  }
  accept(v) { this.G.sound.play('ok'); if (v.kind === 'ride') this.go(v.b); else if (v.kind === 'boom') this.launch(v.b); else this.startDraw(v.b); }
  joinText(v) { return v.kind === 'ride' ? `Ride the ${v.b.name} too` : v.kind === 'boom' ? 'Do the fireworks together!' : 'Help build the track'; }
  // ---------- Fireworks ----------
  launch(b) { // start a show, or join the one that is on
    const G = this.G, p = G.p, o = this.mate; if (!p.show) { const no = p.noShow(b); if (no) return this.fail(no); if (G.paused) G.pause(false); p.startShow(b); G.sound.play('goal'); if (o && o.mode !== 'boom') G.toast(`Player ${this.n + 1} is starting the fireworks. Press RB to do them together!`, 'info'); }
    this.off(); this.panel = null; this.carry = this.job = null; this.mode = 'boom'; this.b = b; this.wait1 = 0.35; this.shot = -9; this.aimX = this.n ? 0.3 : -0.3; const s = p.show; this.stood = [this.x, this.z]; this.x = s.x + (this.n ? 2.4 : -2.4); this.z = s.z + 5.4; this.y = 0; this.vx = this.vz = 0; this.yaw = Math.PI; this.snap = true;
  }
  endBoom() { this.mode = 'walk'; this.b = null; [this.x, this.z] = this.stood; this.snap = true; } // back to where they stood
  boom(dt, d) {
    const G = this.G, s = G.p.show, o = this.mate; this.vx = this.vz = 0; if (!s) return this.endBoom(); if (d.hit.B) { G.sound.play('back'); return this.endBoom(); }
    this.aimX += (clamp(d.x, -1, 1) - this.aimX) * Math.min(1, dt * 7); this.aimY = d.y; this.wait1 -= dt; s.hands = Math.max(s.hands, 1); const k = d.hit.A ? 'round' : d.hit.X ? 'rain' : d.hit.Y ? 'ring' : ''; if (!k || this.wait1 > 0 || s.t > SHOW.len - 1) return;
    this.wait1 = 0.32; this.shot = s.t; s.n++; const both = o && o.mode === 'boom' && s.t - o.shot < 0.5 && !o.paired; this.paired = false; if (o) { if (both) { this.paired = o.paired = true; } else o.paired = false; }
    if (both) { s.hearts++; G.view.night.fire(s.x, s.z, 'heart', (this.aimX + o.aimX) / 2, 0.4); for (const q of [this, o]) { q.yay = 'Together!'; q.yayT = 1.4; q.buzz(300, 0.7); } } else { G.view.night.fire(s.x, s.z, k, this.aimX, -this.aimY); this.buzz(120, 0.45); }
  }
  walk(dt, d) {
    const G = this.G, p = G.p; this.move(d.x, d.y, dt, d.B || d.LT || d.RT); this.findNear(); const b = this.near;
    for (const l of p.litter) if (Math.abs(l.x - this.x) < 1.5 && Math.abs(l.z - this.z) < 1.5 && this.y < 1) { p.sweep(l, true); G.sound.play('sweep'); G.view.puff(l.x, 0.4, l.z, 0xffffff, 5, 0.25, 1.6, 0.5); this.swept = (this.swept || 0) + 1; break; }
    if (d.hit.X) return G.ui.open(this, 'build'); if (d.hit.Y) return G.ui.open(this, 'book'); const v = this.invite(); if (v && d.hit.RB) return this.accept(v);
    this.catchHat(); if (this.carry) return this.haul(dt, d); this.job = this.findJob();
    if (b && b.broken && d.A) { this.work = true; this.fixT = (this.fixT || 0) - dt; if (this.fixT <= 0) { this.fixT = 0.28; G.sound.play('fix'); this.buzz(60, 0.35); G.view.puff(b.x + (this.x - b.x) * 0.8, 1.6, b.z + (this.z - b.z) * 0.8, 0xffd23f, 3, 0.2, 2, 0.4); } if (p.repair(b, dt / 3, true)) { G.sound.play('good'); G.view.confetti(b.x, 3, b.z, 30); } return; }
    if (this.job && this.doJob(this.job, dt, d)) return;
    if (d.hit.A) { if (b && b.type === 'rockets') return this.launch(b); if (b && b.type === 'coaster' && !b.open) return this.begin(b); if (b && !b.broken) return G.ui.open(this, 'thing', b); this.hop(); }
  }
  // ---------- Little jobs ----------
  findJob() { const p = this.G.p; let best = null, bd = 2.8; for (const j of p.jobs) { if (j.kind === 'hat' || held(p, j)) continue; const d = Math.hypot(j.x - this.x, j.z - this.z) - (j.kind === 'water' ? 0.6 : 0); if (d < bd) { bd = d; best = j; } } return best; }
  paid(j, x, z) { const G = this.G, v = jobDone(G.p, j); this.yay = `Thank you! +${money(v)}`; this.yayT = 2.2; G.sound.play('good'); this.buzz(140, 0.4); G.view.confetti(x, 2.5, z, 24); if (this.job === j) this.job = null; }
  doJob(j, dt, d) { // true when the button was used for it
    const G = this.G; if (j.kind === 'water') { if (!d.A) return false; this.work = true; j.fix += dt / 1.3; this.fixT = (this.fixT || 0) - dt; if (this.fixT <= 0) { this.fixT = 0.16; G.sound.play('water'); G.view.puff(j.x + (this.x - j.x) * 0.4, 1.5, j.z + (this.z - j.z) * 0.4, 0x4fa9ee, 4, 0.16, -2, 0.5); } if (j.fix >= 1) this.paid(j, j.x, j.z); return true; }
    if (!d.hit.A) return false; if (j.kind === 'ask') { if (!j.on) { accept(G.p, j); G.sound.play('ok'); this.buzz(80, 0.3); if (j.want === 'lead') { this.carry = j; hold(G.p, j, this.n); } return true; } if (j.want !== 'lead') return false; }
    if (j.kind === 'photo') { G.sound.play('photo'); G.view.puff(j.x, 2.2, j.z + 0.6, 0xffffff, 10, 0.7, 0.4, 0.35); this.paid(j, j.x, j.z); } else { this.carry = j; hold(G.p, j, this.n); G.sound.play('ok'); this.buzz(80, 0.3); } return true;
  }
  haul(dt, d) { // carrying a box to its stall, or walking a lost child home
    const G = this.G, p = G.p, j = this.carry; if (!p.jobs.includes(j) || held(p, j) && j.by !== this.n) { this.carry = null; return; } hold(p, j, this.n);
    if (d.hit.A) { this.carry = null; j.byT = -9; j.y = 0; G.sound.play('back'); return; }
    if (j.kind === 'crate') { j.x = this.x + Math.sin(this.yaw) * 0.85; j.z = this.z + Math.cos(this.yaw) * 0.85; j.yaw = this.yaw; j.y = this.y + 0.75; const b = j.b; if (Math.max(Math.abs(this.x - b.x) - b.w * 2, Math.abs(this.z - b.z) - b.d * 2) < 1.6) { this.carry = null; this.paid(j, b.x, b.z); } return; }
    const dx = this.x - j.x, dz = this.z - j.z, r = Math.hypot(dx, dz), go = Math.max(0, r - 1.5) * Math.min(1, dt * 9); if (r > 0.1) { j.x += dx / r * go; j.z += dz / r * go; j.yaw = Math.atan2(dx, dz); } j.v = dt > 0 ? go / dt : 0;
    if (Math.min(Math.hypot(this.x - j.home.x, this.z - j.home.z), Math.hypot(j.x - j.home.x, j.z - j.home.z)) < 3) { this.carry = null; if (j.kind === 'ask') return askDone(p, j); this.paid(j, j.home.x, j.home.z); this.yay = `${j.name} is home! +${money(JOBS.child.pay)}`; }
  }
  catchHat() { const G = this.G, p = G.p; for (const j of p.jobs) { if (j.kind !== 'hat') continue; const r = Math.hypot(j.x - this.x, j.z - this.z); if (r < 1.7) return this.paid(j, j.x, j.z); if (blow(p, j, this.x, this.z)) { G.sound.play('gust'); G.view.puff(j.x, 0.6, j.z, 0xffffff, 5, 0.25, 1, 0.5); } } }
  // Which way to walk, as an arrow on the screen.
  way(x, z) { const dx = x - this.x, dz = z - this.z; return '→↘↓↙←↖↑↗'[(Math.round(Math.atan2(dz, dx) / Math.PI * 4) + 8) % 8]; }
  jobLine() { const j = this.job; if (j.kind === 'ask') return j.on ? j.want === 'lead' ? key('A', `Walk with ${j.name}`) : key('A', 'Hop') : `<i class="tip">${j.name}: ${esc(j.say)}</i>` + key('A', 'Yes, sure!'); return j.kind === 'water' ? key('A', 'Hold to water the flowers') : j.kind === 'photo' ? key('A', 'Take their photo') : j.kind === 'crate' ? key('A', `Pick up the box for the ${j.b.name}`) : key('A', `Help ${j.name} find the family`); }
  // The way to what a guest asked for.
  wish() { let r = null, bd = 1e9; for (const j of this.G.p.jobs) { if (j.kind !== 'ask' || !j.on) continue; const back = j.want === 'snack' && j.got !== undefined; if (back && this.mate && j.got !== this.n) continue; const t = back || !j.b || j.want === 'lead' ? j : j.b, d = Math.hypot(t.x - this.x, t.z - this.z); if (d < bd) { bd = d; r = [t, back ? `Take the ${j.b.name.toLowerCase()} to ${j.name}` : j.todo.replace('them', j.name)]; } } return r && `${bd > 7 ? this.way(r[0].x, r[0].z) + ' ' : ''}${esc(r[1])}`; }
  hop() { // a hop near guests makes them smile
    if (this.y > 0) return; this.vy = 8.5; this.y = 0.01; const G = this.G, p = G.p; p.hops[this.n] = p.time; G.sound.play('hop');
    for (const g of p.guests) if (g.state !== 'ride' && Math.hypot(g.x - this.x, g.z - this.z) < 5 && !(g.waved > p.time - 40)) { g.waved = p.time; p.mood(g, 4); g.thought = `Hi, ${this.n ? 'pink' : 'blue'} builder!`; g.icon = 'heart'; g.show = 4; }
  }

  // ---------- Placing ----------
  startPlace(type, want = '') { this.want = want; this.held = null; this.panel = null; this.mode = 'place'; this.tool = type; this.chk = null; this.turned = false; this.rot = this.rot || 0; this.spotK = ''; this.look4 = null; this.last = ''; this.err = ''; this.errT = 0; }
  spot(t = this.tool, mv = null) { // which squares the thing would cover
    const p = this.G.p, cx = clamp(cellX(this.x), 0, GW - 1), cz = clamp(cellZ(this.z), 0, GH - 1), it = ITEMS[t]; if (t === 'path' || t === 'clear') return [cx, cz, 1, 1, 0];
    if (it.cat === 'nature') { const [w, d] = p.size(t, this.rot); return [clamp(cx - (w - 1 >> 1), 0, GW - w), clamp(cz - d, 0, GH - d), w, d, this.rot]; }
    // Rides and stalls hop to the nearest free place in front of the builder, turned to face a path.
    const face = Math.round(this.yaw / (Math.PI / 4)), k = [t, cx, cz, face, this.turned ? this.rot : '-', p.pathV, p.thingV, mv ? mv.id : ''].join(); if (this.spotK === k) return this.spotV; this.spotK = k;
    const fx = Math.sin(face * Math.PI / 4), fz = Math.cos(face * Math.PI / 4); let best = null, bs = 1e9; const far = t === 'coaster' ? 5 : 3;
    for (let r = 0; r < 4; r++) {
      if (this.turned && r !== this.rot) continue; const [w, d] = p.size(t, r), reach = 0.7 + (Math.abs(fx) * w + Math.abs(fz) * d) / 2, X = cx + fx * reach, Z = cz + fz * reach, x0 = Math.round(X - (w - 1) / 2), z0 = Math.round(Z - (d - 1) / 2);
      for (let j = -far; j <= far; j++) for (let i = -far; i <= far; i++) {
        const x = x0 + i, z = z0 + j; if (x < 0 || z < 0 || x + w > GW || z + d > GH) continue; let s = Math.hypot(x + (w - 1) / 2 - X, z + (d - 1) / 2 - Z) + (r === 0 ? 0 : 0.15); if (s >= bs) continue; if (!p.touches(t, x, z, r)) s += 2.4; if (s >= bs || !p.check(t, x, z, r, mv).ok) continue; bs = s; best = [x, z, w, d, r];
      }
    }
    if (!best) { const r = this.rot, [w, d] = p.size(t, r); best = [clamp(Math.round(cx + fx * (w / 2 + 0.7) - (w - 1) / 2), 0, GW - w), clamp(Math.round(cz + fz * (d / 2 + 0.7) - (d - 1) / 2), 0, GH - d), w, d, r]; } else this.rot = best[4];
    return this.spotV = best;
  }
  // Ready-made coasters only go where the whole ride fits. Looks for the nearest such place, a few milliseconds each frame.
  // Returns { state: 'wait' | 'ok' | 'no', at: [x, z, w, d, rot], plan }. An older answer stays up while a new one is worked out.
  seek(size) {
    const p = this.G.p, v = [size, p.pathV, p.thingV, p.cash >= ITEMS.coaster.cost].join(), cx = clamp(cellX(this.x), 0, GW - 1), cz = clamp(cellZ(this.z), 0, GH - 1), face = Math.round(this.yaw / (Math.PI / 4)), now = performance.now(), id = ([x, z, , , r]) => x + ',' + z + ',' + r, good = q => p.check('coaster', ...q.slice(0, 2), q[4]).ok; let S = this.look4;
    if (!S || S.v !== v || S.track !== p.trackV && (S.state !== 'no' || now - S.since > 1500)) { const o = S; S = this.look4 = { v, track: p.trackV, known: new Map(), at: null, plan: null, k: '', press: false }; if (o && o.plan && o.size === size && good(o.at) && p.fits(o.plan)) { S.at = o.at; S.plan = o.plan; S.known.set(id(o.at), o.plan); } S.size = size; }
    const k = [cx, cz, face, this.turned ? this.rot : '-'].join();
    if (S.k !== k) {
      const fx = Math.sin(face * Math.PI / 4), fz = Math.cos(face * Math.PI / 4), L = []; Object.assign(S, { k, list: L, i: 0, bad: [], job: null, near: null, state: 'wait', since: now, press: false });
      for (let r = 0; r < 4; r++) {
        if (this.turned && r !== this.rot) continue; const [w, d] = p.size('coaster', r), reach = 0.7 + (Math.abs(fx) * w + Math.abs(fz) * d) / 2, X = cx + fx * reach, Z = cz + fz * reach, x0 = Math.round(X - (w - 1) / 2), z0 = Math.round(Z - (d - 1) / 2);
        for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const x = clamp(x0 + i, 0, GW - w), z = clamp(z0 + j, 0, GH - d); if (x === x0 + i && z === z0 + j || !i && !j) L.push([x, z, w, d, r, Math.hypot(x + (w - 1) / 2 - X, z + (d - 1) / 2 - Z) + (r ? 0.15 : 0) + (p.touches('coaster', x, z, r) ? 0 : 2.4)]); }
      }
      L.sort((a, b) => a[5] - b[5]); if (S.at && (this.turned && S.at[4] !== this.rot || Math.hypot(S.at[0] + S.at[2] / 2 - cx, S.at[1] + S.at[3] / 2 - cz) > 9)) S.at = S.plan = null;
    }
    const end = now + 7; while (S.state === 'wait' && performance.now() < end) {
      const q = S.list[S.i]; if (!q || now - S.since > 3000 || p.cash < ITEMS.coaster.cost) { S.state = 'no'; S.at = S.plan = null; S.since = now; break; }
      let a = S.known.get(id(q)); if (a === undefined) {
        // Right next to a place that did not work is not worth a try.
        if (!S.job) { if (S.bad.some(o => o[4] === q[4] && Math.abs(o[0] - q[0]) < 2 && Math.abs(o[1] - q[1]) < 2) || !good(q)) { S.i++; continue; } S.near = S.near || q; S.job = p.scout(size, q[0], q[1], q[4]); }
        a = p.dig(S.job, end - performance.now()); if (a === undefined) break; S.job = null; S.known.set(id(q), a);
      } else S.near = S.near || q;
      if (a) { S.state = 'ok'; S.at = q; S.plan = a; } else { S.bad.push(q); S.i++; }
    }
    if (S.at && !this.turned) this.rot = S.at[4]; return S;
  }
  // The Move tool: pick something up, walk, put it down. Until then it still stands in its old place in the rules, so nothing can get lost.
  loose() { // the nearest thing in reach. Coasters are stuck to their track, and nobody moves a ride their partner is on
    const p = this.G.p, o = this.mate; let best = null, bd = 4.5; for (const b of p.list) { if (b.type === 'coaster' || o && (o.held === b || o.ride === b)) continue; const q = Math.hypot(Math.max(0, Math.abs(this.x - b.x) - b.w * 2 + 2), Math.max(0, Math.abs(this.z - b.z) - b.d * 2 + 2)); if (q < bd) { bd = q; best = b; } } return best;
  }
  grab(b) { this.held = b; this.rot = b.rot; this.turned = false; this.G.sound.play('hop'); this.G.view.dust(b.x, b.z, b.w, b.d); this.buzz(60, 0.3); }
  mover(dt, d) {
    const G = this.G, p = G.p; this.move(d.x, d.y, dt, d.LT || d.RT); if (d.hit.X) { this.mode = 'walk'; return G.ui.open(this, 'build'); }
    if (this.held && p.things.get(this.held.id) !== this.held) { this.held = null; this.fail('That is not there any more'); }
    if (d.hit.B) { G.sound.play('back'); if (this.held) this.held = null; else this.mode = 'walk'; return; }
    let b = this.held; if (!b) {
      b = this.loose(); this.chk = { ok: !!b, b, msg: 'Walk up to the thing you want to move' }; if (b) G.view.ghost(this.n, 'clear', b.x, b.z, b.w, b.d, b.rot, true); else { const [cx, cz] = this.spot('clear'); G.view.ghost(this.n, 'clear', wx(cx), wz(cz), 1, 1, 0, false); }
      if (d.hit.A) { if (!b) return this.fail(this.chk.msg); this.grab(b); } return;
    }
    if (d.hit.RB || d.hit.LB) { this.rot = (this.rot + (d.hit.RB ? 3 : 1)) % 4; this.turned = true; G.sound.play('move'); }
    const [cx, cz, w, h, rot] = this.spot(b.type, b), X = wx(cx + (w - 1) / 2), Z = wz(cz + (h - 1) / 2), c = this.chk = p.check(b.type, cx, cz, rot, b); G.view.ghost(this.n, b.type, X, Z, w, h, rot, c.ok, !!b.q || b.type === 'bench'); this.tip = c.ok && b.q && !p.touches(b.type, cx, cz, rot) ? 'Not touching a path yet' : '';
    if (!d.hit.A) return; if (!c.ok) return this.fail(c.msg); const r = p.shift(b, cx, cz, rot); if (!r.ok) return this.fail(r.msg); this.held = this.lifted = null; G.view.dust(X, Z, w, h); G.sound.play(b.q ? 'build' : 'plant'); this.buzz(b.q ? 200 : 60, b.q ? 0.6 : 0.3); if (b.q && !b.ent) G.toast(`Now lay a path from the ${b.name} to the gate`, 'info');
  }
  place(dt, d) {
    if (this.tool === 'move') return this.mover(dt, d); const G = this.G, p = G.p, t = this.tool; this.move(d.x, d.y, dt, d.LT || d.RT); if (d.hit.B) { this.mode = 'walk'; G.sound.play('back'); return; } if (d.hit.X) { this.mode = 'walk'; return G.ui.open(this, 'build'); }
    if (t !== 'path' && t !== 'clear' && (d.hit.RB || d.hit.LB)) { this.rot = (this.rot + (d.hit.RB ? 3 : 1)) % 4; this.turned = true; G.sound.play('move'); }
    const size = t === 'coaster' && this.want !== 'draw' ? SHAPES[this.want] ? this.want : 'little' : '', S = size && this.seek(size); // an unnamed station goes where at least the little one fits
    const [cx, cz, w, h, rot] = S ? S.at || S.near || S.list[0] : this.spot(), X = wx(cx + (w - 1) / 2), Z = wz(cz + (h - 1) / 2), id = cx + ',' + cz, it = ITEMS[t]; let c;
    if (t === 'clear') { const g = at(p, cx, cz), b = g > 0 ? p.things.get(g) : null; c = { ok: !!g, b, path: g < 0, cost: b ? -p.refund(b) : g < 0 ? -5 : 0, msg: g ? '' : 'Nothing here to remove' }; if (b && b.q && p.time - b.born > 25) c = { ok: false, msg: `Sell the ${b.name} from its own menu` }; }
    else c = p.check(t, cx, cz, rot);
    if (S && (c.ok || S.near)) {
      const n = SHAPES[size].name.toLowerCase(), all = S.plan ? it.cost + S.plan.cost : 0;
      if (S.state === 'no') c = { ok: false, msg: this.turned ? `No room for the ${n} this way round. Turn it, or walk to a more open spot` : `No room for the ${n} around here. Walk to a more open spot` };
      else if (!S.plan) c = { ok: false, quiet: true, wait: true, msg: `Looking for room for the ${n}…` };
      else if (this.want && p.cash < all) c = { ok: false, msg: `The ${n} costs ${money(all)} here. You need ${money(all - p.cash)} more` };
      else if (this.want) { c.total = all; this.plan = S.plan; }
    }
    this.chk = c; if (t === 'path' && at(p, cx, cz) < 0) c.quiet = true;
    const warn = c.ok && it && (it.cat === 'ride' || it.cat === 'shop') && !p.touches(t, cx, cz, rot); this.tip = warn ? 'Not touching a path yet' : '';
    G.view.ghost(this.n, t, X, Z, w, h, rot, c.wait ? 'wait' : c.ok || c.quiet, it && (it.cat === 'ride' || it.cat === 'shop' || t === 'bench'));
    if (S && c.wait) { if (d.hit.A) S.press = true; return; } const late = S && S.press; if (S) S.press = false; // a press while it was still looking counts as soon as it knows
    const many = !it || it.cat === 'path' || it.cat === 'nature'; if (late || d.A && (d.hit.A || many && this.last !== id)) {
      this.last = id;
      if (t === 'clear') { if (!c.ok) { if (d.hit.A || c.b) this.fail(c.msg); return; } const v = p.clear(cx, cz); if (v === null) return; G.sound.play('sell'); G.view.dust(X, Z); this.buzz(60, 0.3); return; }
      if (!c.ok) { if (late || d.hit.A || !c.quiet && !many) this.fail(c.msg); else if (!c.quiet) this.fail(c.msg, true); return; }
      const r = p.build(t, cx, cz, rot); if (!r.ok) return this.fail(r.msg); G.view.dust(X, Z, w, h); G.sound.play(t === 'path' ? 'path' : it.cat === 'nature' ? 'plant' : 'build'); this.buzz(it.cat === 'ride' ? 260 : 60, it.cat === 'ride' ? 0.7 : 0.3);
      if (many) return; this.mode = 'walk'; if (t === 'coaster') return this.want === 'draw' ? this.startDraw(r.b) : this.begin(r.b, this.want, { [size]: S.plan }); if (!r.b.ent) G.toast(`Now lay a path from the ${r.b.name} to the gate`, 'info');
    }
    if (!d.A) this.last = '';
  }

  // ---------- Drawing track ----------
  // Start on a station: pick a ready-made coaster or draw one. If my partner is drawing it already, just help.
  begin(b, want, plans) { const o = this.mate; if (o && o.mode === 'draw' && o.b === b) return this.startDraw(b); this.G.ui.open(this, 'pick', b); const P = this.panel, p = this.G.p; if (plans && P) { P.plans = plans; P.v = p.pathV + '/' + p.thingV; P.show = want; } }
  // While the coaster menu is open, work out which ready-made ones fit here, a little each frame.
  choosing() {
    const P = this.panel, p = this.G.p, b = P.b; if (!p.things.has(b.id)) return; if (b.open) { this.panel = null; return; } if (b.F.length || b.B.length) { P.plans = null; return; }
    const v = p.pathV + '/' + p.thingV; if (!P.plans || P.v !== v) { P.v = v; P.plans = {}; P.job = null; P.since = performance.now(); }
    const end = performance.now() + 7; while (performance.now() < end) { const k = P.show && P.plans[P.show] === undefined && P.show || Object.keys(SHAPES).find(k => P.plans[k] === undefined); if (!k) return; if (P.jobK !== k) { P.jobK = k; P.job = null; P.since = performance.now(); } P.job = P.job || p.planner(b, k); const r = P.job.next(), late = performance.now() - P.since > 6000; if (r.done || late) { P.plans[k] = r.done ? r.value : null; P.job = null; P.since = performance.now(); if (P.show === k) return this.wanted(b, P, k); } }
  }
  wanted(b, P, k) { // something changed nearby while the chosen size was on show, so it was worked out again
    const s = SHAPES[k]; if (P.plans[k]) return;
    P.sel = 0; P.show = ''; P.tried = k; P.note = `The ${s.name.toLowerCase()} does not fit here any more. Move it to a more open spot, or pick another size.`; this.G.sound.play('no');
  }
  // Pick an empty station up again, money back, and carry on placing the same coaster.
  moveStation(b, want = '') {
    const G = this.G; if (b.open || b.F.length || b.B.length) return false; G.view.dust(b.x, b.z, b.w, b.d); G.p.sell(b); const o = this.mate; if (o && o.panel && o.panel.b === b) o.panel = null;
    this.startPlace('coaster', want); this.rot = b.rot || 0; G.toast('Walk to a new spot, then press A to put it down', 'info');
  }
  opened(b) { // a coaster has just been finished
    const G = this.G, h = G.p.station(b).out, o = this.mate; G.sound.play('goal'); this.buzz(500, 0.9); if (o) o.buzz(500, 0.9); for (const e of [-8, 0, 8]) G.view.confetti(b.x + e, 5, b.z, 70); if (o && o.mode === 'draw' && o.b === b) { o.mode = 'walk'; o.x = b.x; o.z = b.z + 7; o.snap = true; } this.mode = 'walk'; this.x = h.x; this.z = h.z + 4; this.snap = true; G.ui.open(this, 'made', b);
  }
  stopDraw() { const h = this.G.p.head(this.b, this.end); this.mode = 'walk'; this.x = h.x; this.z = h.z; this.y = 0; this.snap = true; }
  startDraw(b) { const G = this.G, o = this.mate, end = o && o.mode === 'draw' && o.b === b && o.end === 'F' ? 'B' : 'F'; this.off(); this.panel = null; if (b.open) G.p.reopenTrack(b); this.mode = 'draw'; this.b = b; this.end = end; this.acc = 0; this.err = ''; this.errT = 0; this.snap = true; this.info = null; this.infoT = 0; this.topY = 0; }
  draw(dt, d) {
    const G = this.G, p = G.p, b = this.b, mate = this.mate && this.mate.mode === 'draw' && this.mate.b === b ? this.mate : null; if (!b || b.open) { this.mode = 'walk'; return; }
    if (d.hit.RB) { G.sound.play('back'); this.stopDraw(); if (!mate) G.toast(`Finish the ${b.name} any time: stand by it and press A. Or sell it in the Park book, Rides`, 'info'); return; }
    if (d.hit.LB) { const e = this.end === 'F' ? 'B' : 'F'; if (mate) this.fail(`Player ${mate.n + 1} is building the other end`); else { this.end = e; this.snap = true; G.sound.play('ok'); } }
    if (d.hit.X) { if (this.end === 'B') this.fail('Loops go on the front end. Press LB'); else { const why = p.drawLoop(b); if (why) this.fail(why); else { G.sound.play('goal'); this.buzz(300, 0.7); } } }
    if (d.hit.Y) { const why = p.finish(b); if (why) this.fail(why); else return this.opened(b); }
    const go = d.A || d.RT, back = d.B || d.LT; this.pull = go && d.y > 0.35; this.acc += (go || back ? (back ? 22 : 14) : 0) * dt; if (!go && !back) this.acc = 0; let moved = 0, why = '';
    while (this.acc >= 1) { this.acc--; if (back) { if (!p.undraw(b, this.end)) { this.acc = 0; break; } moved++; } else { why = p.draw(b, this.end, d.x, -d.y); if (why) { this.acc = 0; break; } moved++; } }
    if (why) this.fail(why, this.errT > 0.6); if (moved) { this.tickT = (this.tickT || 0) - dt; if (this.tickT <= 0) { this.tickT = 0.09; G.sound.play('track', p.head(b, this.end).y); } }
    const h = p.head(b, this.end); this.x = h.x; this.z = h.z; this.infoT -= dt; if (this.infoT <= 0) { this.infoT = 0.25; this.info = { high: h.y, v: this.end === 'F' ? p.headSpeed(b) : 0, cost: b.spent, home: p.toFinish(b), slope: h.p, len: b.F.length + b.B.length }; this.topY = Math.max(b.F.length + b.B.length > 4 ? this.topY || 0 : 0, h.y); }
    G.view.ghost(this.n, 'path', h.x, h.z, 0.7, 0.7, 0, this.errT < 1, false); const s = p.station(b), T = this.end === 'F' ? s.in : s.out; this.home = [T.x, T.y, T.z];
  }

  // ---------- Riding ----------
  go(b) { // ask to get on
    const G = this.G; this.panel = null; if (!b.open) return this.fail('It is not open yet'); if (b.lifted) return this.fail('It is being moved right now'); if (b.broken) return this.fail('It is broken. Fix it first'); if (G.paused) G.pause(false); this.off(); this.mode = 'wait'; this.ride = b; this.camMode = 0; const o = this.mate; if (o && o.ride === b && b.state === 'load') b.hold = Math.max(b.hold || 0, 1.5);
  }
  wait(dt, d) {
    const G = this.G, b = this.ride; this.move(0, 0, dt); if (!G.p.things.has(b.id) || b.broken || !b.open) { this.off(); this.mode = 'walk'; return this.fail(b.broken ? 'Oh no, it broke down' : 'The ride has gone'); } if (d.hit.B) { this.off(); this.mode = 'walk'; return; }
    b.hurry = true; if (b.state !== 'load') return; const o = this.mate, free = o && o.mode === 'walk' && !o.panel;
    b.players = Math.min(2, b.players + 1); if (b.riders.length > b.it.cap - b.players) { const g = b.riders.pop(); G.p.release(g, b); g.cash += b.price; G.p.pay(-b.price, 'rides', b); }
    b.hold = o && o.ride === b ? 1.2 : free ? 7 : 1.2; b.t = 0; b.hurry = !!(o && o.mode === 'wait' && o.ride === b); this.on = true; this.mode = 'ride'; G.view.riding[this.n] = b; G.p.flags.rode = true; this.snap = true; this.goes = 0; this.was = 'load'; G.sound.play('train'); if (free && !(o && o.ride === b)) G.toast(`Player ${this.n + 1} is on the ${b.name}. Press RB to join in!`, 'info');
  }
  aboard(dt, d) {
    const G = this.G, b = this.ride; if (!G.p.things.has(b.id) || b.broken || !b.open) { const m = b.broken ? 'It broke down! Everyone off' : 'The ride has closed'; this.off(); this.mode = 'walk'; return this.fail(m); }
    if (d.hit.B) { this.off(); this.mode = 'walk'; G.sound.play('back'); return; } if (d.hit.X) { this.camMode = (this.camMode + 1) % (b.track ? 4 : 3); if (this.mate && this.mate.ride === b) this.mate.camMode = this.camMode; G.sound.play('move'); }
    if (d.hit.RB) { const v = this.invite(); if (v) return this.accept(v); }
    if (b.state !== this.was) { if (b.state === 'load') this.goes++; else G.sound.play('train'); this.was = b.state; }
    let thrill = 0; if (b.track && b.state === 'run') { const f = b.track.frame(b.s, fr); thrill = f.tan.y < -0.3 && b.v > 7 ? 1 : b.track.P && f.up.y < 0.2 ? 1 : 0; if (f.tan.y > 0.12 && b.v < 7) { this.clk = (this.clk || 0) - dt; if (this.clk <= 0) { this.clk = 0.16; G.sound.play('click'); } } } else if (b.type === 'drop' && b.state === 'run' && this.dy < -4) thrill = 1; else if (b.type === 'ship' && b.state === 'run' && Math.abs(this.dy || 0) > 7) thrill = 1; else if (b.type === 'flume' && b.state === 'run' && this.dy < -2.5) thrill = 1;
    if (thrill && !this.wasT) { this.buzz(700, 0.75); if (!(G.whee > G.time)) { G.whee = G.time + 1.6; G.sound.play('whee'); } } this.wasT = thrill; if (d.hit.A && !(G.whee > G.time)) { G.whee = G.time + 1; G.sound.play('whee'); } const up = d.A || thrill ? 1 : 0; this.hands += (up - this.hands) * Math.min(1, dt * 7);
  }
  off() { // get off, or stop waiting
    const b = this.ride, G = this.G; if (!b) return; if (this.on) { b.players = Math.max(0, b.players - 1); const s = b.rot * Math.PI / 2, w = (b.rot & 1 ? b.w : b.d) * 2 + 1.5, k = this.n ? 1.2 : -1.2; if (b.ent) { this.x = b.ent.x + k * 0.6; this.z = b.ent.z; const dx = wx(b.ent.cx) - b.ent.x, dz = wz(b.ent.cz) - b.ent.z, l = Math.hypot(dx, dz) || 1; this.x += dx / l * 2.2; this.z += dz / l * 2.2; } else { this.x = b.x + Math.sin(s) * w + Math.cos(s) * k; this.z = b.z + Math.cos(s) * w - Math.sin(s) * k; } this.y = 0; this.yaw = s; this.snap = true; }
    G.view.riding[this.n] = null; this.on = false; this.ride = null; this.hands = 0; const o = this.mate; b.hurry = !!(o && o.mode === 'wait' && o.ride === b); G.view.builders[this.n].stand();
  }
  // Put the 3D character where the player is.
  show(dt) {
    const v = this.G.view, g = v.builders[this.n], b = this.ride; if (!this.joined) { g.g.visible = false; v.arrow(this.n, false); return; } g.g.visible = true;
    if (this.mode === 'draw' && this.b) { const h = this.G.p.head(this.b, this.end); this.y = h.y + 0.35; this.yaw = h.w; this.vx = this.vz = 0; this.x = h.x + Math.cos(h.w) * 2.4; this.z = h.z - Math.sin(h.w) * 2.4; g.pose(this, dt); v.arrow(this.n, true, this.home ? this.home[0] : h.x, this.home ? this.home[1] : h.y, this.home ? this.home[2] : h.z, 2.2); return; }
    if (this.on && b) { const m = v.seat(b, pairOf(b)[this.n], M); if (m) { g.sit(m, this.hands); P3.setFromMatrixPosition(m); this.dy = dt > 0 && this.py !== undefined ? (P3.y - this.py) / dt : 0; this.py = P3.y; this.seatAt = this.seatAt || new THREE.Matrix4(); this.seatAt.copy(m); } else { g.g.visible = false; this.seatAt = null; } v.arrow(this.n, !!m, P3.x, P3.y, P3.z); return; }
    this.py = undefined; g.pose(this, dt); v.arrow(this.n, true, this.x, this.y, this.z);
  }
  // What to do next while drawing.
  coach() {
    const p = this.G.p, i = this.info || {}, y = i.high || 0, left = p.cash + this.b.credit - (i.home || 0); if (i.len > 3 && left < 0) return ['err', 'Not enough money to finish! Hold B to take track back'];
    if (i.len > 3 && left < 1500) return ['err', 'Money is getting low. Press Y to finish now, or hold B to take track back']; if (this.pull && y > 6 && i.slope > -0.2) return ['tip', 'Keep holding! The track needs a moment to bend over the top']; if (y > 38) return ['tip', 'This is as high as it goes. Pull the stick down and hold A to come down'];
    if (y > 14 && i.slope > -0.2) return ['tip', 'High enough for a good drop! Pull the stick down and hold A to come down']; if (y > 6 && i.slope <= -0.2) return ['tip', 'Whee! Let go of the stick to level out'];
    if (this.topY > 12 && y <= 6) return ['tip', 'Add a hill or a bend, or press Y and it finds its own way home']; if (i.len > 12 && y > 6) return ['tip', 'Keep climbing, or pull the stick down to come down']; return ['tip', 'Hold A to build. Push the stick up to climb'];
  }
  // The line of button help at the bottom of this player's side.
  help() {
    const p = this.G.p, d = this.d, L = []; if (this.away > 1) return `<i class="err">Player ${this.n + 1}'s controller is off</i><span>Turn it on to keep playing</span>`; if (this.panel) return ''; const say = this.errT > 0 ? `<i class="err">${this.err}</i>` : '';
    if (this.mode === 'walk') { const b = this.near, v = this.invite(), c = this.carry, j = b && b.broken ? null : this.job; if (this.yayT > 0) L.push(`<i class="ok">${this.yay}</i>`); if (c) { const h = c.kind === 'crate' ? c.b : c.home; L.push(`<i class="tip">${this.way(h.x, h.z)} ${c.kind === 'crate' ? `Take the box to the ${c.b.name}` : c.kind === 'ask' ? `Take ${c.name} to ${c.b.name}` : `Walk ${c.name} back to the family by the ${c.b.name}`}</i>`, key('A', c.kind === 'crate' ? 'Put it down' : 'Let go'), key('B', 'Run')); return say + L.join(''); } const w = this.wish(); if (w && !(j && j.kind === 'ask' && !j.on)) L.push(`<i class="tip">${w}</i>`); if (v) L.push(key('RB', this.joinText(v))); if (j) L.push(this.jobLine()); else if (!(v && v.kind === 'draw' && v.b === b)) L.push(b ? b.broken ? key('A', `Hold to fix the ${b.name}`) : b.type === 'coaster' && !b.open ? key('A', b.F.length + b.B.length ? `Keep building ${b.name}` : 'Choose a coaster') : key('A', b.type === 'rockets' && !p.noShow(b) ? `Start the fireworks ($${SHOW.cost})` : b.name) : key('A', 'Hop')); L.push(key('X', 'Build'), key('Y', 'Park book')); if (!v) L.push(key('B', 'Run')); if (!this.G.zoomed) L.push('<span><b class="rs">R</b>Right stick: zoom</span>'); if (b && b.broken && b.fix > 0) L.unshift(`<i class="bar"><u style="width:${b.fix * 100}%"></u></i>`); else if (j && j.fix > 0) L.unshift(`<i class="bar"><u style="width:${j.fix * 100}%"></u></i>`); }
    else if (this.mode === 'place' && this.tool === 'move') { const c = this.chk || {}, h = this.held; if (h) return say + `<i class="${c.ok ? 'ok' : 'err'}">${c.ok ? `Moving the ${h.name.toLowerCase()}, free${this.tip ? '. ' + this.tip : ''}` : c.msg || ''}</i>` + key('A', 'Put it down') + key('RB', 'Turn') + key('B', 'Put it back'); return `<i class="${c.ok ? 'ok' : 'dim'}">${c.ok && c.b ? c.b.name : c.msg || ''}</i>` + (c.ok ? key('A', 'Pick it up') : '') + key('X', 'Menu') + key('B', 'Done'); }
    else if (this.mode === 'place') { const c = this.chk || {}, t = this.tool, it = ITEMS[t]; L.push(t === 'clear' ? `<i class="${c.ok ? 'ok' : 'dim'}">${c.ok ? (c.path ? 'Path' : c.b.name) + (c.cost < 0 ? `: get ${money(-c.cost)} back` : '') : c.msg || ''}</i>` : `<i class="${c.ok ? 'ok' : c.quiet ? 'dim' : 'err'}">${c.ok ? `${SHAPES[this.want] && t === 'coaster' ? SHAPES[this.want].name + ' ' + money(c.total) : it.name + ' ' + money(c.cost)}${this.tip ? '. ' + this.tip : ''}` : c.msg || ''}</i>`); L.push(key('A', t === 'clear' ? 'Hold to remove' : it.cat === 'path' ? 'Hold to lay path' : it.cat === 'nature' ? 'Place (or hold)' : 'Build it')); if (t !== 'path' && t !== 'clear') L.push(key('RB', 'Turn')); L.push(key('X', 'Menu'), key('B', 'Done')); return L.join(''); }
    else if (this.mode === 'draw') { const i = this.info || {}; L.push(`<i class="ok">${Math.round((i.high || 0) * 3.28)} ft up${this.end === 'F' ? `, ${Math.round((i.v || 0) * 2.24)} mph` : ''}. Spent ${money(i.cost || 0)}. About ${money(Math.round((i.home || 0) / 100) * 100)} to finish</i>`); if (!say) { const [c, t] = this.coach(); L.push(`<i class="${c}">${t}</i>`); } L.push(key('A', 'Hold to build'), key('S', '▲ climb ▼ come down'), key('B', 'Take back, money back')); if (this.end === 'F') L.push(key('X', 'Loop')); L.push(key('Y', 'Finish it')); if (!(this.mate && this.mate.mode === 'draw' && this.mate.b === this.b)) L.push(key('LB', 'Other end')); L.push(key('RB', 'Finish later')); }
    else if (this.mode === 'wait') L.push(`Waiting to get on the ${this.ride.name}…`, key('B', 'Never mind'));
    else if (this.mode === 'ride') { const v = this.invite(); L.push(key('A', 'Hands up!'), key('X', 'Change view'), key('B', 'Get off')); if (v) L.unshift(key('RB', this.joinText(v))); }
    else if (this.mode === 'boom') { const s = p.show, t = s ? Math.ceil(SHOW.len - s.t) : 0, o = this.mate; L.push(this.yayT > 0 ? `<i class="ok">${this.yay}</i>` : `<i class="tip">${o && o.mode === 'boom' ? 'Press at the same moment for a giant heart!' : 'Light up the sky!'} ${t} s</i>`, key('A', 'Boom'), key('X', 'Golden rain'), key('Y', 'Ring'), key('S', 'Aim'), key('B', 'Leave')); }
    return say + L.join('');
  }
}
