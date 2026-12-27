// Small helpers for building toy-like models out of simple coloured shapes.
import * as THREE from '../lib/three.module.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

// Collects shapes, then merges them into one geometry (one draw call).
export class Kit {
  constructor() { this.parts = []; }
  add(geo, color, x = 0, y = 0, z = 0, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (o.matrix) g.applyMatrix4(o.matrix);
    else {
      _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0));
      const s = o.s || 1;
      g.applyMatrix4(_m.compose(_p.set(x, y, z), _q, _s.set(o.sx || s, o.sy || s, o.sz || s)));
    }
    this.parts.push([g, _c.set(color).clone()]);
    return this;
  }
  box(w, h, d, color, x, y, z, o) { return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, o); }
  cyl(r1, r2, h, color, x, y, z, o, seg = 14) { return this.add(new THREE.CylinderGeometry(r1, r2, h, seg), color, x, y, z, o); }
  ball(r, color, x, y, z, o, seg = 14) { return this.add(new THREE.SphereGeometry(r, seg, Math.max(6, seg * 0.7 | 0)), color, x, y, z, o); }
  geometry() {
    let n = 0;
    for (const [g] of this.parts) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    let i = 0;
    for (const [g, c] of this.parts) {
      pos.set(g.attributes.position.array, i * 3);
      nor.set(g.attributes.normal.array, i * 3);
      for (let k = 0; k < g.attributes.position.count; k++) { col[(i + k) * 3] = c.r; col[(i + k) * 3 + 1] = c.g; col[(i + k) * 3 + 2] = c.b; }
      i += g.attributes.position.count;
      g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return out;
  }
  mesh(o = {}) {
    const m = new THREE.Mesh(this.geometry(), o.material || toy);
    m.castShadow = o.cast !== false; m.receiveShadow = o.receive !== false;
    return m;
  }
}

export const toy = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 });

// Repeatable random numbers, so the park looks the same every time.
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
