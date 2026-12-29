// Menus and on-screen text. Each player's menu opens on their own side of the screen.
import { ITEMS, SHAPES, TABS, STAFF, GOALS, PAINT, FIRST, NAME_LEN, LOAN_MAX, LOAN_STEP, DAY, hour, FREE_DAYS, TOP } from './data.js';
import { advice } from './advice.js';
import { profit, money } from './sim.js';
import { drawIcon, ICONS } from './view.js';
import { LOOKS, LOOK_NAMES, canPaint } from './models.js';
import { CODE_ABC, CODE_LEN, store } from './save.js';
import { key } from './play.js';
import { STICKERS, PAGE, PAGE_PAY } from './asks.js';

const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hex = c => '#' + c.toString(16).padStart(6, '0');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MOVE = '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/></svg>';
const face = u => `<div class="me">${u ? `<img src="${u}">` : ''}</div>`;
export const pics = {}; // little pictures: icons drawn here, items rendered in 3D by main.js
for (const n of ICONS) { const c = document.createElement('canvas'); c.width = c.height = 96; drawIcon(c.getContext('2d'), n, 0, 0, 96); pics[n] = c.toDataURL(); }
const icon = n => pics[n] ? `<img class="ic" src="${pics[n]}">` : '';
const stars = v => { let h = ''; for (let i = 0; i < 5; i++) h += `<s style="--f:${clamp(v / 20 - i, 0, 1) * 100}%">★</s>`; return `<span class="stars">${h}</span>`; };
const grade = n => `<span class="stars">${'★'.repeat(n + 1)}<i>${'★'.repeat(TOP - n)}</i></span>`; // how upgraded a ride or stall is
const meter = (v, c) => `<span class="meter"><u style="width:${clamp(v, 0, 10) * 10}%;background:${c}"></u></span>`;
const pick = (v, lo, hi) => `<span class="pick"><em class="${lo ? 'off' : ''}">◀</em>${v}<em class="${hi ? 'off' : ''}">▶</em></span>`;
const plus = v => `<span class="${v < -0.5 ? 'neg' : 'pos'}">${money(v)}</span>`;
const ordinal = ['Terrible', 'Poor', 'Just okay', 'Good', 'Great', 'Amazing'];
const word = v => ordinal[clamp(Math.floor(v / 1.7), 0, 5)];

export class UI {
  constructor(G) { this.G = G; this.el = [$('p0'), $('p1')]; this.was = {}; this.toasts = []; this.mid = null; this.t = 0; }
  set(id, h) { if (this.was[id] === h) return false; this.was[id] = h; $(id).innerHTML = h; return true; }

  // ---------- Opening and closing ----------
  open(pl, kind, b) { const tab = this.lastTab || (this.lastTab = {}); pl.panel = { kind, b, sel: 0, tab: tab[pl.n + kind] || 0, sels: {} }; if (kind === 'build') pl.panel.sel = tab[pl.n + 'sel'] || 0; pl.near = null; this.G.sound.play('ok'); }
  close(pl) { if (pl === this.mid) this.mid = null; else pl.panel = null; this.G.sound.play('back'); }
  // One list or grid of choices. Works for a player's own menu and for the big middle menu.
  input(who, d) {
    const P = who.panel, G = this.G; if (P.b && !G.p.things.has(P.b.id)) { who.panel = null; return; } const V = this.make(who), n = V.items.length, cols = V.cols || 1;
    if (d.hit.B || d.hit.X && P.kind === 'build' || d.hit.Y && P.kind === 'book') { if (V.back) { V.back(); G.sound.play('back'); } else if (V.stay) G.sound.play('no'); else this.close(who); return; }
    if (d.hit.Y && V.done) { V.done(); G.sound.play('ok'); return; }
    if (V.tabs && (d.hit.LB || d.hit.RB || d.hit.LT || d.hit.RT)) { P.sels[P.tab] = P.sel; P.tab = (P.tab + (d.hit.RB || d.hit.RT ? 1 : V.tabs.length - 1)) % V.tabs.length; P.sel = P.sels[P.tab] || 0; P.sure = null; this.lastTab[who.n + P.kind] = P.tab; G.sound.play('move'); return; }
    if (!n) return; P.sel = clamp(P.sel, 0, n - 1); const it = V.items[P.sel];
    if (d.nav.y) { let s = P.sel + d.nav.y * cols; if (cols > 1 && s >= n && Math.floor(P.sel / cols) < Math.floor((n - 1) / cols)) s = n - 1; if (s >= 0 && s < n) { P.sel = s; P.sure = null; G.sound.play('move'); } else if (cols === 1) { P.sel = (s + n) % n; P.sure = null; G.sound.play('move'); } }
    if (d.nav.x) { if (cols > 1) { const s = P.sel + d.nav.x; if (s >= 0 && s < n) { P.sel = s; G.sound.play('move'); } } else if (it.go) { if (it.go(d.nav.x) === false) G.sound.play('no'); else G.sound.play('move'); } }
    if (d.hit.A) { if (it.sure && P.sure !== P.sel) { P.sure = P.sel; G.sound.play('move'); return; } P.sure = null; if (it.act) { const r = it.act(); if (r === false) G.sound.play('no'); else G.sound.play('ok'); } else if (it.go) { if (it.go(1) === false) G.sound.play('no'); else G.sound.play('move'); } }
  }
  make(who) { return this[who.panel.kind](who, who.panel); }

  // ---------- The build menu ----------
  build(pl, P) {
    const G = this.G, p = G.p, cat = TABS[P.tab][0], seen = p.flags.open || {}, ids = Object.keys(ITEMS).filter(k => ITEMS[k].cat === cat && p.can(k)); if (cat === 'path') ids.push('clear'); if (cat === 'nature') ids.unshift('move'); else if (cat === 'ride' || cat === 'shop') ids.push('move');
    if (cat === 'ride') ids.splice(ids.indexOf('coaster'), 1, ...Object.keys(SHAPES), 'draw'); // every coaster size is its own choice
    const st = ITEMS.coaster, coaster = k => k === 'draw' ? { cat: 'coaster', name: 'Draw a coaster', cost: st.cost, tip: 'Place the station, then draw the track yourself. The track costs extra as you go.' } : SHAPES[k] && { cat: 'coaster', name: SHAPES[k].name, cost: st.cost + SHAPES[k].cost, about: 'About ', tip: SHAPES[k].tip + ' Place the station and the track builds itself.' };
    const items = ids.map(k => { const it = coaster(k) || ITEMS[k] || (k === 'move' ? { name: 'Move', cost: 0, tip: 'Pick something up and put it somewhere else, for free. Coasters stay where they are.' } : null) || { name: 'Remove', cost: 0, tip: 'Take away paths, trees and small things. New rides and trees give all your money back for a few seconds. Paths give half.' }; return { html: `<div class="pic">${pics[it.cat === 'coaster' ? 'coaster' : k] ? `<img src="${pics[it.cat === 'coaster' ? 'coaster' : k]}">` : k === 'move' ? MOVE : '×'}${seen[k] === 1 ? '<i class="new">New!</i>' : ''}</div><b>${it.name}</b><span class="${p.cash < it.cost ? 'neg' : ''}">${it.cost ? (it.about || '') + money(it.cost) : 'Free'}</span>`, it, k, act: () => { if (p.cash < it.cost) { pl.fail(`You need ${money(it.cost)}`, true); return false; } this.lastTab[pl.n + 'sel'] = P.sel; pl.startPlace(it.cat === 'coaster' ? 'coaster' : k, it.cat === 'coaster' ? k : ''); } }; });
    const s = items[clamp(P.sel, 0, items.length - 1)].it; let foot = `<p>${s.tip}</p>`; if (s.cat === 'ride') foot += `<p class="row">Fun ${meter(s.fun, '#3fae5a')} Thrill ${meter(s.thrill, '#ff8a1f')} Costs ${money(s.upkeep)} a day</p>`; else if (s.cat === 'shop') foot += `<p class="row">Sells for ${s.price ? money(s.price) : 'free'}. Costs ${money(s.upkeep)} a day</p>`;
    const K = items[clamp(P.sel, 0, items.length - 1)].k; if (P.lastK && P.lastK !== K && seen[P.lastK] === 1) seen[P.lastK] = 2; P.lastK = K; // no longer new once it has been looked at
    const nx = [p.nextStar(cat), cat === 'nature' && p.nextStick()].filter(Boolean).map(t => `${t.name} at ${t.star ? t.star + ' stars' : t.stick + ' stickers'}`); if (nx.length) foot += `<p class="soon">Next surprise: ${nx.join(', ')}</p>`;
    const c = items[clamp(P.sel, 0, items.length - 1)].it.cost, left = p.cash - c; if (c >= 1000 && left >= 0 && left < 1500) foot += `<p class="neg">Wait before you buy this. It would leave you with only ${money(left)}.</p>`;
    return { title: 'Build', tabs: TABS.map(t => t[1]), cols: items.length > 12 ? 5 : 4, items, foot, hint: key('A', 'Choose') + key('LB', '') + key('RB', 'Pages') + key('B', 'Close') };
  }

  // ---------- One ride or stall ----------
  thing(pl, P) {
    const G = this.G, p = G.p, b = P.b, ride = b.it.cat === 'ride', items = [], worth = p.worth(b), r = b.price / worth, o = pl.mate, risk = o && o.on && o.ride === b ? `Player ${o.n + 1} is riding! Press A again` : 'Sure? Press A again';
    if (ride && b.open) items.push({ l: '<b>Ride it!</b>', v: icon('heart'), act: () => pl.go(b) });
    items.push({ l: ride ? 'Ticket price' : b.type === 'toilets' ? 'Price to go' : 'Price', v: pick(b.price ? money(b.price) : 'Free', b.price <= 0, b.price >= 30), go: d => { const v = clamp(b.price + d, 0, 30); if (v === b.price) return false; b.price = v; } });
    if (ride) { const c = p.renewCost(b); items.push({ l: 'Make it like new', v: b.age < 3 ? 'No need yet' : money(c), dim: b.age < 3 || p.cash < c, act: () => { if (b.age < 3) return false; if (!p.renew(b)) { pl.fail(`You need ${money(c)}`, true); return false; } G.view.confetti(b.x, 4, b.z, 40); } }); }
    const up = b.lv < TOP && p.upgradeCost(b), can = up && (b.type !== 'coaster' || b.open), U = up ? { l: `<b>Upgrade to ${grade(b.lv + 1)}</b>`, v: can ? `<span class="${p.cash < up ? 'neg' : ''}">${money(up)}</span>` : 'Finish the track first', dim: !can || p.cash < up, sure: can && p.cash >= up, act: () => { const why = p.upgrade(b); if (why) { pl.fail(why, true); return false; } pl.err = ''; pl.errT = 0; G.view.confetti(b.x, 4, b.z, 60); G.sound.play('goal'); } } : { l: `${grade(TOP)} Fully upgraded`, v: '', act: () => false }; items.push(U);
    const nameIt = go => items.push({ l: 'Name', name: 1, v: `<span class="pick"><em>◀</em>${esc(b.name)}<em>▶</em></span>`, go, act: () => { pl.panel = { kind: 'rename', b, sel: 0, tab: 0, sels: {}, text: b.name === b.it.name ? '' : b.name, from: P }; } });
    if (canPaint(b.type)) { const n = PAINT.length + 1, c = b.paint | 0, sw = c && PAINT[c - 1]; items.push({ l: 'Colors', v: `<span class="pick"><em>◀</em>${sw ? sw.map(h => `<span class="sw" style="background:${hex(h)}"></span>`).join('') : 'Original'}<em>▶</em></span>`, go: d => { b.paint = (c + d + n) % n; p.thingV++; } }); const base = b.it.cat === 'ride' ? b.it.name.split(' ').pop() : b.it.name, l = [b.it.name, ...FIRST.map(f => f + ' ' + base)]; if (!l.includes(b.name)) l.push(b.name); nameIt(d => { b.name = l[(l.indexOf(b.name) + d + l.length) % l.length]; }); }
    if (b.type === 'coaster') { items.push({ l: 'Colors', v: `<span class="pick"><em>◀</em><span class="sw" style="background:${hex(PAINT[b.paint][0])}"></span><span class="sw" style="background:${hex(PAINT[b.paint][1])}"></span><em>▶</em></span>`, go: d => { b.paint = (b.paint + d + PAINT.length) % PAINT.length; p.trackV++; } }); nameIt(() => { b.name = p.coasterName(); }); items.push({ l: b.open ? 'Change the track' : 'Keep building', v: b.open ? 'Closes it for now' : '', sure: b.open && risk, act: () => { const o = pl.mate; if (o && o.ride === b) { o.off(); o.mode = 'walk'; } if (b.open) pl.startDraw(b); else pl.begin(b); } }); }
    if (b.type !== 'coaster') items.push({ l: 'Move it', v: '<small>Free</small>', act: () => { const o = pl.mate; if (b.players || o && (o.ride === b || o.held === b)) { pl.fail(`Player ${o ? o.n + 1 : 1} is using it`, true); return false; } pl.startPlace('move'); pl.grab(b); } });
    items.push({ l: 'Sell it', v: `Get ${money(p.refund(b))}`, sure: risk, act: () => { const o = pl.mate; if (o && o.ride === b) { o.off(); o.mode = 'walk'; } G.view.dust(b.x, b.z, b.w, b.d); p.sell(b); pl.panel = null; } });
    let foot = ''; if ((items[P.sel] || {}).name) foot += `<p>${key('A', 'Type your own name')}</p>`; else if (canPaint(b.type) && (items[P.sel] || {}).l === 'Colors') return { title: esc(b.name), sub: grade(b.lv), items, foot: face(G.colors(b)), hint: key('A', 'Choose') + key('S', 'Move, change') + key('B', 'Close') }; else if (ride && b.open) foot += `<p class="row">Fun ${meter(p.fun(b), '#3fae5a')} Thrill ${meter(p.thrill(b), '#ff8a1f')}</p><p>${this.dare(p.thrill(b))}</p>`;
    if (b.track) { const s = b.stats; foot += `<p>${Math.round(s.top * 2.24)} mph, ${s.drops} drop${s.drops === 1 ? '' : 's'}, ${s.loops} loop${s.loops === 1 ? '' : 's'}, ${Math.round(b.track.length * 3.28)} ft long</p>`; }
    foot += `<p>${b.price === 0 ? 'Free! Guests love that.' : r < 0.6 ? 'A bargain. You could charge more.' : r < 0.95 ? 'Guests think this is a fair price.' : r < 1.1 ? 'A bit pricey.' : 'Too expensive for most guests.'} ${b.ent ? `${b.q.length} waiting.` : '<span class="neg">No path to it!</span>'}</p>`;
    foot += `<table><tr><td></td><th>Earned</th><th>Cost</th><th>Profit</th></tr>${[['Today', b.today], ['Yesterday', b.yest]].filter(q => q[1]).map(([n, q]) => `<tr><td>${n}</td><td>${money(q.in)}</td><td>${money(q.out)}</td><td>${plus(q.in - q.out)}</td></tr>`).join('')}</table>`;
    if (up && items[P.sel] === U) foot = `<p>${ride ? 'About 25% more fun, so more guests come for it and they pay more. It also breaks down less.' : b.type === 'toilets' ? 'Much shorter lines and happier guests.' : `Serves faster, and guests happily pay more: ${money(Math.round(b.it.price * (1 + (b.lv + 1) * 0.28)))} instead of ${money(p.fair(b))}.`} It gets new lights and flags, and is like new again.</p>${b.price && b.it.price ? '<p>Your price goes up by itself. It costs a little more to run each day.</p>' : ''}${p.cash >= up ? `<p>You would have <b>${money(p.cash - up)}</b> left.</p>` : `<p class="neg">You need ${money(up - p.cash)} more.</p>`}`;
    if (ride && b.age > 12) foot += `<p>It is getting old${b.age > 25 ? ' and breaks down a lot' : ''}. Making it like new helps.</p>`;
    return { title: esc(b.name), sub: grade(b.lv) + (b.type === 'coaster' ? ' Roller coaster' : ''), items, foot, hint: key('A', 'Choose') + key('S', 'Move, change') + key('B', 'Close') };
  }
  // A new coaster station: take a ready-made coaster or draw your own.
  pick(pl, P) {
    const G = this.G, p = G.p, b = P.b, hint = key('A', 'Choose') + key('S', 'Move') + key('B', 'Decide later'), draw = { l: '', v: '', act: () => { pl.startDraw(b); } }, sell = { l: 'Take the station away', v: `Get ${money(p.refund(b))}`, sure: true, act: () => { G.view.dust(b.x, b.z, b.w, b.d); p.sell(b); pl.panel = null; } };
    if (b.F.length || b.B.length) return { title: esc(b.name), sub: 'Not finished yet', items: [{ ...draw, l: '<b>Keep drawing</b>' }, { l: 'Clear the track and choose again', v: '', sure: true, act: () => { const o = pl.mate; if (o && o.mode === 'draw' && o.b === b) { pl.fail(`Player ${o.n + 1} is building it`, true); return false; } while (p.undraw(b, 'F')); while (p.undraw(b, 'B')); P.sel = 0; } }, sell], foot: '<p>Clearing gives back what you paid for new track. Then you can pick a ready-made coaster.</p>', hint };
    if (P.show) return this.preview(pl, P);
    const Q = P.plans || {}, K = Object.keys(SHAPES), known = K.every(k => Q[k] !== undefined), fit = known ? K.filter(k => Q[k]) : K, out = K.filter(k => !fit.includes(k)).map(k => SHAPES[k].name.toLowerCase()); if (known !== P.known) { if (known && out.length) P.sel = 0; P.known = known; } // once all are worked out, only those that fit are on offer
    const items = fit.map(k => { const q = Q[k], short = q && p.cash + b.credit < q.cost; return { l: `<b>${SHAPES[k].name}</b>`, v: q === undefined ? '<small>Checking…</small>' : q ? `<span class="${short ? 'neg' : ''}">${money(q.cost)}</span>` : '', dim: !q || short, k, q, act: () => { if (!q) return false; const why = p.buildPlan(b, q); if (why) { pl.fail(why, true); return false; } pl.opened(b); } }; });
    const shift = { l: '<b>Move it somewhere else</b>', v: '', act: () => pl.moveStation(b, P.tried) }; const first = P.note || !fit.length; if (first) items.unshift(shift); items.push({ ...draw, l: 'Draw it myself' }); if (!first) items.push({ ...shift, l: 'Move it somewhere else' }); items.push(sell); const s = items[clamp(P.sel, 0, items.length - 1)], t = s.q && s.q.stats; P.hi = s.k || '';
    let foot = s.k ? `<p>${SHAPES[s.k].tip}</p>` : s.l.includes('Move it') ? '<p>Pick the station up, walk to another spot and put it down there. It costs nothing.</p>' : s === sell ? '<p>Changed your mind? This puts the money back.</p>' : '<p>Hold A to build, and steer with the stick. Up climbs, down comes down. B takes track back and returns the money. Y finishes it for you.</p>';
    if (t) foot += `<p class="row">Fun ${meter(t.fun, '#3fae5a')} Thrill ${meter(t.thrill, '#ff8a1f')}</p><p>${this.dare(t.thrill)} Costs ${money(s.q.upkeep)} a day to run. You would have <b>${money(p.cash + b.credit - s.q.cost)}</b> left.</p>`;
    if (out.length) foot += `<p>${out.length > 2 ? 'No ready-made coaster has' : `The ${out.join(' and ')} ${out.length > 1 ? 'do' : 'does'} not have`} enough room here.</p>`;
    if (P.note) foot = `<p class="neg">${P.note}</p>` + foot; return { title: 'Which coaster?', items, foot, hint };
  }
  // The size chosen in the Build menu, shown on the ground before any money goes on track.
  preview(pl, P) {
    const G = this.G, p = G.p, b = P.b, s = SHAPES[P.show], q = (P.plans || {})[P.show], left = q ? p.cash + b.credit - q.cost : 0, again = () => { P.show = ''; P.sel = 0; P.note = ''; P.tried = ''; }, cancel = () => { G.view.dust(b.x, b.z, b.w, b.d); p.sell(b); pl.panel = null; G.toast('Cancelled. You got all your money back', 'info'); };
    return { title: `${s.name}?`, items: [{ l: '<b>Build it</b>', v: q ? `<span class="${left < 0 ? 'neg' : ''}">${money(q.cost)}</span>` : '<small>Checking…</small>', dim: !q || left < 0, act: () => { if (!q) return false; const why = p.buildPlan(b, q); if (why) { pl.fail(why, true); return false; } pl.opened(b); } }, { l: 'Move it somewhere else', v: '', act: () => pl.moveStation(b, P.show) }, { l: 'Choose another size', v: '', act: again }, { l: 'Cancel', v: '<small>All your money back</small>', act: cancel }], back: cancel,
      foot: q ? `<p>The yellow outline shows where it goes.</p><p class="row">Fun ${meter(q.stats.fun, '#3fae5a')} Thrill ${meter(q.stats.thrill, '#ff8a1f')}</p><p>${this.dare(q.stats.thrill)} It costs ${money(q.upkeep)} a day to run.</p><p class="${left < 1500 ? 'neg' : ''}">${left < 0 ? `You need ${money(-left)} more.` : `You would have <b>${money(left)}</b> left.${left < 1500 ? ' That is very little! A smaller one is safer.' : ''}`}</p>` : '<p>Finding the best track for this spot.</p>', hint: key('A', 'Choose') + key('S', 'Move') + key('B', 'Cancel') };
  }
  dare(v) { const n = this.G.p.dare(v); return n > 9 ? 'Every guest dares to ride it.' : n < 1 ? '<span class="neg">Almost nobody dares to ride it!</span>' : `About ${n} in 10 guests dare to ride it.`; }
  // A coaster has just been finished.
  made(pl, P) {
    const b = P.b, s = b.stats, L = [[s.fun, 'Fun', '#3fae5a'], [s.thrill, 'Thrill', '#ff8a1f'], [s.sick, 'Motion sickness', '#9b6bd6']];
    return { title: `${esc(b.name)} is open!`, items: [{ l: '<b>Ride it first!</b>', v: icon('heart'), act: () => { const o = pl.mate; pl.go(b); if (o && o.mode === 'walk' && !o.panel) o.go(b); } }, { l: 'Name', v: esc(b.name), act: () => { b.name = this.G.p.coasterName(); } }, { l: 'Let the guests go first', v: '', act: () => { pl.panel = null; } }], foot: L.map(([v, n, c]) => `<p class="row"><span class="w">${n}</span>${meter(v, c)} ${v.toFixed(1)} <i>${n === 'Motion sickness' ? (v > 6 ? 'Queasy!' : v > 3.5 ? 'A bit wobbly' : 'Fine') : word(v)}</i></p>`).join('') + `<p>Top speed ${Math.round(s.top * 2.24)} mph. ${s.drops} drop${s.drops === 1 ? '' : 's'}, ${s.loops} loop${s.loops === 1 ? '' : 's'}, ${s.air > 0.5 ? 'some floaty air time, ' : ''}${Math.round(b.track.length * 3.28)} ft of track. ${this.dare(s.thrill)}</p><p>${s.fun < 4 ? 'Tip: bigger drops and more turns make it more fun.' : s.thrill > 8.5 ? 'Only the bravest guests will dare!' : s.sick > 6 ? 'Tip: gentler bends at speed mean fewer sick guests.' : 'Trees and flowers around it make it even better.'}</p>`, hint: key('A', 'Choose') + key('B', 'Close') };
  }

  // ---------- The park book ----------
  book(pl, P) { const T = ['money', 'rides', 'staff', 'guests', 'stickers', 'you', 'game'], V = this['book_' + T[P.tab]](pl, P); return { title: 'Park book', tabs: ['Money', 'Rides', 'Staff', 'Guests', 'Stickers', 'You', 'Game'], hint: key('A', 'Choose') + key('S', 'Move, change') + key('LB', '') + key('RB', 'Pages') + key('B', 'Close'), ...V }; }
  book_money(pl) {
    const p = this.G.p, y = p.past[p.past.length - 1], t = p.today, R = [['gate', 'Entry tickets'], ['rides', 'Rides'], ['shops', 'Food and shops'], ['jobs', 'Tips for little jobs'], ['upkeep', 'Upkeep and rent'], ['wages', 'Wages'], ['stock', 'Food supplies'], ['interest', 'Loan interest']], X = [['goals', 'Goal rewards'], ['build', 'Building']];
    const sum = (o, l) => l.reduce((s, [k]) => s + (o[k] || 0), 0), all = R.concat(X), rows = l => l.map(([k, n]) => `<tr><td>${n}</td><td>${plus(t[k])}</td><td>${y ? plus(y[k]) : '-'}</td></tr>`).join(''), run = p.dailyCost();
    return { items: [{ l: 'Entry ticket', v: pick(p.entry ? money(p.entry) : 'Free', p.entry <= 0, p.entry >= 40), go: d => { const v = clamp(p.entry + d, 0, 40); if (v === p.entry) return false; p.entry = v; } }, { l: `Loan: you owe ${money(p.loan)}`, v: pick(p.loan >= LOAN_MAX ? 'Pay back' : p.loan <= 0 ? 'Borrow' : 'Pay back or borrow', p.loan <= 0 || p.cash < LOAN_STEP, p.loan >= LOAN_MAX), act: () => { }, go: d => { const ok = d > 0 ? p.borrow() : p.repay(); if (!ok) pl.fail(d > 0 ? 'The bank will not lend any more' : p.loan <= 0 ? 'You owe nothing!' : `You need ${money(LOAN_STEP)} to pay some back`, true); return ok; } }],
      foot: `<table class="wide"><tr><td></td><th>Today</th><th>Yesterday</th></tr>${rows(R)}<tr class="tot"><td>Running the park</td><td>${plus(sum(t, R))}</td><td>${y ? plus(sum(y, R)) : '-'}</td></tr>${rows(X)}<tr class="tot"><td>Total</td><td>${plus(sum(t, all))}</td><td>${y ? plus(sum(y, all)) : '-'}</td></tr></table><p>The park costs <b>${money(run)}</b> a day to run. ${p.easy ? 'No rent or interest here.' : p.loan && p.day <= FREE_DAYS ? `The loan is free until day ${FREE_DAYS + 1}.` : p.loan ? `Your loan is <b>${money(p.loan * p.rate())}</b> of that.` : ''} ◀ ▶ changes the loan by ${money(LOAN_STEP)}.</p>` };
  }
  book_rides(pl) {
    const p = this.G.p, l = p.list.filter(b => b.q).sort((a, b) => (a.it.cat === b.it.cat ? 0 : a.it.cat === 'ride' ? -1 : 1) || (b.yest ? b.yest.in - b.yest.out : 0) - (a.yest ? a.yest.in - a.yest.out : 0));
    return { sub: l.length ? '<span class="cols"><i>Yesterday</i><i>Profit</i></span>' : '', items: l.map(b => ({ l: `${esc(b.name)} ${b.lv ? `<span class="stars">${'★'.repeat(b.lv + 1)}</span> ` : ''}${b.broken ? icon('broken') : !b.open ? icon('soon') : !b.ent ? icon('nopath') : ''}`, v: b.yest ? `<small>${money(b.yest.in)} in, ${money(b.yest.out)} out</small> ${plus(b.yest.in - b.yest.out)}` : '<small>New today</small>', act: () => this.open(pl, 'thing', b) })), foot: l.length ? '' : '<p>Nothing built yet. Press X outside this book to build.</p>' };
  }
  book_staff(pl) {
    const p = this.G.p, items = Object.keys(STAFF).map(j => { const n = p.staff.filter(s => s.job === j).length; return { l: `${STAFF[j].name}s<br><small>${STAFF[j].tip}. ${money(STAFF[j].wage)} a day each</small>`, v: pick(n, n <= 0, n >= 6), go: d => d > 0 ? p.hire(j) : p.fire(j) }; });
    return { items, foot: `<p>Litter on the ground: <b>${p.litter.length}</b></p><p>Broken rides: <b>${p.list.filter(b => b.broken).length}</b></p><p>You two can do these jobs as well! Walk over litter to sweep it up. Stand by a broken ride and hold ${key('A', '')} to fix it. Guests tip you for that, and for the little jobs with a picture floating over them.</p><p>Little jobs done: <b>${p.flags.jobs || 0}</b></p>` };
  }
  book_guests() {
    const p = this.G.p, G = p.guests, n = G.length || 1, th = {}; for (const g of G) if (g.thought) { const k = g.icon + '|' + g.thought; th[k] = (th[k] || 0) + 1; } const top = Object.entries(th).sort((a, b) => b[1] - a[1]).slice(0, 6), pc = f => Math.round(G.filter(f).length / n * 100);
    return { items: [], foot: `<p class="row">Park rating ${stars(p.rating)}</p><p class="row"><span class="w">Happiness</span>${meter(p.happy / 10, '#3fae5a')}</p><p>${icon('food')} ${pc(g => g.hunger > 65)}% hungry &nbsp; ${icon('drink')} ${pc(g => g.thirst > 65)}% thirsty &nbsp; ${icon('loo')} ${pc(g => g.loo > 65)}% need a restroom</p><h3>What guests are saying</h3>${top.map(([k, c]) => { const [i, t] = k.split('|'); return `<p>${icon(i)} ${esc(t)} <small>× ${c}</small></p>`; }).join('') || '<p>Nobody has said anything yet.</p>'}` };
  }
  book_stickers(pl, P) {
    const f = this.G.p.flags, S = f.stickers || [], i = clamp(P.sel, 0, STICKERS.length - 1), r = i / PAGE | 0, have = STICKERS.filter((s, k) => (k / PAGE | 0) === r && S.includes(k)).length;
    return { cols: PAGE, album: true, sub: `<b>${S.length}</b> of ${STICKERS.length} stickers`, items: STICKERS.map(([n, k], i) => ({ html: S.includes(i) ? `<img src="${pics[k] || pics.heart}">` : '<b>?</b>' })), foot: `<p><b>${S.includes(i) ? STICKERS[i][0] : 'Not found yet'}</b></p><p>${have === PAGE ? 'This row is full. Well done!' : `This row: ${have} of ${PAGE}. Fill it to get ${money(PAGE_PAY[r])}.`}</p><p>Look for guests with a blue ! over their head and do what they ask. Each one gives you a sticker.</p>` };
  }
  book_you(pl) {
    const G = this.G, more = pl.mate ? [{ l: 'Stop playing', v: '<small>The other player keeps going</small>', sure: true, act: () => { pl.off(); pl.fresh(); pl.dev = null; } }] : []; if (!pics['you' + pl.n]) G.portrait(pl.n, pl.look); return { max: 5, sub: face(pics['you' + pl.n]), items: Object.keys(LOOK_NAMES).map(k => ({ l: LOOK_NAMES[k], v: `<span class="pick"><em>◀</em>${typeof LOOKS[k][0] === 'number' ? `<span class="sw" style="background:${hex(LOOKS[k][pl.look[k]])}"></span>` : LOOKS[k][pl.look[k]]}<em>▶</em></span>`, go: d => { const n = LOOKS[k].length; pl.look[k] = (pl.look[k] + d + n) % n; G.view.builders[pl.n].dress(pl.look); G.portrait(pl.n, pl.look); store.set('look' + pl.n, JSON.stringify(pl.look)); } })).concat(more), foot: '<p>Dress up your builder. It saves by itself.</p>' };
  }
  book_game(pl) {
    const G = this.G, s = G.sound; return { items: [{ l: G.paused ? '<b>Start the clock again</b>' : 'Stop the clock', v: '<small>You can build while it is stopped</small>', act: () => { G.pause(!G.paused); } }, { l: 'Money', v: G.p.easy ? 'Relaxed' : 'Normal', act: () => { G.p.flags.easy = G.p.easy ? 0 : 1; G.p.red = 0; } }, { l: 'Sound', v: s.on ? 'On' : 'Off', act: () => { s.set(!s.on, s.music); store.set('sound', JSON.stringify([s.on, s.music])); } }, { l: 'Music', v: s.music ? 'On' : 'Off', act: () => { s.set(s.on, !s.music); store.set('sound', JSON.stringify([s.on, s.music])); } }, { l: 'Save now', v: G.savedAt ? `<small>Saved ${Math.max(0, Math.round((performance.now() - G.savedAt) / 1000))} seconds ago</small>` : '', act: () => G.save(true) }, { l: 'Zoom', v: `${G.zoomName(pl)}<small> (or use the right stick)</small>`, act: () => G.nextZoom(pl) }, { l: 'Night time', v: G.night ? 'On' : 'Off', act: () => G.setNight(!G.night) }, { l: 'Copy this park to another Xbox profile', v: '', act: () => { pl.panel = null; G.sendPark(); } }, { l: 'Run the speed test', v: '<small>About a minute</small>', act: () => { pl.panel = null; G.startTest(); } }, { l: 'Back to the title screen', v: '<small>Saves first</small>', act: () => { pl.panel = null; G.toTitle(); } }], foot: '<p>The park saves by itself every few seconds.</p><p>Relaxed money: no rent, no loan interest, and the bank never closes your park.</p>' };
  }

  // ---------- Big menus in the middle of the screen ----------
  middle(kind, more) { this.mid = kind ? { n: 9, panel: { kind, sel: 0, tab: 0, sels: {}, ...more } } : null; }
  start(w, P) {
    const G = this.G, o = G.saved(), items = []; if (o) items.push({ l: o.closed ? '<b>Go back in time</b>' : '<b>Continue</b>', v: o.closed ? `Day ${o.day}, closed by the bank` : `Day ${o.day}, ${money(o.cash)}`, act: () => G.begin(o) }); items.push({ l: o ? 'Start a new park' : '<b>Start a park!</b>', v: o ? '<small>Replaces the old one</small>' : '', sure: !!o, act: () => G.begin(null) }, { l: o ? 'Start a new relaxed park' : 'Start a relaxed park', v: '<small>You cannot go broke</small>', sure: !!o, act: () => G.begin(null, null, true) }); items.push({ l: 'Bring a park from another Xbox profile', v: '', act: () => this.middle('code', { code: '' }) });
    return { title: 'Hello, builders!', items, foot: o ? '' : '<p>The bank has lent you money and a big empty meadow. Build rides, look after your guests, and do not run out of cash!</p>', stay: true, hint: key('A', 'Choose') + (G.players[1].joined && G.players[0].joined ? '' : `<span>Player 2: press ${key('A', 'to join')}</span>`) };
  }
  // Typing a name for a ride or stall
  rename(pl, P) {
    const G = this.G, b = P.b, back = () => { pl.panel = P.from; }, full = () => P.text.length >= NAME_LEN, put = c => { if (full()) return false; P.text += c; }, up = !P.text || P.text.endsWith(' ');
    const items = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(c => ({ html: `<b>${up ? c : c.toLowerCase()}</b>`, act: () => put(up ? c : c.toLowerCase()) })); items.push({ html: "<b>'</b>", act: () => put("'") }, { html: '<b class="wd">Space</b>', act: () => up ? false : put(' ') }, { html: '<b class="wd">Erase</b>', act: () => { if (!P.text) return false; P.text = P.text.slice(0, -1); } }, { html: '<b class="wd ok">Done</b>', act: () => { const t = P.text.trim(); b.name = t || b.it.name; back(); G.view.confetti(b.x, 4, b.z, 30); } });
    return { title: 'What is it called?', cols: 6, letters: true, items, sub: `<div class="code">${esc(P.text)}_</div>`, back, hint: key('A', 'Pick a letter') + key('Y', 'Done') + key('B', 'Go back'), done: items[items.length - 1].act };
  }
  code(w, P) {
    const G = this.G, go = () => { const c = P.code; this.middle('busy', { text: 'Looking for your park…' }); G.bring(c); }; const items = [...CODE_ABC].map(c => ({ html: `<b>${c}</b>`, act: () => { if (P.code.length >= CODE_LEN) return false; P.code += c; if (P.code.length === CODE_LEN) go(); } })); items.push({ html: '<b>Del</b>', act: () => { P.code = P.code.slice(0, -1); } });
    return { title: 'Type the code', cols: 7, letters: true, items, sub: `<div class="code">${(P.code + '________').slice(0, 8).replace(/(.{4})/, '$1 ')}</div>`, foot: `<p>${P.msg || 'On the other profile, open the Park book, choose Game, then Copy this park.'}</p>`, back: () => this.middle('start'), hint: key('A', 'Pick a letter') + key('B', 'Go back') };
  }
  busy(w, P) { return { title: P.text, items: [], stay: true, hint: '' }; }
  sent(w, P) { return { title: 'Your park is ready to move', sub: P.code ? `<div class="code">${P.code.slice(0, 4)} ${P.code.slice(4)}</div>` : '', items: [{ l: 'Done', v: '', act: () => this.middle(null) }], foot: P.code ? '<p>Take a photo of this code. On the other Xbox profile, open the game and choose "Bring a park from another Xbox profile". The code works for about 12 hours.</p>' : '<p>That did not work. Check the internet and try again.</p>', hint: key('A', 'Done') }; }
  over(w, P) {
    const G = this.G, r = G.p.rescue(), items = []; if (r) items.push({ l: `<b>Go back to day ${r.day}</b>`, v: `You had ${money(r.cash)}`, act: () => G.begin(JSON.parse(r.data), G.p.snaps.filter(s => s.day <= r.day)) }); items.push({ l: 'Start a new park', v: '', sure: true, act: () => G.begin(null) });
    const y = G.p.past.slice(-3), build = y.reduce((s, b) => s + b.build, 0), run = y.reduce((s, b) => s + profit(b), 0);
    return { title: 'The bank has closed the park', items, stay: true, foot: `<p>You kept it going for ${G.p.day} days and had up to ${G.p.maxGuests} guests at once.</p><p>${-build > Math.abs(run) && run > -500 ? 'Most of the money went on building. Next time, save a bit between big rides.' : 'The park cost more to run each day than it earned. Watch the Rides page in the Park book: raise prices, or sell rides that lose money.'}</p>`, hint: key('A', 'Choose') };
  }

  // ---------- Drawing it all ----------
  html(who) {
    const V = this.make(who), P = who.panel, n = V.items.length; P.sel = clamp(P.sel, 0, Math.max(0, n - 1)); let h = `<h2>${V.title}</h2>`; if (V.tabs) h += `<div class="tabs">${V.tabs.map((t, i) => `<span class="${i === P.tab ? 'on' : ''}">${t}</span>`).join('')}</div>`; if (V.sub) h += `<div class="sub">${V.sub}</div>`;
    if (V.cols) h += `<div class="grid ${V.letters ? 'letters' : V.album ? 'album' : n > 12 ? 'many lots' : n > 8 ? 'many' : ''}" style="--c:${V.cols}">${V.items.map((q, i) => `<div class="card ${i === P.sel ? 'on' : ''}">${q.html}</div>`).join('')}</div>`;
    else if (n) { const max = V.max || 8, a = clamp(P.sel - (max >> 1), 0, Math.max(0, n - max)); h += `<div class="list">${a > 0 ? '<em class="more">▲</em>' : ''}${V.items.slice(a, a + max).map((q, i) => `<div class="item ${i + a === P.sel ? 'on' : ''} ${q.dim ? 'dim' : ''}"><span>${q.l}</span><span>${q.sure && P.sure === i + a ? `<b class="neg">${q.sure === true ? 'Sure? Press A again' : q.sure}</b>` : q.v}</span></div>`).join('')}${a + max < n ? '<em class="more">▼</em>' : ''}</div>`; }
    if (V.foot) h += `<div class="foot">${V.foot}</div>`; if (who.errT > 0) h += `<div class="oopsy">${who.err}</div>`; return h + `<div class="keys">${V.hint}</div>`;
  }
  // The helper's line under the goal. A tip stays a while so there is time to read it.
  tip(dt, p) {
    if (this.tipP !== p) { this.tipP = p; this.tipNow = null; this.tipT = 0; this.tipAge = 0; } this.tipT -= dt; this.tipAge += dt; if (this.tipT <= 0) { this.tipT = 3; const a = advice(p); if (!a || !this.tipNow || a.id === this.tipNow.id || this.tipAge > 9) { if (!a || !this.tipNow || a.id !== this.tipNow.id) this.tipAge = 0; this.tipNow = a; } }
    return this.tipNow && !p.red ? `<div class="hint">Tip: ${esc(this.tipNow.text)}</div>` : '';
  }
  toast(text, kind = 'info') { if (this.toasts.some(t => t.text === text)) return; this.toasts.push({ text, kind, t: kind === 'goal' || kind === 'red' ? 6 : 4.2 }); if (this.toasts.length > 3) this.toasts.splice(this.toasts.findIndex(t => t.kind !== 'goal' && t.kind !== 'red') < 0 ? 0 : this.toasts.findIndex(t => t.kind !== 'goal' && t.kind !== 'red'), 1); }
  draw(dt) {
    const G = this.G, p = G.p, playing = G.scene === 'play' && !G.test; for (let i = this.toasts.length - 1; i >= 0; i--) if ((this.toasts[i].t -= dt) <= 0) this.toasts.splice(i, 1);
    this.set('toasts', playing && !this.mid ? (G.players.some(q => q.panel) ? this.toasts.slice(-1) : this.toasts).map(t => `<div class="${t.kind}">${esc(t.text)}</div>`).join('') : '');
    for (const pl of G.players) { const on = playing && pl.joined && !this.mid, el = this.el[pl.n], open = on && pl.panel && (!pl.panel.b || p.things.has(pl.panel.b.id)); el.style.display = open ? 'block' : 'none'; el.classList.toggle('low', !!(open && pl.panel.show)); if (open) this.set('p' + pl.n, this.html(pl)); const h = on ? pl.help() : '', q = $('h' + pl.n); q.style.display = h ? 'flex' : 'none'; if (h) this.set('h' + pl.n, h); }
    $('mid').style.display = this.mid && !G.test ? 'block' : 'none'; if (this.mid) this.set('mid', this.html(this.mid));
    $('dim').style.display = this.mid && !G.test ? 'block' : 'none'; $('hud').style.display = playing ? 'flex' : 'none'; $('goal').style.display = playing && !this.mid && (p.red || !this.toasts.length || !G.players.some(q => q.panel)) ? 'block' : 'none'; $('h2p').style.display = playing && !this.mid && !(G.players[0].joined && G.players[1].joined) ? 'block' : 'none';
    if (playing) {
      const hr = Math.floor(hour(p.clock)), d = p.guests.length, w = p.earning(), e = w === null ? null : Math.round(w / 10) * 10; this.set('hud', `<span class="${p.cash < 0 ? 'neg' : p.cash < 1000 ? 'warn' : ''}"><img class="ic" src="${pics.coin}">${money(p.cash)}${e === null ? '' : `<small class="${e < 0 ? 'neg' : 'pos'}">${e < 0 ? 'Losing' : 'Earning'} ${money(Math.abs(e))} a day</small>`}</span><span><b class="who">☺</b>${d} ${d == 1 ? "guest" : "guests"}</span><span>${stars(p.rating)}</span><span>Day ${p.day} <span class="day"><u style="width:${p.clock / DAY * 100}%"></u></span> ${hr % 12 || 12} ${hr < 12 ? 'am' : 'pm'}${p.weather === 'rain' ? ', rain' : ''}</span>${p.jobs.length ? `<span class="todo">${p.jobs.length} little job${p.jobs.length === 1 ? '' : 's'}</span>` : ''}${G.paused ? '<span class="stop">Clock stopped</span>' : ''}`);
      const g = GOALS.find(g => !p.goals[g.id]); this.set('goal', p.show && !p.red && this.G.players.some(q => q.mode === 'boom') ? '' : (p.red ? `<div class="red">Out of cash! ${Math.floor(p.red / 60)}:${String(Math.floor(p.red % 60)).padStart(2, '0')} left. ${p.easy ? 'The bank will help you' : 'Sell something, raise prices or borrow (Park book, Money)'}</div>` : g ? `Next: <b>${g.text}</b> <span>+${money(g.pay)}</span>` : 'Every goal done. It is your park now!') + this.tip(dt, p));
    }
  }
}
