// Draws one roller coaster: rails, ties, supports and the train.
import * as THREE from '../lib/three.module.js';
import { Kit } from './kit.js';
import { lit as toy } from './night.js';
import { CAR, geo } from './models.js';
import { PAINT, cellX, cellZ, GW, GH } from './data.js';
import { Track, flip } from './track.js';

export const CARS = 6, GAP = 2.55;
const f = { pos: {}, tan: {}, up: {}, right: {} }, m = new THREE.Matrix4(), col = new THREE.Color();
export const newFrame = () => ({ pos: new THREE.Vector3(), tan: new THREE.Vector3(), up: new THREE.Vector3(), right: new THREE.Vector3() });
const basis = (o, F, s = 1) => o.set(F.right.x * s, F.up.x * s, -F.tan.x * s, F.pos.x, F.right.y * s, F.up.y * s, -F.tan.y * s, F.pos.y, F.right.z * s, F.up.z * s, -F.tan.z * s, F.pos.z, 0, 0, 0, 1);
const TUBES = [[0.62, 0, 0.12, 0], [-0.62, 0, 0.12, 0], [0, -0.42, 0.2, 1]], SEG = 5, COS = [], SIN = []; for (let k = 0; k < SEG; k++) { COS.push(Math.cos(k / SEG * 6.2832)); SIN.push(Math.sin(k / SEG * 6.2832)); }

export class Rails {
  constructor(scene, b) {
    this.b = b; this.g = new THREE.Group(); scene.add(this.g); this.sig = ''; this.at = 0;
    this.tube = new THREE.Mesh(new THREE.BufferGeometry(), toy); this.tube.castShadow = this.tube.receiveShadow = true; this.ball = new THREE.Sphere(); this.g.add(this.tube); // ball: holds the whole track, so it is skipped when out of sight
    this.cars = [];
  }
  inst(name, make, n) { // an instanced mesh that grows when needed
    let q = this[name]; if (!q || q.instanceMatrix.count < n) { if (q) { this.g.remove(q); q.dispose(); } q = this[name] = new THREE.InstancedMesh(geo(name, make), toy, Math.ceil(n * 1.3) + 40); q.castShadow = q.receiveShadow = true; q.boundingSphere = this.ball; this.g.add(q); } q.count = n; return q;
  }
  sync(p, now) {
    const b = this.b, sig = `${b.F.length},${b.B.length},${b.L.length},${b.paint},${!!b.track}`; if (sig === this.sig || (now - this.at < 90 && !b.track)) return; this.sig = sig; this.at = now;
    const runs = []; if (b.track) runs.push(b.track); else { runs.push(new Track(p.stationPts(b).concat([p.station(b).out], b.F), false)); if (b.B.length) runs.push(new Track(b.B.slice().reverse().map(flip).concat([p.station(b).in]), false)); }
    this.runs = runs; const [c1, c2] = PAINT[b.paint]; let n = 0; for (const t of runs) n += t.count + 1;
    const P = new Float32Array(n * SEG * 9), Q = new Float32Array(P.length), C = new Float32Array(P.length), I = new Uint32Array(n * SEG * 18); let v = 0, ii = 0; const ties = [], posts = [];
    const cols = [new THREE.Color(c1), new THREE.Color(c2)];
    for (const t of runs) {
      const cnt = t.count + (t.closed ? 1 : 0); let nextTie = 0, nextPost = 3;
      for (const [dx, dy, r, ci] of TUBES) {
        const c = cols[ci], v0 = v;
        for (let i = 0; i < cnt; i++) { t.frame(i * t.step, f); for (let k = 0; k < SEG; k++) { const a = COS[k], s = SIN[k], nx = f.right.x * a + f.up.x * s, ny = f.right.y * a + f.up.y * s, nz = f.right.z * a + f.up.z * s, o = v * 3; P[o] = f.pos.x + f.right.x * dx + f.up.x * dy + nx * r; P[o + 1] = f.pos.y + f.right.y * dx + f.up.y * dy + ny * r; P[o + 2] = f.pos.z + f.right.z * dx + f.up.z * dy + nz * r; Q[o] = nx; Q[o + 1] = ny; Q[o + 2] = nz; C[o] = c.r; C[o + 1] = c.g; C[o + 2] = c.b; v++; } }
        for (let i = 0; i < cnt - 1; i++) for (let k = 0; k < SEG; k++) { const A = v0 + i * SEG + k, B = v0 + i * SEG + (k + 1) % SEG; I[ii++] = A; I[ii++] = B; I[ii++] = A + SEG; I[ii++] = B; I[ii++] = B + SEG; I[ii++] = A + SEG; }
      }
      for (let s = 0; s < t.length; s += 1.35) ties.push([t, s, t.chain[Math.min(t.count - 1, Math.floor(s / t.step))]]);
      for (let s = 3; s < t.length; s += 5.5) { const q = t.P[Math.min(t.count - 1, Math.round(s / t.step))]; if (q.y < 2.3 || Math.abs(q.p) > 1.25) continue; if (this.clear(p, t.P, q)) posts.push(q); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P.subarray(0, v * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q.subarray(0, v * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(C.subarray(0, v * 3), 3)); g.setIndex(new THREE.BufferAttribute(I.subarray(0, ii), 1)); this.tube.geometry.dispose(); this.tube.geometry = g; g.computeBoundingSphere(); this.ball.copy(g.boundingSphere); this.ball.radius += 3; this.ball.center.y /= 2; this.ball.radius += this.ball.center.y;
    const T = this.inst('tie', () => new Kit().box(1.35, 0.09, 0.22, 0xffffff, 0, -0.1, 0).box(0.13, 0.36, 0.13, 0xffffff, 0, -0.26, 0), ties.length); ties.forEach(([t, s, ch], i) => { t.frame(s, f); T.setMatrixAt(i, basis(m, f)); T.setColorAt(i, col.set(ch ? 0x4a4560 : 0xfff3d6)); }); T.instanceMatrix.needsUpdate = true; if (T.instanceColor) T.instanceColor.needsUpdate = true;
    const S = this.inst('post', () => new Kit().cyl(0.17, 0.2, 1, 0xf7f7ff, 0, 0.5, 0, {}, 7), posts.length), F = this.inst('foot', () => new Kit().cyl(0.5, 0.6, 0.25, 0xb9c0cf, 0, 0.12, 0, {}, 9), posts.length); posts.forEach((q, i) => { S.setMatrixAt(i, m.makeScale(1, q.y - 0.5, 1).setPosition(q.x, 0, q.z)); F.setMatrixAt(i, m.makeTranslation(q.x, 0, q.z)); }); S.instanceMatrix.needsUpdate = F.instanceMatrix.needsUpdate = true;
    // Train
    if (b.track && this.carPaint !== b.paint) { for (const c of this.cars) { this.g.remove(c); c.geometry.dispose(); } this.cars = []; const first = CAR(b.paint, true).geometry(), rest = CAR(b.paint, false).geometry(); for (let i = 0; i < CARS; i++) { const c = new THREE.Mesh(i ? rest : first, toy); c.castShadow = c.receiveShadow = true; c.matrixAutoUpdate = false; this.g.add(c); this.cars.push(c); } this.carPaint = b.paint; }
    for (const c of this.cars) c.visible = !!b.track;
  }
  clear(p, P, q) { // is there room for a support here?
    const x = cellX(q.x), z = cellZ(q.z), g = x < 0 || z < 0 || x >= GW || z >= GH ? 0 : p.grid[z * GW + x]; if (g === -1 || g > 0 && !p.things.get(g).wild) return false;
    for (const b of p.list) if (b.type === 'coaster') for (const l of [b.F, b.B, b.L]) for (let j = 0; j < l.length; j += 2) if (l[j].y < q.y - 1.5 && Math.abs(l[j].x - q.x) < 1.9 && Math.abs(l[j].z - q.z) < 1.9) return false; return true;
  }
  pose() { const b = this.b; if (!b.track) return; for (let i = 0; i < CARS; i++) { b.track.frame(b.s - i * GAP, f); basis(this.cars[i].matrix, f); this.cars[i].matrixWorldNeedsUpdate = true; } }
  // Seat k: two to a car, front car first.
  seat(k, o) { const c = this.cars[Math.min(CARS - 1, k >> 1)]; if (!c) return null; const x = k & 1 ? 0.36 : -0.36; return o.copy(c.matrix).multiply(m.makeRotationY(Math.PI).setPosition(x, 0.12, 0.35)); }
  dispose() { this.g.parent.remove(this.g); this.tube.geometry.dispose(); for (const n of ['tie', 'post', 'foot']) if (this[n]) this[n].dispose(); if (this.cars[0]) { this.cars[0].geometry.dispose(); this.cars[1].geometry.dispose(); } }
}
