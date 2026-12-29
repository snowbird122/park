// Draws the park: ground, paths, everything built, the crowd, weather and little effects.
import * as THREE from '../lib/three.module.js';
import { Kit, toy } from './kit.js';
import { GW, GH, XMAX, ZMIN, ZMAX, GATE, wx, wz, ITEMS, CELL } from './data.js';
import { PROPS, RIDES, dressed, geo, tinted, tints, whole, turned, Builder } from './models.js';
import { Rails } from './rails.js';
import { Night, lit } from './night.js';
import { rng, at } from './sim.js';
import { held } from './jobs.js';

const TAU = Math.PI * 2, m4 = new THREE.Matrix4(), m5 = new THREE.Matrix4(), col = new THREE.Color(), v3 = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3();
const SHIRTS = [0xff5a4e, 0xffc23d, 0x3fb7c9, 0x5a55e0, 0xff7eb0, 0x6cc24a, 0xffffff, 0xff9240, 0x9b6bd6], SKINS = [0xffdcc0, 0xf3c19a, 0xd99a6c, 0xa86c45, 0x74482e], HAIR = [0x3a2a22, 0x6b4226, 0xd9a441, 0x1f1c24, 0xb8502c, 0xcfcfd6], LEGS = [0x3d4a7a, 0x54443c, 0x6b7a8f, 0xc9b48a];
const GIFTS = [0xff5a4e, 0xffc23d, 0x3f8cff, 0xff7eb0, 0x8fe06a], BROLLY = [0xff5a4e, 0x3f8cff, 0xffc23d, 0x9b6bd6, 0x3fae5a, 0xff7eb0];
export const PAIR = { teacups: [0, 4], drop: [0, 4], ship: [1, 2] }; // where the two of you sit
export const pairOf = b => PAIR[b.type] || [0, 1];
const MAXP = 480, MAXD = 420;
const instanced = (scene, g, n, o = {}) => { const q = new THREE.InstancedMesh(g, o.mat || toy, n); q.castShadow = !!o.cast; q.receiveShadow = !!o.receive; q.frustumCulled = false; q.count = 0; if (o.moving) q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(q); return q; };
const plain = new THREE.MeshLambertMaterial(); // coloured per copy
const yawM = (o, x, y, z, a, s = 1, sy = s) => { const c = Math.cos(a), n = Math.sin(a); return o.set(c * s, 0, n * s, x, 0, sy, 0, y, -n * s, 0, c * s, z, 0, 0, 0, 1); };
const pop = t => t >= 1 ? 1 : 1 - Math.pow(1 - t, 3) + Math.sin(t * Math.PI) * 0.22;

// ---------- Little pictures that float over heads ----------
export const ICONS = ['sad', 'heart', 'home', 'loo', 'drink', 'food', 'sick', 'money', 'wait', 'scared', 'bored', 'litter', 'coin', 'broken', 'nopath', 'soon', 'water', 'camera', 'hat', 'crate', 'child', 'family', 'ask', 'gift'];
export function drawIcon(c, name, x, y, s) { // s: size in pixels
  c.save(); c.translate(x + s / 2, y + s / 2); c.scale(s / 100, s / 100); c.lineCap = c.lineJoin = 'round';
  const disc = (px, py, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(px, py, r, 0, TAU); c.fill(); }, line = (w, col, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); }, poly = (f, ...p) => { c.fillStyle = f; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
  const D = '#3a2f55', face = f => { disc(0, 0, 30, f); disc(-10, -6, 4, D); disc(10, -6, 4, D); }, arc = (x0, y0, r, a, b, w = 5) => { c.strokeStyle = D; c.lineWidth = w; c.beginPath(); c.arc(x0, y0, r, a, b); c.stroke(); };
  if (name === 'coin') { disc(0, 0, 38, '#c98a10'); disc(0, 0, 32, '#ffd23d'); c.fillStyle = '#a86c00'; c.font = '900 46px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', 0, 3); c.restore(); return; }
  const warn = name === 'broken' || name === 'nopath'; disc(0, -3, 45, warn ? '#ff5a4e' : '#fff'); poly(warn ? '#ff5a4e' : '#fff', -13, 36, 13, 36, 0, 49);
  c.translate(0, -3);
  if (name === 'sad') { face('#ffc23d'); arc(0, 20, 11, 1.15 * Math.PI, 1.85 * Math.PI); }
  if (name === 'bored') { face('#ffc23d'); line(5, D, -10, 13, 10, 13); }
  if (name === 'scared') { face('#bfe6ff'); c.fillStyle = D; c.beginPath(); c.ellipse(0, 13, 7, 10, 0, 0, TAU); c.fill(); }
  if (name === 'sick') { face('#8fd05a'); c.strokeStyle = D; c.lineWidth = 5; c.beginPath(); c.moveTo(-13, 14); c.quadraticCurveTo(-6, 6, 0, 14); c.quadraticCurveTo(6, 21, 13, 13); c.stroke(); }
  if (name === 'heart') { c.fillStyle = '#ff4f7b'; c.beginPath(); c.moveTo(0, 27); c.bezierCurveTo(-48, -4, -22, -36, 0, -13); c.bezierCurveTo(22, -36, 48, -4, 0, 27); c.fill(); }
  if (name === 'home') { poly('#5a55e0', -30, 0, 0, -28, 30, 0); poly('#ffc23d', -21, 0, 21, 0, 21, 25, -21, 25); poly(D, -6, 25, -6, 9, 6, 9, 6, 25); }
  if (name === 'loo') { poly('#3f8cff', -26, -26, 26, -26, 26, 26, -26, 26); c.fillStyle = '#fff'; c.font = '900 34px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('WC', 0, 2, 44); }
  if (name === 'drink') { poly('#3fb7c9', -18, -14, 18, -14, 12, 28, -12, 28); poly('#fff', -16, -4, 16, -4, 15, 6, -15, 6); line(6, '#ff5a4e', 2, -14, 9, -32); }
  if (name === 'food') { c.fillStyle = '#e8a04a'; c.beginPath(); c.arc(0, -2, 26, Math.PI, 0); c.fill(); poly('#6cc24a', -29, -2, 29, -2, 24, 6, -24, 6); poly('#7a4326', -25, 6, 25, 6, 25, 13, -25, 13); poly('#e8a04a', -25, 13, 25, 13, 20, 24, -20, 24); }
  if (name === 'money') { disc(0, 0, 26, '#ffd23d'); c.fillStyle = '#a86c00'; c.font = '900 36px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', 0, 2); line(8, '#ff5a4e', -26, 26, 26, -26); }
  if (name === 'wait' || name === 'soon') { disc(0, 0, 28, '#5a55e0'); disc(0, 0, 22, '#fff'); line(6, D, 0, -13, 0, 0, 10, 6); }
  if (name === 'litter') { poly('#9aa3b5', -18, -12, 18, -12, 14, 28, -14, 28); line(7, '#6b7488', -23, -16, 23, -16); line(5, '#6b7488', -6, -23, 6, -23); }
  if (name === 'broken') { c.rotate(0.7); line(13, '#fff', 0, -8, 0, 28); c.strokeStyle = '#fff'; c.lineWidth = 11; c.beginPath(); c.arc(0, -18, 12, -0.9, Math.PI + 0.9); c.stroke(); }
  if (name === 'nopath') { c.fillStyle = '#fff'; c.font = '900 62px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', 0, 3); }
  const oval = (x, y, a, b, f) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, TAU); c.fill(); };
  if (name === 'water') { disc(0, 8, 20, '#3f8cff'); poly('#3f8cff', -18, 0, 0, -33, 18, 0); disc(-7, 9, 5, '#bfe0ff'); }
  if (name === 'camera') { poly(D, -29, -13, -13, -13, -9, -22, 9, -22, 13, -13, 29, -13, 29, 21, -29, 21); disc(0, 4, 14, '#fff'); disc(0, 4, 9, '#3fb7c9'); disc(21, -6, 3, '#ffd23d'); }
  if (name === 'hat') { oval(0, 12, 32, 9, '#e2b13c'); poly('#ffc23d', -17, 10, -13, -18, 13, -18, 17, 10); oval(0, -18, 13, 5, '#ffc23d'); poly('#ff5a4e', -17, 9, -16, 0, 16, 0, 17, 9); }
  if (name === 'crate') { poly('#c98a4b', -25, -23, 25, -23, 25, 25, -25, 25); line(6, '#8a5a2b', -22, -20, 22, -20, 22, 22, -22, 22, -22, -20, 22, 22); }
  if (name === 'ask') { disc(0, 0, 45, '#5a55e0'); c.fillStyle = '#fff'; c.font = '900 66px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('!', 0, 4); }
  if (name === 'gift') { poly('#ff7eb0', -24, -10, 24, -10, 24, 26, -24, 26); poly('#ffc23d', -5, -10, 5, -10, 5, 26, -5, 26); poly('#ff5a9a', -27, -18, 27, -18, 27, -8, -27, -8); disc(-9, -25, 8, '#ffc23d'); disc(9, -25, 8, '#ffc23d'); }
  if (name === 'child') { face('#ffd9b8'); arc(0, 21, 10, 1.15 * Math.PI, 1.85 * Math.PI); oval(15, 7, 5, 8, '#3f8cff'); }
  if (name === 'family') { for (const [x, y, r, f] of [[-14, -14, 10, '#ff5a4e'], [14, -14, 10, '#3f8cff'], [0, 4, 8, '#ffc23d']]) { disc(x, y, r, '#f3c19a'); poly(f, x - r, y + r + 2, x + r, y + r + 2, x + r + 2, 27, x - r - 2, 27); } }
  c.restore();
}
class Bubbles { // camera-facing pictures
  constructor(scene, n) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 1024; const c = cv.getContext('2d'); ICONS.forEach((k, i) => drawIcon(c, k, (i % 4) * 128 + 6, (i >> 2) * 128 + 6, 116));
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; this.n = n; this.g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage); this.inf = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage); this.g.setAttribute('position', this.pos); this.g.setAttribute('inf', this.inf);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: t }, vh: { value: 1000 } },
      vertexShader: 'attribute vec3 inf; uniform float vh; varying vec2 vI; void main(){ vI=vec2(inf.x,inf.z); vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_Position.z-=.004*gl_Position.w; gl_PointSize=clamp(inf.y*vh*projectionMatrix[1][1]*.5/gl_Position.w,0.,150.); }',
      fragmentShader: 'uniform sampler2D map; varying vec2 vI; void main(){ float i=floor(vI.x+.5); vec2 u=(vec2(mod(i,4.),floor(i/4.))+gl_PointCoord)/vec2(4.,8.); vec4 c=texture2D(map,vec2(u.x,1.-u.y)); c.a*=vI.y; if(c.a<.05) discard; gl_FragColor=c; #include <colorspace_fragment>\n }'.replace('#include', '\n#include') });
    this.pts = new THREE.Points(this.g, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = 5; scene.add(this.pts); this.k = 0;
  }
  begin() { this.k = 0; }
  put(icon, x, y, z, size, a = 1) { if (this.k >= this.n) return; const i = this.k++ * 3, P = this.pos.array, I = this.inf.array; P[i] = x; P[i + 1] = y; P[i + 2] = z; I[i] = icon; I[i + 1] = size; I[i + 2] = a; }
  end() { this.g.setDrawRange(0, this.k); this.pos.needsUpdate = this.inf.needsUpdate = true; }
}

// ---------- The world around the park ----------
function scenery(scene) {
  const R = rng(7), c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#86cf57'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#7dc650'; x.fillRect(0, 0, 64, 64); x.fillRect(64, 64, 64, 64);
  for (let i = 0; i < 60; i++) { x.fillStyle = R() < 0.5 ? 'rgba(255,255,220,.16)' : 'rgba(50,120,40,.16)'; x.fillRect(R() * 126, R() * 126, 2, 4); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(75, 75); t.offset.set(0.25, 0.25); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: t })); ground.receiveShadow = true; const mid = (ZMIN + ZMAX) / 2; ground.position.z = mid; scene.add(ground); // mid: the middle of the land
  const far = new THREE.Mesh(new THREE.RingGeometry(280, 950, 40).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x86c95a })); far.position.set(0, -0.3, mid); scene.add(far);
  // sky
  const sg = new THREE.SphereGeometry(850, 24, 14), sc = new Float32Array(sg.attributes.position.count * 3), a = new THREE.Color(0xd8f1ff), b = new THREE.Color(0x4fa9ee); for (let i = 0; i < sg.attributes.position.count; i++) { const h = Math.pow(Math.max(0, sg.attributes.position.getY(i) / 850), 0.55); col.copy(a).lerp(b, h); sc.set([col.r, col.g, col.b], i * 3); } sg.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const sky = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); scene.add(sky);
  const hills = new Kit(); for (let i = 0; i < 26; i++) { const n = i / 26 * TAU, d = 305 + R() * 90, s = 50 + R() * 55; hills.ball(1, [0x79bf5c, 0x6bb35a, 0x8ccb62][i % 3], Math.cos(n) * d, -8, mid + Math.sin(n) * d, { sx: s, sy: 18 + R() * 32, sz: s }, 14); } scene.add(hills.mesh({ cast: false, receive: false }));
  const cl = new Kit(); for (let i = 0; i < 15; i++) { const n = R() * TAU, d = 190 + R() * 260, y = 95 + R() * 70, px = Math.cos(n) * d, pz = Math.sin(n) * d; for (let k = 0; k < 5; k++) cl.ball(9 + R() * 9, 0xffffff, px + (k - 2) * 12, y + R() * 5, pz + R() * 8, { sy: 0.65 }, 9); }
  const clouds = cl.mesh({ cast: false, receive: false, material: new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x9fb4c8, fog: false }) }); scene.add(clouds);
  // fence, gate and the road in
  const X = XMAX + 0.6, B = ZMIN - 0.6, Z = ZMAX + 0.6, k = new Kit(); const rail = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 4), al = x1 !== x0; for (let i = 0; i <= n; i++) k.box(0.24, 1.1, 0.24, 0xffffff, x0 + (x1 - x0) * i / n, 0.55, z0 + (z1 - z0) * i / n); for (const y of [0.45, 0.85]) k.box(al ? L : 0.12, 0.14, al ? 0.12 : L, 0xfff3dc, (x0 + x1) / 2, y, (z0 + z1) / 2); };
  rail(-X, B, X, B); rail(-X, B, -X, Z); rail(X, B, X, Z); rail(-X, Z, -5.5, Z); rail(5.5, Z, X, Z);
  for (const s of [-1, 1]) k.cyl(1.5, 1.7, 8, 0xffb3d1, s * 4.6, 4, 66.6, {}, 16).cyl(1.75, 1.75, 0.5, 0xffffff, s * 4.6, 8, 66.6, {}, 16).cyl(0, 1.9, 3.4, 0x9b6bd6, s * 4.6, 9.9, 66.6, {}, 16).ball(0.35, 0xffc23d, s * 4.6, 11.7, 66.6).cyl(0.05, 0.05, 1.6, 0xffffff, s * 4.6, 12.4, 66.6, {}, 5).box(1.1, 0.6, 0.06, 0xff5a4e, s * 4.6 + 0.55, 12.8, 66.6).box(0.9, 1.6, 0.2, 0x5a55e0, s * 4.6, 4.8, 65);
  k.box(7.6, 1.9, 0.5, 0xffc23d, 0, 6.6, 66.6).box(7, 1.3, 0.6, 0xff5a4e, 0, 6.6, 66.6); for (let i = 0; i < 9; i++) k.ball(0.17, 0xffffff, -3.4 + i * 0.85, 7.75, 66.6, {}, 6);
  k.box(4, 0.1, 70, 0xf6dfb4, 0, 0.02, 101).box(0.35, 0.16, 70, 0xd9a86c, -2.1, 0.05, 101).box(0.35, 0.16, 70, 0xd9a86c, 2.1, 0.05, 101); scene.add(k.mesh());
  const tr = instanced(scene, geo('tree', PROPS.tree), 200, {}), pi = instanced(scene, geo('pine', PROPS.pine), 200, {}); for (let i = 0; i < 380; i++) { const n = R() * TAU, d = 1.1 + R() * 0.95, px = Math.cos(n) * d * 145, pz = mid + Math.sin(n) * d * 130; if (Math.abs(px) < X + 5 && pz > B - 5 && pz < Z + 5 || Math.abs(px) < 7 && pz > 0) continue; const q = R() < 0.5 ? tr : pi; if (q.count < 200) q.setMatrixAt(q.count++, yawM(m4, px, 0, pz, R() * TAU, 0.9 + R() * 0.7)); }
  ground.renderOrder = far.renderOrder = 1; sky.renderOrder = 2; // painted after the things standing on it, so hidden grass and sky cost nothing
  return { sky, clouds, ground };
}
function buildPaths(p) {
  const P = [], N = [], C = [], top = new THREE.Color(0xf6dfb4), alt = new THREE.Color(0xf0d5a5), kerb = new THREE.Color(0xd9a86c);
  const quad = (x0, z0, x1, z1, y, c) => { P.push(x0, y, z0, x0, y, z1, x1, y, z1, x0, y, z0, x1, y, z1, x1, y, z0); for (let i = 0; i < 6; i++) { N.push(0, 1, 0); C.push(c.r, c.g, c.b); } };
  for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x++) if (at(p, x, z) === -1) {
    const X = wx(x), Z = wz(z), is = (dx, dz) => at(p, x + dx, z + dz) === -1 || (x === GATE[0] && z + dz >= GH && !dx); quad(X - 2, Z - 2, X, Z, 0.07, top); quad(X, Z, X + 2, Z + 2, 0.07, top); quad(X, Z - 2, X + 2, Z, 0.07, alt); quad(X - 2, Z, X, Z + 2, 0.07, alt);
    const w = is(-1, 0), e = is(1, 0), n = is(0, -1), s = is(0, 1), K = 0.3; if (!w) quad(X - 2, Z - 2, X - 2 + K, Z + 2, 0.13, kerb); if (!e) quad(X + 2 - K, Z - 2, X + 2, Z + 2, 0.13, kerb); if (!n) quad(X - 2, Z - 2, X + 2, Z - 2 + K, 0.13, kerb); if (!s) quad(X - 2, Z + 2 - K, X + 2, Z + 2, 0.13, kerb);
    if (w && n && !is(-1, -1)) quad(X - 2, Z - 2, X - 2 + K, Z - 2 + K, 0.13, kerb); if (e && n && !is(1, -1)) quad(X + 2 - K, Z - 2, X + 2, Z - 2 + K, 0.13, kerb); if (w && s && !is(-1, 1)) quad(X - 2, Z + 2 - K, X - 2 + K, Z + 2, 0.13, kerb); if (e && s && !is(1, 1)) quad(X + 2 - K, Z + 2 - K, X + 2, Z + 2, 0.13, kerb);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
}

// ---------- One ride ----------
const SUN = new THREE.Vector3(-55, 90, 50).normalize(), SX = new THREE.Vector3(0, 1, 0).cross(SUN).normalize(), SY = SUN.clone().cross(SX); // towards the sun, and across its view
class RideView {
  constructor(scene, b) {
    this.b = b; this.at = [b.x, b.z, b.rot].join(); this.r = RIDES[b.type]; this.g = new THREE.Group(); this.g.position.set(b.x, 0, b.z); this.g.rotation.y = b.rot * Math.PI / 2; scene.add(this.g); this.parts = []; this.was = b.state; this.paint = -1; this.skin();
    for (const p of this.r.parts || []) { const n = p.n || 1, q = new THREE.InstancedMesh(p.g || (p.g = p.k().geometry()), lit, n); q.userData.p = p; q.castShadow = q.receiveShadow = true; q.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, b.it.h / 2, 0), b.it.h / 2 + Math.max(b.w, b.d) * 2.4 + 4); this.g.add(q); this.parts.push(q); } this.color();
    if (b.type === 'coaster') this.rails = new Rails(scene, b); this.put = (i, k, f) => { this.parts[i].setMatrixAt(k, f(m4)); };
  }
  color() { const b = this.b; this.parts.forEach((q, j) => { const p = q.userData.p, t = tints(b.type, p, b.paint); if (b.type !== 'coaster') q.geometry = tinted('p' + b.type + j, () => ({ geometry: () => p.g }), b.type, b.paint); if (p.tint) { for (let i = 0; i < q.count; i++) q.setColorAt(i, col.set(t[i % t.length])); q.instanceColor.needsUpdate = true; } }); }
  skin() { const b = this.b, own = b.type === 'coaster', pt = b.paint || 0, k = 's' + b.type + (own ? pt : '') + (b.lv ? '*' + b.lv : ''), id = k + '~' + pt; if (id === this.paint) return; this.paint = id; if (this.still) this.g.remove(this.still); this.still = new THREE.Mesh(own ? geo(k, () => dressed(b, pt)) : tinted(k, () => dressed(b, 0), b.type, pt), lit); if (this.parts.length) this.color(); this.still.castShadow = this.still.receiveShadow = true; this.g.add(this.still); }
  update(p, now) {
    const b = this.b; if (this.was === 'run' && b.state !== 'run' && this.r.parts) b.rest = (b.rest || 0) + turned(b); this.was = b.state;
    if (this.r.pose) { this.r.pose(b, this.put); for (const q of this.parts) q.instanceMatrix.needsUpdate = true; }
    if (this.rails) { this.skin(); this.rails.sync(p, now); this.rails.pose(); } this.g.updateMatrixWorld();
  }
  seat(i, o) { if (this.rails) return this.b.track ? this.rails.seat(i, o) : null; const r = this.r.seat(this.b, i, o); return r ? o.premultiply(this.g.matrixWorld) : null; }
  dispose() { this.g.parent.remove(this.g); for (const q of this.parts) q.dispose(); if (this.rails) this.rails.dispose(); }
}

export class View {
  constructor(scene) {
    this.scene = scene; this.world = scenery(scene); this.time = 0; this.riding = [null, null]; this.lift = [null, null]; this.wet = 0;
    this.hemi = new THREE.HemisphereLight(0xe6f6ff, 0x8fbf6a, 1.75); this.sun = new THREE.DirectionalLight(0xfff0d2, 2.5); this.sun.position.set(-55, 90, 50); this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(2048, 2048); s.normalBias = 0.12; scene.add(this.hemi, this.sun, this.sun.target); this.shade([[0, 0]]); scene.fog = new THREE.Fog(0xd8f1ff, 150, 560); scene.background = new THREE.Color(0xd8f1ff);
    this.night = new Night(this); this.path = new THREE.Mesh(new THREE.BufferGeometry(), lit); this.path.receiveShadow = true; this.path.frustumCulled = false; scene.add(this.path); this.props = {}; this.rides = new Map(); this.pops = new Map();
    const cap = (r, h, a, b) => new THREE.CapsuleGeometry(r, h, a, b), G = { body: cap(0.3, 0.42, 3, 9).translate(0, 0.86, 0), head: new THREE.SphereGeometry(0.31, 11, 8).translate(0, 1.6, 0), hair: new THREE.SphereGeometry(0.335, 11, 5, 0, TAU, 0, Math.PI * 0.52).rotateX(-0.35).translate(0, 1.63, -0.02), legL: cap(0.11, 0.32, 2, 6).translate(0, -0.22, 0), legR: cap(0.11, 0.32, 2, 6).translate(0, -0.22, 0) };
    this.crowd = {}; for (const k in G) { this.crowd[k] = instanced(scene, G[k], MAXP, { mat: plain, cast: k === 'body', receive: k === 'body', moving: true }); this.crowd[k].setColorAt(0, col.set(0xffffff)); } this.who = new Array(MAXP).fill(null);
    this.loons = instanced(scene, new THREE.SphereGeometry(0.42, 10, 8).scale(1, 1.18, 1), 200, { mat: plain, moving: true }); this.strings = instanced(scene, new THREE.BoxGeometry(0.025, 1, 0.025).translate(0, 0.5, 0), 200, { mat: plain, moving: true });
    this.brolly = instanced(scene, new Kit().cyl(0.02, 0.95, 0.42, 0xffffff, 0, 2.5, 0, {}, 8).cyl(0.03, 0.03, 1.2, 0x9a9aa8, 0.0, 1.95, 0, {}, 4).geometry(), MAXP, { moving: true });
    this.litter = instanced(scene, new Kit().box(0.34, 0.12, 0.26, 0xffffff, 0, 0.14, 0, { ry: 0.5 }).box(0.2, 0.22, 0.2, 0xff8a7a, 0.28, 0.18, 0.12, { rx: 0.4, rz: 0.5 }).geometry(), 400);
    this.hats = instanced(scene, new Kit().cyl(0.52, 0.52, 0.06, 0xffffff, 0, 0.03, 0, {}, 14).cyl(0.24, 0.29, 0.34, 0xffffff, 0, 0.2, 0, {}, 12).cyl(0.3, 0.3, 0.1, 0x3a2f55, 0, 0.1, 0, {}, 12).geometry(), 6, { cast: true, moving: true });
    this.crates = instanced(scene, new Kit().box(0.95, 0.8, 0.8, 0xd9a05c, 0, 0.42, 0).box(1.02, 0.14, 0.87, 0x9a6330, 0, 0.12, 0).box(1.02, 0.14, 0.87, 0x9a6330, 0, 0.72, 0).ball(0.16, 0xff5a4e, -0.2, 0.86, 0.05).ball(0.16, 0xffc23d, 0.15, 0.86, -0.1).ball(0.16, 0x6cc24a, 0.12, 0.86, 0.2).geometry(), 6, { cast: true, moving: true });
    this.plans = [0, 1].map(() => { const q = instanced(scene, new THREE.BoxGeometry(1, 1, 1), 900, { mat: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, fog: false }) }); q.setColorAt(0, col.set(0xffffff)); return { q, key: null, box: null }; }); this.dry = new Set();
    this.bits = instanced(scene, new THREE.BoxGeometry(1, 1, 1), MAXD, { mat: plain, moving: true }); this.dots = []; this.coins = [];
    this.bub = new Bubbles(scene, 420); this.builders = [new Builder(scene, 0), new Builder(scene, 1)];
    // placing: see-through preview, coloured plate, arrow for the front
    this.ghosts = [0, 1].map(() => { const g = new THREE.Group(), mk = (q, c, o) => { const h = new THREE.Mesh(q, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false })); g.add(h); return h; }; const plate = mk(new THREE.BoxGeometry(1, 0.12, 1), 0x8fe06a, 0.55), arrow = mk(new THREE.ConeGeometry(0.8, 1.5, 3).rotateX(Math.PI / 2).scale(1, 0.12, 1), 0xffffff, 0.9), shape = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.72 })); g.add(shape); g.visible = false; scene.add(g); return { g, plate, arrow, shape, type: '' }; });
    const ring = new THREE.RingGeometry(0.93, 1, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2).scale(Math.SQRT1_2 * 2, 1, Math.SQRT1_2 * 2); this.rings = [0x3f8cff, 0xff4f9b].map(c => { const h = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.95, side: THREE.DoubleSide })); h.visible = false; scene.add(h); return h; });
    this.arrows = [0x3f8cff, 0xff4f9b].map(c => { const h = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.62, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, fog: false })); h.renderOrder = 9; h.visible = false; scene.add(h); return h; });
    const rp = [], RR = rng(3); for (let i = 0; i < 520; i++) { const x = (RR() - 0.5) * 90, y = RR() * 36, z = (RR() - 0.5) * 90; for (const o of [0, 36]) rp.push(x, y + o, z, x + 0.12, y + o + 1.2, z); } this.rain = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)), new THREE.LineBasicMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0.55 })); this.rain.frustumCulled = false; this.rain.visible = false; scene.add(this.rain);
  }
  setPark(p) { this.p = p; for (const r of this.rides.values()) r.dispose(); this.rides.clear(); this.pops.clear(); this.pathV = this.thingV = -1; this.fresh = true; this.lift.fill(null); this.who.fill(null); this.coins.length = this.dots.length = 0; this.riding = [null, null]; this.sync(0); this.fresh = false; this.fresh2 = true; this.night.key = ''; }
  sync(now) {
    const p = this.p; if (this.pathV !== p.pathV) { this.pathV = p.pathV; this.path.geometry.dispose(); this.path.geometry = buildPaths(p); }
    const up = this.lift.map(b => b ? b.id : 0), uk = up.join(); if (this.thingV === p.thingV && this.liftK === uk) return; this.thingV = p.thingV; this.liftK = uk; const by = {}, seen = this.seen || new Map(), next = new Map(); // which things were here last time, and how upgraded
    for (const b of p.list) { if (up.includes(b.id)) continue; /* in someone's hands */ if (!this.fresh && (!seen.has(b.id) || b.lv && seen.get(b.id) !== b.lv)) this.pops.set(b.id, this.time); next.set(b.id, b.lv); if (RIDES[b.type]) { let r = this.rides.get(b.id); if (r && r.at !== [b.x, b.z, b.rot].join()) { r.dispose(); this.rides.delete(b.id); r = null; } if (r) r.skin(); else this.rides.set(b.id, new RideView(this.scene, b)); } else { const t = b.type + (b.lv || '') + (b.paint ? '~' + b.paint : ''); (by[t] = by[t] || []).push(b); } } this.seen = next;
    for (const [id, r] of this.rides) if (!p.things.has(id) || up.includes(id)) { r.dispose(); this.rides.delete(id); }
    for (const t of new Set([...Object.keys(PROPS), ...Object.keys(this.props), ...Object.keys(by)])) { const l = by[t] || []; let q = this.props[t]; if (!q && !l.length) continue; if (!q || q.instanceMatrix.count < l.length) { if (q) { this.scene.remove(q); q.dispose(); } q = this.props[t] = instanced(this.scene, tinted(t.split('~')[0], PROPS[t.split('~')[0]], l[0].type, l[0].paint), l.length + (l[0].paint ? 4 : 40), { cast: l[0].type !== 'flowers', receive: true, mat: l[0].it.cat === 'shop' || l[0].type === 'lamp' ? lit : toy }); } q.userData.l = l; l.forEach((b, i) => q.setMatrixAt(i, this.spot(b, m4))); q.count = l.length; q.instanceMatrix.needsUpdate = true; }
  }
  spot(b, o) { const s = this.pops.has(b.id) ? pop((this.time - this.pops.get(b.id)) / 0.45) : 1; if (b.wild) { const h = (b.id * 7919 % 97) / 97, k = 0.85 + h * 0.5; return yawM(o, b.x + (h - 0.5) * 1.6, 0, b.z + ((h * 13 % 1) - 0.5) * 1.6, h * 30, k); } return yawM(o, b.x, 0.02, b.z, b.rot * Math.PI / 2, 0.6 + 0.4 * s, Math.max(0.01, s) * (this.dry.has(b.id) ? 0.5 : 1)); }
  wilt() { // flowers waiting for water droop and turn brown
    const p = this.p, l = p.jobs.filter(j => j.kind === 'water').map(j => j.b.id), k = l.join() + '/' + (l.length ? p.thingV + '/' + this.liftK : ''); if (k === this.dryK) return; this.dryK = k; this.dry = new Set(l); const q = this.props.flowers; if (!q) return; q.userData.l.forEach((b, i) => { q.setMatrixAt(i, this.spot(b, m4)); q.setColorAt(i, col.set(this.dry.has(b.id) ? 0x9a7a4a : 0xffffff)); }); q.instanceMatrix.needsUpdate = true; if (q.instanceColor) q.instanceColor.needsUpdate = true;
  }
  update(dt, now = performance.now()) {
    const p = this.p; this.time += dt; this.sync(now); this.wilt();
    if (this.pops.size) { const done = []; for (const [id, t] of this.pops) { const b = p.things.get(id), end = this.time - t > 0.45; if (end) done.push(id); if (!b) continue; const r = this.rides.get(id); if (r) { const s = end ? 1 : pop((this.time - t) / 0.45); r.g.scale.set(0.6 + 0.4 * s, Math.max(0.01, s), 0.6 + 0.4 * s); } } for (const id of done) this.pops.delete(id); for (const t in this.props) { const q = this.props[t], l = q.userData.l; let any = false; l.forEach((b, i) => { if (this.pops.has(b.id) || done.includes(b.id)) { q.setMatrixAt(i, this.spot(b, m4)); any = true; } }); if (any) q.instanceMatrix.needsUpdate = true; } }
    for (const r of this.rides.values()) r.update(p, now);
    this.bub.begin(); this.people(dt); this.effects(dt); this.bub.end();
    if (this.litN !== p.litter.length || this.litL !== p.litter[p.litter.length - 1]) { this.litN = p.litter.length; this.litL = p.litter[this.litN - 1]; const n = Math.min(400, this.litN); for (let i = 0; i < n; i++) this.litter.setMatrixAt(i, yawM(m4, p.litter[i].x, 0, p.litter[i].z, p.litter[i].r || i)); this.litter.count = n; this.litter.instanceMatrix.needsUpdate = true; }
    const w = p.weather === 'rain' ? 1 : 0; this.wet += Math.max(-dt / 3, Math.min(dt / 3, w - this.wet)); const k = this.wet; this.night.update(p, dt, k); this.world.clouds.rotation.y += dt * 0.004;
    this.rain.visible = k > 0.05; this.rain.material.opacity = 0.5 * k; this.rain.position.y = -(this.time * 34 % 36);
  }
  people(dt) {
    const p = this.p, C = this.crowd, B = C.body.instanceMatrix.array, H = C.head.instanceMatrix.array, A = C.hair.instanceMatrix.array, L = C.legL.instanceMatrix.array, R = C.legR.instanceMatrix.array; let n = 0, recol = false, nb = 0, nu = 0; const wet = this.wet > 0.4, t = this.time, bub = this.bub, B2 = this.loons, S2 = this.strings;
    const dress = (g, job) => { if (this.who[n] === g) return; this.who[n] = g; recol = true; const k = g.look || 0; C.body.setColorAt(n, col.set(job ? (job === 'cleaner' ? 0x20a39a : 0xff8a1f) : SHIRTS[k % 9])); C.head.setColorAt(n, col.set(SKINS[(k >> 4) % 5])); C.hair.setColorAt(n, col.set(job ? (job === 'cleaner' ? 0xffffff : 0x2f3550) : HAIR[(k >> 7) % 6])); C.legL.setColorAt(n, col.set(job ? 0x2f3550 : LEGS[(k >> 10) % 4])); C.legR.setColorAt(n, col); };
    const bubble = (g, x, y, z) => { if (g.show > 0 && g.icon) { const i = ICONS.indexOf(g.icon); if (i >= 0) bub.put(i, x, y + 1.05 + Math.sin(t * 3 + g.ph) * 0.06, z, 1.25 * Math.min(1, (4 - g.show) * 5 + 0.2), Math.min(1, g.show * 2)); } };
    for (const b of p.list) { if (!b.riders || !b.riders.length) continue; const rv = this.rides.get(b.id); if (!rv) continue; const pr = pairOf(b), skip = [0, 1].filter(i => this.riding[i] === b).map(i => pr[i]); let s = 0;
      for (const g of b.riders) { while (skip.includes(s)) s++; const M = rv.seat(s++, m5); if (!M || n >= MAXP) continue; dress(g); const k = Math.min(g.size, 0.95) * 0.95; M.multiply(m4.makeScale(k, k, k)); const e = M.elements, o = n * 16; B.set(e, o); H.set(e, o); A.set(e, o); sitLeg(L, o, e, 0.14); sitLeg(R, o, e, -0.14); bubble(g, e[12], e[13] + 1.9, e[14]); n++; } }
    const walker = (g, s, x, z, yaw, ph, v) => { const sn = Math.sin(yaw) * s, cs = Math.cos(yaw) * s, bob = 0.07 + Math.abs(Math.sin(ph)) * 0.07 * s * v, o = n * 16; put(B, o, cs, sn, s, x, bob, z); put(H, o, cs, sn, s, x, bob, z); put(A, o, cs, sn, s, x, bob, z); const w = Math.sin(ph) * 0.6 * v; leg(L, o, cs, sn, s, w, x + cs * 0.14, 0.05 + 0.52 * s, z - sn * 0.14); leg(R, o, cs, sn, s, -w, x - cs * 0.14, 0.05 + 0.52 * s, z + sn * 0.14); };
    for (const g of p.guests) { if (g.state === 'ride' || g.state === 'gone' || n >= MAXP) continue; dress(g); walker(g, g.size, g.x, g.z, g.yaw, g.ph, g.v); bubble(g, g.x, g.size * 1.9, g.z);
      if (g.gift && nb < 200) { const s = g.size, sx = Math.sin(t * 1.3 + g.ph) * 0.12; B2.setMatrixAt(nb, m4.makeTranslation(g.x + 0.35 + sx, 2.75 + s * 0.4, g.z)); B2.setColorAt(nb, col.set(GIFTS[g.gift - 1])); S2.setMatrixAt(nb, m4.makeScale(1, 1.55 + s * 0.4, 1).setPosition(g.x + 0.35 + sx * 0.5, 0.8, g.z)); nb++; }
      else if (wet && (g.look >> 3) % 3 && g.state === 'walk') { this.brolly.setMatrixAt(nu, yawM(m4, g.x, 0, g.z, g.yaw, g.size)); this.brolly.setColorAt(nu++, col.set(BROLLY[g.look % 6])); } n++; }
    for (const s of p.staff) { if (n >= MAXP) break; s.look = s.look || (s.lk = s.lk || 1 + Math.random() * 1e5 | 0); dress(s, s.job); walker(s, 1.06, s.x, s.z, s.yaw, s.walk * 2.2, 1); if (s.work > 0) bub.put(ICONS.indexOf('broken'), s.x, 3.1, s.z, 1.2); n++; }
    // Little jobs: a picture over each one, the people in them, and the loose hat and boxes.
    let nh = 0, nc = 0; const fig = (g, x, z, yaw, v = 0) => { if (n >= MAXP) return; dress(g); walker(g, g.size, x, z, yaw, v ? t * 9 : 0, v); n++; }, mark = (icon, x, y, z, s = 2) => bub.put(ICONS.indexOf(icon), x, y + Math.sin(t * 3 + x) * 0.15, z, s);
    const crew = (j, o) => o.figs || (o.figs = [[-0.75, 1.02, 0], [0.75, 0.96, 0], [0, 0.6, 0.7]].map(([dx, size, dz], i) => ({ dx, dz, size, look: (o.look + i * 7919) >>> 0 })));
    for (const j of p.jobs) { const h = held(p, j);
      if (j.kind === 'water') mark('water', j.x, 2.9, j.z);
      if (j.kind === 'photo') { for (const g of crew(j, j)) fig(g, j.x + g.dx, j.z + g.dz - 0.3, g.dx * -0.25); mark('camera', j.x, 3.6, j.z); }
      if (j.kind === 'hat') { this.hats.setMatrixAt(nh, m4.compose(v3.set(j.x, 0.12 + j.y, j.z), Q.setFromAxisAngle(S.set(0.35, 1, 0.2).normalize(), j.spin * 2), S.set(1.25, 1.25, 1.25))); this.hats.setColorAt(nh++, col.set(GIFTS[j.look % 5])); mark('hat', j.x, 2.3 + j.y, j.z, 1.8); }
      if (j.kind === 'crate') { this.crates.setMatrixAt(nc++, yawM(m4, j.x, 0.05 + (j.y || 0), j.z, j.yaw || 0)); if (h) mark('crate', j.b.x, Math.min(j.b.it.h + 1.5, 9), j.b.z, 3); else mark('crate', j.x, 2.6, j.z); }
      if (j.kind === 'ask') { const ride = j.want === 'ride' && j.ran > 0; if (!ride) { j.me = j.me || { size: 0.86 + j.look % 5 * 0.04, look: j.look }; fig(j.me, j.x, j.z, j.yaw, j.v > 0.3 ? 1 : 0); mark(j.on ? j.want === 'snack' && j.got !== undefined ? 'heart' : 'wait' : 'ask', j.x, 3, j.z, j.on ? 1.6 : 2.6); } if (j.on && j.b && !ride && !j.b.lifted && !(j.got !== undefined)) mark('heart', j.b.x, Math.min(j.b.it.h + 1.5, 9), j.b.z, 3); if (j.got !== undefined) { const o = p.folk[j.got]; if (o) mark(j.b.it.need === 'thirst' ? 'drink' : j.b.it.need === 'gift' ? 'gift' : 'food', o.x, o.y + 3.3, o.z, 1.7); } }
      if (j.kind === 'child') { j.me = j.me || { size: 0.62, look: j.look }; fig(j.me, j.x, j.z, j.yaw, h && j.v > 0.5 ? 1 : 0); if (!h) mark('child', j.x, 2.6, j.z); for (const g of crew(j, j.home).slice(0, 2)) fig(g, j.home.x + g.dx, j.home.z + g.dz, 0); mark('family', j.home.x, 3.4, j.home.z, h ? 3 : 1.6); } }
    this.hats.count = nh; if (nh) this.hats.instanceMatrix.needsUpdate = this.hats.instanceColor.needsUpdate = true; this.crates.count = nc; if (nc) this.crates.instanceMatrix.needsUpdate = true;
    for (const k in C) { const q = C[k]; q.count = n; q.instanceMatrix.clearUpdateRanges(); q.instanceMatrix.addUpdateRange(0, n * 16); q.instanceMatrix.needsUpdate = true; if (recol) q.instanceColor.needsUpdate = true; }
    B2.count = S2.count = nb; B2.instanceMatrix.needsUpdate = S2.instanceMatrix.needsUpdate = true; if (B2.instanceColor) B2.instanceColor.needsUpdate = true; this.brolly.count = nu; if (nu) this.brolly.instanceMatrix.needsUpdate = this.brolly.instanceColor.needsUpdate = true; this.shown = n;
  }
  effects(dt) {
    const p = this.p, t = this.time, bub = this.bub;
    for (const b of p.list) { if (!b.q) continue; const y = Math.min(b.it.h + 1.5, 9) + Math.sin(t * 3) * 0.2; if (b.broken) { bub.put(ICONS.indexOf('broken'), b.x, y, b.z, 3); if (Math.random() < dt * 5) this.puff(b.x + (Math.random() - 0.5) * 2, 2, b.z + (Math.random() - 0.5) * 2, 0x777788, 1, 0.7, 2.4, 1.6); } else if (!b.ent) bub.put(ICONS.indexOf('nopath'), b.x, y, b.z, 2.6); }
    for (let i = this.coins.length - 1; i >= 0; i--) { const c = this.coins[i]; c.t += dt; if (c.t > 1.1) { this.coins.splice(i, 1); continue; } bub.put(12, c.x, 2 + c.t * 2.6, c.z, 0.95, Math.min(1, (1.1 - c.t) * 3)); }
    let n = 0; for (let i = this.dots.length - 1; i >= 0; i--) { const d = this.dots[i]; d.t += dt; if (d.t > d.life) { this.dots.splice(i, 1); continue; } d.vy -= d.g * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; if (d.y < 0.1 && d.g > 0) { d.y = 0.1; d.vx = d.vz = d.vy = 0; } }
    for (const d of this.dots) { if (n >= MAXD) break; const k = d.s * Math.min(1, (d.life - d.t) * 2.5); this.bits.setMatrixAt(n, m4.compose(v3.set(d.x, d.y, d.z), Q.setFromAxisAngle(UP, d.r + d.t * d.w), S.set(k, k * d.f, k))); this.bits.setColorAt(n++, col.set(d.c)); } this.bits.count = n; if (n) this.bits.instanceMatrix.needsUpdate = this.bits.instanceColor.needsUpdate = true;
  }
  coin(x, z) { if (this.coins.length < 60) this.coins.push({ x, z, t: 0 }); }
  puff(x, y, z, c, n, s, vy, life) { for (let i = 0; i < n && this.dots.length < MAXD; i++) this.dots.push({ x, y, z, vx: (Math.random() - 0.5) * 3, vy, vz: (Math.random() - 0.5) * 3, g: 0, s, f: 1, c, t: 0, life, r: Math.random() * 6, w: 1 }); }
  dust(x, z, w = 1, d = 1) { for (let i = 0; i < 10 + w * d * 4 && this.dots.length < MAXD; i++) { const a = Math.random() * TAU; this.dots.push({ x: x + Math.cos(a) * w * 2, y: 0.3, z: z + Math.sin(a) * d * 2, vx: Math.cos(a) * 3, vy: 1 + Math.random(), vz: Math.sin(a) * 3, g: 1, s: 0.45, f: 1, c: 0xf3e6c8, t: 0, life: 0.7, r: a, w: 3 }); } }
  confetti(x, y, z, n = 90) { for (let i = 0; i < n && this.dots.length < MAXD; i++) { const a = Math.random() * TAU, v = 2 + Math.random() * 7; this.dots.push({ x, y, z, vx: Math.cos(a) * v, vy: 7 + Math.random() * 9, vz: Math.sin(a) * v, g: 13, s: 0.34, f: 0.25, c: SHIRTS[i % 9], t: 0, life: 2.6 + Math.random(), r: a, w: 6 }); } }
  // Placing preview for player n. type null hides it.
  ghost(n, type, x, z, w, d, rot, ok, front) {
    const h = this.ghosts[n]; h.g.visible = !!type; if (!type) return; if (h.type !== type) { h.type = type; h.shape.visible = type !== 'clear' && type !== 'path'; if (h.shape.visible) h.shape.geometry = whole(type); }
    h.g.position.set(x, 0.1, z); h.plate.scale.set(w * CELL, 1, d * CELL); h.plate.material.color.set(type === 'clear' ? (ok ? 0xffa53d : 0xbbbbbb) : ok === 'wait' ? 0xe8e4d8 : ok ? 0x7fe05a : 0xff4a3d); h.shape.rotation.y = rot * Math.PI / 2; h.shape.material.color.set(ok ? 0xffffff : 0xff9a90); h.arrow.visible = !!front; const a = rot * Math.PI / 2, L = (rot & 1 ? w : d) * 2 + 1.2; h.arrow.position.set(Math.sin(a) * L, 0.1, Math.cos(a) * L); h.arrow.rotation.y = a;
  }
  // The outline of a ready-made coaster before it is paid for. Returns its middle and size; plan null hides it.
  outline(n, plan, ok) {
    const O = this.plans[n], q = O.q; if (!plan) { q.count = 0; O.key = null; return null; } if (O.key === plan && O.ok === ok) return O.box; O.key = plan; O.ok = ok; const P = plan.F.concat(plan.L), step = Math.max(2, Math.ceil(P.length / 280)), a = new THREE.Vector3(), b = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1); let k = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, h = 0;
    const bar = (w, t, c) => { const L = a.distanceTo(b); if (L < 0.01 || k >= 900) return; Q.setFromUnitVectors(Z, v3.subVectors(b, a).normalize()); q.setMatrixAt(k, m4.compose(v3.addVectors(a, b).multiplyScalar(0.5), Q, S.set(w, t, L + 0.25))); q.setColorAt(k++, col.set(c)); };
    for (let i = 0; i < P.length - 1; i += step) { const A = P[i], B = P[Math.min(P.length - 1, i + step)]; x0 = Math.min(x0, A.x); x1 = Math.max(x1, A.x); z0 = Math.min(z0, A.z); z1 = Math.max(z1, A.z); h = Math.max(h, A.y); a.set(A.x, 0.22, A.z); b.set(B.x, 0.22, B.z); bar(2.2, 0.06, 0x2f3550); a.set(A.x, A.y, A.z); b.set(B.x, B.y, B.z); bar(1.3, 0.35, ok ? 0xffe14a : 0xff5a4e); if (i % (step * 4) === 0 && A.y > 2) { a.set(A.x, 0.2, A.z); b.set(A.x + 0.01, A.y, A.z); bar(0.25, 0.25, 0xffffff); } }
    q.count = k; q.instanceMatrix.needsUpdate = q.instanceColor.needsUpdate = true; return O.box = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.max(x1 - x0, z1 - z0) / 2, h };
  }
  ring(n, b, x, z) { const r = this.rings[n]; r.visible = !!b; if (b) { const k = 1.03 + Math.sin(this.time * 5) * 0.02; r.position.set(b.x, 0.3 + n * 0.05, b.z); r.scale.set(b.w * 2 * k, 1, b.d * 2 * k); } }
  arrow(n, on, x, y, z, big = 1) { const a = this.arrows[n]; a.visible = on; if (on) { a.position.set(x, y + 3.6 + Math.sin(this.time * 4) * 0.12, z); a.rotation.y = this.time * 1.5; a.scale.setScalar(big); } }
  seat(b, i, o) { const r = this.rides.get(b.id); return r ? r.seat(i, o) : null; }
  // Call before drawing with each camera.
  // Sun shadows cover the land around the spots being looked at, and only stretch when two players are far apart.
  shade(at) {
    let x = 0, z = 0, d = 0; for (const [a, b] of at) { x += a / at.length; z += b / at.length; } for (const [a, b] of at) d = Math.max(d, Math.hypot(a - x, b - z));
    const h = 88 + Math.ceil(Math.max(0, d - 12) / 16) * 16, s = this.sun.shadow, c = s.camera, t = h * 2 / 2048, D = 1.35 * h + 5; if (h !== this.reach) { this.reach = h; Object.assign(c, { left: -h, right: h, top: h, bottom: -h, near: 1, far: D * 2 }); s.bias = -0.14 / (D * 2); c.updateProjectionMatrix(); }
    const u = SX.x * x + SX.z * z, v = SY.x * x + SY.z * z, du = Math.round(u / t) * t - u, dv = Math.round(v / t) * t - v; // whole shadow dots only, so edges do not crawl
    this.sun.target.position.set(x, 0, z).addScaledVector(SX, du).addScaledVector(SY, dv); this.sun.position.copy(this.sun.target.position).addScaledVector(SUN, D);
  }
  before(cam, height, fx, fz) { this.bub.mat.uniforms.vh.value = this.night.U.vh.value = height; this.rain.position.x = fx; this.rain.position.z = fz; this.world.sky.position.set(cam.position.x, 0, cam.position.z); }
}
function put(m, o, c, s, k, x, y, z) { m[o] = c; m[o + 1] = 0; m[o + 2] = -s; m[o + 4] = 0; m[o + 5] = k; m[o + 6] = 0; m[o + 8] = s; m[o + 9] = 0; m[o + 10] = c; m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1; }
function leg(m, o, c, s, k, w, x, y, z) { const a = Math.cos(w), b = Math.sin(w); m[o] = c; m[o + 1] = 0; m[o + 2] = -s; m[o + 4] = s * b; m[o + 5] = k * a; m[o + 6] = c * b; m[o + 8] = s * a; m[o + 9] = -k * b; m[o + 10] = c * a; m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1; }
const SC = Math.cos(-1.4), SN = Math.sin(-1.4);
function sitLeg(m, o, e, dx) { for (let i = 0; i < 3; i++) { m[o + i] = e[i]; m[o + 4 + i] = e[4 + i] * SC + e[8 + i] * SN; m[o + 8 + i] = e[8 + i] * SC - e[4 + i] * SN; m[o + 12 + i] = e[12 + i] + e[i] * dx + e[4 + i] * 0.56 + e[8 + i] * 0.05; } m[o + 15] = 1; }
