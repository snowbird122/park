// The coaster: a smooth closed track, automatic banking, simple physics, a train.
import * as THREE from '../lib/three.module.js';
import { Kit, toy } from './kit.js';

const POINTS = [
  [-16, 1.6, -16], [0, 1.6, -16], [14, 1.6, -16], [30, 1.6, -20], [40, 2, -34], [36, 3, -50],
  [22, 6, -60], [6, 15, -62], [-10, 24, -62], [-22, 29, -62], [-36, 27, -58], [-48, 14, -48],
  [-54, 4, -34], [-48, 9, -21], [-36, 14, -19], [-22, 9, -27], [-6, 4, -36], [10, 11, -41],
  [25, 8, -39], [31, 5, -31], [22, 4, -25], [4, 7, -25], [-12, 3, -26], [-28, 3.4, -28],
  [-39, 3, -25], [-37, 2, -17], [-26, 1.6, -16],
];
const N = 1200, G = 9, LIFT_SPEED = 6, STATION_SPEED = 4;

export function buildCoaster() {
  const curve = new THREE.CatmullRomCurve3(POINTS.map(p => new THREE.Vector3(...p)), true, 'centripetal');
  curve.arcLengthDivisions = 2000;
  const length = curve.getLength(), step = length / N;
  const pos = [], tan = [], up = [], right = [], speed = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos.push(curve.getPointAt(i / N)); tan.push(curve.getTangentAt(i / N)); }

  // Speed: chain lift up to the highest point, then trade height for speed, with some drag.
  let top = 0; for (let i = 0; i < N; i++) if (pos[i].y > pos[top].y) top = i;
  const brake = Math.floor(N * 0.93);
  let e = 0;
  for (let i = 0; i < N; i++) {
    if (i <= top) { speed[i] = i < N * 0.09 ? STATION_SPEED + i / (N * 0.09) * 3 : LIFT_SPEED; e = 0.5 * LIFT_SPEED ** 2 + G * pos[i].y; }
    else {
      e -= 0.0028 * speed[i - 1] ** 2 * step + 0.06 * step;
      speed[i] = Math.sqrt(Math.max(36, 2 * (e - G * pos[i].y)));
      if (i > brake) speed[i] = Math.min(speed[i], STATION_SPEED + (N - i) * 0.12);
    }
  }
  // Banking: lean into each turn by the sideways force the riders would feel, then smooth it.
  const raw = [];
  for (let i = 0; i < N; i++) {
    const a = tan[(i + N - 6) % N], b = tan[(i + 6) % N];
    const acc = b.clone().sub(a).multiplyScalar(speed[i] ** 2 / (12 * step));
    acc.y = 0; acc.clampLength(0, 14);
    raw.push(new THREE.Vector3(0, 9.8, 0).add(acc));
  }
  for (let i = 0; i < N; i++) {
    const u = new THREE.Vector3();
    for (let k = -14; k <= 14; k++) u.add(raw[(i + k + N) % N]);
    const r = new THREE.Vector3().crossVectors(tan[i], u).normalize();
    right.push(r); up.push(new THREE.Vector3().crossVectors(r, tan[i]).normalize());
  }

  const group = new THREE.Group();
  group.add(sweep(pos, right, up, 0.62, 0, 0.11, 0xff5a4e), sweep(pos, right, up, -0.62, 0, 0.11, 0xff5a4e), sweep(pos, right, up, 0, -0.42, 0.2, 0xffc23d));

  const ties = Math.floor(length / 1.3), tieGeo = new Kit().box(1.35, 0.09, 0.2, 0xfff3d6, 0, -0.1, 0).box(0.12, 0.36, 0.12, 0xffc23d, 0, -0.26, 0).geometry();
  const tieMesh = new THREE.InstancedMesh(tieGeo, toy, ties), m = new THREE.Matrix4();
  for (let i = 0; i < ties; i++) {
    const k = Math.floor(i / ties * N);
    m.makeBasis(right[k], up[k], tan[k].clone().negate()).setPosition(pos[k]); tieMesh.setMatrixAt(i, m);
  }
  tieMesh.castShadow = tieMesh.receiveShadow = true; group.add(tieMesh);

  // Supports, skipping any that would stand in the way of track underneath.
  const sup = new Kit(), every = Math.round(5.5 / step);
  for (let i = 0; i < N; i += every) {
    const p = pos[i]; if (p.y < 2.4) continue;
    let blocked = false;
    for (let j = 0; j < N && !blocked; j += 2) blocked = pos[j].y < p.y - 1.5 && Math.hypot(pos[j].x - p.x, pos[j].z - p.z) < 1.9;
    if (blocked) continue;
    const h = p.y - 0.5;
    sup.cyl(0.17, 0.22, h, 0xf7f7ff, p.x, h / 2, p.z, {}, 8).cyl(0.5, 0.6, 0.25, 0xb9c0cf, p.x, 0.12, p.z, {}, 10);
  }
  group.add(sup.mesh());

  // Station
  const st = new Kit();
  st.box(24, 0.7, 3, 0xe9d3ae, 0, 0.35, -13.1).box(24, 0.7, 2, 0xe9d3ae, 0, 0.35, -18.4);
  for (const x of [-11, -3.7, 3.7, 11]) for (const z of [-12.1, -19]) st.cyl(0.16, 0.16, 4.6, 0xffffff, x, 3, z, {}, 8);
  st.box(26, 0.35, 5, 0x3fb7c9, 0, 5.75, -13.6, { rx: 0.22 }).box(26, 0.35, 5, 0x3fb7c9, 0, 5.75, -17.6, { rx: -0.22 }).box(26, 0.4, 0.5, 0xffc23d, 0, 6.3, -15.6);
  group.add(st.mesh());

  // Train
  const cars = [];
  for (let c = 0; c < 4; c++) {
    const k = new Kit(), body = [0x5a55e0, 0x3fb7c9, 0xffc23d, 0xff7eb0][c];
    k.box(1.5, 0.45, 2.2, body, 0, 0.42, 0).box(1.5, 0.8, 0.22, body, 0, 0.85, 1.0).box(1.3, 0.22, 0.7, 0x39334d, 0, 0.72, 0.45);
    k.box(0.12, 0.35, 2.0, body, 0.7, 0.75, 0).box(0.12, 0.35, 2.0, body, -0.7, 0.75, 0);
    if (c === 0) k.ball(0.72, body, 0, 0.55, -1.1, { sy: 0.65, sz: 0.9 }).ball(0.13, 0xfff7c8, 0.35, 0.6, -1.68).ball(0.13, 0xfff7c8, -0.35, 0.6, -1.68);
    const mesh = k.mesh(); cars.push(mesh); group.add(mesh);
  }

  const newFrame = () => ({ pos: new THREE.Vector3(), tan: new THREE.Vector3(), up: new THREE.Vector3(), right: new THREE.Vector3(), i: 0 }), F = newFrame();
  const track = { group, newFrame, cars, length, N, pos, tan, up, right, speed, s: 0, v: 0, top,
    frame(s, out) {
      const f = ((s / length % 1) + 1) % 1 * N, i = Math.floor(f) % N, j = (i + 1) % N, t = f - Math.floor(f);
      out.pos.lerpVectors(pos[i], pos[j], t); out.tan.lerpVectors(tan[i], tan[j], t).normalize();
      out.up.lerpVectors(up[i], up[j], t).normalize(); out.right.crossVectors(out.tan, out.up).normalize();
      out.i = i; return out;
    },
    update(dt) {
      track.v = speed[Math.floor(track.s / length * N) % N];
      track.s = (track.s + track.v * dt) % length;
      for (let c = 0; c < cars.length; c++) {
        track.frame(track.s - c * 2.55, F);
        m.makeBasis(F.right, F.up, F.tan.negate()).setPosition(F.pos);
        cars[c].position.setFromMatrixPosition(m); cars[c].quaternion.setFromRotationMatrix(m);
      }
    } };
  return track;
}

function sweep(pos, right, up, dx, dy, r, color) {
  const n = pos.length, seg = 6, P = new Float32Array((n + 1) * seg * 3), Q = new Float32Array(P.length), C = new Float32Array(P.length), idx = [];
  const c = new THREE.Color(color), v = new THREE.Vector3(), d = new THREE.Vector3();
  for (let i = 0; i <= n; i++) for (let k = 0; k < seg; k++) {
    const q = i % n, a = k / seg * Math.PI * 2, o = (i * seg + k) * 3;
    d.copy(right[q]).multiplyScalar(Math.cos(a)).addScaledVector(up[q], Math.sin(a));
    v.copy(pos[q]).addScaledVector(right[q], dx).addScaledVector(up[q], dy).addScaledVector(d, r);
    v.toArray(P, o); d.toArray(Q, o); c.toArray(C, o);
    if (i < n) { const A = i * seg + k, B = i * seg + (k + 1) % seg; idx.push(A, B, A + seg, B, B + seg, A + seg); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, toy); mesh.castShadow = mesh.receiveShadow = true; return mesh;
}
