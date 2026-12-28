// Little jobs for the two builders: small things to do by hand that make guests happy and pay a tip.
// Nothing bad happens if nobody does them. No drawing code here.
import { GW, GH, XMAX, ZMIN, ZMAX, GATE, wx, wz, NAMES } from './data.js';
export const SWEEP_TIP = 2, FIX_TIP = 50, MOST = 4;
// pay: the tip. life: seconds before it sorts itself out. how: the first-time explanation.
export const JOBS = {
  water: { pay: 20, life: 110, name: 'Water the flowers', how: 'Some flowers are wilting! Find the blue drop, then hold A to water them' },
  photo: { pay: 25, life: 80, name: 'Take their photo', how: 'A family wants a photo! Find the camera and press A' },
  hat: { pay: 30, life: 75, name: 'Catch the hat', how: 'The wind took a hat! Run after it and touch it' },
  crate: { pay: 45, life: 130, name: 'Carry the box', how: 'A stall needs more stock! Pick up the box at the gate and carry it over' },
  child: { pay: 60, life: 140, name: 'Find the family', how: 'A child is lost! Go to them, press A, and walk them back to their family' },
};
const BADGES = [[5, 0], [15, 150], [30, 250], [60, 400], [100, 700]]; // extra thanks after this many jobs
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), EX = XMAX - 3;

// Pays a tip and counts the job.
export function jobPaid(p, v, x, z, kind) {
  p.pay(v, 'jobs'); p.events.push({ kind: 'cash', x, z, v }); const n = p.flags.jobs = (p.flags.jobs || 0) + 1, b = BADGES.find(b => b[0] === n && b[1]) || (n > 100 && n % 50 === 0 ? [n, 700] : null);
  for (const g of p.guests) if (g.state !== 'ride' && Math.hypot(g.x - x, g.z - z) < 9) p.mood(g, 5);
  if (b) { p.pay(b[1], 'jobs'); p.say(`${n} little jobs done! Your guests chipped in $${b[1]} to say thanks`, 'goal'); }
}
export function jobDone(p, j) {
  const i = p.jobs.indexOf(j); if (i < 0) return 0; p.jobs.splice(i, 1); const v = JOBS[j.kind].pay, at = j.kind === 'child' ? j.home : j; jobPaid(p, v, at.x, at.z, j.kind); return v;
}
export const held = (p, j) => j.by !== undefined && p.time - j.byT < 0.4; // someone is carrying or leading it
export function hold(p, j, who) { j.by = who; j.byT = p.time; }

// A spot on a path guests can reach, `far` metres or more from (x, z).
export function onPath(p, x, z, far) {
  const f = p.field(null); for (let k = 0; k < 60; k++) { const i = p.J() * GW * GH | 0, X = wx(i % GW), Z = wz(i / GW | 0); if (f[i] < 0 || (i / GW | 0) > GATE[1] - 3) continue; if (far && Math.hypot(X - x, Z - z) < far * (1 - k / 60)) continue; return { x: X + (p.J() - 0.5) * 1.6, z: Z + (p.J() - 0.5) * 1.6 }; } return null;
}
export const outside = b => ({ x: b.ent.x + (wx(b.ent.cx) - b.ent.x) * 1.1, z: b.ent.z + (wz(b.ent.cz) - b.ent.z) * 1.1 }); // on the path by its entrance
const MAKE = {
  water(p) { const l = p.list.filter(b => b.type === 'flowers' && !p.jobs.some(j => j.b === b)); const b = l[p.J() * l.length | 0]; return b && { b, x: b.x, z: b.z, fix: 0 }; },
  photo(p) { const s = onPath(p); return s && { ...s, look: p.J() * 1e6 | 0, yaw: p.J() * 6.28 }; },
  hat(p) { const s = onPath(p); return s && { ...s, vx: 0, vz: 0, y: 0, gusts: 3 + (p.J() * 3 | 0), rest: 0, spin: 0, look: p.J() * 6 | 0 }; },
  crate(p) { const l = p.list.filter(b => b.it.cat === 'shop' && b.it.stock && b.ent); const b = l[p.J() * l.length | 0]; return b && { b, x: wx(GATE[0]) + (p.J() < 0.5 ? -4.5 : 4.5), z: wz(GATE[1]) - 5 }; },
  child(p) { const l = p.list.filter(b => b.q && b.ent && b.it.cat === 'ride'); const b = l[p.J() * l.length | 0]; if (!b) return null; const home = { ...outside(b), look: p.J() * 1e6 | 0 }, s = onPath(p, home.x, home.z, 34); return s && Math.hypot(s.x - home.x, s.z - home.z) > 10 && { ...s, home, b, name: NAMES[p.J() * NAMES.length | 0], look: p.J() * 1e6 | 0, yaw: 0 }; },
};
// Keeps a loose thing out from under rides and stalls, where nobody could reach it.
export function pushOut(p, j) { for (const b of p.list) { if (!b.q && b.type !== 'fountain') continue; const dx = j.x - b.x, dz = j.z - b.z, ox = b.w * 2 + 0.9 - Math.abs(dx), oz = b.d * 2 + 0.9 - Math.abs(dz); if (ox <= 0 || oz <= 0) continue; if (ox < oz) j.x += dx < 0 ? -ox : ox; else j.z += dz < 0 ? -oz : oz; } }
export function addJob(p, kind) {
  const j = MAKE[kind](p); if (!j) return null; Object.assign(j, { id: ++p.jobN, kind, t: 0, life: JOBS[kind].life }); if (kind === 'crate') pushOut(p, j); p.jobs.push(j);
  const seen = p.flags.seen = p.flags.seen || {}; if (!seen[kind]) { seen[kind] = 1; p.say(JOBS[kind].how, 'job'); } return j;
}
export function jobsTick(p, dt) {
  for (let i = p.jobs.length - 1; i >= 0; i--) {
    const j = p.jobs[i], busy = held(p, j); if (!busy) j.t += dt;
    if (j.t > j.life && !(j.fix > 0) || j.b && !p.things.has(j.b.id) || j.b && j.kind !== 'water' && !j.b.ent && !(j.on && j.b.lifted)) { p.jobs.splice(i, 1); continue; }
    if (j.kind === 'hat') { // drifts and tumbles between gusts
      j.x += j.vx * dt; j.z += j.vz * dt; const v = Math.hypot(j.vx, j.vz), k = Math.exp(-dt * 1.3); j.vx *= k; j.vz *= k; j.spin += v * dt * 0.7; j.y = Math.min(1.2, v * 0.13) * Math.abs(Math.sin(j.t * 7)); if (j.rest > 0) j.rest -= dt; if (v < 4) pushOut(p, j);
      if (Math.abs(j.x) > EX) { j.x = clamp(j.x, -EX, EX); j.vx *= -0.8; } if (j.z < ZMIN + 3 || j.z > ZMAX - 3) { j.z = clamp(j.z, ZMIN + 3, ZMAX - 3); j.vz *= -0.8; }
    }
  }
  p.jobT -= dt; if (p.jobT > 0) return; p.jobT = 14 + p.J() * 14; if (p.guests.length < 6 || p.jobs.length >= MOST) return;
  const kinds = Object.keys(JOBS).filter(k => k !== p.lastJob && p.jobs.filter(j => j.kind === k).length < (k === 'water' ? 2 : 1)); while (kinds.length) { const k = kinds.splice(p.J() * kinds.length | 0, 1)[0]; if (addJob(p, k)) { p.lastJob = k; return; } }
}
// The hat jumps away when someone gets close, until the wind gives up.
export function blow(p, j, x, z) {
  if (j.rest > 0 || j.gusts <= 0) return false; const dx = j.x - x, dz = j.z - z, d = Math.hypot(dx, dz) || 0.1; if (d > 4.5) return false; const a = Math.atan2(dx, dz) + (p.J() - 0.5) * 1.6; j.gusts--; j.rest = 1; j.vx = Math.sin(a) * 15; j.vz = Math.cos(a) * 15; return true;
}
