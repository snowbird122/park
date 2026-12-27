// Plays the park several ways at high speed to check that money feels fair: sensible parks grow, careless ones fail.
import { Park } from '../js/sim.js'; import { ITEMS, GW, GH, DAY } from '../js/data.js';
const place = (p, type) => { // nearest legal spot touching a path
  const s = []; for (const rot of [0, 1]) { const [w, d] = p.size(type, rot); for (let z = 1; z < GH - d; z++) for (let x = 1; x < GW - w; x++) s.push([Math.hypot(x + w / 2 - 18, (z + d / 2 - 26) * 1.2), x, z, rot, w, d]); } s.sort((a, b) => a[0] - b[0]);
  for (const [, x, z, rot, w, d] of s) { let t = false; for (let i = x; i < x + w; i++) if (p.grid[(z - 1) * GW + i] === -1 || p.grid[(z + d) * GW + i] === -1) t = true; for (let j = z; j < z + d; j++) if (p.grid[j * GW + x - 1] === -1 || p.grid[j * GW + x + w] === -1) t = true; if (t && p.check(type, x, z, rot).ok) return p.build(type, x, z, rot).b; } return null;
};
const road = (p, n = 1) => { for (const [x0, z0, x1, z1] of [[18, 23, 18, 12], [6, 17, 30, 17], [8, 24, 28, 24], [6, 10, 30, 10]].slice(0, n + 1)) { const dx = Math.sign(x1 - x0), dz = Math.sign(z1 - z0); let x = x0, z = z0; for (;;) { if (p.cash > 300) p.build('path', x, z); if (x === x1 && z === z1) break; x += dx; z += dz; } } };
const coaster = p => { const b = place(p, 'coaster'); if (!b) return; for (const [n, x, y] of [[4, 0, 0], [34, 0, 1], [16, .6, 0], [34, 0, -1], [26, 0, .7], [22, .5, -1], [16, 0, .6], [16, .4, -1]]) for (let i = 0; i < n; i++) if (p.draw(b, 'F', x, y)) break; const w = p.finish(b); if (w) p.sell(b); return b; };
const run = (name, seed, mins, start, each) => {
  const p = new Park(seed), mark = []; start(p); let end = 0;
  for (let t = 0; t < mins * 60 && !p.closed; t += 0.1) { p.update(0.1); p.events.length = 0; if (Math.abs(t % 5) < 0.1 && each) each(p, t); if (t % 120 < 0.1) { mark.push(`${Math.round(p.cash)}/${p.guests.length}/${Math.round(p.rating)}`); if (process.env.WHY && Math.round(t) % 360 === 0) { const G = p.guests, c = {}, th = {}; for (const g of G) { const k = g.leaving ? 'leaving' : g.state === 'walk' ? (g.dest ? 'walking to ' + (p.things.get(g.dest) || {}).type : 'wander') : g.state; c[k] = (c[k] || 0) + 1; th[g.thought] = (th[g.thought] || 0) + 1; } const av = k => (G.reduce((s, g) => s + g[k], 0) / G.length).toFixed(0); console.log(Math.round(t / 60), JSON.stringify(c), 'cash', av('cash'), 'energy', av('energy'), 'happy', av('happy'), 'sick', av('sick'), JSON.stringify(Object.entries(th).sort((a, b) => b[1] - a[1]).slice(0, 6)), p.list.filter(b => b.q).map(b => `${b.type}:${b.q.length}+${b.riders.length}/${b.served}/${b.broken ? 'BROKEN' : b.state}`).join(' ')); } } end = t; }
  const L = p.past[p.past.length - 1] || p.today; console.log(`\n${name} (seed ${seed}): ${p.closed ? 'CLOSED at ' + (end / 60).toFixed(1) + ' min' : 'open'}; loan ${p.loan}, goals ${Object.keys(p.goals).length}, staff ${p.staff.length}, rides ${p.list.filter(b => b.it.cat === 'ride').length}\n  cash/guests/rating every 2 min: ${mark.join('  ')}\n  last full day: ${Object.entries(L).map(([k, v]) => k + ' ' + Math.round(v)).join(', ')}`); return p;
};
const PLAN = ['slide', 'drinks', 'toilets', 'carousel', 'burgers', 'teacups', 'icecream', 'swings', 'COASTER', 'drinks', 'balloons', 'wheel', 'ship', 'toilets', 'burgers', 'drop', 'COASTER', 'icecream', 'drinks', 'toilets', 'carousel', 'burgers'];
const good = keep => { let k = 0; return p => { const type = PLAN[k]; if (p.day > 2 && p.staff.filter(s => s.job === 'cleaner').length < 1 + p.guests.length / 130) p.hire('cleaner'); if (p.list.filter(b => b.it.cat === 'ride').length > 3 * (1 + p.staff.filter(s => s.job === 'mechanic').length) - 1) p.hire('mechanic'); if (!type) { if (p.cash > keep + 1500) p.repay(); return; } const c = type === 'COASTER' ? 6500 : ITEMS[type].cost; if (p.cash > keep + c) { type === 'COASTER' ? coaster(p) : place(p, type); for (let i = 0; i < 3; i++) place(p, ['flowers', 'tree', 'bench', 'bin'][(k + i) % 4]); k++; } }; };
const T = {
  sensible: s => run('Sensible', s, 40, p => road(p, 2), good(1500)),
  bold: s => run('Spends everything it has', s, 30, p => road(p, 3), good(150)),
  small: s => run('One carousel and nothing else', s, 40, p => { place(p, 'carousel'); }),
  coasterFirst: s => run('Coaster first', s, 30, p => { road(p, 1); coaster(p); place(p, 'drinks'); place(p, 'toilets'); }, good(1000)),
  greedy: s => run('Greedy prices', s, 30, p => { road(p, 1); p.entry = 25; for (const t of ['carousel', 'slide', 'teacups', 'drinks', 'swings']) { const b = place(p, t); b.price = b.it.price * 3; } }),
  splurge: s => run('Buys big rides at once, no food', s, 30, p => { road(p, 1); for (const t of ['wheel', 'drop', 'ship', 'slide']) place(p, t); }),
};
const t0 = performance.now(), only = process.argv[2], R = {}; for (const k in T) if (!only || only === k) R[k] = T[k](1);
if (!only) R.sensible2 = T.sensible(2);
let bad = 0; const ok = (n, c) => { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) bad++; }; console.log('');
if (!only) { ok('sensible parks survive and grow', !R.sensible.closed && !R.sensible2.closed && R.sensible.guests.length > 150); ok('sensible parks start paying back', R.sensible.loan < 15000 || R.sensible.cash > 9000); ok('coaster first is possible', !R.coasterFirst.closed); ok('a neglected park goes broke or stays tiny', R.small.closed || R.small.cash < 14000); ok('greedy prices lose out', R.greedy.closed || R.greedy.cash < R.sensible.cash); }
console.log(`${((performance.now() - t0) / 1000).toFixed(1)} s`); console.log(bad ? `${bad} FAILED` : 'ALL PASSED'); process.exit(bad ? 1 : 0);
