// Coaster track maths: drawing it step by step, finding the way home, speed, banking and scores.
// A track point is {x,y,z, w: heading, p: pitch, k: current turn}. Heading 0 looks along +z.
export const LOW = 1.6, HIGH = 42, G = 9, MIN_V = 5, STATION_LEN = 24;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;
export const wrap = a => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
const RATE = 0.075, TURN = 1 / 9.5;

// One metre of track, steered by the stick. sx: right is +. sy: up is +.
export function extend(h, sx, sy) {
  const k = h.k + clamp(sx * TURN - h.k, -0.022, 0.022), w = wrap(h.w - k);
  const R = 1 / RATE + 1.5, down = Math.acos(clamp(1 - Math.max(0, h.y - LOW - 0.05) / R, 0.42, 1)), rise = Math.acos(clamp(1 - Math.max(0, HIGH - h.y) / R, 0.42, 1));
  const p = h.p + clamp(clamp(sy * 1.1, -down, rise) - h.p, -RATE, RATE), mp = (p + h.p) / 2, mw = w + k / 2;
  return { x: h.x + Math.sin(mw) * Math.cos(mp), y: clamp(h.y + Math.sin(mp), LOW, HIGH), z: h.z + Math.cos(mw) * Math.cos(mp), w, p, k };
}
// A vertical loop that steps sideways so it misses itself.
export function loop(h) {
  const out = []; let { x, y, z } = h, a = 0; const w = h.w, dx = Math.sin(w), dz = Math.cos(w), rx = -dz, rz = dx, ds = 0.8;
  while (a < TAU) {
    const r = 11 - 5 * (1 - Math.cos(a)) / 2; let na = a + ds / r; if (na > TAU - 0.03) na = TAU;
    const m = (a + na) / 2, side = 3.4 * (na - a) / TAU * (1 - Math.cos(m));
    x += dx * Math.cos(m) * ds + rx * side; z += dz * Math.cos(m) * ds + rz * side; y = Math.max(LOW, y + Math.sin(m) * ds); a = na;
    out.push({ x, y, z, w, p: a === TAU ? 0 : wrap(a), k: 0, loop: true });
  }
  return out;
}
export const LOOP_SPEED = 18.5; // needed at the bottom

// Track drawn outwards from the station's back end runs the other way round.
export const flip = q => ({ ...q, w: wrap(q.w + Math.PI), p: wrap(-q.p), k: -q.k });

// ---------- Shortest curves between two headings ----------
function words(d, a, b) {
  const sa = Math.sin(a), sb = Math.sin(b), ca = Math.cos(a), cb = Math.cos(b), c = Math.cos(a - b), m = v => ((v % TAU) + TAU) % TAU, out = [];
  let t, p2, p;
  p2 = 2 + d * d - 2 * c + 2 * d * (sa - sb); if (p2 >= 0) { t = Math.atan2(cb - ca, d + sa - sb); out.push(['L', m(t - a), 'S', Math.sqrt(p2), 'L', m(b - t)]); }
  p2 = 2 + d * d - 2 * c + 2 * d * (sb - sa); if (p2 >= 0) { t = Math.atan2(ca - cb, d - sa + sb); out.push(['R', m(a - t), 'S', Math.sqrt(p2), 'R', m(t - b)]); }
  p2 = -2 + d * d + 2 * c + 2 * d * (sa + sb); if (p2 >= 0) { p = Math.sqrt(p2); t = Math.atan2(-ca - cb, d + sa + sb) - Math.atan2(-2, p); out.push(['L', m(t - a), 'S', p, 'R', m(t - b)]); }
  p2 = -2 + d * d + 2 * c - 2 * d * (sa + sb); if (p2 >= 0) { p = Math.sqrt(p2); t = Math.atan2(ca + cb, d - sa - sb) - Math.atan2(2, p); out.push(['R', m(a - t), 'S', p, 'L', m(b - t)]); }
  return out;
}
// All simple routes from a to b on the flat, as lists of [turn, length].
function routes(a, b, R) {
  const dX = (b.z - a.z) / R, dY = (b.x - a.x) / R, D = Math.hypot(dX, dY), th = Math.atan2(dY, dX);
  return words(D, a.w - th, b.w - th).map(q => { const s = []; for (let i = 0; i < 6; i += 2) s.push([q[i] === 'L' ? 1 / R : q[i] === 'R' ? -1 / R : 0, q[i + 1] * R]); return s; });
}
function trace(a, segs) {
  const out = []; let x = a.x, z = a.z, w = a.w, total = 0;
  for (const [k, L] of segs) {
    const n = Math.max(1, Math.round(L)), d = L / n; if (L < 0.01) continue;
    for (let i = 0; i < n; i++) { const m = w + k * d / 2; x += Math.sin(m) * d; z += Math.cos(m) * d; w += k * d; total += d; out.push({ x, y: 0, z, w: wrap(w), p: 0, k: -k, s: total }); }
  }
  return [out, total];
}
// Joins a to b with smooth track. ok(points) says whether a route is clear. Returns points between them, or null.
export function connect(a, b, ok, rand = Math.random, detours = false) {
  const lead = []; let h = a;
  for (let i = 0; i < 26 && Math.abs(h.p) > 0.55; i++) { h = extend(h, 0, 0); lead.push(h); }
  if (lead.length && !ok(lead)) return null;
  const s0 = Math.tan(clamp(h.p, -0.6, 0.6)), s1 = Math.tan(clamp(b.p, -0.8, 0.8)), dy = b.y - h.y, cands = [];
  const add = segs => { const L = segs.reduce((q, s) => q + s[1], 0); if (L > 4 && L < 420) cands.push([L + Math.max(0, Math.abs(dy) * 1.9 - L) * 6, segs]); };
  for (const R of [9.5, 11, 14, 19]) for (const s of routes(h, b, R)) { add(s); for (const turns of [1, 2, 3]) { add([[s[0][0], s[0][1] + TAU * R * turns], s[1], s[2]]); add([s[0], s[1], [s[2][0], s[2][1] + TAU * R * turns]]); } }
  const via = n => { for (let i = 0; i < n; i++) { const t = rand(), m = { x: h.x + (b.x - h.x) * t + (rand() - 0.5) * 90, z: h.z + (b.z - h.z) * t + (rand() - 0.5) * 90, w: rand() * TAU }, A = routes(h, m, 12), B = routes(m, b, 12), cost = r => r.reduce((q, s) => q + s[1], 0), best = l => l.sort((p, q) => cost(p) - cost(q))[0]; if (A.length && B.length) add([...best(A), ...best(B)]); } };
  {
    if (detours) { cands.length = 0; via(240); }
    cands.sort((p, q) => p[0] - q[0]);
    for (const [, segs] of cands) for (const hump of [0, 6, 11]) { // a hump hops over paths and stalls
      const [pts, L] = trace(h, segs); let good = true; if (hump && L < hump * 5) break;
      for (const q of pts) { // height: a smooth curve that leaves and arrives at the right slope
        const t = q.s / L, t2 = t * t, t3 = t2 * t;
        q.y = (2 * t3 - 3 * t2 + 1) * h.y + (t3 - 2 * t2 + t) * L * s0 + (-2 * t3 + 3 * t2) * b.y + (t3 - t2) * L * s1 + hump * 16 * t2 * (1 - t) ** 2;
        const sl = ((6 * t2 - 6 * t) * h.y + (3 * t2 - 4 * t + 1) * L * s0 + (-6 * t2 + 6 * t) * b.y + (3 * t2 - 2 * t) * L * s1 + hump * 32 * t * (1 - t) * (1 - 2 * t)) / L;
        q.p = Math.atan(sl); if (sl > 1.25 || sl < -1.45 || q.y < LOW - 0.35 || q.y > HIGH) { good = false; break; }
        q.y = Math.max(LOW, q.y);
      }
      if (good) { pts.pop(); if (ok(pts)) return lead.concat(pts); }
    }
  }
  return null;
}

// Speed at every point of an open or closed run. Where the train would run out of puff, a chain pulls it.
export function speeds(pts, v0 = MIN_V) {
  const n = pts.length, v = new Float32Array(n), chain = new Uint8Array(n); let e = v0 * v0 / 2 + G * (pts[0] ? pts[0].y : 0);
  for (let i = 0; i < n; i++) {
    if (i) { const a = pts[i - 1], b = pts[i], ds = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); e -= (0.0021 * v[i - 1] ** 2 + 0.12) * ds; }
    const q = 2 * (e - G * pts[i].y), lim = pts[i].loop ? 16 : MIN_V * MIN_V;
    if (q < lim) { chain[i] = pts[i].loop ? 0 : 1; v[i] = Math.sqrt(lim); e = lim / 2 + G * pts[i].y; } else v[i] = Math.sqrt(q);
  }
  return { v, chain };
}

// A finished (or partly built) track with smooth frames, ready to draw and ride.
export class Track {
  constructor(raw, closed) {
    this.closed = closed; const src = closed ? raw.concat([raw[0]]) : raw, cum = [0];
    for (let i = 1; i < src.length; i++) cum.push(cum[i - 1] + Math.hypot(src[i].x - src[i - 1].x, src[i].y - src[i - 1].y, src[i].z - src[i - 1].z));
    const L = this.length = cum[cum.length - 1] || 1, n = this.n = Math.max(2, Math.round(L)), step = this.step = L / n, P = this.P = [], cnt = closed ? n : n + 1;
    for (let i = 0, j = 0; i < cnt; i++) {
      const s = Math.min(L, i * step); while (j < src.length - 2 && cum[j + 1] < s) j++;
      const a = src[j], b = src[Math.min(j + 1, src.length - 1)], d = cum[Math.min(j + 1, src.length - 1)] - cum[j] || 1, t = clamp((s - cum[j]) / d, 0, 1);
      P.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, w: a.w + wrap(b.w - a.w) * t, p: a.p + wrap(b.p - a.p) * t, loop: a.loop && b.loop });
    }
    this.count = cnt; const { v, chain } = speeds(P); this.v = v; this.chain = chain;
    if (closed) for (let i = 0; i < cnt; i++) { const left = L - i * step; if (left < 26) v[i] = Math.min(v[i], 4 + left * 0.45); if (i * step < STATION_LEN) { v[i] = 2.5 + i * step * 0.12; chain[i] = 0; } }
    // Banking: lean into turns by how hard the train is pushed, then smooth it out.
    const raw_ = new Float32Array(cnt), roll = this.roll = new Float32Array(cnt), at = i => closed ? (i + cnt) % cnt : clamp(i, 0, cnt - 1); this.lat = new Float32Array(cnt);
    for (let i = 0; i < cnt; i++) { const a = P[at(i - 2)], b = P[at(i + 2)], k = P[i].loop ? 0 : -wrap(b.w - a.w) / (4 * step); this.lat[i] = k * v[i] * v[i]; raw_[i] = clamp(Math.atan(this.lat[i] / 9) * 0.92, -1.15, 1.15); }
    for (let i = 0; i < cnt; i++) { let s = 0; for (let k = -7; k <= 7; k++) s += raw_[at(i + k)]; roll[i] = s / 15; }
    if (closed) for (let i = 0; i < cnt; i++) { const d = i * step, near = d < STATION_LEN ? 0 : Math.min(d - STATION_LEN, L - d) / 9; if (near < 1) roll[i] *= Math.max(0, near); }
  }
  // Position and directions at distance s. out: {pos,tan,up,right} with x,y,z.
  frame(s, out) {
    const { P, count, step, length } = this; if (this.closed) s = ((s % length) + length) % length; else s = clamp(s, 0, length);
    const f = s / step, i = Math.min(count - 1, Math.floor(f)), j = this.closed ? (i + 1) % count : Math.min(count - 1, i + 1), t = f - Math.floor(f), a = P[i], b = P[j];
    const w = a.w + wrap(b.w - a.w) * t, p = a.p + wrap(b.p - a.p) * t, r = this.roll[i] + (this.roll[j] - this.roll[i]) * t;
    const sw = Math.sin(w), cw = Math.cos(w), sp = Math.sin(p), cp = Math.cos(p), tx = sw * cp, ty = sp, tz = cw * cp, ux = -sp * sw, uy = cp, uz = -sp * cw, cr = Math.cos(r), sr = Math.sin(r);
    // Smooth position using the slopes at both ends, so one-metre steps don't show.
    const ta = step, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = 3 * t2 - 2 * t3, h3 = t3 - t2, da = Math.cos(a.p), db = Math.cos(b.p);
    out.pos.x = h0 * a.x + h2 * b.x + ta * (h1 * Math.sin(a.w) * da + h3 * Math.sin(b.w) * db); out.pos.y = h0 * a.y + h2 * b.y + ta * (h1 * Math.sin(a.p) + h3 * Math.sin(b.p)); out.pos.z = h0 * a.z + h2 * b.z + ta * (h1 * Math.cos(a.w) * da + h3 * Math.cos(b.w) * db);
    out.tan.x = tx; out.tan.y = ty; out.tan.z = tz;
    out.up.x = ux * cr - cw * sr; out.up.y = uy * cr; out.up.z = uz * cr + sw * sr;
    out.right.x = -cw * cr - ux * sr; out.right.y = -uy * sr; out.right.z = sw * cr - uz * sr;
    return out;
  }
  speed(s) { const n = this.count; return this.v[((Math.floor(s / this.step) % n) + n) % n]; }
  score() {
    const { P, v, count, step } = this; let top = 0, drops = 0, big = 0, from = P[0].y, air = 0, lat = 0, loops = 0, lap = 0, turn = 0, chain = 0;
    for (let i = 0; i < count; i++) {
      const a = P[i], b = P[(i + 1) % count]; top = Math.max(top, v[i]); lap += step / v[i]; chain += this.chain[i];
      if (b.y >= a.y || i === count - 1) { const d = from - Math.min(a.y, b.y); if (d > 3.5) { drops++; big = Math.max(big, d); } from = b.y; }
      if (!a.loop && i * step > STATION_LEN) { const g = 9 * Math.cos(a.p) + v[i] * v[i] * wrap(b.p - a.p) / step; if (g < 2.5) air += step / v[i]; lat = Math.max(lat, Math.min(20, Math.abs(this.lat[i]))); turn += Math.abs(wrap(b.w - a.w)); }
      if (a.loop && !P[(i + count - 1) % count].loop) loops++;
    }
    const c = v => Math.round(clamp(v, 0.5, 10) * 10) / 10;
    return { top, drops, big, air, loops, lap, fun: c(1.4 + Math.min(big, 34) * 0.085 + Math.min(drops, 7) * 0.33 + top * 0.055 + Math.min(air, 6) * 0.2 + Math.min(loops, 3) * 0.75 + Math.min(this.length, 700) / 420), thrill: c(top * 0.17 + Math.min(big, 40) * 0.06 + loops * 0.8 + lat * 0.06 + air * 0.12), sick: c(turn * 0.09 + loops * 0.7 + lat * 0.05) };
  }
}
