// The test park: ground, paths, stalls, rides, trees, sky.
import * as THREE from '../lib/three.module.js';
import { Kit, toy, rng } from './kit.js';

// Path network. Guests walk along these lines.
export const NODES = [
  [0, 50], [0, 34], [10, 30], [15, 20], [10, 10], [0, 6], [-10, 10], [-15, 20], [-10, 30],
  [-38, 20], [38, 20], [-38, 2], [38, 2], [0, -7], [-20, -7], [20, -7], [-38, 38], [38, 38], [-20, 42], [20, 42],
];
export const EDGES = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 1], [7, 9], [3, 10], [9, 11], [10, 12], [5, 13], [13, 14], [13, 15], [14, 11], [15, 12], [9, 16], [10, 17], [16, 18], [17, 19], [18, 0], [19, 0]];
export const SOLIDS = []; // [x, z, radius] things people can't walk through
export const EDGE_LIMIT = 58;

export function buildWorld(scene) {
  const R = rng(7), spin = [];

  // Sky dome and hills
  const sky = new THREE.SphereGeometry(330, 24, 14), sc = [], a = new THREE.Color(0xd9f3ff), b = new THREE.Color(0x58b4f5), c = new THREE.Color();
  for (let i = 0; i < sky.attributes.position.count; i++) { c.lerpColors(a, b, Math.min(1, Math.max(0, sky.attributes.position.getY(i) / 200))); sc.push(c.r, c.g, c.b); }
  sky.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
  scene.add(new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })));
  const far = new Kit();
  for (let i = 0; i < 34; i++) { const t = i / 34 * Math.PI * 2, d = 175 + R() * 45, r = 28 + R() * 26; far.ball(r, [0x7ccf6a, 0x6cc267, 0x8ad878][i % 3], Math.cos(t) * d, -r * 0.45, Math.sin(t) * d, { sy: 0.8 + R() * 0.3 }, 18); }
  scene.add(far.mesh({ cast: false, receive: false }));
  const cloud = new Kit();
  for (let i = 0; i < 14; i++) { const t = R() * 6.28, d = 120 + R() * 110, x = Math.cos(t) * d, z = Math.sin(t) * d, y = 60 + R() * 40; for (let k = 0; k < 5; k++) cloud.ball(6 + R() * 5, 0xffffff, x + (k - 2) * 7, y + R() * 3, z + R() * 5, { sy: 0.6 }, 10); }
  const clouds = cloud.mesh({ cast: false, receive: false, material: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: 0x9fb6c8, emissiveIntensity: 0.55, fog: false }) });
  scene.add(clouds);

  // Ground with soft mown patches
  const g = new THREE.PlaneGeometry(420, 420, 210, 210).toNonIndexed(); g.rotateX(-Math.PI / 2);
  const gp = g.attributes.position, gc = new Float32Array(gp.count * 3), g1 = new THREE.Color(0x7fd35f), g2 = new THREE.Color(0x73c957);
  for (let i = 0; i < gp.count; i += 6) {
    const x = (gp.getX(i) + gp.getX(i + 2)) / 2, z = gp.getZ(i); const on = (Math.floor(x / 4) + Math.floor(z / 4)) & 1;
    for (let k = 0; k < 6; k++) (on ? g1 : g2).toArray(gc, (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(gc, 3));
  const ground = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); ground.receiveShadow = true; scene.add(ground);

  // Paths: a darker kerb under a light surface
  const path = new Kit();
  for (const [i, j] of EDGES) {
    const [x1, z1] = NODES[i], [x2, z2] = NODES[j], L = Math.hypot(x2 - x1, z2 - z1), ry = -Math.atan2(z2 - z1, x2 - x1);
    path.box(L, 0.1, 5.2, 0xd9a86c, (x1 + x2) / 2, 0, (z1 + z2) / 2, { ry }).box(L, 0.1, 4.6, 0xf6dfb4, (x1 + x2) / 2, 0.05, (z1 + z2) / 2, { ry });
  }
  for (const [x, z] of NODES) path.cyl(2.6, 2.6, 0.1, 0xd9a86c, x, 0, z, {}, 24).cyl(2.3, 2.3, 0.1, 0xf6dfb4, x, 0.051, z, {}, 24);
  scene.add(path.mesh({ cast: false }));

  const k = new Kit();
  // Entrance gate
  for (const s of [-1, 1]) { k.cyl(1.3, 1.5, 7, 0xff7eb0, s * 5, 3.5, 50).cyl(0, 1.9, 3, 0x5a55e0, s * 5, 8.5, 50).ball(0.35, 0xffd75a, s * 5, 10.1, 50); SOLIDS.push([s * 5, 50, 1.7]); }
  k.box(9, 1.7, 0.6, 0xffc23d, 0, 6.2, 50).box(8.2, 1.0, 0.7, 0xfff7e0, 0, 6.2, 50);
  // Fountain in the plaza
  k.cyl(4, 4.3, 0.9, 0xe8e2f2, 0, 0.45, 20, {}, 28).cyl(3.5, 3.5, 0.1, 0x55c8ee, 0, 0.91, 20, {}, 28).cyl(0.5, 0.8, 2.2, 0xe8e2f2, 0, 1.5, 20).cyl(1.7, 0.5, 0.5, 0xe8e2f2, 0, 2.7, 20, {}, 20).cyl(1.5, 1.5, 0.08, 0x8fe0f7, 0, 2.95, 20, {}, 20).ball(0.5, 0xffd75a, 0, 3.3, 20);
  SOLIDS.push([0, 20, 4.5]);
  // Food stalls with striped roofs
  const stall = (x, z, col, ry, top) => {
    const s = new Kit();
    s.box(4.4, 1.2, 3, 0xfff3dc, 0, 0.6, 0).box(4.7, 0.2, 3.3, col, 0, 1.3, 0).box(4.4, 2.2, 0.2, 0xfff3dc, 0, 2.3, -1.4);
    for (const px of [-2, 2]) s.cyl(0.1, 0.1, 2.4, 0xffffff, px, 2.4, 1.4, {}, 6);
    for (let i = 0; i < 6; i++) s.box(0.82, 0.22, 4, i & 1 ? 0xffffff : col, -2.05 + i * 0.82, 3.75, 0.2, { rx: 0.2 });
    top(s);
    const m = s.mesh(); m.position.set(x, 0, z); m.rotation.y = ry; scene.add(m); SOLIDS.push([x, z, 2.6]);
  };
  stall(-20, 26, 0xff5a4e, Math.PI, s => s.cyl(0.1, 0.55, 1.5, 0xe5a85a, 0, 4.9, 0, { rx: Math.PI }).ball(0.7, 0xffb6d2, 0, 5.8, 0).ball(0.55, 0xfff0d8, 0, 6.5, 0));
  stall(-28, 14, 0x5a55e0, 0, s => s.cyl(0.6, 0.45, 1.5, 0xff5a4e, 0, 4.9, 0).ball(0.55, 0xfff3b0, 0.2, 5.8, 0).ball(0.5, 0xfff3b0, -0.3, 5.7, 0.1));
  stall(24, 14, 0x3fb7c9, 0, s => s.ball(0.9, 0xe0934a, 0, 5.2, 0, { sy: 0.6 }).ball(0.92, 0x7a4326, 0, 5.05, 0, { sy: 0.3 }).ball(0.9, 0xd9883e, 0, 4.75, 0, { sy: 0.4 }));
  stall(28, 26, 0xffa53d, Math.PI, s => s.cyl(0.55, 0.4, 1.5, 0x9fe06a, 0, 4.9, 0).cyl(0.06, 0.06, 1.3, 0xff5a4e, 0.15, 5.9, 0, { rz: -0.2 }));
  // Benches, lamps, flower beds
  for (const [i, j] of EDGES) {
    const [x1, z1] = NODES[i], [x2, z2] = NODES[j], L = Math.hypot(x2 - x1, z2 - z1), nx = -(z2 - z1) / L, nz = (x2 - x1) / L;
    if (L < 14) continue;
    for (const t of [0.3, 0.7]) {
      const x = x1 + (x2 - x1) * t + nx * 3.2, z = z1 + (z2 - z1) * t + nz * 3.2;
      k.cyl(0.09, 0.14, 3.4, 0x4a4560, x, 1.7, z, {}, 8).ball(0.36, 0xfff2b8, x, 3.6, z, {}, 10);
      const fx = x1 + (x2 - x1) * t - nx * 3.5, fz = z1 + (z2 - z1) * t - nz * 3.5;
      for (let q = 0; q < 7; q++) { const ox = (R() - 0.5) * 2.4, oz = (R() - 0.5) * 1.2; k.ball(0.3, 0x4fae4c, fx + ox, 0.15, fz + oz, {}, 7).ball(0.17, [0xff7eb0, 0xffd75a, 0xffffff, 0xff5a4e][q % 4], fx + ox, 0.45, fz + oz, {}, 7); }
    }
  }
  scene.add(k.mesh());

  // Carousel
  const car = new Kit();
  car.cyl(6, 6.2, 0.5, 0xffb6d2, 0, 0.25, 0, {}, 30).cyl(0.9, 0.9, 5, 0xffd75a, 0, 2.7, 0);
  for (let i = 0; i < 12; i++) { const t = i / 12 * Math.PI * 2; car.add(new THREE.CylinderGeometry(0.2, 6.6, 2.2, 1, 1, false, t, Math.PI / 6), i & 1 ? 0xffffff : 0xff5a4e, 0, 5.9, 0); }
  for (let i = 0; i < 10; i++) { const t = i / 10 * Math.PI * 2, x = Math.cos(t) * 4.5, z = Math.sin(t) * 4.5, ry = -t; car.cyl(0.07, 0.07, 4.4, 0xffd75a, x, 2.7, z, {}, 6); const col = [0xffffff, 0xb98ae0, 0x8fe0f7, 0xffd9a0][i % 4], M = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 1.6 + (i % 3) * 0.3, z), put = (geo, cc, px, py, pz, rx = 0) => car.add(geo, cc, 0, 0, 0, { matrix: M.clone().multiply(new THREE.Matrix4().makeRotationX(rx).setPosition(px, py, pz)) });
    put(new THREE.CapsuleGeometry(0.38, 0.9, 4, 10), col, 0, 0, 0, Math.PI / 2); put(new THREE.CapsuleGeometry(0.2, 0.6, 4, 8), col, 0, 0.6, 0.75, 0.5); put(new THREE.CapsuleGeometry(0.17, 0.35, 4, 8), col, 0, 0.95, 1.1, 1.3); for (const lx of [-0.2, 0.2]) for (const lz of [-0.5, 0.5]) put(new THREE.CylinderGeometry(0.08, 0.08, 0.7, 6), col, lx, -0.6, lz); }
  const carousel = car.mesh(); carousel.position.set(52, 0, 20); scene.add(carousel); SOLIDS.push([52, 20, 6.8]); spin.push(dt => { carousel.rotation.y += dt * 0.6; });

  // Big wheel
  const base = new Kit(), wx = -52, wz = 12;
  for (const s of [-1.6, 1.6]) for (const t of [-1, 1]) base.cyl(0.25, 0.35, 15, 0xffffff, wx + t * 3, 7, wz + s, { rz: t * 0.42 }, 8);
  base.box(9, 0.6, 6, 0xe9d3ae, wx, 0.3, wz); scene.add(base.mesh()); SOLIDS.push([wx, wz, 5.5]);
  const wh = new Kit(), WR = 11.5;
  for (const s of [-0.9, 0.9]) wh.add(new THREE.TorusGeometry(WR, 0.2, 8, 48), 0xff7eb0, 0, 0, s).add(new THREE.TorusGeometry(WR * 0.55, 0.12, 6, 36), 0xffd75a, 0, 0, s);
  for (let i = 0; i < 12; i++) { const t = i / 12 * Math.PI * 2; for (const s of [-0.9, 0.9]) wh.cyl(0.09, 0.09, WR, i & 1 ? 0x5a55e0 : 0x3fb7c9, Math.cos(t) * WR / 2, Math.sin(t) * WR / 2, s, { rz: t + Math.PI / 2 }, 6); }
  wh.cyl(0.7, 0.7, 3, 0xffd75a, 0, 0, 0, { rx: Math.PI / 2 });
  const wheel = wh.mesh(); wheel.position.set(wx, 14, wz); scene.add(wheel);
  const cab = new Kit(); cab.cyl(0.95, 0.7, 1, 0xffffff, 0, -1.4, 0).cyl(0.05, 0.05, 1.2, 0xffffff, 0.7, -0.5, 0, {}, 5).cyl(0.05, 0.05, 1.2, 0xffffff, -0.7, -0.5, 0, {}, 5).cyl(0.1, 1.2, 0.6, 0xffffff, 0, 0.2, 0);
  const cabs = new THREE.InstancedMesh(cab.geometry(), toy, 12), M4 = new THREE.Matrix4(); cabs.castShadow = true; cabs.frustumCulled = false;
  for (let i = 0; i < 12; i++) cabs.setColorAt(i, new THREE.Color([0xff8a80, 0xffe082, 0x80deea, 0xb39ddb][i % 4]));
  scene.add(cabs);
  let wa = 0; spin.push(dt => { wa += dt * 0.22; wheel.rotation.z = wa; for (let i = 0; i < 12; i++) { const t = wa + i / 12 * Math.PI * 2; cabs.setMatrixAt(i, M4.makeTranslation(wx + Math.cos(t) * WR, 14 + Math.sin(t) * WR, wz)); } cabs.instanceMatrix.needsUpdate = true; });

  spin.push(dt => { clouds.rotation.y += dt * 0.004; });
  return { spin, plantTrees(track) {
    const round = new Kit().cyl(0.25, 0.38, 1.8, 0x9a6a42, 0, 0.9, 0, {}, 8).ball(1.5, 0x55b84e, 0, 2.9, 0, {}, 12).ball(1.1, 0x67c95a, 0.7, 3.7, 0.3, {}, 10).ball(1.0, 0x4aa947, -0.8, 3.4, -0.3, {}, 10);
    const pine = new Kit().cyl(0.22, 0.34, 1.4, 0x8a5c3a, 0, 0.7, 0, {}, 8).cyl(0.7, 1.7, 1.9, 0x3f9e58, 0, 2.1, 0, {}, 10).cyl(0.45, 1.35, 1.7, 0x4aad62, 0, 3.4, 0, {}, 10).cyl(0, 0.95, 1.6, 0x57bb6c, 0, 4.7, 0, {}, 10);
    const spots = [[], []];
    for (let t = 0; t < 6000 && spots[0].length + spots[1].length < 420; t++) {
      const x = (R() - 0.5) * 190, z = (R() - 0.5) * 190 - 8;
      if (NODES.length && EDGES.some(([i, j]) => segDist(x, z, ...NODES[i], ...NODES[j]) < 5.4)) continue;
      if (SOLIDS.some(s => Math.hypot(x - s[0], z - s[1]) < s[2] + 2.8)) continue;
      if (Math.hypot(x - wx, z - wz) < 15 || (Math.abs(x) < 15 && Math.abs(z + 15.5) < 7)) continue;
      if (track.pos.some((p, i) => i % 5 === 0 && p.y < 10 && Math.hypot(p.x - x, p.z - z) < 3.6)) continue;
      if (Math.hypot(x, z) < 60 && R() < 0.5) continue;
      if (spots.some(l => l.some(s => Math.hypot(s[0] - x, s[1] - z) < 2.4))) continue;
      spots[R() < 0.6 ? 0 : 1].push([x, z]);
      if (Math.hypot(x, z) < 75) SOLIDS.push([x, z, 0.6]);
    }
    [round, pine].forEach((kit, n) => {
      const im = new THREE.InstancedMesh(kit.geometry(), toy, spots[n].length), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
      spots[n].forEach(([x, z], i) => { const s = 0.8 + R() * 0.6; im.setMatrixAt(i, M4.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(Y, R() * 6.28), new THREE.Vector3(s, s * (0.9 + R() * 0.3), s))); im.setColorAt(i, col.setHSL(0.27 + R() * 0.06, 0.1, 0.86 + R() * 0.12)); });
      im.castShadow = im.receiveShadow = true; scene.add(im);
    });
  } };
}
function segDist(x, z, x1, z1, x2, z2) { const dx = x2 - x1, dz = z2 - z1, t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - x1 - dx * t, z - z1 - dz * t); }
