// All sound is made here from simple tones and noise. No sound files.
let ac = null, out = null, noiseBuf = null, musicBus = null, on = true, music = true, beds = {}, next = 0, bar = 0;
export const sound = {
  get on() { return on; }, get music() { return music; },
  set(o, m) { on = o; music = m; if (out) out.gain.setTargetAtTime(on ? 0.8 : 0, ac.currentTime, 0.05); if (musicBus) musicBus.gain.setTargetAtTime(music ? 0.16 : 0, ac.currentTime, 0.2); },
  wake() { // browsers only allow sound after a button press
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)(); const c = ac.createDynamicsCompressor(); c.connect(ac.destination); out = ac.createGain(); out.gain.value = on ? 0.8 : 0; out.connect(c); musicBus = ac.createGain(); musicBus.gain.value = music ? 0.16 : 0; musicBus.connect(out);
        noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        bed('rain', 'highpass', 2600, 0.4); bed('crowd', 'bandpass', 520, 0.8); bed('wind', 'bandpass', 700, 0.6); bed('rumble', 'lowpass', 160, 0.5);
      }
      if (ac.state === 'suspended') ac.resume().catch(() => { });
    } catch (e) { ac = null; }
  },
  bed(name, v, f) { const b = beds[name]; if (!b) return; b.g.gain.setTargetAtTime(v, ac.currentTime, 0.12); if (f) b.f.frequency.setTargetAtTime(f, ac.currentTime, 0.12); },
  tick() { // music, a little ahead of time
    if (!ac || ac.state !== 'running') return; if (next < ac.currentTime - 0.5) next = ac.currentTime + 0.1; while (next < ac.currentTime + 0.4) { song(next, bar++); next += BEAT; }
  },
  play(name, p = 1) { if (!ac || !on || ac.state !== 'running') return; const f = FX[name]; if (f) f(ac.currentTime, p); },
};
function bed(name, type, freq, q) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; s.connect(f).connect(g).connect(out); s.start(); beds[name] = { g, f }; }
function tone(t, f, d, v = 0.2, type = 'triangle', to = 0, bus = out) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(bus); o.start(t); o.stop(t + d + 0.03); }
function hiss(t, f, d, v = 0.2, to = 0, q = 1, type = 'bandpass') { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + d + 0.03); }
const N = n => 440 * Math.pow(2, (n - 69) / 12);
const FX = {
  move: t => tone(t, 620, 0.05, 0.06, 'sine'), ok: t => { tone(t, 660, 0.09, 0.14); tone(t + 0.06, 990, 0.12, 0.12); }, back: t => tone(t, 520, 0.12, 0.12, 'triangle', 330), no: t => { tone(t, 190, 0.14, 0.16, 'square'); tone(t + 0.12, 150, 0.2, 0.14, 'square'); },
  path: t => { hiss(t, 900, 0.07, 0.25); tone(t, 180, 0.08, 0.16, 'sine', 110); }, plant: t => { tone(t, 420, 0.12, 0.14, 'sine', 840); hiss(t, 2200, 0.1, 0.1); }, build: t => { for (let i = 0; i < 3; i++) { hiss(t + i * 0.09, 1500, 0.06, 0.32, 0, 2); tone(t + i * 0.09, 210 + i * 50, 0.08, 0.2, 'square'); } tone(t + 0.3, 784, 0.3, 0.16); },
  sell: t => { hiss(t, 1600, 0.25, 0.22, 300); tone(t + 0.12, 1320, 0.2, 0.1); }, coin: t => { tone(t, 1320, 0.07, 0.035); tone(t + 0.05, 1760, 0.14, 0.035); }, hop: t => tone(t, 300, 0.16, 0.12, 'sine', 620), track: (t, p) => tone(t, 240 + p * 12, 0.05, 0.07, 'square'), sweep: t => hiss(t, 1800, 0.16, 0.25, 700), water: t => hiss(t, 900, 0.14, 0.12, 1500), gust: t => hiss(t, 500, 0.4, 0.3, 1600), photo: t => { hiss(t, 3000, 0.04, 0.35, 0, 5); hiss(t + 0.09, 2200, 0.06, 0.3, 0, 5); },
  launch: t => { hiss(t, 700, 0.6, 0.16, 2600, 2); tone(t, 420, 0.65, 0.05, 'sine', 1500); }, burst: t => { hiss(t, 220, 0.7, 0.55, 60, 0.7, 'lowpass'); tone(t, 95, 0.4, 0.3, 'sine', 38); for (let i = 0; i < 9; i++) hiss(t + 0.25 + Math.random() * 0.9, 3000 + Math.random() * 3000, 0.04, 0.07, 0, 3); }, heart: t => { hiss(t, 240, 0.9, 0.6, 50, 0.7, 'lowpass'); tone(t, 80, 0.5, 0.34, 'sine', 34); [72, 76, 79, 84].forEach((n, i) => tone(t + i * 0.08, N(n), 0.5, 0.12)); },
  goal: t => [60, 64, 67, 72, 76].forEach((n, i) => tone(t + i * 0.09, N(n + 12), 0.35, 0.16)), good: t => [67, 72].forEach((n, i) => tone(t + i * 0.1, N(n + 12), 0.3, 0.13)), bad: t => { tone(t, 330, 0.22, 0.15, 'sawtooth', 240); tone(t + 0.2, 247, 0.35, 0.15, 'sawtooth', 170); }, alarm: t => { for (let i = 0; i < 4; i++) tone(t + i * 0.22, i % 2 ? 440 : 587, 0.2, 0.16, 'square'); }, closed: t => [67, 63, 60, 55].forEach((n, i) => tone(t + i * 0.32, N(n), 0.6, 0.18)),
  join: t => [72, 76, 79].forEach((n, i) => tone(t + i * 0.07, N(n), 0.25, 0.15)), fix: t => { hiss(t, 2600, 0.04, 0.3, 0, 5); tone(t, 900, 0.05, 0.08, 'square'); }, click: t => { hiss(t, 1400, 0.03, 0.22, 0, 4); tone(t, 140, 0.04, 0.12, 'square'); },
  whee: t => { for (let i = 0; i < 5; i++) { const f = 620 + Math.random() * 500, s = t + Math.random() * 0.25, d = 0.7 + Math.random() * 0.7; tone(s, f, d, 0.035, 'sawtooth', f * 1.5); } hiss(t, 1300, 1.2, 0.07, 1900, 2); }, train: t => { tone(t, 880, 0.35, 0.08); tone(t + 0.16, 1108, 0.5, 0.08); },
};
// A bouncy fairground waltz: bass, two chords, and a tune made of short phrases.
const BEAT = 0.34, CH = [[48, 52, 55], [48, 52, 55], [53, 57, 60], [48, 52, 55], [57, 60, 64], [50, 53, 57], [55, 59, 62], [48, 52, 55]];
const TUNE = [[76, 0, 79], [84, 83, 79], [81, 0, 77], [79, 0, 0], [76, 77, 79], [81, 79, 77], [74, 76, 71], [72, 0, 0], [79, 0, 76], [72, 74, 76], [77, 0, 81], [79, 76, 0], [84, 0, 81], [77, 76, 74], [79, 77, 74], [72, 0, 0]];
function song(t, i) { if (!music) return; const m = (i / 3 | 0), b = i % 3, c = CH[m % 8], rest = (m >> 4) % 3 === 2; if (!b) tone(t, N(c[0]), 0.4, 0.5, 'triangle', 0, musicBus); else for (const n of c) tone(t, N(n + 12), 0.16, 0.16, 'triangle', 0, musicBus); const n = TUNE[m % 16][b]; if (n && !rest) { tone(t, N(n), 0.42, 0.34, 'sine', 0, musicBus); tone(t, N(n + 12), 0.2, 0.08, 'sine', 0, musicBus); } }
