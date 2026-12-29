"""Checks the zoom: right stick, split screen, the menu choice, that it is remembered, and a page the browser has magnified.
Usage: python tools/zoom.py OUTDIR [url]"""
from pad import *
with sync_playwright() as p:
    g = Game(p, sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None, os.environ.get('VIEW', '960x540')); ev, ok, press = g.ev, g.ok, g.press; P = '__game.G.players'
    rs = lambda pad, y, n=1, x=0: (ev(f'__pads[{pad}].axes=[0,0,{x},{y}]'), g.tick(n), ev(f'__pads[{pad}].axes=[0,0,0,0]'))
    high = lambda i=0: ev(f'__game.cams[{i}].cam.position.y')
    put = lambda n, x, z: ev(f'Object.assign({P}[{n}],{{x:{x},z:{z}}})')
    g.unlock(); press(0, 'A'); g.pick(0, 'Start a'); press(1, 'A'); ev('__game.G.begin(__game.demoPark(220).save?__game.demoPark(220).save():null);0'); g.tick(60)
    ev('__game.G.p.weather="sun";__game.G.p.askT=1e9;0'); put(0, 0, 30); put(1, 5, 30); g.tick(60); a = high(); g.shot('normal'); ok('starts at the usual distance', 22 < a < 25, a)
    ok('help line mentions zoom', 'zoom' in ev(f'{P}[0].help()')); rs(0, 0.2, 20); ok('a drifting stick does nothing', ev(f'{P}[0].far') == 32)
    rs(1, 0.6, 20, 0.9); ok('sideways does nothing', ev(f'{P}[1].far') == 32)
    rs(1, 1, 60); g.tick(40); b = high(); g.shot('out'); ok('either player zooms the shared view out', b > a * 1.9, b); ok('stops at the limit', ev(f'{P}[0].far') == 92 and ev(f'{P}[1].far') == 92)
    ok('hint goes away once used', 'zoom' not in ev(f'{P}[0].help()')); put(1, 55, 30); g.tick(40); ok('zoomed out, both stay on one screen for longer', not ev('__game.split()'))
    rs(0, -1, 70); g.tick(40); c = high(); ok('zooms in', ev(f'{P}[0].far') < 40, c); ok('then splits', ev('__game.split()')); g.shot('split-in')
    rs(0, 1, 60); g.tick(30); ok('zooming out far enough joins the halves again', not ev('__game.split()')); put(0, -45, 30); put(1, 45, 30); rs(0, -1, 60); g.tick(10); ok('split when really far apart', ev('__game.split()'))
    f = ev(f'{P}[1].far'); rs(0, 1, 60); g.tick(30); ok('in split screen each has their own zoom', ev(f'{P}[0].far') > 80 and ev(f'{P}[1].far') == f, [ev(f'{P}[0].far'), f]); g.shot('split-own')
    ev(f'{P}[0].far={P}[1].far=32;0'); g.tick(40); g.shot('split-normal'); put(0, 0, 30); put(1, 5, 30); g.tick(60)
    press(0, 'Y'); 
    while ev(f'{P}[0].panel.tab') != 6: press(0, 'RB')
    g.shot('menu'); g.pick(0, 'Zoom'); ok('menu steps the zoom', ev(f'{P}[0].far') == 52 and ev(f'{P}[1].far') == 52); press(0, 'B'); g.tick(20)
    rs(0, 0, 1); far = ev(f'{P}[0].far'); g.shot('plain')
    cdp = g.ctx.new_cdp_session(g.pg); cdp.send('Emulation.setPageScaleFactor', {'pageScaleFactor': 2}); g.pg.wait_for_timeout(400); g.tick(2)
    print('page scale', ev('[visualViewport.scale,visualViewport.offsetLeft,innerWidth,innerHeight,document.body.style.transform]')); g.shot('magnified'); ok('the page really was magnified', ev('visualViewport.scale') > 1.5)
    cdp.send('Emulation.setPageScaleFactor', {'pageScaleFactor': 1}); g.pg.wait_for_timeout(400); ok('and goes back', ev('document.body.style.transform') == '')
    ev('__game.G.save();0'); g.pg.close(); g.open(); ok('remembered next time', ev(f'{P}[0].far') == 52, ev(f'{P}[0].far')); g.done()
