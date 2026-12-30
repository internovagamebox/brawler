// Gives every painted fighter two lighter shapes: mf for a few steps away, lf for the far side of the arena and for its shadow. The same points, fewer triangles. Needs meshoptimizer (not part of the game).
//   node tools/lighter.mjs <path to meshoptimizer/index.js> [share kept, .4] [only this file]
import { readFileSync, writeFileSync, readdirSync } from 'fs'; import { pathToFileURL } from 'url';
const [,, lib, share = '.4', only] = process.argv, { MeshoptSimplifier: M } = await import(pathToFileURL(lib).href); await M.ready; const dir = new URL('../site/parts/', import.meta.url);
const num = (T, s) => { const b = Buffer.from(s, 'base64'); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
for (const f of readdirSync(dir).filter(f => only ? f === only + '.js' : f.startsWith('hero-'))) {
  const at = new URL(f, dir), src = readFileSync(at, 'utf8'), m = (await import(at.href)).default, k = Object.keys(m)[0], d = m[k]; if (!d?.skin || d.mid) { console.log(f, 'left as it is'); continue; }
  const p = Float32Array.from(num(Int16Array, d.p), q => q / 12000), n = num(Int8Array, d.n), uv = num(Uint16Array, d.uv16), ix = Uint32Array.from(num(Uint16Array, d.f)), V = p.length / 3, a = new Float32Array(V * 5);
  for (let i = 0; i < V; i++) { for (let j = 0; j < 3; j++) a[i * 5 + j] = n[i * 3 + j] / 127; a[i * 5 + 3] = uv[i * 2] / 65535; a[i * 5 + 4] = uv[i * 2 + 1] / 65535; }
  const less = (keep, stray) => { const [out, err] = M.simplifyWithAttributes(ix, p, 3, a, 5, stray > .05 ? [.05, .05, .05, .2, .2] : [.25, .25, .25, .6, .6], null, Math.floor(ix.length / 3 * keep) * 3, stray, []); return { out, err, t: Buffer.from(Uint16Array.from(out).buffer).toString('base64') }; };
  const mid = less(+share, .03), tiny = less(.1, .12), clean = src.replace(/,?"?mf"?:"[^"]*"/, '').replace(/,?"?lf"?:"[^"]*"/, ''), i = clean.search(/"?\bf"?:\s*"/); if (i < 0) throw f;
  const q = clean[i] === '"' ? '"' : ''; writeFileSync(at, clean.slice(0, i) + `${q}mf${q}:"${mid.t}",${q}lf${q}:"${tiny.t}",` + clean.slice(i)); console.log(f, ix.length / 3, '→', mid.out.length / 3, tiny.out.length / 3, 'triangles, strays', mid.err.toFixed(4), tiny.err.toFixed(4));
}
