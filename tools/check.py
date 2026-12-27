"""Drives the real page in a headless browser: password, joining, walking, split screen, riding, the speed test.
Usage: python tools/check.py OUTDIR play|speed [url]   (run both halves side by side)
The password comes from tools/password.txt, which stays out of the public repo."""
import sys, os, threading, functools, http.server
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
PART = sys.argv[2]; PW = open(os.path.join(ROOT, 'tools', 'password.txt')).read().strip()
url = sys.argv[3] if len(sys.argv) > 3 else f'http://127.0.0.1:{srv.server_port}/'
PADS = """window.__pads=[0,1].map(i=>({index:i,connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}));navigator.getGamepads=()=>window.__pads;
window.__press=(p,b,v)=>{window.__pads[p].buttons[b]={pressed:v,value:v?1:0}};"""
fails = []; errors = []
def ok(name, cond, info=''):
    print(('ok   ' if cond else 'FAIL ') + name, info); cond or fails.append(name)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--mute-audio', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
    pg = b.new_page(viewport=dict(zip(('width', 'height'), map(int, os.environ.get('VIEW', '640x360').split('x'))))); pg.set_default_timeout(120000)
    pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type in ('error', 'warning') and 'GPU stall' not in m.text and 'favicon' not in m.text else None)
    pg.add_init_script(PADS); pg.goto(url); pg.wait_for_function('window.__ready')
    shot = lambda n: pg.screenshot(path=os.path.join(OUT, n + '.png'))
    ev = pg.evaluate
    tick = lambda n, ms=33: ev(f'(()=>{{for(let i=0;i<{n};i++)__game.tick({ms})}})()')
    ok('locked at first', ev('window.__locked===true'))
    ev('__game.pause(true)')
    pg.fill('#lockin', 'wrong'); pg.keyboard.press('Enter'); ok('wrong password refused', ev('window.__locked===true'))
    pg.fill('#lockin', PW.title() + ' '); pg.keyboard.press('Enter'); ok('right password opens it', ev('window.__locked===false'))
    tick(3); shot('1-title')
    def press(pad, btn): ev(f'__press({pad},{btn},true)'); tick(1); ev(f'__press({pad},{btn},false)'); tick(1)
    press(1, 0); ok('second pad joins first as player 1', ev('__game.owner[0]') == 'p1'); press(0, 0); ok('both joined', ev('__game.owner.join()') == 'p1,p0')
    tick(20); shot('2-together')
    if PART == 'play':
        x0 = ev('__game.players[0].x'); ev('__pads[1].axes=[-1,0,0,0];__pads[0].axes=[1,0,0,0]'); tick(60)
        ok('left stick walks player 1 left', ev('__game.players[0].x') < x0 - 10); ok('views split when far apart', ev('__game.S.split')); ev('__pads.forEach(q=>q.axes=[0,0,0,0])'); tick(4); shot('3-split')
        ev('__pads[1].axes=[1,0,0,0];__pads[0].axes=[-1,0,0,0]'); tick(50); ok('views join again when close', not ev('__game.S.split')); ev('__pads.forEach(q=>q.axes=[0,0,0,0])')
        press(0, 2); ok('X starts the ride', ev("__game.S.mode") == 'ride')
        ev('__game.track.s=__game.track.length*0.13'); tick(12); shot('4-lift')
        ev('__game.track.s=__game.track.pos.findIndex((q,i)=>i>__game.track.top&&__game.track.tan[i].y<-0.6)/__game.track.N*__game.track.length'); tick(20); shot('5-drop')
        press(0, 2); tick(30); shot('6-front')
        lap = ev('(()=>{const t=__game.track;let q=0,s=t.s,d=0;while(d<t.length&&q<9999){const a=t.s;__game.world&&t.update(1/60);d+=(t.s-a+t.length)%t.length;q++}return q/60})()'); ok('train finishes a lap', 20 < lap < 150, f'{lap:.0f}s')
        ok('train speed sane', ev('Math.max(...__game.track.speed)') < 32, 'top %.0f, slowest %.1f' % (ev('Math.max(...__game.track.speed)'), ev('Math.min(...__game.track.speed)')))
        press(1, 1); ok('B gets off', ev("__game.S.mode") == 'walk')
    else:
        ev('__game.quick(0.3,3)'); press(1, 3); ok('Y starts the test', ev('!!__game.S.test')); tick(4); shot('7-testing')
        for _ in range(40):
            if ev('__game.S.test.done'): break
            tick(12, 60)
        ok('test finishes with 8 rows', ev('__game.S.test.done && __game.S.test.rows.length===8')); shot('8-results')
        ok('all numbers real', ev('__game.S.test.rows.every(r=>[r.fps,r.slow,r.work].every(v=>Number.isFinite(v)&&v>0))'))
        press(0, 0); ok('A leaves the results', ev('__game.S.test===null')); ok('guests back to 300', ev('__game.guests.count') == 300)
        ev('__game.guests.count=600'); tick(3); print('draw calls', ev('__game.renderer.info.render.calls'), 'triangles', ev('__game.renderer.info.render.triangles'))
    ok('no page errors', not errors, errors[:4]); b.close()
print('ALL PASSED' if not fails else f'{len(fails)} FAILED: {fails}')
