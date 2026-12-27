// Guests (thousands, drawn in batches) and the two builders you control.
import * as THREE from '../lib/three.module.js';
import { Kit, toy, rng } from './kit.js';
import { NODES, EDGES, SOLIDS, EDGE_LIMIT } from './world.js';

export const MAX_GUESTS = 2000;
const SHIRTS = [0xff5a4e, 0xffc23d, 0x3fb7c9, 0x5a55e0, 0xff7eb0, 0x6cc24a, 0xffffff, 0xff9240, 0x9b6bd6];
const SKINS = [0xffdcc0, 0xf3c19a, 0xd99a6c, 0xa86c45, 0x74482e], HAIR = [0x3a2a22, 0x6b4226, 0xd9a441, 0x1f1c24, 0xb8502c, 0xcfcfd6];

export function buildGuests(scene) {
  const R = rng(99), n = MAX_GUESTS, links = NODES.map(() => []);
  EDGES.forEach(([a, b]) => { links[a].push(b); links[b].push(a); });
  const from = new Uint8Array(n), to = new Uint8Array(n), t = new Float32Array(n), sp = new Float32Array(n), off = new Float32Array(n), x = new Float32Array(n), z = new Float32Array(n), yaw = new Float32Array(n), ph = new Float32Array(n), size = new Float32Array(n);
  const geo = {
    body: new THREE.CapsuleGeometry(0.3, 0.42, 4, 10).translate(0, 0.86, 0), head: new THREE.SphereGeometry(0.31, 12, 9).translate(0, 1.6, 0),
    hair: new THREE.SphereGeometry(0.335, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.52).rotateX(-0.35).translate(0, 1.63, -0.02),
    legL: new THREE.CapsuleGeometry(0.11, 0.32, 3, 6).translate(0, -0.22, 0), legR: new THREE.CapsuleGeometry(0.11, 0.32, 3, 6).translate(0, -0.22, 0),
  };
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.7 }), M = {}, col = new THREE.Color();
  for (const p in geo) { const m = M[p] = new THREE.InstancedMesh(geo[p], mat, n); m.castShadow = true; m.receiveShadow = p === 'body'; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); }
  for (let i = 0; i < n; i++) {
    const e = EDGES[R() * EDGES.length | 0]; [from[i], to[i]] = R() < 0.5 ? e : [e[1], e[0]];
    t[i] = R(); sp[i] = 1.5 + R() * 1.4; off[i] = (R() - 0.5) * 3.8; ph[i] = R() * 6; size[i] = R() < 0.28 ? 0.72 : 0.95 + R() * 0.15;
    const a = NODES[from[i]], b = NODES[to[i]]; x[i] = a[0] + (b[0] - a[0]) * t[i]; z[i] = a[1] + (b[1] - a[1]) * t[i];
    M.body.setColorAt(i, col.set(SHIRTS[R() * SHIRTS.length | 0])); M.head.setColorAt(i, col.set(SKINS[R() * SKINS.length | 0])); M.hair.setColorAt(i, col.set(HAIR[R() * HAIR.length | 0]));
    col.set([0x3d4a7a, 0x54443c, 0x6b7a8f, 0xc9b48a][R() * 4 | 0]); M.legL.setColorAt(i, col); M.legR.setColorAt(i, col);
  }
  const api = { count: 100, update(dt) {
    const c = api.count, B = M.body.instanceMatrix.array, H = M.head.instanceMatrix.array, A = M.hair.instanceMatrix.array, L = M.legL.instanceMatrix.array, Q = M.legR.instanceMatrix.array, k = Math.min(1, dt * 5);
    for (let i = 0; i < c; i++) {
      const a = NODES[from[i]], b = NODES[to[i]], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.sqrt(dx * dx + dz * dz);
      t[i] += sp[i] * dt / len;
      const tx = a[0] + dx * t[i] - dz / len * off[i], tz = a[1] + dz * t[i] + dx / len * off[i], mx = (tx - x[i]) * k, mz = (tz - z[i]) * k;
      x[i] += mx; z[i] += mz;
      let d = Math.atan2(dx, dz) - yaw[i]; if (d > Math.PI) d -= 6.28318; else if (d < -Math.PI) d += 6.28318; yaw[i] += d * k;
      if (t[i] >= 1) { const l = links[to[i]]; let nx = l[Math.random() * l.length | 0]; if (nx === from[i] && l.length > 1) nx = l[(l.indexOf(nx) + 1) % l.length]; from[i] = to[i]; to[i] = nx; t[i] = 0; }
      ph[i] += dt * sp[i] * 4.2;
      const s = size[i], sn = Math.sin(yaw[i]) * s, cs = Math.cos(yaw[i]) * s, bob = Math.abs(Math.sin(ph[i])) * 0.07 * s, o = i * 16;
      put(B, o, cs, sn, s, x[i], bob, z[i]); put(H, o, cs, sn, s, x[i], bob, z[i]); put(A, o, cs, sn, s, x[i], bob, z[i]);
      const w = Math.sin(ph[i]) * 0.6; leg(L, o, cs, sn, s, w, x[i] + cs * 0.14, 0.52 * s, z[i] - sn * 0.14); leg(Q, o, cs, sn, s, -w, x[i] - cs * 0.14, 0.52 * s, z[i] + sn * 0.14);
    }
    for (const p in M) { M[p].count = c; M[p].instanceMatrix.clearUpdateRanges(); M[p].instanceMatrix.addUpdateRange(0, c * 16); M[p].instanceMatrix.needsUpdate = true; }
  } };
  return api;
}
function put(m, o, c, s, k, x, y, z) { m[o] = c; m[o + 1] = 0; m[o + 2] = -s; m[o + 4] = 0; m[o + 5] = k; m[o + 6] = 0; m[o + 8] = s; m[o + 9] = 0; m[o + 10] = c; m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1; }
function leg(m, o, c, s, k, w, x, y, z) { const a = Math.cos(w), b = Math.sin(w); m[o] = c; m[o + 1] = 0; m[o + 2] = -s; m[o + 4] = s * b; m[o + 5] = k * a; m[o + 6] = c * b; m[o + 8] = s * a; m[o + 9] = -k * b; m[o + 10] = c * a; m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1; }

export class Builder {
  constructor(scene, n) {
    const shirt = [0x3f8cff, 0xff6fae][n], hat = [0xffc23d, 0x8fe06a][n], skin = 0xf3c19a, hair = [0x5a3a26, 0x8a4a2a][n];
    this.n = n; this.g = new THREE.Group(); this.x = n ? 3 : -3; this.z = 32.5; this.y = 0; this.vy = 0; this.yaw = Math.PI; this.walk = 0; this.vx = this.vz = 0;
    const body = new Kit().add(new THREE.CapsuleGeometry(0.4, 0.5, 6, 16), shirt, 0, 1.05, 0).cyl(0.42, 0.42, 0.14, 0x4a3a2a, 0, 0.78, 0, {}, 16).ball(0.46, skin, 0, 2.02, 0, {}, 18)
      .add(new THREE.SphereGeometry(0.49, 18, 8, 0, 6.284, 0, 1.75), hair, 0, 2.03, -0.05, { rx: -0.45 })
      .add(new THREE.SphereGeometry(0.52, 18, 8, 0, 6.284, 0, 1.5), hat, 0, 2.16, 0).cyl(0.62, 0.62, 0.06, hat, 0, 2.2, 0.16, {}, 20).box(0.12, 0.12, 0.9, 0xffffff, 0, 2.66, 0, { sz: 0.7 })
      .ball(0.065, 0x2a2230, 0.16, 2.02, 0.43, {}, 8).ball(0.065, 0x2a2230, -0.16, 2.02, 0.43, {}, 8).ball(0.07, 0xff9a9a, 0.29, 1.9, 0.36, {}, 8).ball(0.07, 0xff9a9a, -0.29, 1.9, 0.36, {}, 8);
    if (n) body.ball(0.2, hair, 0.46, 1.85, -0.1, {}, 10).ball(0.2, hair, -0.46, 1.85, -0.1, {}, 10);
    this.g.add(body.mesh());
    const limb = (kit, x, y) => { const m = kit.mesh(); m.position.set(x, y, 0); this.g.add(m); return m; };
    const arm = () => new Kit().add(new THREE.CapsuleGeometry(0.13, 0.42, 4, 10), shirt, 0, -0.25, 0).ball(0.15, skin, 0, -0.56, 0, {}, 10), leg = () => new Kit().add(new THREE.CapsuleGeometry(0.16, 0.34, 4, 10), 0x3d4a7a, 0, -0.22, 0).ball(0.18, 0x5a3a26, 0, -0.52, 0.06, { sz: 1.3, sy: 0.7 }, 10);
    this.aL = limb(arm(), 0.5, 1.42); this.aR = limb(arm(), -0.5, 1.42); this.lL = limb(leg(), 0.18, 0.65); this.lR = limb(leg(), -0.18, 0.65);
    this.g.visible = false; scene.add(this.g);
  }
  update(dt, inp) {
    const S = 10.5, k = Math.min(1, dt * 12);
    this.vx += (inp.x * S - this.vx) * k; this.vz += (inp.y * S - this.vz) * k;
    this.x += this.vx * dt; this.z += this.vz * dt;
    for (const [sx, sz, r] of SOLIDS) { const dx = this.x - sx, dz = this.z - sz, d = Math.hypot(dx, dz), m = r + 0.4; if (d < m) { const q = d || 1; this.x = sx + (d ? dx / q : 1) * m; this.z = sz + dz / q * m; } }
    this.x = Math.max(-EDGE_LIMIT, Math.min(EDGE_LIMIT, this.x)); this.z = Math.max(-10.5, Math.min(EDGE_LIMIT, this.z));
    if (inp.hop && this.y === 0) this.vy = 7;
    this.vy -= 22 * dt; this.y = Math.max(0, this.y + this.vy * dt); if (this.y === 0) this.vy = 0;
    const v = Math.hypot(this.vx, this.vz);
    if (v > 0.6) { let d = Math.atan2(this.vx, this.vz) - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * k; }
    this.walk += v * dt * 1.35;
    const w = Math.sin(this.walk) * Math.min(1, v / 5) * 0.9;
    this.lL.rotation.x = w; this.lR.rotation.x = -w; this.aL.rotation.set(-w, 0, 0.18); this.aR.rotation.set(w, 0, -0.18);
    this.g.position.set(this.x, this.y + Math.abs(Math.cos(this.walk)) * 0.08 * Math.min(1, v / 5), this.z); this.g.rotation.set(0, this.yaw, 0);
  }
  sit(car, up) { // riding: legs forward, hands up on the drops
    this.g.position.set(this.n ? 0.36 : -0.36, 0.12, 0.35).applyQuaternion(car.quaternion).add(car.position);
    this.g.quaternion.copy(car.quaternion).multiply(TURN);
    this.lL.rotation.x = this.lR.rotation.x = -1.4; this.aL.rotation.set(-1.1 - up * 1.8, 0, 0.15); this.aR.rotation.set(-1.1 - up * 1.8, 0, -0.15);
  }
}
const TURN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
