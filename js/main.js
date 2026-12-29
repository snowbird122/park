// Puts it all together: the picture, the cameras, joining in, the main loop, and the speed test.
import * as THREE from '../lib/three.module.js';
import { ITEMS } from './data.js';
import { profit, Park, money, mend } from './sim.js';
import { View, pairOf } from './view.js';
import { newFrame } from './rails.js';
import { whole, painted, Builder } from './models.js';
import { devices, idle, buzz } from './input.js';
import { store, savePark, sendPark, bringPark } from './save.js';
import { sound } from './sound.js';
import { Player } from './play.js';
import { UI, pics } from './ui.js';
import { demoPark, crowd } from './demo.js';

const $ = id => document.getElementById(id), V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- Picture ----------
const canvas = $('view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }), gl = renderer.getContext();
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false; renderer.setPixelRatio(1);
const LEVELS = [1, 0.9, 0.8, 0.7, 0.6]; let W = 0, H = 0, level = 0, portrait, snapAt;
function resize() { const vw = innerWidth, vh = innerHeight; H = Math.max(360, Math.round(Math.min(1080, vh * Math.min(devicePixelRatio || 1, 2)) * LEVELS[level])); W = Math.max(320, Math.round(H * vw / Math.max(1, vh))); renderer.setSize(W, H, false); }
{ // if the browser magnifies the page, shrink the page by the same amount so the whole park still fits the screen
  const vv = window.visualViewport, fit = () => { const s = vv.scale || 1; document.body.style.transformOrigin = '0 0'; document.body.style.transform = s > 1.01 ? `translate(${vv.offsetLeft}px,${vv.offsetTop}px) scale(${1 / s})` : ''; };
  if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); fit(); }
}
const later = []; // pictures asked for by a menu: taken at the start of the next frame, in a corner that is then drawn over
(function photos() { // menu pictures, taken with the same models as the game
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 4 / 3, 0.1, 400), mat = new THREE.MeshLambertMaterial({ vertexColors: true }), sun = new THREE.DirectionalLight(0xfff0d2, 2.6); s.background = new THREE.Color(0xd9f0ff); sun.position.set(-3, 6, 5); s.add(sun, new THREE.HemisphereLight(0xffffff, 0xa8d08a, 1.9)); renderer.setSize(240, 180, false); renderer.setScissorTest(false); renderer.setViewport(0, 0, 240, 180);
  const aim3 = (g, k) => { g.computeBoundingSphere(); const c = g.boundingSphere.center, r = g.boundingSphere.radius * (k === 'drop' ? 0.55 : 1); if (k === 'drop') c.y *= 1.35; cam.position.set(c.x + r * 1.9, c.y + r * 1.5, c.z + r * 3.4); cam.lookAt(c); };
  for (const k in ITEMS) { const m = new THREE.Mesh(whole(k), mat); aim3(m.geometry, k); s.add(m); renderer.render(s, cam); pics[k] = canvas.toDataURL('image/jpeg', 0.85); s.remove(m); }
  const pad = document.createElement('canvas'), ctx = pad.getContext('2d'), corner = (w, h, sc, k) => { renderer.setScissorTest(true); renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); renderer.render(sc, cam); pad.width = w; pad.height = h; ctx.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, w, h); pics[k] = pad.toDataURL('image/jpeg', 0.9); };
  const wait = (k, f) => { if (!later.some(l => l[0] === k)) later.push([k, f]); };
  snapAt = b => { const k = b.type + '~' + (b.paint | 0); if (!pics[k]) wait(k, () => { const m = new THREE.Mesh(painted(b), mat); s.add(m); aim3(m.geometry, b.type); corner(240, 180, s, k); s.remove(m); }); return pics[k] || ''; }; // what a new color looks like: the panel can hide the ride itself
  const cs = new THREE.Scene(), who = [0, 1].map(n => { const b = new Builder(cs, n); b.g.rotation.y = 0.35; return b; }); cs.background = s.background; cs.add(sun.clone(), new THREE.HemisphereLight(0xffffff, 0xa8d08a, 1.9)); // the player's own picture in the You page
  portrait = (n, look) => wait('you' + n, () => { who.forEach((b, i) => { b.g.visible = i === n; }); who[n].dress(look); cam.position.set(0, 2.2, 8.2); cam.lookAt(0, 1.72, 0); corner(300, 330, cs, 'you' + n); });
})();
renderer.setScissorTest(true); addEventListener('resize', resize); resize();
const scene = new THREE.Scene(), view = new View(scene), fr = newFrame(), fr2 = newFrame();

// ---------- The game ----------
const G = {
  portrait, colors: b => snapAt(b),
  p: null, view, sound, players: [], scene: 'title', paused: false, time: 0, test: null, savedO: null, saveT: 0, savedAt: 0, whee: 0,
  toast(t, k) { this.ui.toast(t, k); }, night: store.get('night') !== 'off', setNight(v) { this.night = view.night.on = v; store.set('night', v ? 'on' : 'off'); },
  pause(v) { this.paused = v; this.toast(v ? 'The clock has stopped. You can still build' : 'The clock is going again', 'info'); },
  saved() { return this.savedO; },
  save(loud) { if (this.scene !== 'play' || this.test || this.p.closed) return; const ok = savePark(this.p); this.savedAt = ok ? performance.now() : 0; this.saveT = 0; if (loud || !ok) this.toast(ok ? 'Saved' : 'Could not save on this Xbox profile', ok ? 'good' : 'bad'); },
  begin(o, snaps, easy) { let p; try { p = o ? Park.load(o) : new Park(Math.random() * 1e9 | 0); if (easy) p.flags.easy = 1; if (snaps) p.snaps = snaps; } catch (e) { this.toast('That park could not be opened', 'bad'); return; } this.p = p; view.setPark(p); for (const q of this.players) q.fresh(); this.scene = 'play'; this.paused = false; this.ui.middle(null); this.ui.toasts.length = 0; for (const c of cams) c.fresh = true; this.save(); if (p.closed) return this.ui.middle('over'); if (o && o.mended) { o.mended = false; this.toast(`We fixed the money! You have ${money(p.cash)}`, 'goal'); } if (!o) { this.toast('Welcome to your new park! Press X to build your first ride', 'goal'); } },
  toTitle() { this.save(); this.calm(); this.scene = 'title'; this.savedO = mend(store.json('save')); this.ui.middle('start'); },
  calm() { for (const q of this.players) { q.off(); q.panel = null; q.mode = 'walk'; q.y = 0; } },
  async sendPark() { this.save(); this.ui.middle('busy', { text: 'Sending your park…' }); let code = ''; try { code = await sendPark(JSON.stringify(this.p.save())); } catch (e) { } this.ui.middle('sent', { code }); },
  async bring(code) { let msg = 'No park was found for that code. Check each letter.'; try { const raw = await bringPark(code); if (raw) { const o = JSON.parse(raw); Park.load(o); this.begin(o); return; } } catch (e) { msg = 'That did not work. Check the internet and try again.'; } this.ui.middle('code', { code: '', msg }); },
  startTest() { startTest(); },
};
view.night.on = G.night; view.night.boom = (what, kind) => { if (G.scene === 'play') sound.play(what === 'launch' ? what : kind === 'heart' ? 'heart' : 'burst'); };
G.ui = new UI(G); G.players = [new Player(G, 0), new Player(G, 1)];
G.players.forEach((q, i) => { const l = store.json('look' + i); if (l) { Object.assign(q.look, l); try { view.builders[i].dress(q.look); } catch (e) { } } }); { const s = store.json('sound'); if (s) sound.set(s[0], s[1]); }
G.savedO = mend(store.json('save')); if (G.savedO && G.savedO.ver === 1 && !store.get('small')) store.set('small', store.get('save')); // keep one copy from before the park grew
function backdrop() { try { return G.savedO && !G.savedO.closed ? Park.load(G.savedO) : demoPark(220); } catch (e) { G.savedO = null; return demoPark(220); } }

// ---------- Joining and buttons ----------
function buttons(dt) {
  const ds = devices(dt), P = G.players; for (const q of P) { q.d = idle(); if (q.dev === null || ds.some(d => d.id === q.dev)) q.away = 0; else if ((q.away += dt) > 20 && q.mate && !q.mate.away) { q.off(); q.fresh(); q.dev = null; G.toast(`Player ${q.n + 1} has left. Press A on a controller to join again`, 'info'); } } if (ds.some(d => d.hit.A || d.hit.B || d.hit.X || d.hit.Y)) sound.wake();
  for (const d of ds) {
    let who = P.findIndex(q => q.dev === d.id);
    if (G.test) { if (G.test.done ? d.hit.A || d.hit.B : d.hit.B) endTest(); continue; }
    if (who < 0) { // a new controller, or one taking over from a controller that switched off
      if (!d.hit.A) continue; who = P.findIndex(q => q.dev !== null && !ds.some(e => e.id === q.dev)); if (who < 0) who = P.findIndex(q => q.dev === null); if (who < 0) continue; const q = P[who], back = q.dev !== null; q.dev = d.id; sound.play('join'); buzz(d, 200, 0.7); q.away = 0; if (back) continue;
      if (G.scene === 'title') { if (!G.ui.mid) G.ui.middle('start'); } else { const o = P[1 - who]; q.fresh(); if (o.joined && o.mode !== 'draw' && !o.on) { q.x = o.x + 1.5; q.z = o.z; } G.toast(`Player ${who + 1} is here!`, 'good'); } continue;
    }
    P[who].d = d; if (G.ui.mid) { G.ui.input(G.ui.mid, d); P[who].d = idle(); P[who].d.pad = d.pad; }
  }
}

// ---------- Cameras ----------
const cams = [0, 1].map(() => ({ cam: new THREE.PerspectiveCamera(38, 1, 0.4, 1100), pos: V3(0, 30, 60), at: V3(), up: V3(0, 1, 0), fov: 38, fresh: true, kind: '', t: 0, x: 0, z: 0 })), T = { pos: V3(), at: V3(), up: V3(0, 1, 0), fov: 38, k: 8 }, q1 = V3(), q2 = V3(), q3 = V3(); let split = false, zoom = 32;
// How far back each player likes the walking view. While both share one view they share one zoom, and it is remembered.
const NEAR = 24, FAR = 92, ZOOMS = [['Close', 24], ['Normal', 32], ['Far', 52], ['Very far', 88]];
G.players.forEach((q, i) => { const v = +store.get('far' + i); q.far = v >= NEAR && v <= FAR ? v : 32; });
const base = () => Math.max(...G.players.filter(q => q.joined).map(q => q.far));
G.setZoom = (q, v) => { v = Math.max(NEAR, Math.min(FAR, v)); for (const o of split ? [q] : G.players) { o.far = v; store.set('far' + o.n, Math.round(v)); } };
G.zoomName = q => ZOOMS.reduce((a, b) => Math.abs(b[1] - q.far) < Math.abs(a[1] - q.far) ? b : a)[0];
G.nextZoom = q => { const n = G.zoomName(q), i = ZOOMS.findIndex(z => z[0] === n), v = ZOOMS[(i + 1) % ZOOMS.length][1]; q.far = v; store.set('far' + q.n, v); const o = q.mate; if (o && !o.panel) { o.far = v; store.set('far' + o.n, v); } };
function zooming(dt) {
  for (const q of G.players) if (q.joined && q.d && q.d.z && !q.panel && !G.ui.mid && /^(walk|place|wait|draw)$/.test(q.mode)) { G.setZoom(q, (split ? q.far : base()) * Math.exp(q.d.z * dt * 1.3)); if (!G.zoomed) { G.zoomed = true; store.set('zoomed', '1'); } }
}
G.zoomed = !!store.get('zoomed');
function walkCam(x, z, dist, side = 0) { T.up.set(0, 1, 0); T.fov = 38; T.k = 9; T.pos.set(x - side * dist, dist * 0.72, z + dist * 0.78); T.at.set(x - side * dist, 0.8, z - dist * 0.05); }
function drawCam(q, side) { const h = G.p.head(q.b, q.end), c = Math.cos(h.w), s = Math.sin(h.w); T.up.set(0, 1, 0); T.fov = 52; T.k = 4.5; const l = Math.min(1, q.b[q.end].length / 26), back = l * 19 - 3, off = 21 - l * 13, up = 14 - l, on = 5 - l * 4; T.pos.set(h.x - s * back - c * off, h.y + up, h.z - c * back + s * off); T.at.set(h.x + s * (on - 2), h.y - 1.5 + Math.sin(h.p) * 3, h.z + c * (on - 2)); T.pos.y = Math.max(5, T.pos.y); }
function rideCam(q) {
  const b = q.ride, m = q.seatAt, tr = b.track, mode = !m ? (tr ? 3 : 0) : tr ? q.camMode : q.camMode; T.up.set(0, 1, 0); T.fov = 58; T.k = 14;
  if (m) { q1.setFromMatrixPosition(m); q2.setFromMatrixColumn(m, 2).normalize(); q3.setFromMatrixColumn(m, 1).normalize(); }
  if (m && mode === 1) { T.up.copy(q3); T.fov = 76; T.k = 40; T.pos.copy(q1).addScaledVector(q3, 1.95).addScaledVector(q2, 0.35); T.at.copy(T.pos).addScaledVector(q2, 10).addScaledVector(q3, -1.2); if (tr) { tr.frame(b.s + 11, fr2); T.at.copy(fr2.pos).addScaledVector(fr2.up, 1); } return 1; }
  if (m && mode === 2) { T.up.copy(q3).lerp(q2.clone().set(0, 1, 0), tr ? 0 : 0.6).normalize(); q2.setFromMatrixColumn(m, 2).normalize(); T.fov = 55; T.k = 24; T.pos.copy(q1).addScaledVector(q2, 5.2).addScaledVector(q3, 2.6); T.at.copy(q1).addScaledVector(q3, 1.2); return 2; }
  if (tr && mode === 0) { tr.frame(b.s, fr); tr.frame(b.s + 6, fr2); T.up.copy(fr.up); T.fov = 64; T.k = 13; T.pos.copy(fr.pos).addScaledVector(fr.tan, -5.4).addScaledVector(fr.up, 4.1); T.at.copy(fr2.pos).addScaledVector(fr2.up, 1); return 0; }
  const a = G.time * 0.16 + 0.6, hi = b.it.h; if (tr) { tr.frame(b.s, fr); T.pos.set(fr.pos.x + Math.sin(a) * 20, fr.pos.y + 9, fr.pos.z + Math.cos(a) * 20); T.at.copy(fr.pos); T.k = 5; } else { const R = 12 + hi * 1.05 + b.w; T.fov = 44; T.pos.set(b.x + Math.sin(a) * R, hi * 0.6 + 5, b.z + Math.cos(a) * R); T.at.set(b.x, hi * 0.42, b.z); T.k = 6; } return 3;
}
function aim(i, kind, aspect, dt) { // eases camera i towards T
  const c = cams[i]; if (c.kind !== kind) { c.kind = kind; c.t = 0; } c.t += dt; const far = c.pos.distanceTo(T.pos) > 90; const k = c.fresh || far ? 1 : 1 - Math.exp(-dt * (T.k * Math.min(1, 0.3 + c.t * 0.9))); c.fresh = false;
  c.pos.lerp(T.pos, k); c.at.lerp(T.at, k); c.up.lerp(T.up, k).normalize(); c.fov += (T.fov - c.fov) * k; const m = c.cam; m.aspect = aspect; m.fov = c.fov; m.up.copy(c.up); m.position.copy(c.pos); m.lookAt(c.at); m.updateProjectionMatrix(); c.x = c.at.x; c.z = c.at.z;
}
function skyCam(s, aspect) { T.up.set(0, 1, 0); T.fov = aspect > 1.3 ? 50 : 64; T.k = 3; T.pos.set(s.x, 7, s.z + 27); T.at.set(s.x, 19.5, s.z - 12); } // low down, looking up at the fireworks
function solo(i, q, aspect, dt, full) { // player q's own view on camera i
  let kind = q.mode; const side = full && q.panel ? 0.33 : 0; c0hide[i] = -1; if (q.mode === 'draw') { drawCam(q, side); T.pos.sub(T.at).multiplyScalar(Math.max(0.75, q.far / 32)).add(T.at); } else if (q.mode === 'boom' && G.p.show) skyCam(G.p.show, aspect); else if (q.mode === 'ride' && q.ride) { const m = rideCam(q); kind += m; if (m === 1) c0hide[i] = q.n; } else { const big = q.mode === 'place' && ITEMS[q.tool] ? Math.max(0, ITEMS[q.tool].h - 6) * 0.7 : 0, b = q.panel && q.panel.b, f = q.frame; if (b && f) { const d = full ? Math.max(44, f.r * 2.3 + f.h * 0.7 + 14) : Math.max(50, f.r * 3.7 + 12); walkCam(f.x, f.z + (full ? 0 : d * 0.24), d, full ? 0.33 : 0); T.at.y = full ? f.h * 0.25 : 0; T.k = 3; } else if (b && G.p.things.has(b.id)) { walkCam(b.x, b.z, 30 + b.it.h * 0.9 + b.w, full ? 0.33 : 0); T.at.y = b.it.h * 0.3; T.pos.y += b.it.h * 0.3; T.k = 5; } else walkCam(q.x, q.z, q.far + big, side); kind = b ? 'look' : 'walk'; } aim(i, kind, aspect, dt);
}
const c0hide = [-1, -1];
function render(dt) {
  while (later.length) later.shift()[1](); renderer.shadowMap.needsUpdate = !(auto.on && level && !G.test && (auto.odd = !auto.odd)); /* struggling: shadows every second picture */ renderer.info.reset(); const js = G.players.filter(q => q.joined), full = W / H, t = G.test; let two = false; c0hide[0] = c0hide[1] = -1;
  if (t && !t.done) testCams(dt, full);
  else if (G.scene === 'title' || t || !js.length) { const a = G.time * 0.05; T.up.set(0, 1, 0); T.fov = 42; T.k = 3; T.pos.set(Math.sin(a) * 74, 34, 6 + Math.cos(a) * 74); T.at.set(0, 5, 4); aim(0, 'title', full, dt); }
  else if (js.length === 1) solo(0, js[0], full, dt, true);
  else {
    const [p, q] = js, same = p.mode === 'ride' && q.mode === 'ride' && p.ride === q.ride || p.mode === 'boom' && q.mode === 'boom', own = o => o.panel || o.mode === 'draw' || o.mode === 'ride' || o.mode === 'boom', sep = Math.max(Math.abs(p.x - q.x), Math.abs(p.z - q.z) * 1.7), near = base(), lim = Math.max(47, (near - 21) / 0.9);
    if (same) solo(0, p, full, dt, true); else if (own(p) || own(q)) two = true; else if (split ? sep > lim - 7 : sep > lim) two = true;
    else { zoom += (Math.max(near, 21 + sep * 0.9) - zoom) * Math.min(1, dt * 4); const big = Math.max(...js.map(o => o.mode === 'place' && ITEMS[o.tool] ? Math.max(0, ITEMS[o.tool].h - 6) * 0.6 : 0)); walkCam((p.x + q.x) / 2, (p.z + q.z) / 2, zoom + big); aim(0, 'walk', full, dt); }
    if (two) { if (!split) { const [a, b] = cams; b.pos.copy(a.pos); b.at.copy(a.at); b.up.copy(a.up); b.fov = a.fov; b.fresh = false; b.kind = ''; } solo(0, p, full / 2, dt); solo(1, q, full / 2, dt); zoom = Math.max(58, near); }
  }
  if (!t || t.done) split = two; $('bar').style.display = split ? 'block' : 'none'; document.body.classList.toggle('split', split);
  view.shade((split ? cams : cams.slice(0, 1)).map(c => { const y = Math.max(8, c.pos.y), dx = c.at.x - c.pos.x, dz = c.at.z - c.pos.z, l = Math.hypot(dx, dz) || 1; return y > 60 ? [c.at.x, c.at.z] : [c.at.x + dx / l * 22, c.at.z + dz / l * 22]; }));
  if (split) { draw(0, 0, W >> 1); draw(1, W >> 1, W - (W >> 1)); } else draw(0, 0, W);
  labels();
}
function draw(i, x, w) { const c = cams[i], h = c0hide[i], g = h >= 0 ? view.builders[h].g : null, was = g && g.visible, ar = h >= 0 ? view.arrows[h] : null, aw = ar && ar.visible; if (g) { g.visible = false; ar.visible = false; } renderer.setViewport(x, 0, w, H); renderer.setScissor(x, 0, w, H); view.before(c.cam, H, c.x, c.z); renderer.render(scene, c.cam); if (g) { g.visible = was; ar.visible = aw; } }
// What the nearest guest is thinking, written out in full.
function labels() {
  for (const q of G.players) {
    const el = $('t' + q.n); let best = null, bd = 7; if (G.scene === 'play' && !G.test && !G.ui.mid && q.joined && !q.panel && q.mode === 'walk') for (const g of G.p.guests) if (g.show > 0 && g.thought && g.state !== 'ride') { const d = Math.hypot(g.x - q.x, g.z - q.z); if (d < bd) { bd = d; best = g; } }
    if (!best) { el.style.display = 'none'; continue; } const c = cams[split ? q.n : 0]; q1.set(best.x, best.size * 1.9 + 1.9, best.z).project(c.cam); const w = split ? 50 : 100, x = (split ? q.n * 50 : 0) + (q1.x * 0.5 + 0.5) * w; if (q1.z > 1 || Math.abs(q1.x) > 0.95 || Math.abs(q1.y) > 0.95) { el.style.display = 'none'; continue; }
    el.style.display = 'block'; el.style.left = x + 'vw'; el.style.top = (0.5 - q1.y * 0.5) * 100 + 'vh'; const s = `${best.name}: ${best.thought}`; if (el.textContent !== s) el.textContent = s;
  }
}

// ---------- What happens each moment ----------
let coinT = 0, lastRed = 0;
function events() {
  const p = G.p, E = p.events; if (!E.length) return; for (const e of E) {
    if (e.kind === 'cash') { view.coin(e.x, e.z); if (coinT <= 0) { coinT = 0.3; sound.play('coin'); } continue; } if (G.scene !== 'play' || G.test) continue;
    if (e.kind === 'got') { sound.play('good'); const q = G.players[e.n]; q.yay = 'Got it! Now take it back'; q.yayT = 2.2; q.buzz(80, 0.3); continue; } if (e.kind === 'thanks') { G.toast(e.text, 'goal'); sound.play('goal'); view.confetti(e.x, 2.5, e.z, 60); for (const q of G.players) if (q.joined) q.buzz(200, 0.5); continue; }
    if (e.kind === 'day') { const y = p.past[p.past.length - 1], v = profit(y); G.toast(`Day ${p.day}. Yesterday the park ${v >= 0 ? 'made' : 'lost'} ${money(Math.abs(v))}, not counting building and rewards`, v >= 0 ? 'good' : 'bad'); continue; }
    if (e.text) G.toast(e.text, e.kind); sound.play({ goal: 'goal', good: 'good', bad: 'bad', red: 'alarm', closed: 'closed', no: 'no', job: 'join' }[e.kind] || 'move'); if (e.kind === 'goal') for (const q of G.players) if (q.joined) { view.confetti(q.x, q.y + 3, q.z, 60); q.buzz(300, 0.6); }
    if (e.kind === 'closed') { G.calm(); store.set('save', JSON.stringify(p.save())); G.ui.middle('over'); }
  } E.length = 0;
}
function update(dt) {
  G.time += dt; if (coinT > 0) coinT -= dt; buttons(dt); zooming(dt); const p = G.p, live = G.scene === 'play' && !G.test;
  if (live && !G.ui.mid) for (const q of G.players) if (q.joined) q.update(dt); if (!(live && (G.paused || G.ui.mid || G.players.every(q => !q.joined || q.away > 1)))) p.update(dt); if (G.p !== p) return;
  events(); view.update(dt, performance.now()); for (const q of G.players) if (live) q.show(dt); else { view.builders[q.n].g.visible = false; view.arrow(q.n, false); view.ghost(q.n, null); view.outline(q.n, null); view.ring(q.n, null); }
  if (p.red && live && p.red !== lastRed && (p.red % 30 === 0 || p.red <= 5)) sound.play('alarm'); lastRed = p.red;
  if (live) { G.saveT += dt; if (G.saveT > 20) G.save(); } let v = 0; for (const q of G.players) if (q.on && q.ride && q.ride.track) v = Math.max(v, q.ride.v); sound.bed('rain', view.wet * 0.1); sound.bed('crowd', Math.min(0.05, p.guests.length * 0.00025)); sound.bed('wind', v > 6 ? Math.min(0.22, (v - 6) * 0.012) : 0, 400 + v * 45); sound.bed('rumble', v > 1 ? Math.min(0.35, v * 0.016) : 0); sound.tick();
}
addEventListener('visibilitychange', () => { if (document.hidden) G.save(); }); addEventListener('pagehide', () => G.save());

// ---------- Keeping it smooth: soften the picture a little when it is struggling ----------
const auto = { on: true, slow: 0, good: 0, need: 12, avg: 16.7, up: 1e9, odd: false, two: false, at: [0, 0] }; // up: seconds since it was last sharpened. at: what suited one view and split screen
function smooth(ms) {
  if (!auto.on || G.test || ms > 200) return; auto.avg += (ms - auto.avg) * 0.06; if (auto.avg > 18.6) { auto.slow += ms / 1000; auto.good = 0; } else { auto.slow = Math.max(0, auto.slow - ms / 1000); auto.good += auto.avg < 17.4 ? ms / 1000 : 0; }
  const set = v => { v = Math.max(0, Math.min(LEVELS.length - 1, v)); auto.slow = auto.good = 0; auto.avg = 16.7; if (v !== level) { level = v; resize(); } auto.at[+auto.two] = level; }; auto.up += ms / 1000;
  if (auto.two !== split) { auto.two = split; set(split ? Math.max(...auto.at) : auto.at[0]); auto.up = 1e9; return; } // two views cost more than one, so each keeps its own sharpness
  if (auto.slow > 0.8 && level < LEVELS.length - 1) { if (auto.up < 30) auto.need = Math.min(600, auto.need * 4); set(level + (auto.avg > 24 ? 2 : 1)); } // sharpening did not last: wait much longer before trying again
  else if (auto.good > auto.need && level > 0) { set(level - 1); auto.up = 0; }
}

// ---------- The speed test ----------
const STEPS = [{ name: 'Busy park, 200 guests', n: 200, view: 'one' }, { name: 'Packed park, 450 guests', n: 450, view: 'one' }, { name: 'Close up, 450 guests', n: 450, view: 'near' }, { name: 'Split screen, 450 guests', n: 450, view: 'split' }, { name: 'Riding a coaster, 450 guests', n: 450, view: 'ride' }, { name: 'Split screen, softer picture', n: 450, view: 'split', level: 2 }, { name: 'Split screen at night', n: 450, view: 'split', night: 1 }];
const WARM = 1.2, px = new Uint8Array(4); let MEASURE = 4.5, PROBES = 24;
function startTest() { G.save(); G.calm(); G.test = { i: 0, clock: 0, t: 0, frames: [], work: [], rows: [], done: false, was: G.p, level }; G.p = demoPark(450); view.setPark(G.p); beginStep(); }
function beginStep() { const t = G.test, s = STEPS[t.i]; store.set('test-step', s.name); crowd(G.p, s.n); G.p.clock = s.night ? 90 : 0; view.fresh2 = true; level = s.level || 0; resize(); t.t = 0; t.frames = []; t.work = []; split = s.view === 'split'; for (const c of cams) c.fresh = true; $('testmsg').textContent = `Testing ${t.i + 1} of ${STEPS.length}: ${s.name}`; hud(); }
function testCams(dt, full) {
  const t = G.test, s = STEPS[t.i], a = t.clock * 0.12; if (s.view === 'split') { walkCam(-14 + Math.sin(a) * 12, 10 + Math.cos(a) * 10, 36); aim(0, 't', full / 2, dt); walkCam(22 - Math.sin(a) * 12, 6 - Math.cos(a) * 10, 36); aim(1, 't', full / 2, dt); return; }
  if (s.view === 'ride') { const b = G.p.list.find(b => b.track); if (b) { b.hurry = false; if (b.state === 'load') { b.state = 'run'; b.t = 0; b.lap = 0; } G.fake = G.fake || { camMode: 0 }; G.fake.ride = b; G.fake.seatAt = view.seat(b, 0, G.fake.m || (G.fake.m = new THREE.Matrix4())); rideCam(G.fake); aim(0, 'tr', full, dt); return; } } walkCam(Math.sin(a) * 16, 8 + Math.cos(a) * 10, s.view === 'near' ? 30 : 62); aim(0, 't', full, dt);
}
function endTest() { const t = G.test; G.test = null; store.set('test-step', null); level = t.level; resize(); G.p = t.was; view.setPark(G.p); split = false; for (const c of cams) c.fresh = true; hud(); }
function testFrame(ms, work) { // once per real frame while testing. ms = time since the last frame
  const t = G.test; if (!t || t.done) return; t.clock += ms / 1000; t.t += ms / 1000; if (t.t < WARM) return; if (t.t < WARM + MEASURE) { t.frames.push(ms); return; } if (work !== null) t.work.push(work); if (t.work.length < PROBES) return;
  const f = t.frames.slice().sort((a, b) => a - b), avg = f.reduce((a, b) => a + b, 0) / Math.max(1, f.length), slow = f[Math.min(f.length - 1, Math.floor(f.length * 0.98))] || avg, w = t.work.slice().sort((a, b) => a - b)[t.work.length >> 1]; t.rows.push({ name: STEPS[t.i].name, fps: Math.round(1000 / avg), slow: Math.round(1000 / slow), work: w, tris: renderer.info.render.triangles }); t.i++; if (t.i < STEPS.length) beginStep(); else finishTest();
}
function finishTest() {
  const t = G.test, R = t.rows; t.done = true; t.i = STEPS.length - 1; store.set('test-step', null); level = 0; split = false; const ok = R.every(r => r.fps >= 57), meh = R.every(r => r.fps >= 40); $('verdict').textContent = ok ? 'Smooth all the way!' : meh ? 'Good, with some slow spots.' : 'Too slow in places.';
  $('rows').innerHTML = '<tr><th></th><th>Frames per second</th><th>Slowest moments</th><th>Work per frame</th></tr>' + R.map(r => `<tr class="${r.fps >= 57 ? 'good' : r.fps >= 40 ? 'mid' : 'bad'}"><td>${r.name}</td><td>${r.fps}</td><td>${r.slow}</td><td>${r.work.toFixed(1)} ms</td></tr>`).join('');
  let gpu = ''; try { const e = gl.getExtension('WEBGL_debug_renderer_info'); gpu = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; } catch (e) { } resize(); $('tech').textContent = `Screen ${innerWidth}×${innerHeight} @${devicePixelRatio} · drawing ${W}×${H} · ${Math.round(Math.max(...R.map(r => r.tris)) / 1000)}k triangles · in play, sharpness was ${LEVELS[t.level] * 100}% · ${gpu}`; hud();
}

// ---------- Screens ----------
function hud() { const t = G.test, any = G.players.some(q => q.joined); $('title').style.display = !t && G.scene === 'title' && !any ? 'flex' : 'none'; $('testing').style.display = t && !t.done ? 'block' : 'none'; $('results').style.display = t && t.done ? 'flex' : 'none'; }
function fail(m) { $('oops').style.display = 'flex'; $('oopsmsg').textContent = m; }
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); G.save(); fail('The 3D picture crashed' + (G.test && !G.test.done ? ` during "${STEPS[G.test.i].name}"` : '') + '. Your park is saved. Reload the page to keep playing.'); });
let last = 0, manual = false;
function frame(now) { if (!manual) requestAnimationFrame(frame); const ms = Math.min(1000, last ? now - last : 16.7); last = now; if (window.__locked || document.hidden) return; tick(ms); smooth(ms); }
function tick(ms) {
  const t = G.test, probe = t && !t.done && t.t >= WARM + MEASURE, t0 = performance.now(), dt = Math.min(0.05, ms / 1000); update(dt); render(dt); let work = null; if (probe) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); work = performance.now() - t0; } // waits for the graphics chip to finish
  testFrame(ms, work); G.ui.draw(dt); hud();
}
G.p = backdrop(); view.setPark(G.p); { const died = store.get('test-step'); if (died) { store.set('test-step', null); $('note').textContent = `Last time the speed test stopped during "${died}". Please tell Claude.`; } }
$('loading').style.display = 'none'; hud(); window.__ready = true;
window.__game = { G, update, view, renderer, cams, tick, STEPS, auto, smooth, quick(m, n) { MEASURE = m; PROBES = n; }, pause(v) { manual = v; if (!v) { last = 0; requestAnimationFrame(frame); } }, size: () => [W, H, level], split: () => split, Park, demoPark };
requestAnimationFrame(frame);
