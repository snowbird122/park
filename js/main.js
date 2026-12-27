// Speed test for the theme park game: walk about, ride the coaster, measure the Xbox.
import * as THREE from '../lib/three.module.js';
import { buildWorld } from './world.js';
import { buildCoaster } from './coaster.js';
import { buildGuests, Builder } from './people.js';

const $ = id => document.getElementById(id);
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { } } };

// ---------- 3D setup ----------
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const gl = renderer.getContext();
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.setScissorTest(true);
const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcdeeff, 110, 330);
scene.add(new THREE.HemisphereLight(0xe6f6ff, 0x8fbf6a, 1.9));
const sun = new THREE.DirectionalLight(0xfff0d2, 2.7); sun.position.set(-55, 90, 50); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -85, right: 85, top: 85, bottom: -85, near: 10, far: 230 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06; scene.add(sun);

const world = buildWorld(scene), track = buildCoaster(); scene.add(track.group); world.plantTrees(track);
const guests = buildGuests(scene), players = [new Builder(scene, 0), new Builder(scene, 1)];
const cams = [new THREE.PerspectiveCamera(38, 1, 0.3, 600), new THREE.PerspectiveCamera(38, 1, 0.3, 600)];

let W = 0, H = 0, sharp = 1080;
function resize() {
  const vw = innerWidth, vh = innerHeight, h = Math.min(sharp, sharp > 1080 ? sharp : Math.round(vh * Math.min(devicePixelRatio || 1, 2)));
  H = Math.max(360, h); W = Math.round(H * vw / vh);
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
}
addEventListener('resize', resize); resize();

// ---------- Controls ----------
const keys = {}, KEYMAP = [{ l: 'KeyA', r: 'KeyD', u: 'KeyW', d: 'KeyS', A: 'Space', X: 'KeyE', B: 'ShiftLeft', Y: 'KeyQ' }, { l: 'ArrowLeft', r: 'ArrowRight', u: 'ArrowUp', d: 'ArrowDown', A: 'KeyK', X: 'KeyL', B: 'KeyJ', Y: 'KeyO' }];
addEventListener('keydown', e => { if (window.__locked) return; keys[e.code] = true; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); });
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
try { navigator.gamepadInputEmulation = 'gamepad'; } catch (e) { }
const owner = [null, null]; // which device drives each player: 'k0', 'k1', 'p0'..'p3'
const prev = {};
function devices() {
  const out = [];
  KEYMAP.forEach((m, i) => out.push({ id: 'k' + i, x: (keys[m.r] ? 1 : 0) - (keys[m.l] ? 1 : 0), y: (keys[m.d] ? 1 : 0) - (keys[m.u] ? 1 : 0), A: !!keys[m.A], B: !!keys[m.B], X: !!keys[m.X], Y: !!keys[m.Y] }));
  let pads = []; try { pads = navigator.getGamepads(); } catch (e) { }
  for (const p of pads) {
    if (!p || !p.connected) continue;
    const b = i => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.5));
    let x = p.axes[0] || 0, y = p.axes[1] || 0; if (Math.hypot(x, y) < 0.25) x = y = 0;
    if (b(12) || b(13) || b(14) || b(15)) { x = b(15) - b(14); y = b(13) - b(12); }
    out.push({ id: 'p' + p.index, pad: p, x, y, A: b(0), B: b(1), X: b(2), Y: b(3) });
  }
  for (const d of out) {
    const q = prev[d.id] || {}; const m = Math.hypot(d.x, d.y); if (m > 1) { d.x /= m; d.y /= m; }
    d.hit = {}; for (const k of 'ABXY') d.hit[k] = d[k] && !q[k];
    prev[d.id] = { A: d.A, B: d.B, X: d.X, Y: d.Y };
  }
  return out;
}
function buzz(d, ms = 220, s = 0.8) { try { const v = d && d.pad && d.pad.vibrationActuator; if (v) v.playEffect('dual-rumble', { duration: ms, strongMagnitude: s, weakMagnitude: s }).catch(() => { }); } catch (e) { } }

// ---------- Play ----------
const S = { mode: 'walk', front: false, split: false, leftIs: 0, time: 0, test: null };
const fr = track.newFrame(), up = new THREE.Vector3(0, 1, 0), look = new THREE.Vector3(), camPos = new THREE.Vector3(), camAt = new THREE.Vector3();
const joined = () => players.filter((p, i) => owner[i] !== null);

function input() {
  const ds = devices(), res = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
  for (const d of ds) {
    const who = owner.indexOf(d.id);
    if (S.test) { if (S.test.done ? (d.hit.A || d.hit.B) : d.hit.B) endTest(); continue; }
    if (who < 0) {
      if (d.hit.A) { const slot = owner.indexOf(null); if (slot >= 0) { owner[slot] = d.id; players[slot].g.visible = true; buzz(d); say(`Player ${slot + 1} is in!` + (d.pad ? ' Did your controller buzz?' : '')); hud(); } }
      continue;
    }
    if (d.hit.Y) { startTest(); return res; }
    if (S.mode === 'ride') { if (d.hit.B) { S.mode = 'walk'; hud(); } else if (d.hit.X) S.front = !S.front; }
    else { if (d.hit.X) { S.mode = 'ride'; track.s = track.length * 0.985; up.set(0, 1, 0); camPos.set(0, 0, 0); hud(); } res[who] = { x: d.x, y: d.y, hop: d.hit.A }; }
    d.who = who;
  }
  S.devs = ds; return res;
}

function update(dt) {
  S.time += dt; const inp = input();
  world.spin.forEach(f => f(dt)); track.update(dt); guests.update(dt);
  const f = track.frame(track.s, fr), drop = f.tan.y < -0.25 ? 1 : 0;
  S.hands = (S.hands || 0) + (drop - (S.hands || 0)) * Math.min(1, dt * 4);
  if (drop && !S.wasDrop && S.mode === 'ride' && !S.test) (S.devs || []).forEach(d => { if (d.who !== undefined) buzz(d, 500, 0.5); });
  S.wasDrop = drop;
  players.forEach((p, i) => { if (!p.g.visible) return; if (S.mode === 'ride') p.sit(track.cars[0], S.hands); else p.update(dt, inp[i]); });
}

function placeWalkCam(cam, x, z, dist, aspect) {
  cam.aspect = aspect; cam.fov = 38; cam.up.set(0, 1, 0);
  cam.position.set(x, dist * 0.72, z + dist * 0.78); cam.lookAt(x, 0.8, z - dist * 0.05); cam.updateProjectionMatrix();
}
function placeRideCam(cam, dt, aspect) {
  const f = track.frame(track.s, fr), k = Math.min(1, dt * 7);
  up.lerp(f.up, k).normalize();
  if (S.front) { camPos.copy(f.pos).addScaledVector(f.up, 1.75).addScaledVector(f.tan, 0.9); look.copy(track.frame(track.s + 9, fr).pos).addScaledVector(up, 1.2); camAt.copy(look); }
  else {
    const want = f.pos.clone().addScaledVector(f.tan, -4.6).addScaledVector(f.up, 3.7);
    if (camPos.lengthSq() === 0 || camPos.distanceTo(want) > 25) { camPos.copy(want); camAt.copy(f.pos); } else camPos.lerp(want, Math.min(1, dt * 16));
    look.copy(track.frame(track.s + 5, fr).pos).addScaledVector(up, 1.1); camAt.lerp(look, Math.min(1, dt * 14));
  }
  cam.aspect = aspect; cam.fov = S.front ? 78 : 66; cam.up.copy(up); cam.position.copy(camPos); cam.lookAt(camAt); cam.updateProjectionMatrix();
}

let zoom = 34;
function render(dt) {
  renderer.shadowMap.needsUpdate = true; renderer.info.reset();
  const T = S.test, js = joined(), full = W / H;
  let split = false;
  if (T && !T.done) {
    const st = STEPS[T.i], a = T.clock * 0.12;
    if (st.view === 'split') { split = true; placeWalkCam(cams[0], -22 + Math.sin(a) * 14, 14 + Math.cos(a) * 14, 40, full / 2); placeWalkCam(cams[1], 24 - Math.sin(a) * 14, 14 - Math.cos(a) * 14, 40, full / 2); }
    else if (st.view === 'ride') placeRideCam(cams[0], dt, full);
    else placeWalkCam(cams[0], Math.sin(a) * 14, 12 + Math.cos(a) * 8, 62, full);
  } else if (S.mode === 'ride') placeRideCam(cams[0], dt, full);
  else if (js.length === 2) {
    const [p, q] = js, sep = Math.max(Math.abs(p.x - q.x), Math.abs(p.z - q.z) * 1.7);
    if (!S.split && sep > 44) { S.split = true; S.leftIs = p.x <= q.x ? 0 : 1; } else if (S.split && sep < 38) S.split = false;
    split = S.split;
    if (split) { const l = js[S.leftIs], r = js[1 - S.leftIs]; placeWalkCam(cams[0], l.x, l.z, 38, full / 2); placeWalkCam(cams[1], r.x, r.z, 38, full / 2); zoom = 58; }
    else { zoom += (Math.max(30, 20 + sep * 0.9) - zoom) * Math.min(1, dt * 4); placeWalkCam(cams[0], (p.x + q.x) / 2, (p.z + q.z) / 2, zoom, full); }
  } else if (js.length === 1) { zoom += (30 - zoom) * Math.min(1, dt * 4); placeWalkCam(cams[0], js[0].x, js[0].z, zoom, full); }
  else { const a = S.time * 0.05; placeWalkCam(cams[0], Math.sin(a) * 18, 8 + Math.cos(a) * 6, 72, full); }
  $('bar').style.display = split ? 'block' : 'none';
  if (split) { view(cams[0], 0, W >> 1); view(cams[1], W >> 1, W - (W >> 1)); } else view(cams[0], 0, W);
}
renderer.info.autoReset = false;
function view(cam, x, w) { renderer.setViewport(x, 0, w, H); renderer.setScissor(x, 0, w, H); renderer.render(scene, cam); }

// ---------- The speed test ----------
const STEPS = [
  { name: 'Quiet park, 100 guests', n: 100, view: 'one' }, { name: 'Busy park, 300 guests', n: 300, view: 'one' },
  { name: 'Packed park, 600 guests', n: 600, view: 'one' }, { name: 'Huge crowd, 1,000 guests', n: 1000, view: 'one' },
  { name: 'Split screen, 600 guests', n: 600, view: 'split' }, { name: 'Riding the coaster, 600 guests', n: 600, view: 'ride' },
  { name: 'Split screen, sharper picture', n: 600, view: 'split', sharp: 1440 }, { name: 'Way too much, 2,000 guests', n: 2000, view: 'split' },
];
const WARM = 1.2; let MEASURE = 4.5, PROBES = 24;
function startTest() { S.test = { i: 0, clock: 0, t: 0, frames: [], work: [], rows: [], done: false }; S.mode = 'walk'; beginStep(); hud(); }
function beginStep() { const T = S.test, st = STEPS[T.i]; store.set('park-test-step', st.name); guests.count = st.n; sharp = st.sharp || 1080; resize(); T.t = 0; T.frames = []; T.work = []; if (st.view === 'ride') { track.s = track.length * 0.12; S.front = false; camPos.set(0, 0, 0); } $('testmsg').textContent = `Testing ${T.i + 1} of ${STEPS.length}: ${st.name}`; }
function endTest() { S.test = null; S.mode = 'walk'; guests.count = 300; sharp = 1080; store.set('park-test-step', null); resize(); hud(); }
// Called once per real frame while testing. ms = time since the last frame.
function testFrame(ms, work) {
  const T = S.test; if (!T || T.done) return;
  T.clock += ms / 1000; T.t += ms / 1000;
  if (T.t < WARM) return;
  if (T.t < WARM + MEASURE) { T.frames.push(ms); return; }
  if (work !== null) T.work.push(work);
  if (T.work.length < PROBES) return;
  const f = T.frames.slice().sort((a, b) => a - b), avg = f.reduce((a, b) => a + b, 0) / Math.max(1, f.length), slow = f[Math.min(f.length - 1, Math.floor(f.length * 0.98))] || avg, w = T.work.slice().sort((a, b) => a - b)[T.work.length >> 1];
  T.rows.push({ name: STEPS[T.i].name, fps: Math.round(1000 / avg), slow: Math.round(1000 / slow), work: w });
  T.i++; if (T.i < STEPS.length) beginStep(); else finishTest();
}
function finishTest() {
  const T = S.test; T.done = true; T.i = STEPS.length - 1; store.set('park-test-step', null); guests.count = 300; sharp = 1080; resize();
  const R = T.rows, main = R.slice(0, 6), ok = main.every(r => r.fps >= 57 && r.slow >= 45), meh = main.every(r => r.fps >= 40);
  $('verdict').textContent = ok ? 'Smooth! The Xbox can handle the full 3D park.' : meh ? 'Good, with some slow spots. I can tune those.' : 'Too slow like this. I need to simplify the 3D.';
  $('rows').innerHTML = '<tr><th></th><th>Frames per second</th><th>Slowest moments</th><th>Work per frame</th></tr>' + R.map(r => `<tr class="${r.fps >= 57 ? 'good' : r.fps >= 40 ? 'mid' : 'bad'}"><td>${r.name}</td><td>${r.fps}</td><td>${r.slow}</td><td>${r.work.toFixed(1)} ms</td></tr>`).join('');
  let gpu = ''; try { const e = gl.getExtension('WEBGL_debug_renderer_info'); gpu = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; } catch (e) { }
  $('tech').textContent = `Screen ${innerWidth}×${innerHeight} @${devicePixelRatio} · drawing ${W}×${H} · ${navigator.hardwareConcurrency || '?'} cores · ${gpu}`;
  store.set('park-test-last', JSON.stringify(R)); hud();
}

// ---------- On-screen text ----------
function hud() {
  const n = owner.filter(o => o !== null).length, T = S.test;
  $('title').style.display = !T && n === 0 ? 'flex' : 'none';
  $('help').style.display = !T && n > 0 ? 'flex' : 'none';
  $('help').innerHTML = S.mode === 'ride' ? '<span><b class="x">X</b> Change view</span><span><b class="b">B</b> Get off</span><span><b class="y">Y</b> Run the speed test</span>'
    : `<span><b class="s">●</b> Walk</span><span><b class="a">A</b> Hop${n < 2 ? ' / player 2 join' : ''}</span><span><b class="x">X</b> Ride the coaster</span><span><b class="y">Y</b> Run the speed test</span>`;
  $('testing').style.display = T && !T.done ? 'block' : 'none'; $('results').style.display = T && T.done ? 'flex' : 'none';
}
let sayT = 0; function say(t) { $('say').textContent = t; $('say').style.opacity = 1; sayT = 3.5; }
const died = store.get('park-test-step'); if (died) { say(`Last time the test stopped during "${died}". Please tell Claude.`); sayT = 12; store.set('park-test-step', null); }
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fail('The 3D picture crashed' + (S.test && !S.test.done ? ` during "${STEPS[S.test.i].name}"` : '') + '.'); });
function fail(t) { $('oops').style.display = 'flex'; $('oopsmsg').textContent = t; }

// ---------- Main loop ----------
const px = new Uint8Array(4); let last = 0, manual = false;
function frame(now) {
  if (!manual) requestAnimationFrame(frame);
  const ms = Math.min(1000, last ? now - last : 16.7); last = now;
  if (window.__locked || document.hidden) return;
  tick(ms);
}
function tick(ms) {
  const T = S.test, probe = T && !T.done && T.t >= WARM + MEASURE, t0 = performance.now(), dt = Math.min(0.05, ms / 1000);
  update(dt); render(dt);
  let work = null; if (probe) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); work = performance.now() - t0; } // waits for the graphics chip to finish
  testFrame(ms, work);
  if (sayT > 0) { sayT -= dt; if (sayT <= 0) $('say').style.opacity = 0; }
}
guests.count = 300; hud(); $('loading').style.display = 'none'; window.__ready = true;
window.__game = { S, players, guests, track, owner, tick, renderer, world, STEPS, startTest, finishTest, quick(m, p) { MEASURE = m; PROBES = p; }, pause(v) { manual = v; if (!v) requestAnimationFrame(frame); }, size: () => [W, H] };
requestAnimationFrame(frame);
