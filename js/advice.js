// The helper: looks at the park and suggests the one most useful next step. No drawing code here.
import { ITEMS, SHAPES, LOAN_MAX, LOAN_STEP, INTEREST, TOP } from './data.js';
import { money } from './sim.js';
const KEEP = 1500; // cash worth keeping in hand
// About the best ticket price: a fuller park can ask more.
export function bestEntry(p) { return Math.round(Math.max(3, Math.min(30, p.appeal() * 0.34))); }
export function bestPrice(p, b) { return Math.max(1, Math.round(p.worth(b) * 0.95)); }
const NEED = [['thirst', 'drinks', 'thirsty', 'a Drinks stall'], ['loo', 'toilets', 'looking for a restroom', 'Restrooms'], ['hunger', 'burgers', 'hungry', 'a Burgers stall']];
export function advice(p) {
  const L = p.list, rides = L.filter(b => b.it.cat === 'ride'), open = rides.filter(b => b.open && b.ent), n = p.guests.length, cash = p.cash, tip = (id, text) => ({ id, text });
  const jobs = p.jobs.length ? 'Do the little jobs around the park for tips' : 'Sweep up trash and fix rides for tips';
  if (cash < 0) return tip('broke', p.loan < LOAN_MAX && !p.easy ? 'Out of cash! Borrow a little in the Park book, under Money' : 'Out of cash! Do little jobs for tips, or sell a ride that loses money');
  if (!rides.length) return tip('first', 'Build a ride next to the path. The Spiral Slide is a good first one');
  const lost = rides.find(b => b.open && !b.ent); if (lost) return tip('path', `Guests cannot reach the ${lost.name}. Lay a path from it to the main path`);
  const broken = rides.find(b => b.broken); if (broken) return tip('broken', `The ${broken.name} is broken. Stand by it and hold A to fix it`);
  if (!open.length) return tip('finish', 'Your coaster is not finished. Stand by its station and press A');
  // Food, drinks and restrooms: none at all, or too far from a ride.
  const far = type => { let best = open[0], bd = -1; for (const r of open) { let d = 1e9; for (const s of L) if (s.type === type && s.ent) d = Math.min(d, Math.hypot(s.x - r.x, s.z - r.z)); if (d > bd) { bd = d; best = r; } } return best.name; };
  for (const [need, type, word, what] of NEED) { if (p.has(type)) continue; const c = ITEMS[type].cost; if (cash >= c) return tip('none-' + type, `Guests are ${word}. Build ${what} near the ${far(type)} (${money(c)})`); }
  for (const [need, type, word, what] of NEED) { const k = p.guests.filter(g => g[need] > 78).length; if (n >= 20 && k > n * 0.16 && cash >= ITEMS[type].cost + 400) return tip('more-' + type, `${k} guests are ${word}. Build ${type === 'toilets' ? 'more Restrooms' : what.replace('a ', 'another ')} near the ${far(type)}`); }
  // Prices
  const best = bestEntry(p); if (p.entry > best + 3) return tip('entry', `A ${money(p.entry)} ticket keeps guests away. Try ${money(best)} in the Park book, under Money`);
  const dear = open.find(b => b.price > p.worth(b) * 1.06 && b.price > bestPrice(p, b)); if (dear) return tip('dear', `The ${dear.name} costs too much for guests. Stand by it, press A and try ${money(bestPrice(p, dear))}`);
  const cheap = open.find(b => b.price < p.worth(b) * 0.72 && b.price < bestPrice(p, b) - 1); if (cheap) return tip('cheap', `Guests would pay more for the ${cheap.name}. Stand by it, press A and try ${money(bestPrice(p, cheap))}`);
  if (p.entry < best - 5) return tip('ticket', `Your park is worth more! Try a ${money(best)} ticket in the Park book, under Money`);
  if (p.litter.length > 14 + n * 0.12) return tip('trash', p.staff.some(s => s.job === 'cleaner') || cash < 600 ? 'The paths are dirty. Walk over trash to sweep it up for tips' : 'The paths are dirty. Sweep up, add Trash Cans near food, or hire a Cleaner');
  // Growing
  const own = new Set(L.map(b => b.type)), next = Object.values(ITEMS).filter(t => t.cat === 'ride' && !own.has(t.id) && p.can(t.id)).map(t => ({ name: t.id === 'coaster' ? SHAPES.little.name : t.name, cost: t.cost + (t.id === 'coaster' ? SHAPES.little.cost : 0), id: t.id })).sort((a, b) => a.cost - b.cost), can = next.filter(t => cash >= t.cost + KEEP).pop(), e = p.earning();
  const pretty = L.filter(b => !b.wild && b.it.pretty).length; if (pretty < 8 + open.length * 2 && cash > 700) return tip('pretty', 'Plant flowers and trees along the paths and by the rides. Guests stay happier and pay more');
  if (can) return tip('next-' + can.id, `You can afford the ${can.name} (${money(can.cost)}). A new kind of ride brings more guests`);
  const loser = rides.find(b => b.yest && b.age > 4 && b.yest.in - b.yest.out < -25); if (loser && e !== null && e < 0) return tip('loser', `The ${loser.name} lost ${money(loser.yest.out - loser.yest.in)} yesterday. Make it prettier around it, or sell it`);
  if (p.loan > 0 && !p.easy && cash > KEEP + 2 * LOAN_STEP) return tip('loan', `Pay back some of the loan. Each ${money(LOAN_STEP)} saves you ${money(LOAN_STEP * INTEREST)} every day`);
  const up = L.filter(b => b.q && b.open && b.ent && b.lv < TOP).map(b => ({ b, c: p.upgradeCost(b) })).filter(u => cash >= u.c + KEEP).sort((a, b) => a.b.lv - b.b.lv || b.b.served - a.b.served)[0];
  if (up && (e === null || e > 0)) return tip('up', `Upgrade the ${up.b.name} for ${money(up.c)}. Stand by it and press A. Guests like it more and pay more`);
  if (next.length) { const t = next[0]; return tip('save', `${jobs}. Save ${money(t.cost + KEEP)} to build the ${t.name} safely`); }
  if (cash > 6000) return tip('big', 'You are doing great! Try another coaster, or draw your own');
  return null;
}
