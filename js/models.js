// Toy models for everything you can build. Front faces +z. Rides also say how they move and where riders sit.
import * as THREE from '../lib/three.module.js';
import { Kit, toy } from './kit.js';
import { ITEMS, PAINT } from './data.js';

const TAU = Math.PI * 2, RED = 0xff5a4e, YEL = 0xffc23d, BLU = 0x5a55e0, TEAL = 0x3fb7c9, PNK = 0xff7eb0, WHT = 0xffffff, CRM = 0xfff3dc, GRN = 0x4fae4c, WOOD = 0x9a6a42;
const ease = t => t * t * (3 - 2 * t), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pad = (k, w, d, col = 0xf0e2c8) => k.box(w * 4 - 0.2, 0.12, d * 4 - 0.2, 0xcdb58c, 0, 0.04, 0).box(w * 4 - 2, 0.16, d * 4 - 2, col, 0, 0.06, 0);
const sign = (k, x, z, col) => k.cyl(0.08, 0.08, 2.2, WHT, x, 1.1, z, {}, 6).box(1.3, 0.8, 0.12, col, x, 2.4, z).box(1.05, 0.55, 0.16, CRM, x, 2.4, z);

const stall = (col, top) => () => {
  const s = new Kit(); s.box(3.9, 0.1, 3.9, 0xcdb58c, 0, 0.03, 0).box(3.3, 1.2, 2.1, CRM, 0, 0.6, -0.5).box(3.5, 0.18, 2.4, col, 0, 1.28, -0.45).box(3.3, 2, 0.2, CRM, 0, 2.2, -1.45);
  for (const x of [-1.5, 1.5]) s.cyl(0.09, 0.09, 2.2, WHT, x, 2.2, 0.5, {}, 6);
  for (let i = 0; i < 6; i++) s.box(0.62, 0.2, 2.9, i & 1 ? WHT : col, -1.55 + i * 0.62, 3.45, -0.35, { rx: 0.2 });
  // someone serving
  s.add(new THREE.CapsuleGeometry(0.3, 0.4, 4, 10), col, 0.5, 1.5, -0.95).ball(0.3, 0xf3c19a, 0.5, 2.2, -0.95, {}, 10).cyl(0.26, 0.3, 0.25, WHT, 0.5, 2.5, -0.95, {}, 10);
  top(s); return s;
};
const tree = (a, b, c) => () => new Kit().cyl(0.25, 0.38, 1.8, WOOD, 0, 0.9, 0, {}, 7).ball(1.5, a, 0, 2.9, 0, {}, 11).ball(1.1, b, 0.7, 3.7, 0.3, {}, 9).ball(1.0, c, -0.8, 3.4, -0.3, {}, 9);

export const PROPS = {
  burgers: stall(RED, s => s.ball(0.85, 0xe0934a, 0, 4.9, -0.3, { sy: 0.6 }).ball(0.88, 0x7a4326, 0, 4.72, -0.3, { sy: 0.3 }).cyl(0.92, 0.92, 0.08, 0x8fd05a, 0, 4.62, -0.3).ball(0.85, 0xd9883e, 0, 4.45, -0.3, { sy: 0.4 })),
  drinks: stall(TEAL, s => s.cyl(0.55, 0.4, 1.4, 0x9fe06a, 0, 4.5, -0.3).cyl(0.6, 0.6, 0.12, WHT, 0, 5.2, -0.3).cyl(0.06, 0.06, 1.2, RED, 0.15, 5.6, -0.3, { rz: -0.2 }, 6)),
  icecream: stall(PNK, s => s.cyl(0.5, 0.08, 1.3, 0xe5a85a, 0, 4.4, -0.3).ball(0.65, 0xffb6d2, 0, 5.2, -0.3).ball(0.5, 0xfff0d8, 0, 5.8, -0.3).ball(0.14, RED, 0, 6.3, -0.3, {}, 8)),
  balloons: stall(0x9b6bd6, s => { [[-0.7, 5, RED], [0, 5.6, YEL], [0.7, 5.1, TEAL], [0.2, 4.8, PNK]].forEach(([x, y, c]) => s.ball(0.42, c, x, y, -0.3, { sy: 1.15 }, 10).cyl(0.02, 0.02, 1.4, WHT, x * 0.6, y - 1, -0.3, {}, 4)); }),
  toilets: () => { const s = new Kit(); s.box(3.9, 0.1, 3.9, 0xcdb58c, 0, 0.03, 0).box(3.3, 2.6, 2.4, 0xdff1fb, 0, 1.3, -0.4).box(3.8, 0.3, 3, 0x3f8cff, 0, 2.75, -0.4).box(3.8, 0.3, 1.6, 0x3f8cff, 0, 3.05, -0.4).box(0.9, 1.9, 0.12, 0x3f8cff, -0.85, 0.95, 0.82).box(0.9, 1.9, 0.12, PNK, 0.85, 0.95, 0.82); for (const [x, c] of [[-0.85, 0x3f8cff], [0.85, PNK]]) s.ball(0.24, c, x, 4.35, -0.4, {}, 9).add(new THREE.CapsuleGeometry(0.22, 0.4, 3, 8), c, x, 3.7, -0.4); return s; },
  tree: tree(0x55b84e, 0x67c95a, 0x4aa947), blossom: tree(0xffa6c9, 0xffc0da, 0xf48fb8),
  pine: () => new Kit().cyl(0.22, 0.34, 1.4, 0x8a5c3a, 0, 0.7, 0, {}, 7).cyl(0.7, 1.7, 1.9, 0x3f9e58, 0, 2.1, 0, {}, 9).cyl(0.45, 1.35, 1.7, 0x4aad62, 0, 3.4, 0, {}, 9).cyl(0, 0.95, 1.6, 0x57bb6c, 0, 4.7, 0, {}, 9),
  flowers: () => { const k = new Kit().box(3.4, 0.3, 3.4, 0x8a5c3a, 0, 0.1, 0).box(3.1, 0.3, 3.1, GRN, 0, 0.16, 0); for (let i = 0; i < 16; i++) { const x = (i % 4 - 1.5) * 0.76, z = ((i >> 2) - 1.5) * 0.76, c = [PNK, YEL, WHT, RED][(i + (i >> 2)) % 4]; k.cyl(0.03, 0.03, 0.4, 0x3f9e58, x, 0.45, z, {}, 4).ball(0.24, c, x, 0.7, z, { sy: 0.7 }, 7); } return k; },
  hedge: () => new Kit().box(2.4, 0.4, 2.4, 0xe8e2f2, 0, 0.2, 0).ball(0.95, 0x43a04b, 0, 1.2, 0, { sy: 1.05 }, 12).ball(0.68, 0x4aad52, 0, 2.4, 0.15, {}, 12).add(new THREE.CapsuleGeometry(0.17, 0.8, 4, 8), 0x43a04b, 0.28, 3.3, 0, { rz: -0.15 }).add(new THREE.CapsuleGeometry(0.17, 0.8, 4, 8), 0x43a04b, -0.28, 3.3, 0, { rz: 0.15 }).ball(0.3, 0x56bb5e, 0, 1, -0.95, {}, 8).ball(0.08, 0x2a2230, 0.25, 2.5, 0.76, {}, 6).ball(0.08, 0x2a2230, -0.25, 2.5, 0.76, {}, 6).ball(0.09, PNK, 0, 2.33, 0.83, {}, 6),
  bench: () => { const k = new Kit(); for (const z of [0, 0.2, 0.4]) k.box(2.6, 0.1, 0.16, 0xd9904a, 0, 0.62, z); for (const y of [0.95, 1.2]) k.box(2.6, 0.16, 0.08, 0xd9904a, 0, y, -0.14, { rx: -0.15 }); for (const x of [-1, 1]) k.box(0.12, 0.6, 0.6, 0x4a4560, x, 0.3, 0.2).box(0.1, 0.7, 0.08, 0x4a4560, x, 0.95, -0.18, { rx: -0.15 }); return k; },
  bin: () => new Kit().cyl(0.45, 0.36, 1, 0x3fae5a, 0, 0.55, 0, {}, 12).cyl(0.5, 0.5, 0.12, WHT, 0, 1.05, 0, {}, 12).cyl(0.1, 0.5, 0.35, 0x3fae5a, 0, 1.3, 0, {}, 12),
  lamp: () => new Kit().cyl(0.09, 0.16, 3.2, 0x4a4560, 0, 1.6, 0, {}, 8).cyl(0.3, 0.36, 0.3, 0x4a4560, 0, 0.15, 0, {}, 10).box(1.1, 0.08, 0.08, 0x4a4560, 0, 3, 0).ball(0.3, 0xfff2b8, 0.5, 3.3, 0, {}, 10).ball(0.3, 0xfff2b8, -0.5, 3.3, 0, {}, 10).ball(0.34, 0xfff2b8, 0, 3.6, 0, {}, 10),
  gnome: () => new Kit().cyl(1.3, 1.4, 0.3, 0xe8e2f2, 0, 0.15, 0, {}, 16).cyl(0.75, 1.05, 2, 0x3f8cff, 0, 1.3, 0).cyl(1.0, 1.0, 0.25, 0x4a3a2a, 0, 1.2, 0).ball(0.8, 0xf3c19a, 0, 2.8, 0).ball(0.7, WHT, 0, 2.35, 0.32, { sy: 1.25 }).ball(0.2, 0xff9a9a, 0, 2.85, 0.8, {}, 8).cyl(0.02, 0.88, 2.6, RED, 0, 4.4, -0.05, { rx: -0.06 }).ball(0.09, 0x2a2230, 0.28, 3.05, 0.72, {}, 6).ball(0.09, 0x2a2230, -0.28, 3.05, 0.72, {}, 6).ball(0.35, RED, 1.05, 1.7, 0.2).ball(0.35, RED, -1.05, 1.7, 0.2),
  fountain: () => new Kit().cyl(3.4, 3.7, 0.8, 0xe8e2f2, 0, 0.4, 0, {}, 24).cyl(2.95, 2.95, 0.1, 0x55c8ee, 0, 0.81, 0, {}, 24).cyl(0.45, 0.7, 2, 0xe8e2f2, 0, 1.4, 0).cyl(1.5, 0.45, 0.45, 0xe8e2f2, 0, 2.5, 0, {}, 18).cyl(1.3, 1.3, 0.08, 0x8fe0f7, 0, 2.74, 0, {}, 18).ball(0.4, YEL, 0, 3.1, 0),
};

// ---------- Upgrades: extra trimmings for two and three stars ----------
const GOLD = 0xffcf3a, GLOW = 0xfff6c4, FLAGS = [RED, YEL, TEAL, PNK, BLU];
const starShape = r => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, q = i & 1 ? r * 0.45 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: r * 0.3, bevelEnabled: false }); };
const flag = (k, x, y, z, c, s = 1) => k.cyl(0.05, 0.05, 1.1 * s, WHT, x, y + 0.55 * s, z, {}, 5).cyl(0, 0.24 * s, 0.75 * s, c, x + 0.38 * s, y + 0.86 * s, z, { rz: -Math.PI / 2, sz: 0.25 }, 4);
const planter = (k, x, z, w = 0.9) => { k.box(w, 0.42, 0.5, WOOD, x, 0.26, z); for (let i = 0; i < 3; i++) k.ball(0.2, FLAGS[(i + (x > 0 ? 1 : 3)) % 5], x + (i - 1) * w * 0.31, 0.6, z, {}, 7); return k; };
function dressStall(k, lv) {
  const top = k.top || 3.1; k.box(3.95, 0.14, 0.14, GOLD, 0, top - 0.12, k.top ? 1.14 : 1.12);
  for (let i = 0; i < 7; i++) k.ball(0.14, i & 1 && lv > 1 ? 0xffa0c8 : GLOW, -1.8 + i * 0.6, top - 0.3, 1.2, {}, 7); planter(k, -1.35, 1.35); planter(k, 1.35, 1.35);
  for (const x of [-1.7, 1.7]) flag(k, x, 3.2, -1.3, x > 0 ? YEL : TEAL, lv > 1 ? 1.5 : 1.1); if (lv < 2) return k;
  k.box(3.96, 0.2, 0.16, GOLD, 0, 0.12, 1.9).box(3.96, 0.2, 0.16, GOLD, 0, 0.12, -1.9).box(0.16, 0.2, 3.96, GOLD, 1.9, 0.12, 0).box(0.16, 0.2, 3.96, GOLD, -1.9, 0.12, 0);
  k.cyl(1.4, 1.4, 0.2, k.col || PNK, 0, 5, -1.25, { rx: Math.PI / 2 }, 24).cyl(1.55, 1.55, 0.14, GOLD, 0, 5, -1.32, { rx: Math.PI / 2 }, 24); // a lit-up round sign behind the big food
  for (let i = 0; i < 12; i++) k.ball(0.13, GLOW, Math.cos(i / 12 * TAU) * 1.42, 5 + Math.sin(i / 12 * TAU) * 1.42, -1.12, {}, 6); return k.add(starShape(0.5), GOLD, 0, 6.75, -1.4);
}
function dressRide(k, b, lv) { // corner posts, strings of lights and flags, all outside anything that moves
  const X = b.w * 2 - 0.4, Z = b.d * 2 - 0.4, H = lv > 1 ? 4.6 : 3.7, c = lv > 1 ? GOLD : WHT;
  for (const s of [-1, 1]) { k.box(X * 2, 0.2, 0.22, GOLD, 0, 0.12, s * (Z + 0.2)); if (b.d > 2 || b.w < 3) k.box(0.22, 0.2, Z * 2, GOLD, s * (X + 0.2), 0.12, 0); }
  for (const x of [-X, X]) for (const z of [-Z, Z]) { k.cyl(0.1, 0.15, H, c, x, H / 2, z, {}, 7).cyl(0.3, 0.34, 0.3, GOLD, x, 0.15, z, {}, 8).ball(0.26, lv > 1 ? GLOW : GOLD, x, H + 0.1, z, {}, 9); flag(k, x, H + 0.2, z, FLAGS[(x > 0) + (z > 0) * 2], lv > 1 ? 1.5 : 1.1); if (lv > 1) planter(k, x - Math.sign(x) * 0.95, z, 1); }
  const line = (x0, z0, x1, z1) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / (lv > 1 ? 0.75 : 1.1)), p = i => { const t = i / n; return [x0 + (x1 - x0) * t, H - 0.1 - Math.sin(t * Math.PI) * 0.7, z0 + (z1 - z0) * t]; }; for (let i = 1; i < n; i++) k.ball(0.15, lv > 1 && i % 2 ? FLAGS[i % 5] : GLOW, ...p(i), {}, 6); for (let i = 0; i < n; i++) { const a = p(i), q = p(i + 1), l = Math.hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2]); k.add(new THREE.BoxGeometry(0.04, 0.04, l), 0x4a4560, (a[0] + q[0]) / 2, (a[1] + q[1]) / 2, (a[2] + q[2]) / 2, { matrix: new THREE.Matrix4().lookAt(new THREE.Vector3(...q), new THREE.Vector3(...a), new THREE.Vector3(0, 1, 0)).setPosition((a[0] + q[0]) / 2, (a[1] + q[1]) / 2, (a[2] + q[2]) / 2) }); } };
  for (const s of [-1, 1]) { line(-X, s * Z, X, s * Z); if (b.w === b.d) line(s * X, -Z, s * X, Z); } // long rides move past their ends, so no lights there
  if (lv > 1) for (const x of [-X, X]) k.add(starShape(0.55), GOLD, x, H - 0.75, Z + 0.12); return k;
}
for (const [t, col, top] of [['burgers', RED], ['drinks', TEAL], ['icecream', PNK], ['balloons', 0x9b6bd6], ['toilets', 0x3f8cff, 2.85]]) for (const lv of [1, 2]) PROPS[t + lv] = () => { const k = PROPS[t](); k.col = col; k.top = top; return dressStall(k, lv); };
export const dressed = (b, pt) => { const k = RIDES[b.type].still(pt); return b.lv ? dressRide(k, b.it, b.lv) : k; };

// ---------- Rides ----------
// still: fixed part. parts: moving pieces ({k: Kit, n: copies}). pose(b, put) places them. seat(b, i) gives where rider i sits.
const P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S1 = new THREE.Vector3(1, 1, 1);
const mat = (o, x, y, z, rx = 0, ry = 0, rz = 0, order = 'YXZ') => o.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, order)), S1);
const RAMP = T => Math.min(4, T / 3); // smooth start and stop
export const turned = b => b.it.time - RAMP(b.it.time); // turning time a whole go adds up to
const spinAt = (b, rate) => { const T = b.it.time, r = RAMP(T), t = clamp(b.t, 0, T); return rate * ((b.rest || 0) + (b.state !== 'run' ? 0 : t < r ? t * t / (2 * r) : t > T - r ? T - r - (T - t) ** 2 / (2 * r) : t - r / 2)); };
const vel = (b, ramp = 4) => b.state === 'run' ? clamp(Math.min(b.t, b.it.time - b.t) / ramp, 0, 1) : 0;
const horse = (car, x, y, z, ry, col) => { const M = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), put = (g, c, px, py, pz, rx = 0) => car.add(g, c, 0, 0, 0, { matrix: M.clone().multiply(new THREE.Matrix4().makeRotationX(rx).setPosition(px, py, pz)) }); put(new THREE.CapsuleGeometry(0.32, 0.8, 3, 8), col, 0, 0, 0, Math.PI / 2); put(new THREE.CapsuleGeometry(0.17, 0.5, 3, 7), col, 0, 0.5, 0.62, 0.5); put(new THREE.CapsuleGeometry(0.15, 0.3, 3, 7), col, 0, 0.8, 0.92, 1.3); for (const lx of [-0.17, 0.17]) for (const lz of [-0.42, 0.42]) put(new THREE.CylinderGeometry(0.07, 0.07, 0.6, 5), col, lx, -0.5, lz); };

export const RIDES = {
  slide: {
    still: () => { const k = pad(new Kit(), 2, 2, 0xffd9e6); k.cyl(1.2, 1.7, 9.6, WHT, 0, 4.8, 0, {}, 18); for (let i = 0; i < 5; i++) k.cyl(1.26 + 0.094 * (4 - i), 1.31 + 0.094 * (4 - i), 0.8, RED, 0, 1.6 + i * 1.75, 0, {}, 18); k.cyl(0.05, 1.9, 2, RED, 0, 11.4, 0, {}, 16).cyl(1.5, 1.5, 0.2, YEL, 0, 9.5, 0, {}, 16).ball(0.25, YEL, 0, 12.5, 0, {}, 8); for (let i = 0; i < 4; i++) { const t = i / 4 * TAU + 0.6; k.cyl(0.07, 0.07, 1.1, YEL, Math.cos(t) * 1.3, 10, Math.sin(t) * 1.3, {}, 5); } for (let i = 0; i < 66; i++) { const s = i / 66, a = s * 2.75 * TAU, y = 9.1 - s * 8.6; k.box(1.15, 0.12, 0.85, YEL, Math.cos(a) * 2.3, y, Math.sin(a) * 2.3, { ry: -a }).box(0.12, 0.45, 0.85, BLU, Math.cos(a) * 2.86, y + 0.2, Math.sin(a) * 2.86, { ry: -a }); } return k; },
    seat(b, i, o) { const s = b.state === 'run' ? (b.t - i * 0.65) / 7.6 : -1; if (s <= 0 || s >= 1) return null; const a = s * 2.75 * TAU; return mat(o, Math.cos(a) * 2.3, 9.2 - s * 8.6, Math.sin(a) * 2.3, 0.3, -a, 0); },
  },
  carousel: {
    still: () => pad(new Kit(), 3, 3, 0xffd9e6).cyl(4.7, 4.9, 0.4, YEL, 0, 0.2, 0, {}, 28),
    parts: [{ k: () => { const c = new Kit().cyl(4.6, 4.6, 0.2, 0xffb6d2, 0, 0.45, 0, {}, 28).cyl(0.8, 0.8, 4.4, YEL, 0, 2.6, 0); for (let i = 0; i < 12; i++) c.add(new THREE.CylinderGeometry(0.2, 5, 2, 1, 1, false, i / 12 * TAU, TAU / 12), i & 1 ? WHT : RED, 0, 5.7, 0); c.ball(0.3, YEL, 0, 6.9, 0, {}, 8).cyl(5, 5, 0.35, YEL, 0, 4.65, 0, {}, 28); for (let i = 0; i < 16; i++) { const inner = i >= 10, t = inner ? (i - 10) / 6 * TAU : i / 10 * TAU, r = inner ? 2.2 : 3.75, x = Math.cos(t) * r, z = Math.sin(t) * r; c.cyl(0.05, 0.05, 4, YEL, x, 2.6, z, {}, 5); horse(c, x, 1.5 + (i % 3) * 0.25, z, -t, [WHT, 0xb98ae0, 0x8fe0f7, 0xffd9a0][i % 4]); } return c; } }],
    pose(b, put) { put(0, 0, o => mat(o, 0, 0, 0, 0, -spinAt(b, 0.75), 0)); },
    seat(b, i, o) { const inner = i >= 10, t = (inner ? (i - 10) / 6 * TAU : i / 10 * TAU) + spinAt(b, 0.75), r = inner ? 2.2 : 3.75; return mat(o, Math.cos(t) * r, 1.42 + (i % 3) * 0.25, Math.sin(t) * r, 0, -t, 0); },
  },
  teacups: {
    still: () => pad(new Kit(), 3, 3, 0xd9f0ff).cyl(4.7, 4.9, 0.3, PNK, 0, 0.2, 0, {}, 28),
    parts: [{ k: () => { const k = new Kit().cyl(4.6, 4.6, 0.12, 0xfff0f6, 0, 0.42, 0, {}, 28); k.ball(1.0, TEAL, 0, 1.3, 0, { sy: 0.85 }).cyl(0.5, 0.75, 0.3, TEAL, 0, 2.05, 0).ball(0.2, YEL, 0, 2.35, 0, {}, 8).cyl(0.12, 0.25, 1.1, TEAL, 1.15, 1.6, 0, { rz: -0.7 }, 8).add(new THREE.TorusGeometry(0.45, 0.12, 6, 14), TEAL, -1.1, 1.35, 0); return k; } },
      { n: 4, k: () => new Kit().cyl(1.35, 1.0, 1.1, WHT, 0, 0.75, 0, {}, 18).cyl(1.42, 1.42, 0.12, WHT, 0, 1.3, 0, {}, 18).cyl(1.6, 1.3, 0.12, WHT, 0, 0.2, 0, {}, 18).cyl(1.2, 1.2, 0.05, 0x9a6a42, 0, 1.28, 0, {}, 16).cyl(0.4, 0.4, 0.1, YEL, 0, 1.55, 0, {}, 12).add(new THREE.TorusGeometry(0.4, 0.1, 6, 12), WHT, 1.5, 0.8, 0), tint: [PNK, YEL, 0x8fe0f7, 0xb98ae0] }],
    pose(b, put) { const a = spinAt(b, 0.9); put(0, 0, o => mat(o, 0, 0, 0, 0, a, 0)); for (let i = 0; i < 4; i++) { const t = -a + i / 4 * TAU; put(1, i, o => mat(o, Math.cos(t) * 2.9, 0.42, Math.sin(t) * 2.9, 0, spinAt(b, i & 1 ? 2.6 : -2.2), 0)); } },
    seat(b, i, o) { const c = i % 4, t = -spinAt(b, 0.9) + c / 4 * TAU, s = -spinAt(b, c & 1 ? 2.6 : -2.2) + (i >> 2) / 4 * TAU; return mat(o, Math.cos(t) * 2.9 + Math.cos(s) * 0.75, 0.95, Math.sin(t) * 2.9 + Math.sin(s) * 0.75, 0, -s - Math.PI / 2, 0); },
  },
  swings: {
    still: () => { const k = pad(new Kit(), 3, 3, 0xe2f6d8); k.cyl(2, 2.4, 0.8, TEAL, 0, 0.4, 0, {}, 18).cyl(0.7, 1.1, 11, WHT, 0, 6, 0, {}, 14); for (let i = 0; i < 4; i++) k.cyl(0.9 - i * 0.05, 0.95 - i * 0.05, 0.6, YEL, 0, 2.2 + i * 2.4, 0, {}, 14); return k; },
    parts: [{ k: () => { const k = new Kit(); for (let i = 0; i < 12; i++) k.add(new THREE.CylinderGeometry(0.3, 4.2, 1.8, 1, 1, false, i / 12 * TAU, TAU / 12), i & 1 ? YEL : PNK, 0, 0.9, 0); return k.cyl(4.2, 3.6, 0.6, TEAL, 0, -0.3, 0, {}, 24).ball(0.4, RED, 0, 2, 0, {}, 8); } },
      { n: 16, k: () => new Kit().box(0.7, 0.1, 0.55, WHT, 0, -5, 0).box(0.7, 0.55, 0.1, WHT, 0, -4.7, -0.28).cyl(0.025, 0.025, 5, 0x6b7a8f, 0.3, -2.5, 0, {}, 4).cyl(0.025, 0.025, 5, 0x6b7a8f, -0.3, -2.5, 0, {}, 4), tint: [RED, YEL, TEAL, PNK] }],
    pose(b, put) { const a = spinAt(b, 1.25), v = vel(b, 7); put(0, 0, o => mat(o, 0, 11.4, 0, 0, -a, 0)); for (let i = 0; i < 16; i++) put(1, i, o => this.arm(o, i, a, v)); },
    arm(o, i, a, v) { const t = i / 16 * TAU + a, r = i & 1 ? 3.9 : 2.9; return mat(o, Math.cos(t) * r, 11, Math.sin(t) * r, 0, -t, v * 0.85); },
    seat(b, i, o) { this.arm(o, i, spinAt(b, 1.25), vel(b, 7)); return o.multiply(tmp.makeTranslation(0, -5.35, 0)); },
  },
  ship: {
    still: () => { const k = pad(new Kit(), 4, 2, 0xd9f0ff); for (const z of [-2.3, 2.3]) for (const s of [-1, 1]) k.cyl(0.25, 0.35, 11.4, WHT, s * 2.6, 5.4, z, { rz: s * 0.46 }, 8); return k.cyl(0.35, 0.35, 5.4, YEL, 0, 10.6, 0, { rx: Math.PI / 2 }).box(6, 0.5, 3, TEAL, 0, 0.3, 0); },
    parts: [{ k: () => { const k = new Kit(); for (const z of [-1.5, 1.5]) for (const s of [-1, 1]) k.cyl(0.1, 0.1, 8.6, YEL, s * 1.5, -4.1, z, { rz: s * 0.35 }, 6); const hull = 0xb8643a; k.box(6.4, 1.3, 2.7, hull, 0, -8.7, 0).box(5.4, 0.7, 2.2, 0x8a4a2a, 0, -9.5, 0).box(7, 0.25, 3, YEL, 0, -8, 0); for (const s of [-1, 1]) k.box(2, 1.3, 2.4, hull, s * 3.8, -8.1, 0, { rz: s * 0.5 }).box(1.6, 1.1, 1.8, hull, s * 4.9, -7.2, 0, { rz: s * 0.8 }).ball(0.6, YEL, s * 5.5, -6.2, 0); for (let i = 0; i < 5; i++) k.box(0.2, 0.6, 2.4, CRM, -2.4 + i * 1.2, -7.8, 0); return k; } }],
    ang(b) { const T = b.it.time; if (b.state !== 'run') return 0; const A = Math.min(1, b.t / 9, (T - b.t) / 5); return Math.sin(b.t * 1.75) * 1.12 * ease(clamp(A, 0, 1)); },
    pose(b, put) { put(0, 0, o => mat(o, 0, 10.6, 0, 0, 0, this.ang(b))); },
    seat(b, i, o) { mat(o, 0, 10.6, 0, 0, 0, this.ang(b)); const r = i >> 2, x = -2.7 + r * 1.2 + (r > 2 ? 0.4 : 0); return o.multiply(mat(tmp, x, -8.05, -0.9 + (i % 4) * 0.6, 0, r > 2 ? -Math.PI / 2 : Math.PI / 2, 0)); },
  },
  wheel: {
    still: () => { const k = pad(new Kit(), 5, 2, 0xffecc2); for (const z of [-1.8, 1.8]) for (const s of [-1, 1]) k.cyl(0.25, 0.35, 12.4, WHT, s * 2.6, 5.8, z, { rz: s * 0.42 }, 8); return k.box(7, 0.5, 5, TEAL, 0, 0.3, 0); },
    parts: [{ k: () => { const k = new Kit(), R = 9.6; for (const z of [-0.8, 0.8]) k.add(new THREE.TorusGeometry(R, 0.18, 6, 44), PNK, 0, 0, z).add(new THREE.TorusGeometry(R * 0.55, 0.11, 5, 30), YEL, 0, 0, z); for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; for (const z of [-0.8, 0.8]) k.cyl(0.08, 0.08, R, i & 1 ? BLU : TEAL, Math.cos(t) * R / 2, Math.sin(t) * R / 2, z, { rz: t + Math.PI / 2 }, 5); } return k.cyl(0.6, 0.6, 4, YEL, 0, 0, 0, { rx: Math.PI / 2 }); } },
      { n: 12, k: () => new Kit().cyl(0.95, 0.7, 0.9, WHT, 0, -1.6, 0).cyl(0.05, 0.05, 1.4, WHT, 0.75, -0.6, 0, {}, 5).cyl(0.05, 0.05, 1.4, WHT, -0.75, -0.6, 0, {}, 5).cyl(0.1, 1.15, 0.55, WHT, 0, 0.25, 0), tint: [0xff8a80, 0xffe082, 0x80deea, 0xb39ddb] }],
    pose(b, put) { const a = spinAt(b, 0.165); put(0, 0, o => mat(o, 0, 12.4, 0, 0, 0, a)); for (let i = 0; i < 12; i++) { const t = a + i / 12 * TAU - Math.PI / 2; put(1, i, o => mat(o, Math.cos(t) * 9.6, 12.4 + Math.sin(t) * 9.6, 0)); } },
    seat(b, i, o) { const t = spinAt(b, 0.165) + (i >> 1) / 12 * TAU - Math.PI / 2; return mat(o, Math.cos(t) * 9.6 + (i & 1 ? 0.36 : -0.36), 10.55 + Math.sin(t) * 9.6, 0, 0, 0, 0); },
  },
  drop: {
    still: () => { const k = pad(new Kit(), 2, 2, 0xe6dcff); k.box(2.6, 0.8, 2.6, BLU, 0, 0.45, 0); for (const x of [-0.7, 0.7]) for (const z of [-0.7, 0.7]) k.box(0.22, 26, 0.22, WHT, x, 13, z); for (let y = 2; y < 26; y += 2) k.box(1.5, 0.14, 1.5, y % 4 ? RED : WHT, 0, y, 0); return k.box(2.4, 1, 2.4, RED, 0, 26.2, 0).cyl(0.1, 1.8, 1.6, YEL, 0, 27.4, 0).ball(0.3, RED, 0, 28.4, 0, {}, 8); },
    parts: [{ k: () => { const k = new Kit(); for (const [x, z, w, d] of [[0, 1.35, 3.4, 0.7], [0, -1.35, 3.4, 0.7], [1.35, 0, 0.7, 2], [-1.35, 0, 0.7, 2]]) k.box(w, 0.35, d, YEL, x, 0, z).box(x ? 0.2 : w, 1.2, z ? 0.2 : d, RED, x * 0.78, 0.7, z * 0.78); return k; } }],
    h(b) { if (b.state !== 'run') return 1.6; const u = b.t; return u < 10 ? 1.6 + 22 * ease(u / 10) : u < 12.2 ? 23.6 : Math.max(b.t < 14.6 ? 3.4 : 1.6, 23.6 - 6.5 * (u - 12.2) ** 2, 3.4 - (u - 14.6) * 0.8); },
    pose(b, put) { put(0, 0, o => mat(o, 0, this.h(b), 0)); },
    seat(b, i, o) { const s = i % 4, n = (i >> 2) - 1, a = s * Math.PI / 2; return mat(o, Math.sin(a) * 1.5 + Math.cos(a) * n, this.h(b) + 0.1, Math.cos(a) * 1.5 - Math.sin(a) * n, 0, a, 0); },
  },
  coaster: { // the station. Track and train are drawn in view.js
    still: paint => { const [a, c] = PAINT[paint || 0], k = new Kit(); k.box(23.8, 0.12, 7.8, 0xcdb58c, 0, 0.04, 0).box(24, 0.75, 3, 0xe9d3ae, 0, 0.37, 1.6).box(24, 0.75, 0.9, 0xe9d3ae, 0, 0.37, -3.4); for (const x of [-11, -3.7, 3.7, 11]) for (const z of [2.6, -3.5]) k.cyl(0.14, 0.14, 4.4, WHT, x, 2.9, z, {}, 7); return k.box(24.4, 0.3, 4, a, 0, 5.5, 1.3, { rx: 0.24 }).box(24.4, 0.3, 4, a, 0, 5.5, -2.4, { rx: -0.24 }).box(24.4, 0.4, 0.5, c, 0, 6.05, -0.55).box(6, 1.1, 0.25, c, 0, 5, 3.35).box(5.5, 0.7, 0.3, CRM, 0, 5, 3.35); },
  },
};
const tmp = new THREE.Matrix4();
export const CAR = (paint, first) => { const [a, c] = PAINT[paint], k = new Kit().box(1.5, 0.45, 2.1, a, 0, 0.42, 0).box(1.5, 0.75, 0.2, a, 0, 0.85, 0.95).box(1.3, 0.2, 0.7, 0x39334d, 0, 0.7, 0.42); for (const x of [-0.7, 0.7]) k.box(0.12, 0.32, 1.9, c, x, 0.75, 0); if (first) k.ball(0.72, a, 0, 0.55, -1.05, { sy: 0.65, sz: 0.9 }).ball(0.13, 0xfff7c8, 0.35, 0.6, -1.6).ball(0.13, 0xfff7c8, -0.35, 0.6, -1.6); return k; };

const cache = {};
export function geo(key, make) { return cache[key] || (cache[key] = make().geometry()); }
// The whole thing at rest as one shape, for menu pictures and placement previews.
export function whole(type) {
  return cache['w' + type] || (cache['w' + type] = (() => {
    if (PROPS[type]) return PROPS[type]().geometry(); if (!RIDES[type]) return new Kit().box(4, 0.2, 4, 0xd9a86c, 0, 0.1, 0).box(3.5, 0.24, 3.5, 0xf6dfb4, 0, 0.11, 0).geometry();
    const r = RIDES[type], k = r.still(0), b = { state: 'load', it: ITEMS[type], t: 0 }; if (r.parts) { const gs = r.parts.map(p => p.k()); r.pose(b, (p, i, f) => { const m = f(new THREE.Matrix4()); for (const [g, c] of gs[p].parts) { const t = r.parts[p].tint; k.add(g, t ? c.clone().multiply(new THREE.Color(t[i % t.length])) : c, 0, 0, 0, { matrix: m }); } }); } return k.geometry();
  })());
}

// ---------- The two builders ----------
export const LOOKS = {
  shirt: [0x3f8cff, 0xff6fae, 0xff5a4e, 0x3fae5a, 0x9b6bd6, 0xffa53d, 0x2f3550, 0xffffff], hatcol: [0xffc23d, 0x8fe06a, 0xff5a4e, 0x3fb7c9, 0xff7eb0, 0x5a55e0, 0xffffff, 0x2f3550],
  skin: [0xffdcc0, 0xf3c19a, 0xd99a6c, 0xa86c45, 0x74482e], hair: [0x5a3a26, 0x8a4a2a, 0xe0b04a, 0x1f1c24, 0xb8502c, 0xcfcfd6, 0xff7eb0],
  style: ['Short', 'Pigtails', 'Long', 'Curly', 'Bun'], hat: ['Builder', 'None', 'Top hat', 'Bunny ears', 'Crown', 'Party hat', 'Flower'],
};
export const LOOK_NAMES = { shirt: 'Shirt', hatcol: 'Hat color', skin: 'Skin', hair: 'Hair color', style: 'Hair', hat: 'Hat' };
export const DEFAULT_LOOK = [{ shirt: 0, hatcol: 0, skin: 1, hair: 0, style: 0, hat: 0 }, { shirt: 1, hatcol: 1, skin: 1, hair: 1, style: 1, hat: 0 }];
export class Builder {
  constructor(scene, n) { this.n = n; this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g); this.walk = 0; this.dress(DEFAULT_LOOK[n]); }
  dress(look) {
    this.look = { ...look }; for (const m of [...this.g.children]) { m.geometry.dispose(); this.g.remove(m); }
    const L = k => LOOKS[k][look[k]], shirt = L('shirt'), hat = L('hatcol'), skin = L('skin'), hair = L('hair'), st = LOOKS.style[look.style], ht = LOOKS.hat[look.hat];
    const k = new Kit().add(new THREE.CapsuleGeometry(0.4, 0.5, 5, 14), shirt, 0, 1.05, 0).cyl(0.42, 0.42, 0.14, 0x4a3a2a, 0, 0.78, 0, {}, 14).ball(0.46, skin, 0, 2.02, 0, {}, 16).add(new THREE.SphereGeometry(0.49, 16, 8, 0, TAU, 0, 1.75), hair, 0, 2.03, -0.05, { rx: -0.45 });
    for (const x of [-1, 1]) k.ball(0.065, 0x2a2230, 0.16 * x, 2.02, 0.43, {}, 7).ball(0.07, 0xff9a9a, 0.29 * x, 1.9, 0.36, {}, 7);
    if (st === 'Pigtails') k.ball(0.2, hair, 0.46, 1.85, -0.1, {}, 9).ball(0.2, hair, -0.46, 1.85, -0.1, {}, 9); if (st === 'Long') k.add(new THREE.CapsuleGeometry(0.38, 0.55, 4, 10), hair, 0, 1.6, -0.22, { sz: 0.5 }); if (st === 'Bun') k.ball(0.24, hair, 0, 2.45, -0.38, {}, 9); if (st === 'Curly') for (let i = 0; i < 9; i++) { const t = i / 9 * TAU; k.ball(0.2, hair, Math.cos(t) * 0.4, 2.2 + Math.sin(t) * 0.12, -0.12 + Math.sin(t) * 0.32, {}, 7); }
    if (ht === 'Builder') k.add(new THREE.SphereGeometry(0.52, 16, 7, 0, TAU, 0, 1.5), hat, 0, 2.16, 0).cyl(0.62, 0.62, 0.06, hat, 0, 2.2, 0.16, {}, 18).box(0.12, 0.08, 0.7, WHT, 0, 2.67, 0);
    if (ht === 'Top hat') k.cyl(0.62, 0.62, 0.06, hat, 0, 2.38, 0, {}, 18).cyl(0.4, 0.36, 0.6, hat, 0, 2.68, 0, {}, 16).cyl(0.38, 0.375, 0.12, WHT, 0, 2.46, 0, {}, 16);
    if (ht === 'Bunny ears') for (const x of [-1, 1]) k.add(new THREE.CapsuleGeometry(0.1, 0.5, 4, 8), hat, 0.2 * x, 2.8, 0, { rz: -0.18 * x }).add(new THREE.CapsuleGeometry(0.05, 0.36, 3, 6), PNK, 0.2 * x, 2.8, 0.07, { rz: -0.18 * x });
    if (ht === 'Crown') { k.cyl(0.4, 0.38, 0.22, YEL, 0, 2.5, 0, {}, 14); for (let i = 0; i < 6; i++) k.cyl(0, 0.12, 0.26, YEL, Math.cos(i * 1.047) * 0.33, 2.7, Math.sin(i * 1.047) * 0.33, {}, 5).ball(0.05, hat, Math.cos(i * 1.047) * 0.39, 2.5, Math.sin(i * 1.047) * 0.39, {}, 5); }
    if (ht === 'Party hat') k.cyl(0.02, 0.34, 0.8, hat, 0, 2.8, 0, {}, 12).ball(0.1, WHT, 0, 3.22, 0, {}, 7).cyl(0.21, 0.24, 0.1, WHT, 0, 2.72, 0, {}, 12); if (ht === 'Flower') { for (let i = 0; i < 6; i++) k.ball(0.12, hat, 0.34 + Math.cos(i * 1.047) * 0.15, 2.38 + Math.sin(i * 1.047) * 0.15, 0.26, {}, 6); k.ball(0.09, YEL, 0.34, 2.38, 0.33, {}, 6); }
    this.g.add(k.mesh()); const limb = (q, x, y) => { const m = q.mesh(); m.position.set(x, y, 0); this.g.add(m); return m; };
    const arm = () => new Kit().add(new THREE.CapsuleGeometry(0.13, 0.42, 4, 9), shirt, 0, -0.25, 0).ball(0.15, skin, 0, -0.56, 0, {}, 9), leg = () => new Kit().add(new THREE.CapsuleGeometry(0.16, 0.34, 4, 9), 0x3d4a7a, 0, -0.22, 0).ball(0.18, 0x5a3a26, 0, -0.52, 0.06, { sz: 1.3, sy: 0.7 }, 9);
    this.aL = limb(arm(), 0.5, 1.42); this.aR = limb(arm(), -0.5, 1.42); this.lL = limb(leg(), 0.18, 0.65); this.lR = limb(leg(), -0.18, 0.65);
  }
  pose(p, dt) { // walking, working or standing
    const v = Math.hypot(p.vx, p.vz), m = Math.min(1, v / 5); this.walk += v * dt * 1.35; const w = Math.sin(this.walk) * m * 0.9;
    this.lL.rotation.x = w; this.lR.rotation.x = -w; this.aL.rotation.set(-w, 0, 0.18); this.aR.rotation.set(p.work ? -1.7 + Math.sin(performance.now() / 60) * 0.5 : w, 0, -0.18);
    this.g.position.set(p.x, p.y + 0.06 + Math.abs(Math.cos(this.walk)) * 0.08 * m, p.z); this.g.rotation.set(0, p.yaw, 0);
  }
  sit(m, up) { m.decompose(this.g.position, this.g.quaternion, this.g.scale); this.g.scale.setScalar(0.92); this.lL.rotation.x = this.lR.rotation.x = -1.4; this.aL.rotation.set(-1.1 - up * 1.8, 0, 0.15); this.aR.rotation.set(-1.1 - up * 1.8, 0, -0.15); }
  stand() { this.g.scale.setScalar(1); }
}
