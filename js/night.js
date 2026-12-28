// Evening: the sun goes down, bulbs and pools of light come on, and fireworks. No real lights are added, so it stays cheap:
// one batch of little glowing dots for the bulbs, flat fading discs for light on the ground, and sparks that move by themselves on the graphics chip.
import * as THREE from '../lib/three.module.js';
import { toy } from './kit.js';
import { GW, GH, XMAX, ZMIN, ZMAX, wx, wz, dusk, SHOW } from './data.js';
import { at } from './sim.js';

const TAU = Math.PI * 2, C = (...l) => l.map(h => new THREE.Color(h)), mix = (o, [a, b, c], k) => k < 0.5 ? o.copy(a).lerp(b, k * 2) : o.copy(b).lerp(c, k * 2 - 1), num = (a, b, c, k) => k < 0.5 ? a + (b - a) * k * 2 : b + (c - b) * (k * 2 - 1);
// Each: by day, at sunset, at night.
const SKY = C(0xffffff, 0xffb890, 0x1c2a66), FOG = C(0xd8f1ff, 0xf6bd9c, 0x182350), SUNC = C(0xfff0d2, 0xff9d5c, 0x8fa8ff), HEMI = C(0xe6f6ff, 0xffd0c0, 0x8494f0), LAND = C(0x8fbf6a, 0x9a8f6a, 0x35457e);
const WARM = 0xffd27a, CHEER = [0xff5f56, 0xffd23f, 0x4fd06a, 0x4fa9ff, 0xff7ed0], glow = { value: 0 }, m4 = new THREE.Matrix4(), m5 = new THREE.Matrix4(), v = new THREE.Vector3(), col = new THREE.Color(), fr = { pos: new THREE.Vector3(), tan: new THREE.Vector3(), up: new THREE.Vector3(), right: new THREE.Vector3() };
const rgb = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];

// Paint that seems lit from inside at night, for paths, rides and stalls.
export const lit = toy.clone(); lit.onBeforeCompile = s => { s.uniforms.glow = glow; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float glow;\nvoid main() {').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * glow;'); };

// Bulbs on the moving parts: [part, x, y, z, colour].
const ring = (part, r, y, n, z = null) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, c = Math.cos(a) * r, s = Math.sin(a) * r; return z === null ? [part, c, y, s, CHEER[i % 5]] : [part, c, s, z, CHEER[i % 5]]; });
const MOVING = {
  wheel: [...ring(0, 9.75, 0, 40, 1.05), ...ring(0, 5.3, 0, 20, 1.05).map(b => [...b.slice(0, 4), WARM])], carousel: [...ring(0, 5.15, 4.65, 20), ...ring(0, 2.6, 5.75, 10).map(b => [...b.slice(0, 4), WARM])], swings: [...ring(0, 4.3, -0.05, 20), [0, 0, 2.1, 0, 0xff5f56]],
  ship: Array.from({ length: 16 }, (_, i) => [0, -3.5 + (i >> 1), -7.95, i & 1 ? 1.6 : -1.6, i & 2 ? WARM : 0xff5f56]), drop: [[0, 1.7, 0, 1.7, WARM], [0, -1.7, 0, 1.7, WARM], [0, 1.7, 0, -1.7, WARM], [0, -1.7, 0, -1.7, WARM]], teacups: [[0, 0, 2.4, 0, WARM]],
};
const STALL = { burgers: 0xff9a4a, drinks: 0x5fc8ff, icecream: 0xffa8d8, floss: 0xff8ad8, pizza: 0xffb04a, toilets: 0x9fc4ff, balloons: 0xd89aff }, SPOOKY = [0x9dff6a, 0xb98aff];

function dots(scene, n, mat) {
  const g = new THREE.BufferGeometry(), a = {}; for (const [k, s] of [['position', 3], ['tint', 3], ['inf', 2]]) { a[k] = new THREE.BufferAttribute(new Float32Array(n * s), s); a[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a[k]); }
  const q = new THREE.Points(g, mat); q.frustumCulled = false; q.renderOrder = 4; q.visible = false; g.setDrawRange(0, 0); scene.add(q); return { q, g, a, n, k: 0 };
}
function add(d, x, y, z, c, size, ph) { if (d.k >= d.n) return; const i = d.k++, { position: P, tint: T, inf: I } = d.a; P.array[i * 3] = x; P.array[i * 3 + 1] = y; P.array[i * 3 + 2] = z; const [r, g, b] = rgb(c); T.array[i * 3] = r; T.array[i * 3 + 1] = g; T.array[i * 3 + 2] = b; I.array[i * 2] = size; I.array[i * 2 + 1] = ph; }
function sent(d) { for (const k in d.a) { const a = d.a[k]; a.clearUpdateRanges(); a.addUpdateRange(0, d.k * a.itemSize); a.needsUpdate = true; } d.g.setDrawRange(0, d.k); }

const MAXS = 5000;
export class Night {
  constructor(view) {
    const { scene, world } = this.view = view; this.scene = view.scene; this.k = 0; this.key = ''; this.flash = 0; this.time = 0; this.wait = []; this.on = true; this.flashC = new THREE.Color(); this.boom = () => { };
    const U = this.U = { vh: { value: 900 }, k: { value: 0 }, t: { value: 0 } }, opt = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U };
    const bulb = new THREE.ShaderMaterial({ ...opt,
      vertexShader: 'attribute vec3 tint; attribute vec2 inf; uniform float vh,k,t; varying vec3 vC; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_Position.z-=.003*gl_Position.w; float s=inf.y<0.?.35+.65*step(0.,sin(t*3.5+inf.y)):.88+.12*sin(t*2.+inf.y*7.); vC=tint*s*k; gl_PointSize=clamp(inf.x*vh*projectionMatrix[1][1]*.5/gl_Position.w,2.5,64.); }',
      fragmentShader: 'varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; float h=(1.-d)*(1.-d); float c=smoothstep(.34,.16,d); gl_FragColor=vec4(vC*(h*.75+c*.5)+vec3(c*.35)*max(vC.r,max(vC.g,vC.b)),1.); }' });
    this.fixed = dots(this.scene, 2600, bulb); this.live = dots(this.scene, 700, bulb);
    // light on the ground
    const g = new THREE.RingGeometry(0.001, 1, 18, 4).rotateX(-Math.PI / 2), P = g.attributes.position, c = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const f = Math.max(0, 1 - Math.hypot(P.getX(i), P.getZ(i))) ** 1.6; c.fill(f, i * 3, i * 3 + 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.pools = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 }), 320); this.pools.setColorAt(0, col); this.pools.count = 0; this.pools.frustumCulled = false; this.pools.renderOrder = 3; this.pools.visible = false; this.scene.add(this.pools);
    // stars and a moon, carried along by the sky
    let s = 11; const R = () => (s = s * 16807 % 2147483647) / 2147483647, sp = []; for (let i = 0; i < 420; i++) { const a = R() * TAU, y = 0.06 + R() * 0.94, r = Math.sqrt(1 - y * y); sp.push(Math.cos(a) * r * 800, y * 800, Math.sin(a) * r * 800); }
    this.stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); this.moon = new THREE.Mesh(new THREE.CircleGeometry(30, 28), new THREE.MeshBasicMaterial({ color: 0xfff3cf, transparent: true, opacity: 0, fog: false, depthWrite: false })); this.moon.position.set(-250, 330, -640); this.moon.lookAt(0, 0, 0); for (const q of [this.stars, this.moon]) { q.frustumCulled = false; q.visible = false; world.sky.add(q); }
    // sparks: where each one starts, which way it goes, and when. The graphics chip works out the rest.
    const f = this.sg = new THREE.BufferGeometry(); this.sa = {}; for (const [k, n] of [['position', 3], ['vel', 3], ['tint', 3], ['inf', 4]]) { const a = this.sa[k] = new THREE.BufferAttribute(new Float32Array(MAXS * n), n); a.setUsage(THREE.DynamicDrawUsage); f.setAttribute(k, a); } for (let i = 0; i < MAXS; i++) this.sa.inf.array[i * 4] = -99;
    this.sparks = new THREE.Points(f, new THREE.ShaderMaterial({ ...opt, // inf: when it starts, how long it lasts, size, how it falls (below zero: flies straight)
      vertexShader: 'attribute vec3 vel,tint; attribute vec4 inf; uniform float vh,t; varying vec3 vC; void main(){ float a=t-inf.x,u=a/inf.y; if(u<0.||u>1.){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=0.; vC=vec3(0.); return; } float f=inf.w<0.?a:(1.-exp(-1.7*a))/1.7; vec3 q=position+vel*f; if(inf.w>0.) q.y-=inf.w*a*a*.5; vec4 p=modelViewMatrix*vec4(q,1.); gl_Position=projectionMatrix*p; float w=1.-u*u; if(u>.55) w*=.55+.45*sin(t*26.+float(gl_VertexID)*2.4); vC=mix(tint,vec3(1.),.6*max(0.,1.-u*5.))*w; gl_PointSize=clamp(inf.z*1.35*(1.-.35*u)*vh*projectionMatrix[1][1]*.5/gl_Position.w,2.,44.); }',
      fragmentShader: 'varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; float h=(1.-d)*(1.-d),c=smoothstep(.4,.1,d); gl_FragColor=vec4(vC*(h*.8+c*.7)+vec3(c*.3)*max(vC.r,max(vC.g,vC.b)),1.); }' })); this.sparks.frustumCulled = false; this.sparks.renderOrder = 6; this.sparks.visible = false; this.scene.add(this.sparks); this.si = 0; this.till = -1;
  }

  // ---------- Bulbs ----------
  wire(p) { // work out where every bulb goes, when something was built or moved
    const view = this.view, up = view.lift.map(b => b ? b.id : 0), tracks = p.list.filter(b => b.track).length, key = [p.thingV, p.pathV, up, tracks].join(); if (key === this.key) return; this.key = key; const F = this.fixed; F.k = 0; let n = 0;
    const pool = (x, z, r, c, k = 1) => { if (n < 320) { this.pools.setMatrixAt(n, m4.makeScale(r, 1, r).setPosition(x, 0.17, z)); this.pools.setColorAt(n++, col.set(c).multiplyScalar(k)); } };
    for (let i = 0; i < 9; i++) add(F, -3.4 + i * 0.85, 7.75, 66.95, WARM, 1.1, -i * 0.7 - 0.1); for (const s of [-1, 1]) { add(F, s * 4.6, 11.7, 66.9, WARM, 2.2, 1); for (let i = 0; i < 8; i++) add(F, s * 4.6 + Math.cos(i / 8 * TAU) * 1.8, 8, 66.6 + Math.sin(i / 8 * TAU) * 1.8, CHEER[i % 5], 0.9, -i * 0.8 - 0.1); } pool(0, 64, 9, WARM, 0.8);
    for (const b of p.list) {
      if (up.includes(b.id) || b.wild) continue; const c = Math.cos(b.rot * Math.PI / 2), s = Math.sin(b.rot * Math.PI / 2), put = (x, y, z, k, size, ph) => add(F, b.x + x * c + z * s, y, b.z - x * s + z * c, k, size, ph), it = b.it;
      if (b.type === 'lamp') { for (const x of [-0.5, 0.5]) put(x, 3.3, 0, WARM, 1.5, b.id % 7); put(0, 3.6, 0, WARM, 2.2, b.id % 7); pool(b.x, b.z, 6.5, WARM); }
      else if (it.cat === 'shop') { const k = STALL[b.type] || WARM; pool(b.x, b.z, 5.2, k, 0.85); for (let i = 0; i < 5; i++) put(-1.6 + i * 0.8, 3.15, 1.75, i & 1 ? k : WARM, 0.75, -i * 1.3 - 0.1); }
      else if (it.cat === 'ride') {
        const w = it.w * 2 - 0.25, d = it.d * 2 - 0.25, two = b.type === 'haunt' ? SPOOKY : null; let i = 0; for (let x = -w; x <= w + 0.01; x += w / it.w) for (const z of [-d, d]) put(x, 0.45, z, two ? two[i & 1] : CHEER[i % 5], 0.85, -(i++) * 0.9 - 0.1); for (let z = -d + d / it.d; z < d - 0.1; z += d / it.d) for (const x of [-w, w]) put(x, 0.45, z, two ? two[i & 1] : CHEER[i % 5], 0.85, -(i++) * 0.9 - 0.1);
        pool(b.x, b.z, Math.max(it.w, it.d) * 2.6 + 2, two ? 0xa070ff : 0xffb870, 0.6); if (b.type === 'drop') for (let y = 2; y < 27; y += 2) for (const [x, z] of [[0.85, 0.85], [-0.85, 0.85], [0.85, -0.85], [-0.85, -0.85]]) put(x, y, z, y % 4 ? 0xff5f56 : WARM, 1, -y * 0.5 - 0.1); if (b.type === 'slide') for (let y = 1.5; y < 12; y += 0.75) put(Math.cos(y * 1.3) * 2.9, y, Math.sin(y * 1.3) * 2.9, CHEER[(y / 0.75 | 0) % 5], 0.8, -y - 0.1);
        if (b.track) { const L = b.track.length, m = Math.min(110, Math.round(L / 5)); for (let j = 0; j < m; j++) { b.track.frame(j / m * L, fr); for (const e of [-1, 1]) add(F, fr.pos.x + fr.right.x * e * 0.95, fr.pos.y + fr.right.y * e * 0.95 + 0.1, fr.pos.z + fr.right.z * e * 0.95, CHEER[(j >> 2) % 5], 0.85, -j * 0.45 - 0.1); } }
      } else if (b.type === 'rockets') { pool(b.x, b.z, 7, 0xff9ad0, 0.7); for (let j = 0; j < 14; j++) put(Math.cos(j / 14 * TAU) * 3.5, 0.75, Math.sin(j / 14 * TAU) * 3.5, CHEER[j % 5], 0.9, -j * 0.9 - 0.1); }
      else if (b.type === 'fountain' || b.type === 'pond') pool(b.x, b.z, it.w * 2.4, 0x5fc8ff, 0.7); else if (it.pretty >= 4) { pool(b.x, b.z, it.w * 2.2 + 1.5, WARM, 0.7); if (b.type === 'castle') for (let j = 0; j < 16; j++) put(-7.5 + (j % 8) * 2.1, j < 8 ? 0.5 : 5, 5.6 - (j < 8 ? 0 : 1), CHEER[j % 5], 1, -j - 0.1); }
    }
    for (let z = 0; z < GH; z++) for (let x = z % 3; x < GW; x += 3) if (at(p, x, z) === -1) for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (at(p, x + dx, z + dz) !== -1 && z + dz < GH) { add(F, wx(x) + dx * 1.85, 0.3, wz(z) + dz * 1.85, WARM, 0.8, (x * 7 + z) % 6); break; } // little lights along the paths
    for (let x = -XMAX; x <= XMAX; x += 8) for (const z of [ZMIN - 0.6, ZMAX + 0.6]) if (Math.abs(x) > 6 || z < 0) add(F, x, 1.2, z, WARM, 0.8, 1); for (let z = ZMIN; z <= ZMAX; z += 8) for (const x of [-XMAX - 0.6, XMAX + 0.6]) add(F, x, 1.2, z, WARM, 0.8, 1);
    sent(F); this.pools.count = n; this.pools.instanceMatrix.needsUpdate = true; this.pools.instanceColor.needsUpdate = true;
  }
  spin() { // bulbs that ride along on the moving parts
    const L = this.live; L.k = 0; for (const r of this.view.rides.values()) { const l = MOVING[r.b.type]; if (!l) continue; let was = -1; for (let i = 0; i < l.length; i++) { const [j, x, y, z, c] = l[i]; if (j !== was) { r.parts[j].getMatrixAt(0, m4); m5.multiplyMatrices(r.g.matrixWorld, m4); was = j; } v.set(x, y, z).applyMatrix4(m5); add(L, v.x, v.y, v.z, c, 1, -i * 0.6 - 0.1); } } sent(L);
  }

  // ---------- Fireworks ----------
  spark(x, y, z, vx, vy, vz, c, wait, life, size, fall) { const i = this.si, A = this.sa; this.si = (i + 1) % MAXS; A.position.setXYZ(i, x, y, z); A.vel.setXYZ(i, vx, vy, vz); A.tint.setXYZ(i, c[0], c[1], c[2]); A.inf.setXYZW(i, this.time + wait, life, size, fall); this.till = Math.max(this.till, this.time + wait + life); this.fresh++; }
  // kind: round, rain, ring, heart. side: -1 to 1, where in the sky.
  fire(x, z, kind, side = 0, high = 0) {
    const X = x + side * 21, Y = (kind === 'heart' ? 27 : 23 + Math.random() * 7) + high * 5, Z = z - 13 - Math.random() * 5, T = 0.75; this.wait.push({ t: this.time + T, x: X, y: Y, z: Z, kind }); const g = rgb(0xffd9a0); this.spark(x + side, 1.6, z, (X - x - side) / T, (Y - 1.6) / T, (Z - z) / T, [1, 0.95, 0.8], 0, T, 1.3, -1);
    for (let i = 1; i < 15; i++) { const k = i / 15; this.spark(x + side + (X - x - side) * k, 1.6 + (Y - 1.6) * k, z + (Z - z) * k, Math.random() - 0.5, -1, Math.random() - 0.5, g, k * T, 0.45, 0.7, 1); } this.boom('launch', kind);
  }
  burst({ x, y, z, kind }) {
    const pick = () => CHEER[Math.random() * 5 | 0], a = rgb(pick()), b = rgb(pick()), ball = (n, s, c, life, size, fall) => { for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u), t = Math.random() * TAU, q = s * (0.86 + Math.random() * 0.2); this.spark(x, y, z, Math.cos(t) * r * q, u * q, Math.sin(t) * r * q, c, 0, life * (0.8 + Math.random() * 0.3), size, fall); } };
    if (kind === 'rain') { ball(70, 12, rgb(0xffc65a), 2.9, 0.95, 3.4); ball(50, 7, rgb(0xffe9a8), 2.6, 0.8, 3.4); }
    else if (kind === 'ring') { const e = Math.random() * 1.2 - 0.6, o = Math.random() * 0.8 - 0.4; for (let i = 0; i < 56; i++) { const t = i / 56 * TAU, c = Math.cos(t) * 18, s = Math.sin(t) * 18; this.spark(x, y, z, c, s * Math.sin(e + 1) + c * o, s * Math.cos(e + 1), a, 0, 1.9, 1.15, 1); } ball(46, 7, b, 1.7, 0.9, 1); }
    else if (kind === 'heart') for (const [n, s, c] of [[110, 21, 0xff4f7a], [70, 14, 0xff9ac4], [30, 7, 0xffffff]]) for (let i = 0; i < n; i++) { const t = i / n * TAU; this.spark(x, y, z, Math.sin(t) ** 3 * s, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16 * s, (Math.random() - 0.5) * 0.8, rgb(c), 0, 3 * (0.9 + Math.random() * 0.2), 1.25, 0.35); }
    else { ball(96, 15, a, 2, 1.1, 1.4); ball(40, 7.5, b, 1.8, 0.95, 1.4); }
    this.flash = kind === 'heart' ? 1 : 0.6; this.flashC.set(kind === 'rain' ? 0xffd890 : kind === 'heart' ? 0xff8ab0 : 0xffffff); if (kind !== 'heart' && kind !== 'rain') this.flashC.setRGB(0.5 + a[0] / 2, 0.5 + a[1] / 2, 0.5 + a[2] / 2); this.boom('burst', kind);
  }
  sky(p, dt) { // once a show is going, some rockets go up by themselves
    const s = p.show; if (!s) { this.auto = 0; return; } this.auto -= dt; const end = s.t > SHOW.len - 4.5, side = Math.random() * 2 - 1; if (this.auto > 0 || s.t > SHOW.len - 1.2) return; this.auto = end ? 0.2 : s.hands ? 2.6 : 1.1; this.fire(s.x, s.z, ['round', 'rain', 'ring'][Math.random() * 3 | 0], side, Math.random() * 2 - 1);
  }

  // ---------- Every frame ----------
  update(p, dt, wet) {
    const V = this.view, want = p.show ? 1 : this.on ? dusk(p.clock) : 0; this.time += dt; this.k += Math.max(-dt * 0.45, Math.min(dt * 0.45, want - this.k)); if (V.fresh2) { this.k = want; V.fresh2 = false; } const k = this.k, W = V.world;
    this.fresh = 0; this.sky(p, dt); while (this.wait.length && this.wait[0].t <= this.time) this.burst(this.wait.shift()); if (this.till !== this.sentAt) { this.sentAt = this.till; this.fresh = 1; } if (this.fresh) for (const a of Object.values(this.sa)) a.needsUpdate = true; this.sparks.visible = this.time < this.till; this.flash = Math.max(0, this.flash - dt * 2.2);
    mix(V.sun.color, SUNC, k); V.sun.intensity = num(2.5, 1.9, 0.8, k) * (1 - 0.6 * wet); mix(V.hemi.color, HEMI, k); mix(V.hemi.groundColor, LAND, k); V.hemi.intensity = num(1.75, 1.35, 0.95, k) - 0.25 * wet * (1 - k); if (this.flash) { V.hemi.color.lerp(this.flashC, this.flash * 0.7); V.hemi.intensity += this.flash * 0.9; }
    mix(V.scene.fog.color, FOG, k).lerp(col.set(0x9fb2c4).multiplyScalar(1 - 0.8 * k), wet * (1 - 0.4 * k)); V.scene.fog.near = 150 - 70 * wet; V.scene.background.copy(V.scene.fog.color); mix(W.sky.material.color, SKY, k).lerp(col.set(0x9aa9b8).multiplyScalar(1 - 0.8 * k), wet * (1 - 0.4 * k)); W.clouds.material.color.setScalar(1 - 0.35 * wet); W.clouds.material.emissiveIntensity = num(1, 0.75, 0.12, k);
    glow.value = Math.max(0, k - 0.25) / 0.75 * 0.35; const b = Math.max(0, k - 0.3) / 0.7, on = b > 0.01; this.U.k.value = b; this.U.t.value = this.time; this.fixed.q.visible = this.live.q.visible = this.pools.visible = on; this.stars.visible = this.moon.visible = on && wet < 0.95; if (!on) return;
    this.pools.material.opacity = b * 0.5; this.stars.material.opacity = b * 0.85 * (1 - wet); this.moon.material.opacity = b * (1 - wet); this.wire(p); this.spin();
  }
}
