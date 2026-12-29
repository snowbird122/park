// Xbox controllers and the keyboard, turned into one simple shape per player.
const keys = {}, taps = {};
export const KEYMAP = [
  { l: 'KeyA', r: 'KeyD', u: 'KeyW', d: 'KeyS', A: 'Space', X: 'KeyE', B: 'ShiftLeft', Y: 'KeyQ', LB: 'KeyZ', RB: 'KeyC', near: 'KeyR', far: 'KeyF' },
  { l: 'ArrowLeft', r: 'ArrowRight', u: 'ArrowUp', d: 'ArrowDown', A: 'KeyK', X: 'KeyL', B: 'KeyJ', Y: 'KeyO', LB: 'KeyU', RB: 'KeyP', near: 'Equal', far: 'Minus' },
];
const BTN = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT'], prev = {};
addEventListener('keydown', e => { if (window.__locked) return; if (!e.repeat) taps[e.code] = true; keys[e.code] = true; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); });
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
try { navigator.gamepadInputEmulation = 'gamepad'; } catch (e) { }

// Every device, each with x, y, held buttons, hit (just pressed) and nav (menu steps with repeat).
export function devices(dt) {
  const out = [], on = c => !!(keys[c] || taps[c]);
  KEYMAP.forEach((m, i) => { const d = { id: 'k' + i, x: on(m.r) - on(m.l), y: on(m.d) - on(m.u), z: on(m.far) - on(m.near) }; for (const b of BTN) d[b] = !!m[b] && on(m[b]); out.push(d); });
  for (const k in taps) delete taps[k];
  let pads = []; try { pads = navigator.getGamepads() || []; } catch (e) { }
  for (const p of pads) {
    if (!p || !p.connected) continue; const b = i => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.5));
    let x = p.axes[0] || 0, y = p.axes[1] || 0; const l = Math.hypot(x, y); if (l < 0.25) x = y = 0; else { const s = Math.min(1, (l - 0.25) / 0.7) / l; x *= s; y *= s; }
    if (b(12) || b(13) || b(14) || b(15)) { x = b(15) - b(14); y = b(13) - b(12); }
    const r = p.axes[3] || 0, z = Math.abs(r) < 0.35 || Math.abs(p.axes[2] || 0) > Math.abs(r) ? 0 : (r - Math.sign(r) * 0.35) / 0.65; // right stick: down zooms out, up zooms in
    out.push({ id: 'p' + p.index, pad: p, x, y, z, A: b(0), B: b(1), X: b(2), Y: b(3), LB: b(4), RB: b(5), LT: b(6), RT: b(7) });
  }
  for (const d of out) {
    const q = prev[d.id] || (prev[d.id] = { nx: 0, ny: 0, t: 0 }), m = Math.hypot(d.x, d.y); if (m > 1) { d.x /= m; d.y /= m; }
    d.hit = {}; for (const b of BTN) { d.hit[b] = d[b] && !q[b]; q[b] = d[b]; }
    const h = Math.abs(d.x) > Math.abs(d.y), nx = h && Math.abs(d.x) > 0.55 ? Math.sign(d.x) : 0, ny = !h && Math.abs(d.y) > 0.55 ? Math.sign(d.y) : 0; d.nav = { x: 0, y: 0 };
    if (nx !== q.nx || ny !== q.ny) { q.nx = nx; q.ny = ny; q.t = 0.38; q.n = 0; d.nav = { x: nx, y: ny }; } else if (nx || ny) { q.t -= dt; if (q.t <= 0) { q.n++; q.t = q.n > 8 ? 0.05 : 0.12; d.nav = { x: nx, y: ny }; } }
  }
  return out;
}
export const idle = () => ({ x: 0, y: 0, z: 0, hit: {}, nav: { x: 0, y: 0 } });
export function buzz(d, ms = 200, s = 0.6) { try { const v = d && d.pad && d.pad.vibrationActuator; if (v) v.playEffect('dual-rumble', { duration: ms, strongMagnitude: s, weakMagnitude: s }).catch(() => { }); } catch (e) { } }
