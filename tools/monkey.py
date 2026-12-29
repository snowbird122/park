"""Two pretend players mashing every button at random, looking for crashes and broken rules.
Usage: python tools/monkey.py OUTDIR SEED [rich]"""
from pad import *
import time, json
seed = int(sys.argv[2]); rich = len(sys.argv) > 3
JS = """(n)=>{const G=__game.G,R=()=>{let s=window.__s=(window.__s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const bad=[],say=m=>{if(bad.length<6)bad.push(m+' @'+window.__n)},C=window.__c=window.__c||{};
for(let i=0;i<n;i++){window.__n=(window.__n||0)+1;const M=window.__m=window.__m||[{},{}];
for(const k of [0,1]){const m=M[k];if(!(m.t-->0)){m.t=3+R()*25|0;const a=R()*6.283,q=R();window.__pads[k].axes=q<.3?[0,0,0,0]:[Math.cos(a),Math.sin(a),0,0];for(const b of [0,1,2,3,4,5,6,7])window.__press(k,b,0);const w=R();const b=w<.55?0:w<.63?1:w<.76?2:w<.80?3:w<.86?4:w<.95?5:w<.97?6:7;if(R()<.8)window.__press(k,b,1);m.b=b}}
try{__game.update(.033);G.ui.draw(.03);if(window.__n%40==0)__game.tick(33)}catch(e){say('CRASH '+e.stack.slice(0,500));break}
const p=G.p;if(G.scene!=='play'||!p)continue;for(const q of G.players){const key=q.mode+(q.panel?'/'+q.panel.kind+(q.panel.tab??''):'');C[key]=(C[key]||0)+1;if(![q.x,q.y,q.z,q.yaw].every(isFinite))say('player NaN '+q.mode);if(q.y<-.01)say('under ground');if(q.on&&(!q.ride||!p.things.has(q.ride.id)))say('on a ride that is gone');if(q.mode==='draw'&&(!q.b||!p.things.has(q.b.id)))say('drawing a gone coaster');if(q.mode==='draw'&&q.b.open)say('drawing an open coaster')}
for(const q of G.players)if(q.held&&q.held===G.players[1-q.n].held)say('both hold the same thing');if(!isFinite(p.cash)||!isFinite(p.rating)||p.odd)say('cash NaN '+p.odd);for(const t of p.list)if(t.q&&!isFinite(t.price))say('price NaN '+t.type);if(p.cash!==Math.round(p.cash*100)/100&&0)say('cents');const[a,b]=G.players;if(a.mode==='draw'&&b.mode==='draw'&&a.b===b.b&&a.end===b.end)say('both on same end');
if(window.__n%30==0){for(const t of p.list){const on=G.players.filter(q=>q.on&&q.ride===t).length;if((t.players||0)!==on)say('seats '+t.type+' '+t.players+' vs '+on);for(let z=t.cz;z<t.cz+t.d;z++)for(let x=t.cx;x<t.cx+t.w;x++)if(p.grid[z*GW+x]!==t.id)say('grid mismatch '+t.type)}
for(const g of p.guests)if(!isFinite(g.x)||!isFinite(g.z)){say('guest NaN '+g.state);break}}
if(window.__n%600==0){try{const s=JSON.stringify(p.save()),L=__game.Park.load(JSON.parse(s));const l=L.list.length;if(l!==p.list.length)say('save loses things '+l+' '+p.list.length);for(let k=0;k<30;k++)L.update(.05)}catch(e){say('SAVE '+e.stack.slice(0,400))}}
if(bad.length>5)break}
return {n:window.__n,bad,scene:G.scene,mid:G.ui.mid&&G.ui.mid.panel.kind,day:G.p&&G.p.day,cash:G.p&&Math.round(G.p.cash),guests:G.p&&G.p.guests.length,things:G.p&&G.p.list.filter(b=>!b.wild).map(b=>b.type).reduce((o,t)=>(o[t]=(o[t]||0)+1,o),{}),open:G.p&&G.p.list.filter(b=>b.type==='coaster'&&b.open).length,C}}"""
with sync_playwright() as p:
    g = Game(p, sys.argv[1]); g.ctx.route('**/*', lambda r: r.continue_() if '127.0.0.1' in r.request.url else r.abort()); g.unlock()
    g.ev(f"import('./js/data.js').then(d=>{{window.__gw=d.GW;window.__s={seed}*7919}})"); js = JS.replace('GW', 'window.__gw')
    g.press(0, 'A'); g.pick(0, 'Start a'); g.press(1, 'A')
    if rich: g.ev('(()=>{const p=__game.demoPark(200),o=JSON.parse(JSON.stringify(p.save()));o.cash=90000;__game.G.begin(o)})()'); g.press(0, 'A'); g.press(1, 'A')
    t = time.time(); r = None
    while time.time() - t < 50:
        if rich: g.ev('(()=>{const G=__game.G,p=G.p;if(!p||G.scene!=="play"||p.show)return;let b=p.list.find(b=>b.type==="rockets");for(let z=2;!b&&z<40;z++)for(let x=2;!b&&x<40;x++)if(p.build("rockets",x,z,0).ok)b=p.list.find(b=>b.type==="rockets");const q=G.players[0];if(b&&!b.lifted&&q.mode==="walk"&&!q.panel){p.flags.lastShow=0;p.clock=88;p.cash+=200;q.launch(b)}})()')
        r = g.pg.evaluate(js, 1500)
        if r['bad']: break
        if r['scene'] != 'play' and not r['mid']: pass
    print('seed', seed, json.dumps(r)); g.shot(f'monkey{seed}'); g.errors[:] = [e for e in g.errors if 'ERR_FAILED' not in e]; g.ok('nothing broke', not r['bad'], r['bad']); g.done()
