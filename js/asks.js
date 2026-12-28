// Guests who walk up and ask for something, and the sticker book the thank-you stickers go into.
// Nothing bad happens when nobody helps. No drawing code here.
import { GW, GH, XMAX, ZMIN, ZMAX, wx, wz, ITEMS, NAMES } from './data.js';
import { jobPaid, held, onPath, outside, pushOut } from './jobs.js';

// Every sticker: its name and the picture on it (something you can build, or a little icon).
export const STICKERS = [
  ['Burger Bliss', 'burgers'], ['Slurpy Sip', 'drinks'], ['Melty Cone', 'icecream'], ['Up and Away', 'balloons'], ['Whoosh!', 'slide'], ['Prancing Pony', 'carousel'], ['Dizzy Cuppa', 'teacups'], ['Bunny Boss', 'hedge'],
  ['Cloud Kicker', 'swings'], ['Ahoy There', 'ship'], ['Top of the World', 'wheel'], ['Tummy Tickler', 'drop'], ['Loop Legend', 'coaster'], ['Gnome Alone', 'gnome'], ['Splish Splash', 'fountain'], ['Petal Party', 'flowers'],
  ['Pink Cloud', 'blossom'], ['Sugar Fluff', 'floss'], ['Cheesy Grin', 'pizza'], ['Boo Crew', 'haunt'], ['Soaked!', 'flume'], ['Choo Choo', 'train'], ['Dino Pal', 'dino'], ['Big Heart', 'heart'],
];
export const PAGE = 8, PAGE_PAY = [400, 700, 1200]; // stickers in a row of the book, and what filling each row pays
const LIFE = 110, KEEP = 300, MOST = 2, PLANTS = { flowers: 'some flowers', tree: 'a tree', blossom: 'a pink tree', bench: 'a bench', lamp: 'a lamp', hedge: 'a bunny hedge', gnome: 'a giant gnome' };
const PAY = { plant: 60, ride: 60, snack: 50, lead: 50, paint: 40, hop: 60 };
const EX = XMAX - 3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = (p, l) => l[p.J() * l.length | 0];
const low = b => b.name !== b.it.name ? b.name : b.it.cat === 'shop' && b.type !== 'toilets' ? `the ${b.name} stall` : 'the ' + b.name;
const edge = (b, x, z) => Math.max(Math.abs(x - b.x) - b.w * 2, Math.abs(z - b.z) - b.d * 2);
export const near = (p, b, type) => p.list.reduce((n, q) => n + (q.type === type && !q.wild && !q.lifted && edge(b, q.x, q.z) < 9 ? 1 : 0), 0);
const room = (p, b) => { let n = 0; const cx = b.cx, cz = b.cz; for (let z = cz - 2; z < cz + b.d + 2; z++) for (let x = cx - 2; x < cx + b.w + 2; x++) if (x > 0 && z > 0 && x < GW - 1 && z < GH - 1 && p.check('bench', x, z).ok) n++; return n; }; // free squares close by

// Each maker returns what the guest wants, or null when it could not be done in this park right now.
const WANT = {
  plant(p) { const b = pick(p, p.list.filter(b => b.q && b.ent)), item = pick(p, Object.keys(PLANTS).filter(k => p.can(k) && ITEMS[k].cost <= Math.max(35, p.cash * 0.02))); return b && p.cash > 100 && room(p, b) >= 3 && { b, item, had: near(p, b, item), say: `Could you put ${PLANTS[item]} by ${low(b)}?`, todo: `Put ${PLANTS[item]} by ${low(b)}`, ta: 'It looks lovely!' }; },
  ride(p) { const b = pick(p, p.list.filter(b => b.it.cat === 'ride' && b.ent && b.open && !b.broken)); return b && { b, ran: 0, say: `Come and ride ${low(b)} with me!`, todo: `Ride ${low(b)} with them`, ta: 'Again! Again!' }; },
  snack(p) { const b = pick(p, p.list.filter(b => b.it.need && b.it.stock && b.ent)); return b && { b, say: `I'm too tired to walk. Could you bring me something from ${low(b)}?`, todo: `Fetch something from ${low(b)}`, ta: 'Yum, thank you!' }; },
  lead(p, s) { const b = pick(p, p.list.filter(b => b.q && b.ent && Math.hypot(b.ent.x - s.x, b.ent.z - s.z) > 22)); return b && { b, home: outside(b), say: `I'm lost! Could you show me the way to ${low(b)}?`, todo: `Show them the way to ${low(b)}`, ta: 'Found it! Thank you!' }; },
  paint(p) { const b = pick(p, p.list.filter(b => b.q && b.ent && b.open)); return b && { b, had: b.paint | 0, say: `I'd love to see ${low(b)} in a new color!`, todo: `Change the colors of ${low(b)}`, ta: 'So much better!' }; },
  hop(p) { return p.folk[0] && p.folk[1] && { say: 'Can you two jump at the same time?', todo: 'Both stand by them and jump together (A)', ta: 'Ha ha! You did it!' }; },
};
export const WANTS = Object.keys(WANT);

export function addAsk(p, want, at) {
  const s = at || (() => { const f = p.folk.filter(Boolean), q = f[p.J() * f.length | 0]; if (q) for (let k = 0; k < 30; k++) { const s = onPath(p); if (!s) break; const d = Math.hypot(s.x - q.x, s.z - q.z); if (d > 9 && d < 26) return s; } return onPath(p); })(); if (!s) return null; // comes from nearby when it can
  const w = WANT[want](p, s); if (!w) return null; const j = { ...w, want, kind: 'ask', x: s.x, z: s.z, yaw: 0, v: 0, name: pick(p, NAMES), look: p.J() * 1e6 | 0, on: false, t: 0, life: LIFE, id: ++p.jobN }; p.jobs.push(j); p.lastAsk = want;
  const seen = p.flags.seen = p.flags.seen || {}; if (!seen.ask) { seen.ask = 1; p.say('A guest wants to ask you something! Find the speech bubble and press A', 'job'); } return j;
}
export function accept(p, j) { j.on = true; j.t = 0; j.life = KEEP; if (j.want === 'plant') j.had = near(p, j.b, j.item); if (j.want === 'paint') j.had = j.b.paint | 0; }

// Pays the tip and gives a sticker they do not have yet.
export function askDone(p, j) {
  const i = p.jobs.indexOf(j); if (i < 0) return; p.jobs.splice(i, 1); const f = p.flags, S = f.stickers = f.stickers || [], left = STICKERS.map((s, i) => i).filter(i => !S.includes(i)), row = [0, 1, 2].map(r => left.filter(i => (i / PAGE | 0) === r)).find(l => l.length); // fills the book row by row
  let v = PAY[j.want]; const n = row ? pick(p, row) : -1; if (n >= 0) S.push(n); else v += 40; f.asks = (f.asks || 0) + 1; jobPaid(p, v, j.x, j.z, 'ask');
  p.events.push({ kind: 'thanks', x: j.x, z: j.z, sticker: n, text: `${j.name}: ${j.ta} +$${v}${n >= 0 ? `. New sticker: ${STICKERS[n][0].replace('!', '')}!` : ''}` });
  const r = n / PAGE | 0; if (n >= 0 && !left.some(i => i !== n && (i / PAGE | 0) === r)) { p.pay(PAGE_PAY[r], 'jobs'); p.say(`You filled ${r === 2 ? 'the whole sticker book' : 'a row of the sticker book'}! You get $${PAGE_PAY[r]}`, 'goal'); p.news(); }
}
const step = (p, j, x, z, dt, stop, v = 4) => { const dx = x - j.x, dz = z - j.z, d = Math.hypot(dx, dz); j.v = 0; if (d < 0.1) return true; j.yaw = Math.atan2(dx, dz); if (d < stop) return true; const s = Math.min(v * dt, d); j.x = clamp(j.x + dx / d * s, -EX, EX); j.z = clamp(j.z + dz / d * s, ZMIN + 3, ZMAX - 3); j.v = 1; pushOut(p, j); return false; };
export function asksTick(p, dt) {
  for (const j of p.jobs.slice()) {
    if (j.kind !== 'ask') continue; const b = j.b, f = p.folk.filter(Boolean);
    if (!j.on) { let q = null, d = 26; for (const o of f) { const e = Math.hypot(o.x - j.x, o.z - j.z); if (e < d) { d = e; q = o; } } if (q) step(p, j, q.x, q.z, dt, 2.3); else j.v = 0; continue; } // comes over to ask
    if (j.want === 'plant') { if (near(p, b, j.item) > j.had) askDone(p, j); }
    else if (j.want === 'paint') { if ((b.paint | 0) !== j.had) askDone(p, j); }
    else if (j.want === 'hop') { const h = p.hops, by = o => o && Math.hypot(o.x - j.x, o.z - j.z) < 9; if (by(p.folk[0]) && by(p.folk[1]) && p.time - Math.max(h[0], h[1]) < 1 && Math.abs(h[0] - h[1]) < 0.5) askDone(p, j); }
    else if (j.want === 'ride') { const o = b.ent && outside(b); if (b.players && b.state === 'run') { j.ran += dt; j.t = 0; if (o) { j.x = o.x; j.z = o.z; } } else if (j.ran > 3) askDone(p, j); else { j.ran = 0; if (o) step(p, j, o.x, o.z, dt, 1.2, 6); } }
    else if (j.want === 'snack') { j.v = 0; for (let n = 0; n < 2; n++) { const o = p.folk[n]; if (!o) continue; if (j.got === undefined) { if (edge(b, o.x, o.z) < 1.8) { j.got = n; p.events.push({ kind: 'got', n, text: '' }); } } else if (Math.hypot(o.x - j.x, o.z - j.z) < 2.6) { askDone(p, j); break; } } }
    else if (j.want === 'lead' && !held(p, j)) j.v = 0;
  }
  p.askT -= dt; if (p.askT > 0) return; p.askT = 28 + p.J() * 25; if (p.guests.length < 8 || p.jobs.filter(j => j.kind === 'ask').length >= MOST) return;
  const kinds = WANTS.filter(k => k !== p.lastAsk && !p.jobs.some(j => j.want === k)); while (kinds.length) if (addAsk(p, kinds.splice(p.J() * kinds.length | 0, 1)[0])) return;
}
