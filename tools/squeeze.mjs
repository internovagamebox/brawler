// Packs a model's number lists tightly for the one-file version, and gives back exactly the same numbers. Neighbouring points are close together, so the steps between them are kept instead, low bytes apart from high ones.
import zlib from 'zlib';
const HOW = { p: [2, 3, 1], f: [2, 3, 1], n: [1, 3, 1], sa: [2, 1, 0], uv: [1, 1, 0], bi: [1, 1, 0], bw: [1, 1, 0] }; // bytes to a number, numbers to a point, steps or not
function tuck(b, [w, s, d]) {
  if (b.length % w) w = 1; const n = b.length / w, o = Buffer.alloc(b.length), M = w === 1 ? 255 : 65535, at = i => w === 1 ? b[i] : b.readUInt16LE(i * 2);
  for (let i = 0; i < n; i++) { let v = at(i); if (d) { if (i >= s) v = v - at(i - s) & M; v = v * 2 <= M ? v * 2 : (M + 1 - v) * 2 - 1; } o[i] = v & 255; if (w === 2) o[n + i] = v >> 8; } return [o, [b.length, w, s, d]]; }
export function squeeze(data) {
  const bits = [], walk = o => Object.fromEntries(Object.entries(o).map(([k, v]) => { if (HOW[k] && typeof v === 'string') { const [b, h] = tuck(Buffer.from(v, 'base64'), HOW[k]); bits.push(b); return [k, { $: h }]; } return [k, v && typeof v === 'object' && !Array.isArray(v) ? walk(v) : v]; }));
  const j = Buffer.from(JSON.stringify(walk(data))), len = Buffer.alloc(4); len.writeUInt32LE(j.length); return zlib.deflateRawSync(Buffer.concat([len, j, ...bits]), { level: 9 });
}
/* Goes into the page as it is, so it stands on its own. z: what squeeze made, already inflated. */
export function loosen(z) {
  const T = { p: Int16Array, n: Int8Array, f: Uint16Array }; let at = 4 + new DataView(z.buffer, z.byteOffset).getUint32(0, true);
  const back = ([len, w, s, d], K) => { const n = len / w, M = w === 1 ? 255 : 65535, o = w === 1 ? new Uint8Array(n) : new Uint16Array(n); for (let i = 0; i < n; i++) { let v = z[at + i] | (w === 2 ? z[at + n + i] << 8 : 0); if (d) { v = v & 1 ? M + 1 - (v + 1 >> 1) : v >> 1; if (i >= s) v = v + o[i - s] & M; } o[i] = v; } at += len; return new (T[K] || Uint8Array)(o.buffer); };
  const walk = o => { for (const k in o) { const v = o[k]; if (v?.$) o[k] = back(v.$, k); else if (v && typeof v === 'object' && !Array.isArray(v)) walk(v); } return o; };
  return walk(JSON.parse(new TextDecoder().decode(z.subarray(4, at))));
}
/* Every number the same as before, or the build stops. */
export function check(data, z) { const same = (a, b) => { for (const k in a) if (b[k]?.buffer) { if (!Buffer.from(b[k].buffer).equals(Buffer.from(a[k], 'base64'))) throw Error('packing changed ' + k); } else if (a[k] && typeof a[k] === 'object') same(a[k], b[k]); else if (a[k] !== b[k]) throw Error('packing changed ' + k); }; same(data, loosen(new Uint8Array(zlib.inflateRawSync(z)))); return z; }
