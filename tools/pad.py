"""Shared set-up for the browser checks: a local web server, a headless browser and two pretend controllers.
The password comes from tools/password.txt, which stays out of the public repo."""
import sys, os, threading, functools, http.server
import sys as _s; _s.stdout.reconfigure(encoding="utf8")
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
PW = open(os.path.join(ROOT, 'tools', 'password.txt')).read().strip()
PADS = """window.__pads=[0,1].map(i=>({index:i,connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),vibrationActuator:{playEffect:async()=>{window.__buzzed=(window.__buzzed||0)+1}}}));navigator.getGamepads=()=>window.__pads;
window.__press=(p,b,v)=>{window.__pads[p].buttons[b]={pressed:v,value:v?1:0}};
window.__net={};const rf=window.fetch;window.fetch=async(u,o)=>{u=String(u);if(!/ntfy/.test(u))return rf(u,o);if(window.__offline)throw new Error('offline');return window.__fakeNet(u,o)};"""
B = dict(A=0, B=1, X=2, Y=3, LB=4, RB=5, LT=6, RT=7)
class Game:
    def __init__(s, p, out, url=None, view='640x360'):
        s.out = out; os.makedirs(out, exist_ok=True); s.fails = []; s.errors = []
        if not url:
            srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start(); url = f'http://127.0.0.1:{srv.server_port}/'
        s.url = url; s.b = p.chromium.launch(args=['--mute-audio', '--enable-unsafe-swiftshader', '--use-angle=swiftshader']); s.ctx = s.b.new_context(viewport=dict(zip(('width', 'height'), map(int, view.split('x')))))
        s.open()
    def open(s):
        pg = s.pg = s.ctx.new_page(); pg.set_default_timeout(120000); pg.on('pageerror', lambda e: s.errors.append(str(e) + ' ' + str(getattr(e, 'stack', ''))[:300])); pg.on('console', lambda m: s.errors.append(m.text) if m.type in ('error', 'warning') and 'GPU stall' not in m.text and 'favicon' not in m.text else None)
        pg.add_init_script(PADS); pg.goto(s.url); pg.wait_for_function('window.__ready',timeout=60000); s.ev('__game.pause(true);__game.auto.on=false')
    def unlock(s): s.pg.fill('#lockin', PW); s.pg.keyboard.press('Enter'); s.tick(1)
    def ev(s, js): return s.pg.evaluate(js)
    def tick(s, n=1, ms=33): s.ev(f'(()=>{{for(let i=0;i<{n};i++)__game.tick({ms})}})()')           # with drawing
    def sim(s, n=1, ms=33): s.ev(f'(()=>{{for(let i=0;i<{n};i++)__game.update({ms}/1000);__game.G.ui.draw(.03)}})()')  # rules only, much faster
    def hold(s, pad, b, on=True): s.ev(f'__press({pad},{B[b]},{"true" if on else "false"})')
    def press(s, pad, *bs):
        for b in bs: s.hold(pad, b); s.sim(1); s.hold(pad, b, False); s.sim(1)
    def stick(s, pad, x=0, y=0): s.ev(f'__pads[{pad}].axes=[{x},{y},0,0]')
    def nav(s, pad, x, y, n=1):
        for _ in range(n): s.stick(pad, x, y); s.sim(1); s.stick(pad); s.sim(1)
    def pick(s, pad, text, who=None):  # move to the choice containing this text and press A
        w = who or f'__game.G.players.find(q=>q.dev==="p{pad}")'
        m = s.ev(f'(()=>{{const u=__game.G.ui,w=u.mid||{w},v=u.make(w),i=v.items.findIndex(q=>(q.html||(q.l+q.v)).includes({text!r}));return [i,w.panel.sel,v.cols||1]}})()')
        if m[0] < 0: raise Exception('no choice ' + text)
        s.ev(f'(()=>{{const u=__game.G.ui,w=u.mid||{w};w.panel.sel={m[0]}}})()'); s.press(pad, 'A')
    def shot(s, n): s.tick(2); s.pg.screenshot(path=os.path.join(s.out, n + '.png'))
    def ok(s, name, cond, info=''):
        print(('ok   ' if cond else 'FAIL ') + name, info); cond or s.fails.append(name)
    def done(s):
        s.ok('no page errors', not s.errors, s.errors[:4]); s.b.close(); print('ALL PASSED' if not s.fails else f'{len(s.fails)} FAILED: {s.fails}'); sys.exit(1 if s.fails else 0)
