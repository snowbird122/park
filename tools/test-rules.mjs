// Fast checks of the game rules, with no screen: track drawing, building, saving, money.
import { Park, rng } from '../js/sim.js'; import { ITEMS, GATE, GW, GH } from '../js/data.js'; import { connect, Track, extend, loop, flip, LOW } from '../js/track.js';
let bad = 0; const ok = (n, c, i = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n, i); if (!c) bad++; };
const rich = s => { const p = new Park(s); p.cash = 1e6; return p; };
// Random coasters: draw at random, close, check shape
{
  let closed = 0, tried = 0, worst = 0, kink = 0, lowest = 9, ms = 0, over = 0, stuck = 0; const R = rng(5), S = [];
  for (let n = 0; n < 60; n++) {
    const p = rich(n + 1), rot = n % 4, r = p.build('coaster', 14, 14, rot); if (!r.ok) { ok('station placed', false, r.msg); continue; } const b = r.b; let sx = 0, sy = 1, left = 0;
    for (let i = 0; i < 60 + R() * 260; i++) { if (left-- <= 0) { left = 10 + R() * 22; sx = R() < 0.45 ? 0 : R() * 2 - 1; sy = R() < 0.35 ? 0 : R() < 0.5 ? 1 : -1; } const w = p.draw(b, 'F', sx, sy); if (w) { for (let k = 0; k < 12; k++) p.undraw(b, 'F'); sx = R() < 0.5 ? 1 : -1; left = 18; stuck++; } }
    if (n % 3 === 0) for (let i = 0; i < 40; i++) if (p.draw(b, 'B', R() - 0.5, R() - 0.3)) break;
    p.drawLoop(b); tried++; let t0 = performance.now(), why = p.finish(b); for (let k = 0; why && k < 6; k++) { for (let j = 0; j < 20; j++) p.undraw(b, 'F'); why = p.finish(b); } ms = Math.max(ms, performance.now() - t0); if (why) { over++; continue; } closed++;
    const T = b.track, a = { pos: {}, tan: {}, up: {}, right: {} }, c = { pos: {}, tan: {}, up: {}, right: {} };
    for (let s = 0; s < T.length; s += 0.5) { T.frame(s, a); T.frame(s + 0.5, c); const d = Math.hypot(a.pos.x - c.pos.x, a.pos.y - c.pos.y, a.pos.z - c.pos.z); worst = Math.max(worst, Math.abs(d - 0.5)); kink = Math.max(kink, Math.acos(Math.min(1, a.tan.x * c.tan.x + a.tan.y * c.tan.y + a.tan.z * c.tan.z))); lowest = Math.min(lowest, a.pos.y); const e = a.up.x * a.tan.x + a.up.y * a.tan.y + a.up.z * a.tan.z; if (Math.abs(e) > 1e-6 || Number.isNaN(e)) ok('frames square', false, e); }
    S.push(b.stats);
  }
  ok('random coasters close', closed / tried > 0.85, `${closed}/${tried}, slowest search ${ms.toFixed(0)} ms, bumped ${stuck}`); ok('no gaps in track', worst < 0.2, worst.toFixed(3)); ok('no sharp kinks', kink < 0.2, kink.toFixed(3) + ' rad'); ok('never underground', lowest > 1.3, lowest.toFixed(2));
  const col = k => S.map(s => s[k]).sort((a, b) => a - b), q = k => { const c = col(k); return `${k} ${c[0].toFixed(1)}..${c[c.length >> 1].toFixed(1)}..${c[c.length - 1].toFixed(1)}`; }; console.log('    ', ['fun', 'thrill', 'sick', 'top', 'big', 'drops', 'lap', 'loops'].map(q).join(' | '));
}
{ // loops, trains going round, riders getting off
  const p = rich(3), b = p.build('coaster', 5, 3, 0).b; for (let z = 23; z >= 5; z--) p.build('path', 14, z); for (let x = 13; x >= 9; x--) p.build('path', x, 5); const go = (n, x, y) => { for (let i = 0; i < n; i++) { const w = p.draw(b, 'F', x, y); if (w) return ok('sample coaster draws', false, w + ' at ' + b.F.length); } };
  ok('slow train refuses a loop', /fast enough/.test(p.drawLoop(b))); go(4, 0, 0); go(40, 0, 1); go(20, 0, 0); go(45, 0, -1); go(12, 0, 0); const w = p.drawLoop(b); ok('loop goes in after a drop', !w, w); const n = b.F.length; p.undraw(b, 'F'); ok('undo removes the whole loop', b.F.length < n - 40); p.drawLoop(b); const f = p.finish(b); ok('coaster with loop closes', !f, f); ok('one loop counted', b.stats && b.stats.loops === 1, JSON.stringify(b.stats));
  const save = JSON.stringify(p.save()), p2 = Park.load(JSON.parse(save)), b2 = p2.list.find(q => q.type === 'coaster'); ok('coaster survives saving', Math.abs(b2.track.length - b.track.length) < 1 && b2.name === b.name && b2.stats.loops === 1, `${(save.length / 1024).toFixed(1)} KB`);
  let laps = 0, was = 'load'; for (let i = 0; i < 6000; i++) { p.update(0.05); if (was === 'run' && b.state === 'load') laps++; was = b.state; } ok('train runs and guests ride', laps >= 2 && b.served > 3, `${laps} laps, ${b.served} riders, ${p.guests.length} guests`);
  p.reopenTrack(b); ok('track can be reopened and closed', !b.open && !p.finish(b) && b.open); p.sell(b); ok('selling frees the ground', p.low.every(v => v === 99) && !p.grid.includes(b.id));
}
{ // building rules and hammering random actions
  const p = new Park(9); ok('cannot build on path', !p.check('tree', ...GATE).ok); ok('cannot build outside', !p.check('wheel', GW - 2, 3).ok); p.cash = 5; ok('cannot overspend', !p.build('carousel', 3, 3).ok); p.cash = 90000; ok('entrance path stays', p.clear(...GATE) === null);
  const R = rng(1), T = Object.keys(ITEMS); let err = ''; try { for (let i = 0; i < 2500; i++) { const x = R() * GW | 0, z = R() * GH | 0, r = R(); if (r < 0.35) p.build('path', x, z); else if (r < 0.7) p.build(T[R() * T.length | 0], x, z, R() * 4 | 0); else if (r < 0.85) p.clear(x, z); else if (r < 0.9) { const c = p.list.find(b => b.type === 'coaster' && !b.open); if (c) { for (let k = 0; k < 40; k++) p.draw(c, 'F', R() - 0.5, R()); p.finish(c); } } else for (let k = 0; k < 10; k++) p.update(0.1); if (i % 500 === 499) { const q = Park.load(JSON.parse(JSON.stringify(p.save()))); if (q.list.length !== p.list.length) err = 'lost things in save'; } p.cash = Math.max(p.cash, 20000); if (!Number.isFinite(p.cash + p.rating + p.happy)) { err = 'bad number'; break; } } } catch (e) { err = e.stack; } ok('2,500 random actions', !err, err);
  const seen = new Set(); let dup = 0; for (const b of p.list) if (b.q) for (const g of b.q.concat(b.riders)) { if (seen.has(g)) dup++; seen.add(g); } ok('no guest in two places', !dup); ok('riders all belong to a ride', p.guests.filter(g => g.state === 'ride' || g.state === 'queue').every(g => seen.has(g)));
}
console.log(bad ? `${bad} FAILED` : 'ALL PASSED'); process.exit(bad ? 1 : 0);
