"""Plays the real page in a headless browser with two pretend controllers.
Usage: python tools/check.py OUTDIR basics|night|coaster|move|pretty|upgrade|jobs|money|save|speed|people [url]   (parts are independent: run them side by side)"""
from pad import *
PART = sys.argv[2]
with sync_playwright() as p:
    g = Game(p, sys.argv[1], sys.argv[3] if len(sys.argv) > 3 else None, os.environ.get('VIEW', '640x360')); ev, ok, press = g.ev, g.ok, g.press; P = '__game.G.players'; K = '__game.G.p'
    def begin(two=True):
        g.unlock(); press(0, 'A'); g.pick(0, 'Start a'); two and press(1, 'A'); ev(f'{K}.weather="sun";{K}.askT=1e9')  # guests asking for things would get in the way of A
    def put(n, x, z, yaw=3.1416): ev(f'Object.assign({P}[{n}],{{x:{x},z:{z},yaw:{yaw}}})')
    def place(pad, tab, name):  # through the real menu
        press(pad, 'X')
        while ev(f'{P}[{pad}].panel.tab') != tab: press(pad, 'RB')
        g.pick(pad, name)
    def wait_plans(n=0):
        for _ in range(200):
            g.tick(3)
            if ev(f'(()=>{{const q={P}[{n}].panel;return !!(q&&q.plans&&Object.keys(q.plans).length===3)}})()'): return
    def seek(n=0):  # until the game knows where the coaster fits
        g.sim(1)
        for _ in range(400):
            if ev(f'!{P}[{n}].look4||{P}[{n}].look4.state!=="wait"'): break
            g.sim(1)
        g.sim(1)
    def pilot(pad, n, x, y): g.stick(pad, x, y); g.hold(pad, 'A'); g.sim(n); g.hold(pad, 'A', False); g.stick(pad); g.sim(1)
    if PART == 'basics':
        ok('locked at first', ev('window.__locked===true')); g.pg.fill('#lockin', 'wrong'); g.pg.keyboard.press('Enter'); ok('wrong password refused', ev('window.__locked===true')); g.pg.fill('#lockin', ' ' + PW.title() + ' '); g.pg.keyboard.press('Enter'); ok('right password opens it', ev('window.__locked===false'))
        g.shot('title'); press(1, 'A'); ok('second pad joins first as player 1', ev(f'{P}[0].dev') == 'p1'); ok('start menu shows', ev('__game.G.ui.mid.panel.kind') == 'start'); g.pick(1, 'Start a'); ok('new park begins', ev('__game.G.scene') == 'play'); press(0, 'A'); ok('other pad is player 2', ev(f'{P}[1].dev') == 'p0'); g.shot('new')
        x = ev(f'{P}[0].x'); g.stick(1, -1, 0); g.stick(0, 1, 0); g.tick(100); ok('player 1 walks left', ev(f'{P}[0].x') < x - 15); ok('screen splits when far apart', ev('__game.split()')); g.stick(0); g.stick(1); g.shot('split')
        g.stick(1, 1, 0); g.stick(0, -1, 0); g.tick(100); ok('screen joins again', not ev('__game.split()')); g.stick(0); g.stick(1)
        press(1, 'A'); g.sim(1); ok('hop', ev(f'{P}[0].y') > 0); g.sim(30); ok('lands', ev(f'{P}[0].y') == 0)
        # swap so pad 0 = player 1 for the helpers below
        ev(f'{P}[0].dev="p0";{P}[1].dev="p1"'); put(0, -2, 40); put(1, 6, 30); place(0, 0, 'Carousel'); g.sim(2); ok('placing', ev(f'{P}[0].mode') == 'place'); g.shot('place'); c = ev(f'{K}.cash'); press(0, 'A'); ok('ride built, touching the path', ev(f'{K}.list.some(b=>b.type==="carousel"&&b.ent)')); ok('it cost money', ev(f'{K}.cash') < c - 1400); ok('back to walking', ev(f'{P}[0].mode') == 'walk')
        for i, (t, n) in enumerate([(0, 'Spiral'), (2, 'Burger'), (2, 'Drink'), (2, 'Restroom')]): put(0, 0, 56 - i * 7, 1.57); place(0, t, n); press(0, 'A'); ok(n + ' built', ev(f'{K}.list.filter(b=>b.q&&b.ent).length') == i + 2, ev(f'{P}[0].err'))
        put(1, 10, 44); place(1, 1, 'Path'); n = ev(f'{K}.grid.filter(v=>v===-1).length'); g.hold(1, 'A'); g.stick(1, 1, 0); g.sim(60); g.hold(1, 'A', False); g.stick(1); ok('holding A lays path', ev(f'{K}.grid.filter(v=>v===-1).length') >= n + 3, ev(f'{K}.grid.filter(v=>v===-1).length') - n); g.shot('path'); press(1, 'B')
        place(1, 3, 'Flower'); g.hold(1, 'A'); g.stick(1, -1, 0); g.sim(50); g.hold(1, 'A', False); g.stick(1); ok('holding A plants a row', ev(f'{K}.list.filter(b=>b.type==="flowers").length') >= 3); press(1, 'B')
        place(1, 1, 'Remove'); put(1, *ev(f'(()=>{{const b={K}.list.find(b=>b.type==="flowers");return [b.x,b.z]}})()')); n = ev(f'{K}.list.length'); g.hold(1, 'A'); g.sim(2); g.hold(1, 'A', False); ok('remove tool works', ev(f'{K}.list.length') == n - 1); g.shot('remove'); press(1, 'B')
        g.sim(1500); g.shot('guests'); ev(f'{K}.askT=1e9;{K}.jobs=[]'); ok('guests come', ev(f'{K}.guests.length') > 5, ev(f'{K}.guests.length'))
        b = ev(f'(()=>{{const b={K}.list.find(b=>b.type==="carousel");b.broken=true;b.fix=0;return [b.x,b.z,b.ent.x,b.ent.z]}})()'); put(0, b[2] + (b[2] - b[0]) * .15, b[3] + (b[3] - b[1]) * .15); g.sim(2); g.shot('broken'); g.hold(0, 'A'); g.sim(120); g.hold(0, 'A', False); g.sim(2); ok('holding A fixes a broken ride', not ev(f'{K}.list.find(b=>b.type==="carousel").broken'))
        press(0, 'A'); ok('A opens its panel', ev(f'{P}[0].panel&&{P}[0].panel.kind') == 'thing', ev(f'{P}[0].help()+JSON.stringify({K}.jobs.map(j=>[j.kind,j.x,j.z]))+{P}[0].x+","+{P}[0].z')); pr = ev(f'{P}[0].panel.b.price'); g.nav(0, 0, 1); g.nav(0, 1, 0, 2); ok('price goes up', ev(f'{P}[0].panel.b.price') == pr + 2); g.nav(0, -1, 0, 2); g.shot('panel')
        g.pick(0, 'Ride it'); g.sim(1500, 20); ok('player gets on', ev(f'{P}[0].mode') == 'ride'); press(1, 'RB'); g.sim(1500); ok('partner joins with RB', ev(f'{P}[1].on&&{P}[1].ride==={P}[0].ride')); g.tick(20); g.shot('ride1'); press(0, 'X'); g.tick(20); g.shot('ride2'); press(0, 'X'); g.tick(20); g.shot('ride3'); press(0, 'B'); press(1, 'B'); ok('both get off', ev(f'{P}.every(q=>q.mode==="walk"&&!q.on)')); ok('no seats left taken', ev(f'{K}.list.every(b=>!b.players)'))
        press(0, 'Y'); press(1, 'Y')
        for t in range(7): g.shot(f'book{t}'); press(0, 'RB'); press(1, 'RB'); t == 2 and press(1, 'RB')
        ok('book pages turn', ev(f'{P}[0].panel.tab') == 0); press(0, 'B'); press(1, 'B'); ok('B closes', ev(f'{P}.every(q=>!q.panel)'))
        ev('__pads[0].connected=false'); g.sim(3); ev('__pads.push({...__pads[0],index:2,connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))})'); g.sim(1); press(2, 'A'); ok('a reconnected pad takes over', ev(f'{P}[0].dev') == 'p2')
    if PART == 'pretty':
        begin(); ev(f'(()=>{{const p={K},gx=__game.G.players[0].x;window.__T=[["blossom",3],["fountain",6],["bench",10],["flowers",13]].map(([t,i])=>{{for(let z=20;z<40;z++){{const r=p.build(t,24+i,z,0);if(r.ok)return r.b}}}})}})()')
        ok('things to move', ev('__T.every(b=>b)')); H = lambda n=0: ev(f'{P}[{n}].help()'); at = lambda i: ev(f'[__T[{i}].cx,__T[{i}].cz,__T[{i}].rot].join()'); count = lambda: ev(f'{K}.list.length'); shown = lambda i: ev(f'(()=>{{const b=__T[{i}];return __game.view.props[b.type].userData.l.includes(b)}})()')
        for i, t in enumerate(['blossom', 'fountain', 'bench', 'flowers']):
            x, z = ev(f'[__T[{i}].x,__T[{i}].z]'); put(0, x, z + 3); place(0, 3, 'Move') if i == 0 else None; g.tick(2); ok(f'{t}: offers to pick it up', 'Pick it up' in H(), H()); i or g.shot('pick'); was, n, c = at(i), count(), ev(f'{K}.cash'); press(0, 'A'); g.tick(2); ok(f'{t}: in hand', ev(f'{P}[0].held===__T[{i}]')); ok(f'{t}: gone from its old place', not shown(i))
            press(0, 'B'); g.tick(2); ok(f'{t}: B puts it back', at(i) == was and shown(i) and ev(f'{P}[0].mode') == 'place'); press(0, 'A'); press(0, 'RB'); g.stick(0, 1, 0.2); g.sim(34); g.stick(0); g.sim(12); g.tick(2); g.shot(f'carry-{t}')
            for _ in range(20):
                if ev(f'{P}[0].chk.ok'): break
                g.stick(0, 1, 0); g.sim(6); g.stick(0); g.sim(8)
            press(0, 'A'); g.tick(20); ok(f'{t}: put down somewhere else, turned', at(i) != was and at(i)[-1] == '3' and shown(i) and not ev(f'!!{P}[0].held'), (was, at(i), ev(f'{P}[0].err'))); ok(f'{t}: nothing lost', count() >= n - 2 and ev(f'{K}.things.has(__T[{i}].id)')); g.shot(f'down-{t}')
        x, z = ev('[__T[3].x,__T[3].z]'); put(0, x, z); press(0, 'A'); s = ev(f'(()=>{{const s={K}.save();return s.things.filter(t=>t[0]==="flowers").length}})()'); ok('saving with something in hand keeps it', s == 1)
        put(1, x, z); place(1, 3, 'Move'); ok('partner cannot take the same one', ev(f'!{P}[1].held') and ev(f'{P}[1].chk.b!=={P}[0].held')); press(1, 'B')
        place(1, 1, 'Remove'); put(1, x, z); g.sim(1); press(1, 'A'); g.sim(3); ok('partner removes it: hands are empty, no crash', ev(f'!{P}[0].held'), ev(f'{P}[0].err')); press(1, 'B')
        x, z = ev('[__T[2].x,__T[2].z]'); put(0, x, z + 3); press(0, 'A'); press(0, 'X'); g.tick(3); ok('opening the menu puts it back', ev(f'!{P}[0].held') and shown(2)); g.shot('menu'); press(0, 'B')
    if PART == 'shift':  # rides and stalls
        begin(); put(0, -2, 40); put(1, 30, 30); place(0, 0, 'Carousel'); g.sim(2); press(0, 'A'); put(0, 0, 50, 1.57); place(0, 2, 'Burger'); g.sim(2); press(0, 'A'); g.sim(900); H = lambda n=0: ev(f'{P}[{n}].help()'); T = lambda t: f'{K}.list.find(b=>b.type==="{t}")'; at = lambda t: ev(f'(b=>[b.cx,b.cz,b.rot].join())({T(t)})'); ev(f'{K}.jobs=[];{K}.jobT=1e9'); free = lambda: ev(f'{P}[0].chk.ok')
        ok('things to move', ev(f'{K}.list.filter(b=>b.q&&b.ent).length') == 2); c0 = at('carousel'); e = ev(f'(b=>[b.ent.x+(b.ent.x-b.x)*.15,b.ent.z+(b.ent.z-b.z)*.15])({T("carousel")})'); put(0, *e); g.sim(2); press(0, 'A'); g.shot('panel'); g.pick(0, 'Move it'); g.tick(3); ok('its menu can move it', ev(f'{P}[0].held&&{P}[0].held.type') == 'carousel', H()); g.shot('held')
        ok('nobody can use it meanwhile', ev(f'!{T("carousel")}.ent')); press(0, 'B'); g.tick(2); ok('B puts it back, open again', at('carousel') == c0 and ev(f'!!{T("carousel")}.ent')); ok('Move tool offers it', 'Pick it up' in H(), H())
        press(0, 'A'); put(0, 3, 34, 3.14); g.sim(6); g.stick(0, 0, 1); g.sim(8); g.stick(0); g.tick(5); g.shot('carry'); press(0, 'RB'); g.tick(3); h = H(); ok('says it is free', 'free' in h, h); c = ev(f'{K}.cash')
        for _ in range(20):
            if free() and ev(f'!{P}[0].tip'): break
            g.stick(0, 0, 1); g.sim(6); g.stick(0); g.sim(6)
        press(0, 'A'); g.tick(20); ok('ride moved', at('carousel') != c0 and ev(f'!{P}[0].held&&!!{T("carousel")}.ent'), (c0, at('carousel'), H())); ok('drawn in the new place', ev(f'(b=>{{const r=__game.view.rides.get(b.id);return r.g.position.x===b.x&&r.g.position.z===b.z}})({T("carousel")})')); g.shot('moved')
        n = ev(f'{T("carousel")}.served'); [g.sim(900, 20) for _ in range(6) if ev(f'{T("carousel")}.served') <= n]; ok('guests ride it there', ev(f'{T("carousel")}.served') > n, ev(f'(b=>[b.q.length,b.riders.length,b.state,{K}.guests.length].join())({T("carousel")})')); s0 = at('burgers'); x, z = ev(f'(b=>[b.x-3.5,b.z])({T("burgers")})'); put(0, x, z, 1.57); g.tick(2); press(0, 'A'); g.tick(1); ok('stall picked up', ev(f'{P}[0].held&&{P}[0].held.type') == 'burgers', H()); g.stick(0, 0, 1); g.sim(40); g.stick(0); g.sim(4); g.shot('stall')
        for _ in range(20):
            if free(): break
            g.stick(0, 0, -1); g.sim(6); g.stick(0); g.sim(6)
        press(0, 'A'); g.tick(9); ok('stall moved', at('burgers') != s0 and ev(f'!{P}[0].held'), (s0, at('burgers'))); press(0, 'B')
        ev(f'{P}[1].go({T("carousel")})'); g.sim(1200, 20); ok('partner is riding', ev(f'{P}[1].mode') == 'ride'); x, z = ev(f'(b=>[b.x,b.z+b.d*2+1])({T("carousel")})'); put(0, x, z); ok('cannot take a ride my partner is on', ev(f'(b=>{{const o={P}[0].loose();return o!==b}})({T("carousel")})')); ev(f'__game.G.ui.open({P}[0],"thing",{T("carousel")})'); g.pick(0, 'Move it'); g.tick(2); ok('and its menu says why', ev(f'{P}[1].mode') == 'ride' and 'using it' in ev(f'{P}[0].err'), ev(f'{P}[0].err')); g.shot('inuse')
    if PART == 'upgrade':
        begin(); put(0, -2, 40); put(1, 6, 30); place(0, 0, 'Carousel'); g.sim(2); press(0, 'A'); put(0, 0, 50, 1.57); place(0, 2, 'Burger'); g.sim(2); press(0, 'A'); g.sim(2)
        def open_thing(t):
            b = ev(f'(()=>{{const b={K}.list.find(b=>b.type==="{t}");window.__b=b;return [b.x,b.z,b.ent.x,b.ent.z]}})()'); put(0, b[2] + (b[2] - b[0]) * .15, b[3] + (b[3] - b[1]) * .15); g.sim(2); press(0, 'A'); ok(f'{t}: panel opens', ev(f'{P}[0].panel&&{P}[0].panel.b===__b'))
        for t in ('burgers', 'carousel'):
            ev(f'{K}.cash=50'); open_thing(t); g.pick(0, 'Upgrade'); g.tick(2); ok(f'{t}: not without money', ev('__b.lv') == 0 and ev(f'{K}.cash') > 0); g.shot(t + '-poor'); ev(f'{K}.cash=60000'); g.sim(1)
            for lv in (1, 2):
                cost, c, pr = ev(f'{K}.upgradeCost(__b)'), ev(f'{K}.cash'), ev('__b.price'); press(0, 'A'); ok(f'{t}: asks first', ev('__b.lv') == lv - 1); g.shot(f'{t}-ask{lv}'); press(0, 'A'); ok(f'{t}: {lv + 1} stars', ev('__b.lv') == lv); ok(f'{t}: paid for', abs(c - ev(f'{K}.cash') - cost) < 460, (cost, c - ev(f'{K}.cash'))); ok(f'{t}: price goes up', ev('__b.price') > pr); g.tick(12); g.shot(f'{t}-{lv}')
            press(0, 'A'); press(0, 'A'); ok(f'{t}: no fourth star', ev('__b.lv') == 2); press(0, 'B'); g.tick(3); g.shot(t + '-done')
        press(0, 'Y'); press(0, 'RB'); g.shot('book'); press(0, 'B'); ok('goal is met', ev(f'!!{K}.goals.up1||{K}.list.some(b=>b.lv)')); g.sim(900); ok('park keeps running', ev(f'{K}.guests.length') > 3)
    if PART == 'jobs':
        begin(); ev(f'(async()=>{{const [J,D]=await Promise.all([import("./js/jobs.js"),import("./js/demo.js")]);window.__J=J;const o=D.demoPark(60).save();__game.G.begin(typeof o==="string"?JSON.parse(o):o);{K}.weather="sun";{K}.jobs.length=0;{K}.jobT=1e9}})()'); g.sim(3)
        def job(kind): ev(f'(()=>{{for(let i=0;i<12;i++)if(window.__j=__J.addJob({K},"{kind}"))break}})()'); return ev('!!__j')
        def near(n, d=1.6): put(n, *ev(f'[__j.x,__j.z+{d}]'))
        def paid(kind, v, c): d = ev(f'{K}.cash') - c; ok(f'{kind}: job done and paid', ev(f'!{K}.jobs.includes(__j)') and d > v - 30, d)
        HELP = lambda n=0: ev(f'{P}[{n}].help()')
        ok('a flower bed wilts', job('water')); near(0); g.tick(3); ok('help says water', 'water the flowers' in HELP(), HELP()); g.shot('water'); c = ev(f'{K}.cash'); g.hold(0, 'A'); g.sim(20); ok('watering takes a moment', ev('__j.fix') > .3); g.shot('watering'); g.sim(30); g.hold(0, 'A', False); paid('water', 20, c); g.shot('watered')
        ok('photo job', job('photo')); near(0, 2); g.tick(3); g.shot('photo'); c = ev(f'{K}.cash'); ok('help says photo', 'photo' in HELP()); press(0, 'A'); paid('photo', 25, c); g.shot('photod')
        ok('hat job', job('hat')); near(0, 6); g.tick(3); g.shot('hat'); c = ev(f'{K}.cash'); x = ev('[__j.x,__j.z]'); near(0, 3); g.sim(12); y = ev('[__j.x,__j.z]'); ok('the hat blows away', abs(x[0] - y[0]) + abs(x[1] - y[1]) > 2, (x, y))
        for i in range(200):
            if not ev(f'{K}.jobs.includes(__j)'): break
            ev(f'(()=>{{const q={P}[0],dx=__j.x-q.x,dz=__j.z-q.z,r=Math.hypot(dx,dz)||1;__pads[0].axes=[dx/r,dz/r,0,0]}})()'); g.hold(0, 'B'); g.sim(5)
        g.hold(0, 'B', False); g.stick(0); ok('chasing catches it', i < 199, i); paid('hat', 30, c)
        ok('box job', job('crate')); near(0); g.tick(3); g.shot('crate'); press(0, 'A'); ok('box picked up', ev(f'{P}[0].carry===__j')); g.tick(3); g.shot('carry'); ok('help says where', 'Take the box' in HELP(), HELP()[:80]); press(0, 'A'); ok('A puts it down', ev(f'!{P}[0].carry')); g.sim(2); near(1); g.sim(1); press(1, 'A'); ok('partner picks it up', ev(f'{P}[1].carry===__j')); c = ev(f'{K}.cash'); put(1, *ev('[__j.b.x+__j.b.w*2+1,__j.b.z]')); g.sim(2); paid('crate', 45, c)
        ok('lost child job', job('child')); near(0); g.tick(3); g.shot('child'); press(0, 'A'); ok('child follows', ev(f'{P}[0].carry===__j')); g.stick(0, 1, 0); g.sim(20); g.stick(0); g.shot('lead'); ok('stays close', ev(f'Math.hypot(__j.x-{P}[0].x,__j.z-{P}[0].z)') < 4)
        press(0, 'X'); ok('menus still open while leading', ev(f'!!{P}[0].panel')); press(0, 'B'); g.sim(3); ok('and the child waits', ev(f'{P}[0].carry===__j')); c = ev(f'{K}.cash'); put(0, *ev('[__j.home.x-2.5,__j.home.z+3]')); g.shot('home'); put(0, *ev('[__j.home.x,__j.home.z+1]')); g.sim(3); paid('child', 60, c); g.shot('homed')
        ok('jobs are counted', ev(f'{K}.flags.jobs') == 5, ev(f'{K}.flags.jobs')); n = ev(f'{K}.guests.length'); ev(f'{K}.jobT=0'); g.sim(4000); ok('jobs turn up by themselves', ev(f'{K}.jobN') > 7, ev(f'{K}.jobN')); ok('never too many', ev(f'{K}.jobs.length') <= 4)
        T = ev('document.getElementById("hud").textContent'); ok('top line says earning or losing', 'a day' in T, T); T = ev('document.getElementById("goal").textContent'); ok('helper has a tip', 'Tip:' in T, T); g.shot('hud'); ev(f'{K}.day=6'); press(0, 'Y'); g.shot('money'); press(0, 'B')
        ev('__game.G.toTitle()'); g.tick(2); g.shot('start'); ev('__game.G.begin(null,null,true)'); g.sim(3); ok('relaxed park', ev(f'{K}.easy')); ev(f'{K}.cash=-200'); g.sim(1200); ok('the bank helps instead of closing', ev(f'{K}.cash') > 1000 and not ev(f'{K}.closed'), ev(f'{K}.cash')); press(0, 'Y'); ev(f'{P}[0].panel.tab=6'); g.shot('game'); g.pick(0, 'Money'); ok('money can be switched to normal', not ev(f'{K}.easy'))
    if PART == 'asks':  # guests who ask for something, and the sticker book
        begin(); ev(f'(async()=>{{const [J,D]=await Promise.all([import("./js/asks.js"),import("./js/demo.js")]);window.__A=J;const o=D.demoPark(60).save();__game.G.begin(typeof o==="string"?JSON.parse(o):o);{K}.weather="sun";{K}.jobs.length=0;{K}.jobT={K}.askT=1e9;{K}.cash=9000;{K}.guests.length=60}})()'); g.sim(3); put(0, 0, 40); put(1, 3, 40); g.sim(2)
        HELP = lambda n=0: ev(f'{P}[{n}].help()'); book = lambda: ev(f'({K}.flags.stickers||[]).length')
        def ask(w): ev(f'{K}.jobs.length=0'); ev(f'(()=>{{window.__j=null;for(let i=0;i<20&&!__j;i++)window.__j=__A.addAsk({K},"{w}",{{x:0,z:44}})}})()'); return ev('!!__j')
        def yes(n=0): put(n, *ev('[__j.x,__j.z+1.6]')); g.tick(2); h = HELP(n); press(n, 'A'); return 'sure' in h and ev('__j.on')
        def done(w, s, c): ok(f'{w}: done, paid and a new sticker', ev(f'!{K}.jobs.includes(__j)') and book() == s + 1 and ev(f'{K}.cash') > c + 20, (book(), s))
        ok('a guest wants flowers', ask('plant')); put(0, 14, 44); ev(f'{P}[1].x=60'); g.sim(150); ok('they walk up to you', ev(f'Math.hypot(__j.x-{P}[0].x,__j.z-{P}[0].z)') < 3.5); g.tick(3); g.shot('ask'); ok('and say it', 'Could you put' in HELP(), HELP()); ok('A says yes', yes()); g.tick(3); ok('help shows the way', 'Put ' in HELP(), HELP()); put(0, 0, 44); g.tick(5); g.shot('wish'); s, c = book(), ev(f'{K}.cash')
        ev(f'(()=>{{const p={K},b=__j.b;for(let r=1;r<3;r++)for(let z=b.cz-r;z<b.cz+b.d+r;z++)for(let x=b.cx-r;x<b.cx+b.w+r;x++)if(p.build(__j.item,x,z,0).ok)return}})()'); g.sim(2); done('plant', s, c); g.tick(4); g.shot('sticker')
        ok('come ride with me', ask('ride')); ok('yes to the ride', yes()); s, c = book(), ev(f'{K}.cash'); ev(f'{K}.cash=9000'); ev(f'{P}[0].go(__j.b)'); g.sim(30); g.shot('ridewith'); 
        for i in range(40):
            g.sim(50)
            if not ev(f'{K}.jobs.includes(__j)'): break
        done('ride', s, 8000); ev(f'(q=>{{q.off();q.mode="walk"}})({P}[0])'); g.sim(5)
        ok('fetch a snack', ask('snack')); ok('yes to the snack', yes()); s, c = book(), ev(f'{K}.cash'); put(0, *ev('[__j.b.x,__j.b.z+3]')); g.sim(3); ok('picked up', ev('__j.got') == 0); g.tick(3); g.shot('snack'); ok('help says take it back', 'Take the' in HELP(), HELP()); put(0, *ev('[__j.x+1,__j.z+1]')); g.sim(3); done('snack', s, c)
        ok('lost guest', ask('lead')); ok('yes to leading', yes() and ev(f'{P}[0].carry===__j')); s, c = book(), ev(f'{K}.cash'); g.tick(2); g.shot('leadask'); ev('(()=>{__j.x=__j.home.x;__j.z=__j.home.z})()'); put(0, *ev('[__j.home.x,__j.home.z+1]')); g.sim(4); done('lead', s, c)
        ok('new colors', ask('paint')); ok('yes to colors', yes()); s, c = book(), ev(f'{K}.cash'); ev('__j.b.paint=((__j.b.paint|0)+1)%6'); g.sim(2); done('paint', s, c)
        ok('jump together', ask('hop')); ok('yes to jumping', yes()); s, c = book(), ev(f'{K}.cash'); put(1, *ev('[__j.x-1.5,__j.z+1.5]')); g.sim(15); press(0, 'A'); g.sim(20); ok('one alone is not enough', ev(f'{K}.jobs.includes(__j)')); g.hold(0, 'A'); g.hold(1, 'A'); g.sim(2); g.hold(0, 'A', False); g.hold(1, 'A', False); g.sim(3); done('hop', s, c); g.tick(3); g.shot('hop')
        ok('no thanks is fine', ask('hop')); put(0, 60, 0); put(1, 60, 4); g.sim(4000); ok('they give up by themselves', ev(f'!{K}.jobs.includes(__j)'))
        press(0, 'Y'); ev(f'{P}[0].panel.tab=4'); g.tick(3); g.shot('book'); ok('book counts them', '<b>6</b> of 24' in ev('document.getElementById("p0").innerHTML')); press(0, 'B')
        n = 0
        while book() < 24 and n < 60: n += 1; ask('paint'); ev(f'__A.askDone({K},__j)')
        g.sim(2); ok('the book fills without doubles', n == 18 and ev(f'new Set({K}.flags.stickers).size') == 24, n); ask('paint'); ev(f'__A.askDone({K},__j)'); ok('and still pays when full', book() == 24); press(0, 'Y'); ev(f'{P}[0].panel.tab=4'); g.tick(3); g.shot('full'); press(0, 'B')
        ev(f'{K}.askT=0'); g.sim(4000); ok('they come by themselves', ev(f'{K}.flags.asks') >= 25); ok('at most two', ev(f'{K}.jobs.filter(j=>j.kind==="ask").length') <= 2)
    if PART == 'night':  # evening and the fireworks show
        begin(); ev(f'{K}.cash=9e5;{K}.weather="sun";0'); put(0, 0, 50); put(1, 6, 50); r = ev(f'{K}.build("rockets",22,40,0).ok'); ok('stage is built', r); T = f'{K}.list.find(b=>b.type==="rockets")'
        for t, x, z in [('lamp', 28, 41), ('carousel', 32, 38), ('burgers', 27, 43)]: ev(f'{K}.build("{t}",{x},{z},0).ok')
        x, z = ev(f'[{T}.x,{T}.z]'); at = lambda: (put(0, x, z + 5.5, 3.14), put(1, x + 9, z + 7, 3.14), g.sim(2)); at(); g.tick(2); g.shot('day'); ok('dark is off by day', ev('__game.view.night.k') == 0)
        cash = ev(f'{K}.cash'); press(0, 'A'); g.sim(2); ok('no show by day', ev(f'!{K}.show&&{P}[0].mode==="walk"') and ev(f'{K}.cash') >= cash - 5); g.shot('dayno')
        ev(f'{K}.clock=76;0'); g.tick(80); at(); g.tick(2); g.shot('sunset'); ev(f'{K}.clock=88;0'); g.tick(160); at(); g.tick(2); g.shot('dark'); ok('it is dark', ev('__game.view.night.k') == 1, ev('__game.view.night.k')); ok('bulbs are lit', ev('__game.view.night.fixed.k') > 100, ev('__game.view.night.fixed.k'))
        press(0, 'A'); g.sim(1); ok('A starts the show', ev(f'!!{K}.show&&{P}[0].mode==="boom"')); g.tick(2); g.shot('invite'); press(1, 'RB'); g.sim(1); ok('RB joins from the other side', ev(f'{P}[1].mode') == 'boom'); g.sim(12, 33); press(0, 'A'); g.tick(12); press(1, 'X'); g.tick(34); g.shot('two')
        n = ev(f'{K}.show.hearts'); g.sim(20, 33); ev('__press(0,0,1);__press(1,3,1);0'); g.sim(2, 33); ev('__press(0,0,0);__press(1,3,0);0'); ok('together makes a heart', ev(f'{K}.show.hearts') == n + 1, ev(f'{K}.show.hearts')); g.tick(46); g.shot('heart'); press(1, 'B'); g.sim(1); ok('B leaves, back where they stood', ev(f'{P}[1].mode==="walk"&&Math.hypot({P}[1].x-({x + 9}),{P}[1].z-({z + 7}))<3')); g.tick(2); g.shot('oneleft'); g.sim(800, 33); ok('the show ends', ev(f'!{K}.show&&{P}[0].mode==="walk"&&{K}.flags.shows===1')); g.tick(3); g.shot('after')
        at(); press(0, 'A'); g.sim(1); ok('one show a night', ev(f'!{K}.show&&{K}.day===1')); g.shot('again')
        ev('__game.G.setNight(false);0'); g.tick(200); ok('night can be switched off', ev('__game.view.night.k') == 0, ev('__game.view.night.k')); g.tick(2); g.shot('off'); ok('switch is remembered', ev('Object.keys(localStorage).some(k=>/night/.test(k)&&/off/.test(localStorage[k]))'))
    if PART == 'dress':  # colors, names, clothes
        begin(); ev(f'{K}.cash=9e5;0'); put(0, -2, 40); put(1, 30, 30); place(0, 0, 'Carousel'); g.sim(2); press(0, 'A'); put(0, 0, 50, 1.57); place(0, 2, 'Burger'); g.sim(2); press(0, 'A'); press(0, 'B'); T = lambda t: f'{K}.list.find(b=>b.type==="{t}")'
        def line(name):  # move down to a line of the open menu
            for _ in range(20):
                if ev(f'(()=>{{const q={P}[0],V=__game.G.ui.make(q);return (V.items[q.panel.sel].l||"").includes("{name}")}})()'): return True
                g.nav(0, 0, 1)
        for t, base in [('carousel', 'Carousel'), ('burgers', 'Burger')]:
            ev(f'__game.G.ui.open({P}[0],"thing",{T(t)});0'); g.sim(1); ok(f'{t}: has colors', line('Colors')); g.shot(f'{t}0'); g.nav(0, 1, 0); g.nav(0, 1, 0); g.tick(3); ok(f'{t}: color changes', ev(f'{T(t)}.paint') == 2); g.shot(f'{t}1'); g.nav(0, -1, 0); g.nav(0, -1, 0); g.nav(0, -1, 0); ok(f'{t}: colors go round', ev(f'{T(t)}.paint') == 10); g.tick(3); g.shot(f'{t}2')
            ok(f'{t}: has a name', line('Name')); g.nav(0, 1, 0); ok(f'{t}: ready-made name', ev(f'{T(t)}.name') .startswith('Royal ' + base), ev(f'{T(t)}.name')); g.shot(f'{t}3'); g.nav(0, -1, 0); ok(f'{t}: first name comes back', ev(f'{T(t)}.name==={T(t)}.it.name')); g.nav(0, 1, 0); press(0, 'A'); g.sim(1); ok(f'{t}: letters open', ev(f'{P}[0].panel.kind') == 'rename')
            for _ in range(24): g.nav(0, 0, 1)
            ev(f'{P}[0].panel.text="";{P}[0].panel.sel=0;0'); press(0, 'A'); g.nav(0, 1, 0); press(0, 'A'); g.sim(1); ok(f'{t}: big letter, then small', ev(f'{P}[0].panel.text') == 'Ab', ev(f'{P}[0].panel.text')); g.shot(f'{t}4')
            for _ in range(30): press(0, 'A')
            ok(f'{t}: long names stop', ev(f'{P}[0].panel.text.length') == 18); press(0, 'Y'); g.sim(1); ok(f'{t}: Y saves it, back to the ride', ev(f'{T(t)}.name') == 'A' + 'b' * 17 and ev(f'{P}[0].panel.kind') == 'thing'); g.shot(f'{t}5')
            press(0, 'A'); ev(f'{P}[0].panel.text="<b>x";0'); press(0, 'Y'); g.sim(1); g.tick(2); ok(f'{t}: odd letters are harmless', '<b>x' in ev(f'document.body.innerText')); press(0, 'A'); press(0, 'B'); g.sim(1); ok(f'{t}: B keeps the old name', ev(f'{T(t)}.name') == '<b>x' and ev(f'{P}[0].panel.kind') == 'thing'); press(0, 'B')
        g.sim(600); press(0, 'Y')
        while ev(f'{P}[0].panel.tab') != 5: press(0, 'RB')
        g.shot('you'); n = ev('Object.keys(__game.G.ui.make(__game.G.players[0]).items).length')
        for i in range(n): g.nav(0, 1, 0); g.nav(0, 1, 0); i in (2, 5, 8) and g.shot(f'you{i}'); g.nav(0, 0, 1)
        g.tick(3); press(0, 'B'); g.tick(5); g.shot('dressed'); ok('clothes change', ev(f'{P}[0].look.outfit') == 2 and ev(f'{P}[0].look.pants') == 2 and ev(f'{P}[0].look.face') == 2)
    if PART == 'unlock':  # things you earn with stars and stickers
        T = lambda t: f'{K}.list.find(b=>b.type==="{t}")'; begin(); names = lambda: ev('document.getElementById("p0").innerText'); g.sim(3); put(0, 0, 40); put(1, 3, 40); ev(f'{K}.cash=90000')
        def page(tab): press(0, 'X'); ev(f'{P}[0].panel.tab={tab};{P}[0].panel.sel=0'); g.tick(2); return names()
        t = page(0); ok('a new park does not list what is not earned', t.count('Haunted') == 1 and 'Log Flume' not in t); ok('but says what comes next', 'Next surprise: Haunted House' in t, t[-120:]); press(0, 'B'); ok('and the rules refuse it', not ev(f'{K}.build("haunt",30,20,0).ok'))
        t = page(3); ok('stickers are named too', 'Golden Bunny at 8 stickers' in t, t[-160:]); g.shot('locked'); press(0, 'B')
        ev(f'(async()=>{{const D=await import("./js/demo.js");const d=D.demoPark(80);for(let i=0;i<300;i++)d.update(1/30);const o=d.save();const q=typeof o==="string"?JSON.parse(o):o;delete q.flags.best;delete q.flags.open;__game.G.begin(q);{K}.weather="sun";{K}.askT=1e9;{K}.jobT=1e9;{K}.jobs=[];{K}.cash=90000}})()'); g.sim(120); t = ev('document.body.innerText'); ok('an older park gets what it has earned', 'Surprise! You can now build' in t and ev(f'{K}.can("haunt")&&{K}.can("pizza")'), ev(f'{K}.flags.best')); g.shot('toast'); put(0, 0, 40); put(1, 3, 40)
        t = page(0); ok('now it is listed and marked new', 'Haunted House' in t and 'New!' in t); g.shot('new'); ev(f'{P}[0].panel.sel=7'); g.tick(2); ev(f'{P}[0].panel.sel=8'); g.tick(2); g.shot('new2'); press(0, 'B'); ev(f'{K}.flags.best=100;{K}.flags.stickers=[...Array(24).keys()]'); page(3); g.shot('all3'); press(0, 'B')
        ev(f'{K}.flags.best=100;{K}.flags.stickers=[...Array(24).keys()]'); g.sim(60); ok('nothing left to earn', ev(f'!{K}.nextStar("ride")&&!{K}.nextStick()'))
        spot = f'''window.__put=t=>{{const p={K};for(let r=0;r<4;r++)for(let z=2;z<60;z++)for(let x=2;x<70;x++){{const c=p.check(t,x,z,r);if(!c.ok)continue;const b=p.build(t,x,z,r).b||p.list[p.list.length-1];p.links&&p.links();if(p.list.includes(b)&&b.type===t&&(b.ent||!b.q))return b;p.sell(b)}}return null}};0'''
        ev(spot)
        for k in ('floss', 'pizza', 'haunt', 'flume', 'train', 'windmill', 'pond', 'dino', 'castle', 'goldbun', 'rainbow', 'statue'): ok(f'{k} can be built', ev(f'!!__put("{k}")'))
        for k, n in (('haunt', 90), ('flume', 60), ('train', 60)):
            ev(f'(b=>{{b.broken=0;b.wear=0;{P}[0].go(b)}})({T(k)})'); 
            for i in range(60):
                g.sim(20)
                if ev(f'{P}[0].on&&{T(k)}.state==="run"'): break
            ok(f'player rides the {k}', ev(f'{P}[0].on')); g.sim(n); g.tick(20); g.shot(k + '1'); press(0, 'X'); g.sim(80); g.tick(15); g.shot(k + '2'); press(0, 'X'); g.sim(40); g.tick(15); g.shot(k + '3'); press(0, 'B'); g.sim(5)
        n = ev(f'{K}.list.length'); ev(f'(()=>{{const o=JSON.parse(JSON.stringify({K}.save()));__game.G.begin(o)}})()'); g.sim(5); ok('all of it is saved', ev(f'{K}.list.length') == n and ev(f'["haunt","castle","statue"].every(t=>{K}.list.some(b=>b.type===t))'))
    if PART == 'move':
        T = f'{K}.list.some(b=>b.type==="coaster")'; hud = lambda: ev('document.getElementById("h0").innerText')
        begin(); put(0, -2, 24, 3.14); put(1, 6, 30); g.tick(3)
        ev(f'window.__pl=Object.getPrototypeOf({K}).planner;{K}.planner=function*(){{yield;return null}}'); place(0, 0, 'Big coaster'); seek(); h = hud(); ok('says so when it does not fit', 'No room for the big coaster' in h, h[:90]); press(0, 'A'); g.sim(3); ok('and A does not build it there', not ev(T) and ev(f'{P}[0].mode') == 'place'); g.shot('nofit'); put(1, 60, 60); g.tick(60); g.shot('nofitsplit'); put(1, 6, 30); g.tick(30)
        press(0, 'RB'); seek(); h = hud(); ok('turned by hand, it says turning may help', 'this way round' in h, h[:90]); press(0, 'B')
        # only one far corner of the search works: it should hop there
        ev(f'{K}.planner=function*(b,s,q){{yield;return b.cx%4===1?yield* __pl.call(this,b,s,q):null}}'); place(0, 0, 'Little coaster'); seek(); ok('hops to a place that does fit', ev(f'{P}[0].look4.state') == 'ok' and ev(f'{P}[0].look4.at[0]%4') == 1, ev(f'{P}[0].look4.state+{P}[0].look4.at')); at = ev(f'{P}[0].look4.at'); press(0, 'A'); g.sim(2); ok('and is built just there', ev(f'(()=>{{const b={K}.list.find(b=>b.type==="coaster");return b&&[b.cx,b.cz,b.rot]}})()') == [at[0], at[1], at[4]]); ok('ready to say yes to', ev(f'({P}[0].panel||{{}}).show') == 'little')
        c = ev(f'{K}.cash'); ev(f'{K}.planner=function*(){{yield;return null}};{K}.thingV++'); g.sim(5); n = ev(f'({P}[0].panel||{{}}).note'); ok('says so if the room is lost while choosing', 'does not fit' in (n or ''), n); wait_plans(); g.tick(2); L = ev('__game.G.ui.make(' + P + '[0]).items.map(q=>q.l).join("|")'); ok('sizes that do not fit are not in the menu', 'coaster' not in L and 'Move it' in L.split('|')[0], L); g.shot('nonefit')
        ev(f'{K}.planner=function*(b,s,q){{yield;return s==="big"?null:yield* __pl.call(this,b,s,q)}};{K}.thingV++'); g.tick(1); wait_plans(); g.tick(2); L = ev('__game.G.ui.make(' + P + '[0]).items.map(q=>q.l).join("|")'); ok('sizes that fit are', 'Little' in L and 'Medium' in L and 'Big' not in L, L); g.shot('somefit'); o = ev(f'(()=>{{delete {K}.planner;const b={K}.list.find(b=>b.type==="coaster");return [b.x,b.z,b.id]}})()')
        g.pick(0, 'Move it'); g.sim(2); ok('A picks the station up to move it', ev(f'{P}[0].mode') == 'place' and not ev(T), ev(f'{P}[0].mode+{P}[0].want')); ok('moving gives the money back', abs(ev(f'{K}.cash') - c - 1200) < 30, ev(f'{K}.cash') - c); g.shot('moving')
        put(0, -2, 0, 3.14); g.sim(1); press(0, 'A'); seek(); g.sim(3)
        ok('it is shown at the new spot', ev(f'{P}[0].panel&&{P}[0].panel.show') == 'little' and ev(f'(()=>{{const b={K}.list.find(b=>b.type==="coaster");return Math.hypot(b.x-({o[0]}),b.z-({o[1]}))}})()') > 8, ev(f'({P}[0].panel||{{}}).note+{P}[0].err')); g.tick(40); g.shot('moved')
        g.pick(0, 'Move it'); g.sim(1); ok('the outline can be moved too', ev(f'{P}[0].mode+{P}[0].want') == 'placelittle'); press(0, 'B'); g.tick(2); ok('B while moving leaves no station', ev(f'{P}[0].mode') == 'walk' and not ev(T)); ok('and no outline', ev('__game.view.plans[0].q.count') == 0)
        ev(f'{K}.cash=30000'); place(0, 0, 'Big coaster'); ev(f'{K}.cash=3000'); seek(); h = hud(); ok('says how much is missing', 'more' in h and 'You need' in h, h[:90]); press(0, 'A'); g.sim(2); ok('and does not start what you cannot pay for', not ev(T)); press(0, 'B'); ev(f'{K}.cash=500'); place(0, 0, 'Draw a coaster'); g.sim(2); press(0, 'A'); ok('nor a station', not ev(T)); press(0, 'B')
        # a busy park, walking about: whatever is shown green can be built, for the price shown
        ev('(async()=>{const D=await import("./js/demo.js");const o=D.demoPark(60).save();__game.G.begin(typeof o==="string"?JSON.parse(o):o)})()'); g.sim(3); ev(f'{K}.weather="sun"'); C = dict(built=0, no=0, wrong=0, price=0); import random; R = random.Random(4)
        for i in range(24):
            size = ['little', 'middle', 'big'][i % 3]; put(0, R.uniform(-60, 60), R.uniform(-50, 50), R.uniform(0, 6)); ev(f'{K}.cash=60000;{P}[0].panel=null;{P}[0].startPlace("coaster","{size}")'); seek(); i < 6 and g.shot(f'busy{i}{size}'); st = ev(f'{P}[0].look4.state'); t = ev(f'({P}[0].chk||{{}}).total'); w = ev(f'{K}.cash+{K}.today.build'); n = ev(f'{K}.list.filter(b=>b.type==="coaster").length'); w = ev(f'{K}.today.build'); press(0, 'A'); g.sim(1)
            if st != 'ok': C['no'] += 1; C['wrong'] += ev(f'{K}.list.filter(b=>b.type==="coaster").length') != n; continue
            press(0, 'A'); g.sim(1); C['built'] += 1
            if ev(f'({P}[0].panel||{{}}).kind') != 'made': C['wrong'] += 1; print(ev(f'({P}[0].panel||{{}}).kind+{P}[0].err')); continue
            C['price'] += abs(w - ev(f'{K}.today.build') - t) > 60; ev(f'(()=>{{const b={P}[0].panel.b;{P}[0].panel=null;{P}[0].mode="walk";{K}.sell(b)}})()'); g.sim(1)
        ok('in a busy park, green always means it can be built', C['built'] > 5 and not C['wrong'] and not C['price'], C)
    if PART == 'coaster':
        begin(); put(0, -2, 24, 3.14); put(1, 6, 30); press(0, 'X'); g.tick(3); T = ev('__game.G.ui.make(' + P + '[0]).items.map(q=>q.html).join(" ")'); ok('the build menu lists every coaster', all(n in T for n in ('Little coaster', 'Medium coaster', 'Big coaster', 'Draw a coaster'))); g.shot('menu'); ev(f'{P}[0].panel.sel=8'); g.shot('menu2'); press(0, 'B')
        for size, cost in (('Little', 3500), ('Medium', 4600), ('Big', 7800)):
            c = ev(f'{K}.cash'); place(0, 0, size + ' coaster'); seek(); g.tick(3); g.shot('place' + size); ok(size + ' outline while placing', ev('__game.view.plans[0].q.count') > 40); press(0, 'A'); g.sim(2)
            ok(size + ' coaster is shown before paying', ev(f'!!{P}[0].panel.show') and c - ev(f'{K}.cash') < 1600, ev(f'{P}[0].panel.note')); g.tick(60); ok('its outline is on the ground', ev('__game.view.plans[0].q.count') > 40); g.shot('preview' + size)
            if size == 'Little':
                press(0, 'B'); ok('B cancels and gives all the money back', ev(f'!{P}[0].panel') and ev(f'!{K}.list.some(b=>b.type==="coaster")') and abs(ev(f'{K}.cash') - c) < 60, ev(f'{K}.cash')); g.tick(2); ok('the outline goes away', ev('__game.view.plans[0].q.count') == 0)
                place(0, 0, size + ' coaster'); seek(); press(0, 'A'); g.sim(2)
            if size != 'Medium': put(1, 60, 60); g.tick(60); g.shot('split' + size); put(1, -4, 26); g.tick(60); g.shot('near' + size)
            press(0, 'A')
            ok(size + ' coaster builds itself', ev(f'{P}[0].panel&&{P}[0].panel.kind') == 'made', ev(f'({P}[0].panel||{{}}).note+{P}[0].err')); d = c - ev(f'{K}.cash'); ok('for about the menu price', abs(d - cost) < cost * 0.25, d); g.tick(5); g.shot('built' + size)
            press(0, 'B'); ev(f'(()=>{{const p={K},b=p.list.find(b=>b.type==="coaster"&&b.open);p.sell(b);p.cash=15000}})()'); put(0, -2, 24, 3.14); g.sim(3)
        ev(f'{P}[0].startPlace("coaster")'); seek(); g.shot('station'); press(0, 'A'); ok('station opens the coaster menu', ev(f'{P}[0].panel&&{P}[0].panel.kind') == 'pick', ev(f'{P}[0].err')); wait_plans(); g.shot('pick')
        PL = f'Object.values({P}[0].panel.plans).map(q=>q&&Math.round(q.cost))'; q = ev(PL); ok('all three sizes fit an empty park', all(q), q); w = ev(f'{K}.today.goals||0'); c = ev(f'{K}.cash'); press(0, 'A'); g.sim(3); ok('one press builds the little one', ev(f'{P}[0].panel&&{P}[0].panel.kind') == 'made' and ev(f'{P}[0].panel.b.open'), ev(f'{P}[0].err')); ok('and costs what it said', abs(c + ev(f'{K}.today.goals||0') - w - ev(f'{K}.cash') - q[0]) < 12, c - ev(f'{K}.cash')); g.tick(20); g.shot('littlemade'); press(0, 'B'); g.tick(30); g.shot('little')
        ev(f'(()=>{{const p={K},b=p.list.find(b=>b.type==="coaster");p.reopenTrack(b);b.F.forEach(q=>q.old=false);while(p.undraw(b,"F"));p.cash=60000;const h=b;{P}[0].x=b.x;{P}[0].z=b.z+6}})()'); g.sim(2); press(0, 'A'); wait_plans()
        g.pick(0, 'Draw it myself'); ok('or draw it yourself', ev(f'{P}[0].mode') == 'draw', ev(f'{P}[0].err')); g.tick(10); g.shot('draw0')
        press(0, 'Y'); ok('cannot join up yet, says why', ev(f'{P}[0].err') != '', ev(f'{P}[0].err'))
        pilot(0, 60, 0, -1); g.sim(120); g.tick(12); g.shot('draw1'); h = ev('document.getElementById("h0").innerText'); ok('high up, it says how to come down', 'stick down' in h, h.replace(chr(10), ' ')); y = ev(f'{K}.head({P}[0].b,"F").y'); g.stick(0, 0, 1); g.hold(0, 'A'); g.sim(30); h = ev('document.getElementById("h0").innerText'); ok('says to keep holding while it bends over', 'Keep holding' in h, h[:200]); g.sim(150); g.hold(0, 'A', False); g.stick(0); y2 = ev(f'{K}.head({P}[0].b,"F").y'); ok('and pulling the stick down does come down', y2 < y - 5, (y, y2)); g.tick(12); g.shot('down'); n = ev(f'{P}[0].b.F.length'); ok('track grows', n > 15, n); g.hold(0, 'B'); g.sim(15); g.hold(0, 'B', False); ok('B takes it back', ev(f'{P}[0].b.F.length') < n - 5)
        press(1, 'RB'); ok('partner takes the other end', ev(f'{P}[1].mode+{P}[1].end') == 'drawB'); press(0, 'LB'); ok('cannot take an end in use', ev(f'{P}[0].end') == 'F'); pilot(1, 30, 0, 0); g.tick(20); g.shot('draw2'); ok('back end grows', ev(f'{P}[1].b.B.length') > 5)
        press(1, 'RB'); ok('RB leaves for later', ev(f'{P}[1].mode') == 'walk'); press(0, 'RB'); g.sim(3)
        # finish it from the rules, then join it up with the real button
        r = ev(f'''(()=>{{const p={K},b=p.list.find(b=>b.type==="coaster");while(p.undraw(b,"F"));while(p.undraw(b,"B"));b.spent=b.spent||0;p.cash=60000;const out=[];const go=(n,x,y)=>{{for(let i=0;i<n;i++){{const w=p.draw(b,"F",x,y);if(w){{out.push(w);break}}}}}};window.__go=go;
        const s=b.rot; go(8,0,0);go(40,0,1);go(6,0,-1);out.push(p.head(b,"F").y);return out}})()'''); print(r)
        put(0, *ev(f'(()=>{{const b={K}.list.find(b=>b.type==="coaster");return [b.x,b.z+6]}})()')); ev(f'{K}.jobs.length=0;{K}.jobT=1e9'); g.sim(2); press(0, 'A'); g.tick(3); g.shot('unfinished'); g.pick(0, 'Keep drawing'); ok('A carries on building', ev(f'{P}[0].mode') == 'draw'); g.sim(5); t = ev(f'(()=>{{const t=performance.now();const w={K}.finish({P}[0].b);{P}[0].b.ask=null;return [performance.now()-t,w]}})()'); print('finish took', t)
        for turn in (1, -1):
            if ev(f'{P}[0].b.open'): break
            for n in (20, 35, 50, 65, 80):
                w = ev(f'(()=>{{const p={K},b={P}[0].b;while(b.F.length>54)p.undraw(b,"F");__go({n},{turn},p.head(b,"F").y>14?-.6:0);return p.finish(b,true)}})()')
                if not w: break
            print(turn, n, w)
        ok('joined up', ev(f'{P}[0].b&&{P}[0].b.open')); ev(f'{K}.reopenTrack({K}.list.find(b=>b.type==="coaster"))'); g.sim(2)
        if ev(f'{P}[0].mode') != 'draw': press(0, 'A'); g.pick(0, 'Keep drawing')
        press(0, 'Y'); ok('Y joins it up and shows scores', ev(f'{P}[0].panel&&{P}[0].panel.kind') == 'made', ev(f'{P}[0].err')); g.shot('made'); press(0, 'A'); g.sim(400); ok('both on the train', ev(f'{P}.every(q=>q.on)'), ev(f'{P}.map(q=>q.mode)')); g.sim(200); g.tick(20); g.shot('chase')
        for v in (1, 2, 3): press(0, 'X'); g.tick(25); g.shot(f'view{v}')
        press(0, 'X'); lap = ev('(()=>{const b=__game.G.players[0].ride;let n=0;while(b.state!=="load"&&n<9000){__game.update(1/30);n++}return n/30})()'); ok('train comes home', lap < 250, lap); ok('controllers buzzed', ev('window.__buzzed') > 0, ev('window.__buzzed')); press(0, 'B'); press(1, 'B'); ok('off again', ev(f'{P}.every(q=>q.mode==="walk")')); g.tick(40); g.shot('after')
        press(0, 'A'); g.sim(1); print('panel', ev(f'{P}[0].panel&&{P}[0].panel.kind')); g.shot('cpanel'); ev(f'{P}[0].panel&&({P}[0].ride=null)'); g.pick(0, 'Sell it'); ok('selling asks first', ev(f'{K}.list.some(b=>b.type==="coaster")')); press(0, 'A'); ok('then sells', not ev(f'{K}.list.some(b=>b.type==="coaster")')); g.sim(5)
    if PART == 'people':
        HELP = lambda n: ev(f'document.getElementById("h{n}").innerText')
        begin(); ev(f'{K}.cash=50000'); put(0, -2, 24, 3.14); put(1, 6, 30); place(0, 0, 'Draw a coaster'); press(0, 'A'); g.sim(2); g.tick(20); ok('player 1 has the front', ev(f'{P}[0].mode+{P}[0].end') == 'drawF'); g.shot('drawstart'); h = HELP(1); ok('partner is offered help, not a second start', 'Help build' in h and 'Keep building' not in h, h)
        press(1, 'RB'); g.sim(2); ok('partner has the back', ev(f'{P}[1].mode+{P}[1].end') == 'drawB'); press(0, 'RB'); g.sim(2); ok('1 steps out', ev(f'{P}[0].mode') == 'walk'); put(0, *ev(f'(()=>{{const b={K}.list.find(b=>b.type==="coaster");return [b.x,b.z+6]}})()')); g.sim(2); press(0, 'A'); g.sim(2); ok('1 comes back to the free end', ev(f'{P}[0].mode==="draw"&&{P}[0].end!=={P}[1].end'), ev(f'{P}.map(q=>q.mode+q.end)'))
        ev('__pads[1].connected=false'); g.sim(60); g.tick(3); ok('says the controller is off', "Player 2's controller is off" in HELP(1), HELP(1)); ok('and lets go of the track', ev(f'{P}[1].mode') == 'walk'); g.shot('off'); g.sim(700); g.tick(2); ok('leaves after a while', ev(f'{P}[1].dev') is None and not ev(f'{P}[1].joined')); g.shot('left')
        ev('__pads[1].connected=true'); g.sim(3); press(1, 'A'); ok('can join again', ev(f'{P}[1].dev') == 'p1' and ev(f'{P}[1].joined')); press(0, 'RB'); g.sim(3)
        ev('__pads.forEach(p=>p.connected=false)'); g.sim(60); t = ev(f'{K}.clock'); g.sim(300); ok('the park waits when both are off', ev(f'{K}.clock') == t and ev(f'{P}.every(q=>q.joined)')); ev('__pads.forEach(p=>p.connected=true)'); g.sim(3); ok('and goes on again', ev(f'{K}.clock') > t)
        put(0, -2, 50); place(0, 0, 'Carousel'); press(0, 'A'); g.sim(3); b = f'{K}.list.find(b=>b.type==="carousel")'; ev(f'{P}[1].go({b})'); g.sim(900); ok('partner is on', ev(f'!!{P}[1].on')); ev(f'__game.G.ui.open({P}[0],"thing",{b})'); g.tick(2); g.pick(0, 'Sell it'); g.tick(2); t = ev('document.getElementById("p0").innerText'); ok('warns that the partner is riding', 'Player 2 is riding!' in t, t[-200:]); g.shot('riding'); press(0, 'B')
        g.sim(3); press(0, 'X'); 
        while ev(f'{P}[0].panel.tab') != 3: press(0, 'RB')
        g.nav(0, 0, 1); g.nav(0, 0, 1); g.tick(2); g.shot('pretty')
        q = ev('(()=>{const f=document.querySelector("#p0 .foot").getBoundingClientRect(),k=document.querySelector("#p0 .keys").getBoundingClientRect();return [f.bottom,k.top]})()'); ok('description fits above the buttons', q[0] <= q[1] + 1, q); press(0, 'B')
        ev(f'(()=>{{const p={K};p.snaps=[{{day:1,cash:9000,data:JSON.stringify(p.save(true))}}];p.day=5;p.cash=-50;p.loan=30000}})()'); g.sim(4200); ok('closed', ev(f'{K}.closed')); g.pg.close(); g.open(); press(0, 'A'); g.tick(3); g.shot('closedmenu'); ok('menu says so', 'closed by the bank' in ev('document.getElementById("mid").innerText')); g.pick(0, 'Go back in time'); ok('opens the closing screen', ev('__game.G.ui.mid&&__game.G.ui.mid.panel.kind') == 'over'); press(0, 'A'); ok('goes back to a good day', ev(f'!{K}.closed&&__game.G.scene==="play"'))
    if PART == 'money':
        begin(False); press(0, 'Y'); g.nav(0, 0, 1); l = ev(f'{K}.loan'); g.nav(0, 1, 0); ok('borrow', ev(f'{K}.loan') == l + 1000); g.nav(0, -1, 0); ok('pay back', ev(f'{K}.loan') == l); g.shot('solo-book'); press(0, 'B')
        ev(f'(()=>{{const p={K};p.snaps=[{{day:1,cash:9000,data:JSON.stringify(p.save(true))}}];p.day=5;p.cash=-50;p.loan=30000}})()'); g.sim(60); ok('out of cash starts the countdown', ev(f'{K}.red') > 0); g.shot('red'); g.sim(4000); ok('park closes', ev(f'{K}.closed')); ok('closing screen', ev('__game.G.ui.mid&&__game.G.ui.mid.panel.kind') == 'over'); g.shot('over'); press(0, 'A'); ok('go back works', ev(f'!{K}.closed&&{K}.cash>0&&__game.G.scene==="play"'))
        press(0, 'Y')
        while ev(f'{P}[0].panel.tab') != 2: press(0, 'RB')
        g.nav(0, 1, 0, 2); ok('hire two cleaners', ev(f'{K}.staff.length') == 2); g.sim(30); g.shot('staff')
        while ev(f'{P}[0].panel.tab') != 6: press(0, 'RB')
        t = ev(f'{K}.time'); g.pick(0, 'Stop the clock'); g.sim(30); ok('clock stops', ev(f'{K}.time') - t < 0.2); press(0, 'B'); place(0, 3, 'Tree'); press(0, 'A'); ok('can still build', ev(f'{K}.list.some(b=>b.type==="tree"&&!b.wild)')); g.shot('stopped'); press(0, 'B', 'Y'); g.pick(0, 'Start the clock'); g.sim(5); ok('clock goes again', ev(f'{K}.time') > t + .1); press(0, 'B')
        ev(f'{K}.weather="rain";{K}.wt=99'); g.sim(100); g.shot('rain')
    if PART == 'save':
        begin(); put(0, -2, 40); place(0, 0, 'Teacups'); press(0, 'A'); press(0, 'Y'); [press(0, 'RB') for _ in range(5)]; g.nav(0, 1, 0, 2); look = ev(f'JSON.stringify({P}[0].look)'); g.shot('you'); press(0, 'RB'); g.pick(0, 'Save now'); g.shot('game'); cash = ev(f'{K}.cash')
        ev('''void 0;window.__fakeNet=async(u,o)=>{const k=u.replace(/\\/json.*/,'').replace(/\\?.*/,'');if(o&&o.body!==undefined){(__net[k]=__net[k]||[]).push(o.body);return new Response('{}')}const id=k;return new Response((__net[k]||[]).map((m,i)=>JSON.stringify({id:i,event:'message',message:String(m)})).join('\\n'))};0''')
        g.pick(0, 'Copy this park'); g.pg.wait_for_function('__game.G.ui.mid&&__game.G.ui.mid.panel.kind==="sent"'); g.sim(1); g.shot('sent'); code = ev('__game.G.ui.mid.panel.code'); ok('code given', bool(code) and len(code) == 8, code); press(0, 'B'); g.tick(3); ok('menu closes', ev('!__game.G.ui.mid')); net = ev('JSON.stringify(__net)')
        g.pg.close(); g.open(); ok('still unlocked', ev('!window.__locked')); press(0, 'A'); g.shot('carry'); g.pick(0, 'Continue'); ok('saved park comes back', ev(f'{K}.list.some(b=>b.type==="teacups")')); ok('money close', abs(ev(f'{K}.cash') - cash) < 60); ok('costume comes back', ev(f'JSON.stringify({P}[0].look)') == look)
        ev(f'window.__net={net};window.__fakeNet=async(u,o)=>{{const k=u.replace(/\\/json.*/,"").replace(/\\?.*/,"");return new Response((__net[k]||[]).map((m,i)=>JSON.stringify({{id:i,event:"message",message:String(m)}})).join("\\n"))}};0'); press(0, 'Y'); [press(0, 'RB') for _ in range(6)]; ev(f'{P}[0].panel.tab=6'); g.pick(0, 'title screen'); g.sim(2); ok('back at the title', ev('__game.G.scene') == 'title'); ev('localStorage.removeItem("park-save");__game.G.savedO=null'); g.pick(0, 'Bring a park'); g.shot('code')
        for c in code: g.pick(0, f'<b>{c}</b>')
        g.pg.wait_for_function('__game.G.scene==="play"||(__game.G.ui.mid.panel.kind==="code"&&__game.G.ui.mid.panel.msg)', timeout=20000); g.sim(1); ok('park arrives by code', ev(f'__game.G.scene==="play"&&{K}.list.some(b=>b.type==="teacups")'), ev('__game.G.ui.mid&&__game.G.ui.mid.panel.msg'))
    if PART == 'nan': # a park saved by the version that could lose its money, opened again
        begin(); g.pg.on('dialog', lambda d: d.accept()); ev('(()=>{const G=__game.G,p=__game.demoPark(120);p.cash=6000;G.begin(JSON.parse(JSON.stringify(p.save())))})();0'); press(0, 'A'); ev(f'(()=>{{const p={K},d=p.day+2;while(p.day<d)p.update(.1);const b=p.list.find(b=>b.type==="toilets");b.price=1;p.upgrade(b)}})();0'); ok('restroom price is a number after an upgrade', ev(f'{K}.list.find(b=>b.type==="toilets").price') == 1); good = ev(f'{K}.cash')
        ev(f'(()=>{{const p={K},b=p.list.find(b=>b.type==="toilets");b.price=NaN;p.cash=NaN;p.today.shops=NaN;__game.G.save()}})();0'); ok('it was broken', ev('JSON.parse(localStorage.getItem("park-save")).cash') is None); g.tick(3); g.shot('broken'); ev('__game.G.save=()=>{};0'); g.pg.close(); g.open(); press(0, 'A'); g.shot('title'); g.pick(0, 'Continue'); g.tick(5); g.shot('mended'); c = ev(f'{K}.cash'); ok('the money is back', c is not None and good - 300 < c < good + 3000, (good, c)); ok('no NaN on screen', 'NaN' not in ev('document.body.innerText')); ok('it says so', 'We fixed the money' in ev('document.body.innerText'))
    if PART == 'speed':
        begin(); ev('__game.quick(0.3,3)'); press(0, 'Y'); ev(f'{P}[0].panel.tab=6'); g.pick(0, 'speed test'); ok('test starts', ev('!!__game.G.test')); g.tick(6, 60); g.shot('testing')
        for _ in range(60):
            if ev('__game.G.test.done'): break
            g.tick(6, 60)
        ok('seven rows, all real', ev('__game.G.test.done&&__game.G.test.rows.length===7&&__game.G.test.rows.every(r=>[r.fps,r.slow,r.work].every(v=>Number.isFinite(v)&&v>0))')); g.shot('results'); press(0, 'A'); ok('A goes back to our park', ev(f'__game.G.test===null&&{K}.guests.length<50')); g.tick(3)
        # sharpness adjusts itself
        ev('__game.auto.on=true'); w = ev('__game.size()[2]'); ok('starts sharp', w == 0, w)
        F = lambda ms, s: ev(f'(()=>{{for(let t=0;t<{s}*1000;t+={ms})__game.smooth({ms});return __game.size()[2]}})()'); ok('smooth play stays sharp', F(16.7, 60) == 0)
        a = F(22, 2.5); ok('a little slow: softens within 2.5 seconds', a >= 1, a); b = F(33, 6); ok('very slow: as soft as it goes', b == 4, b); c = F(16.7, 14); ok('smooth again: sharpens one step', c == 3, c); F(25, 3); d = F(16.7, 30); ok('that did not last, so it waits longer before trying again', d == 4, d)
        ev('__pads[1].axes=[1,-1,0,0];0'); press(1, 'A'); n = 0
        while not ev('__game.split()') and n < 40: g.sim(20); g.tick(1); n += 1
        ok('they walk apart: split screen', ev('__game.split()')); ev('__game.auto.at=[1,3];0'); ok('split screen keeps its own sharpness', F(16.7, 0.1) == 3, ev('__game.size()')); ok('and softens too', F(33, 6) == 4); ok('one view was left alone', ev('__game.auto.at[0]') == 1); g.stick(1); g.shot('soft'); r = ev('(()=>{const s=[];for(let i=0;i<4;i++){__game.tick(16);s.push(__game.renderer.info.render.calls)}return s})()'); ok('shadows every second picture', min(r[0], r[2]) > max(r[1], r[3]) + 6 or min(r[1], r[3]) > max(r[0], r[2]) + 6, r)
    g.done()
