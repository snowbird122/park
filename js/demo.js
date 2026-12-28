// A ready-made busy park: the backdrop for the title screen and the same scene every time for the speed test.
import { Park } from './sim.js';
import { GW, GH, OX, OZ } from './data.js';

export function place(p, type, fx = 18 + OX, fz = 26 + OZ) { // nearest legal spot touching a path
  const s = []; for (const rot of [0, 1]) { const [w, d] = p.size(type, rot); for (let z = 1; z < GH - d; z++) for (let x = 1; x < GW - w; x++) s.push([Math.hypot(x + w / 2 - fx, (z + d / 2 - fz) * 1.2) + rot * 0.6, x, z, rot]); }
  s.sort((a, b) => a[0] - b[0]); for (const [, x, z, rot] of s) if (p.touches(type, x, z, rot) && p.check(type, x, z, rot).ok) return p.build(type, x, z, rot).b; return null;
}
export function road(p, x0, z0, x1, z1) { const dx = Math.sign(x1 - x0), dz = Math.sign(z1 - z0); let x = x0, z = z0; for (;;) { p.build('path', x, z); if (x === x1 && z === z1) break; x += dx; z += dz; } }
const SHAPES = [
  [[4, 0, 0], [40, 0, 1], [18, 1, 0], [34, 0, -1], [26, 0, .8], [22, .7, -1], [16, 0, .6], [16, .6, -1]],
  [[4, 0, 0], [16, 1, .4], [36, 0, 1], [16, -1, 0], [34, 0, -1], ['loop'], [20, -.8, .5], [16, 0, -1]],
  [[3, 0, 0], [16, -1, .3], [40, 0, 1], [18, -1, 0], [34, 0, -1], ['loop'], [20, -.8, .4]], [[4, 0, 0], [30, 0, 1], [16, -.8, 0], [28, 0, -1], [20, -.5, .5]],
];
export function coaster(p, fx = 18 + OX, fz = 9 + OZ) {
  const b = place(p, 'coaster', fx, fz); if (!b) return null;
  for (const S of SHAPES) { for (const [n, x, y] of S) { if (n === 'loop') { for (let i = 0; i < 10; i++) if (Math.abs(p.head(b, 'F').p) > 0.2) p.draw(b, 'F', 0, 0); p.drawLoop(b); continue; } for (let i = 0; i < n; i++) if (p.draw(b, 'F', x, y)) break; } if (!p.finish(b, true)) return b; while (p.undraw(b, 'F')); }
  p.sell(b); return null;
}
export function demoPark(guests = 260) {
  const p = new Park(5); p.cash = 1e6; const way = (a, b, c, d) => road(p, a + OX, b + OZ, c + OX, d + OZ); way(18, 23, 18, 11); way(7, 17, 30, 17); way(8, 24, 28, 24); way(7, 11, 30, 11); way(7, 11, 7, 17); way(30, 11, 30, 17);
  for (const [t, x, z] of [['carousel', 15, 21], ['fountain', 20, 26], ['wheel', 23, 21], ['burgers', 16, 25], ['drinks', 21, 23], ['icecream', 15, 25], ['toilets', 12, 25], ['balloons', 20, 18]]) place(p, t, x + OX, z + OZ);
  coaster(p, 14 + OX, 9 + OZ); coaster(p, 26 + OX, 13 + OZ); for (const [t, x, z] of [['ship', 10, 20], ['drop', 27, 22], ['swings', 24, 14], ['teacups', 12, 15], ['slide', 9, 22]]) place(p, t, x + OX, z + OZ);
  for (let i = 0; i < 90; i++) place(p, ['flowers', 'blossom', 'bench', 'lamp', 'hedge', 'tree', 'bin', 'flowers', 'gnome'][i % 9], 6 + OX + (i * 7) % 25, 10 + OZ + (i * 5) % 18);
  p.cash = 12345; p.rating = 78; p.staff = []; for (const j of ['cleaner', 'cleaner', 'mechanic']) p.hire(j);
  crowd(p, guests); p.events.length = 0; return p;
}
export function crowd(p, n) { const f = p.field(null), c = []; f.forEach((v, i) => { if (v >= 0) c.push(i); }); p.guests.length = Math.min(p.guests.length, n); while (p.guests.length < n) { const g = p.spawn(c[p.R() * c.length | 0]); g.energy = 100; g.happy = 70 + p.R() * 25; if (p.R() < 0.2) g.gift = 1 + (p.R() * 5 | 0); } }
