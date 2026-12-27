// Saving on this Xbox profile, and copying a park to another profile with a short code.
// The code copy is compressed, locked (AES-GCM) with a key made from the code, and left on a public
// relay (ntfy.sh, messages expire after 12 hours). Only someone with the code can find or open it.
export const store = {
  get(k) { try { return localStorage.getItem('park-' + k); } catch (e) { return null; } },
  set(k, v) { try { if (v === null) localStorage.removeItem('park-' + k); else localStorage.setItem('park-' + k, v); return true; } catch (e) { return false; } },
  json(k) { try { return JSON.parse(this.get(k)); } catch (e) { return null; } },
};
export function savePark(p) { // drops old go-back points if storage is nearly full
  const o = p.save(); if (store.set('save', JSON.stringify(o))) return true; o.snaps = o.snaps.slice(-1); if (store.set('save', JSON.stringify(o))) return true; o.snaps = []; return store.set('save', JSON.stringify(o));
}
const URL = 'https://ntfy.sh/', ABC = 'BCDFGHJKLMNPQRSTVWXZ', CHUNK = 3000; export const CODE_ABC = ABC, CODE_LEN = 8;
const codeNew = () => { const r = new Uint8Array(CODE_LEN); crypto.getRandomValues(r); return [...r].map(b => ABC[b % ABC.length]).join(''); };
const sha = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const topicOf = async code => 'parkmove_' + Array.from((await sha('park-topic:' + code)).slice(0, 12), b => b.toString(16).padStart(2, '0')).join('');
const keyOf = async code => crypto.subtle.importKey('raw', await sha('park-key:' + code), 'AES-GCM', false, ['encrypt', 'decrypt']);
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unB64 = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
const pipe = async (u, S) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(S)).arrayBuffer());
export async function pack(raw, code) {
  let body = new TextEncoder().encode(raw), flag = 0; if (typeof CompressionStream === 'function') try { body = await pipe(body, new CompressionStream('deflate-raw')); flag = 1; } catch (e) { body = new TextEncoder().encode(raw); }
  const plain = new Uint8Array(body.length + 1); plain[0] = flag; plain.set(body, 1); const iv = crypto.getRandomValues(new Uint8Array(12)), enc = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyOf(code), plain)), out = new Uint8Array(12 + enc.length); out.set(iv); out.set(enc, 12); return b64(out);
}
export async function unpack(s, code) { const all = unB64(s), plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, await keyOf(code), all.slice(12))); let body = plain.slice(1); if (plain[0] === 1) body = await pipe(body, new DecompressionStream('deflate-raw')); return new TextDecoder().decode(body); }
async function call(url, opt) { const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 20000); try { const r = await fetch(url, { signal: ac.signal, ...opt }); if (!r.ok) throw new Error('relay ' + r.status); return await r.text(); } finally { clearTimeout(tm); } }
// Sends a park, returns its code.
export async function sendPark(raw) { const code = codeNew(), topic = await topicOf(code), data = await pack(raw, code), sid = codeNew().slice(0, 6), n = Math.ceil(data.length / CHUNK); for (let i = 0; i < n; i++) await call(URL + topic, { method: 'POST', body: `${sid}|${i}|${n}|${data.slice(i * CHUNK, (i + 1) * CHUNK)}` }); return code; }
// Returns the park text, or null when nothing is found for that code.
export async function bringPark(code) { for (let i = 0; i < 3; i++) { if (i) await new Promise(r => setTimeout(r, 1500)); const raw = await once(code); if (raw) return raw; } return null; }
async function once(code) {
  const txt = await call(URL + await topicOf(code) + '/json?poll=1&since=all'), sets = {};
  for (const line of txt.split('\n')) { let m; try { m = JSON.parse(line); } catch (e) { continue; } if (!m || m.event !== 'message' || typeof m.message !== 'string') continue; const p = m.message.split('|'); if (p.length !== 4) continue; const s = sets[p[0]] = sets[p[0]] || { n: +p[2], parts: {}, time: 0 }; s.parts[+p[1]] = p[3]; s.time = Math.max(s.time, m.time || 0); }
  for (const s of Object.values(sets).filter(s => s.n > 0 && Object.keys(s.parts).length === s.n).sort((a, b) => b.time - a.time)) try { const raw = await unpack(Array.from({ length: s.n }, (_, i) => s.parts[i]).join(''), code); JSON.parse(raw); return raw; } catch (e) { }
  return null;
}
