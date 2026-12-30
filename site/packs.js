// Fetches each part of the game when it is needed. A pack is one part: a hero, a hairstyle, an outfit, a page of flags, an arena. No other file fetches game parts by itself.
// need() fetches now and says how far it has got. soon() fetches quietly, one at a time, only while nothing is needed now.
import { step } from './recorder.js';
const FILES = {}; // tools/build.mjs fills this in: the name each file has on the website, or its contents in the one-file version
const INLINE = {}; // the one-file version already holds every part
export const url = f => new URL(FILES[f] || f, import.meta.url).href;
const list = {}, got = {}, coming = {};
/* load(again) fetches the pack. `again` counts the tries, because some browsers remember a failed script and need a new address. kb is its rough size, for the progress bar. */
export const pack = (name, kb, load, heavy = false) => { list[name] = { kb, load, heavy }; }; // heavy: takes a moment to unpack
export const part = (f, again = 0) => (INLINE[f] ? INLINE[f]() : import(url(f) + (again ? '?again=' + again : ''))).then(m => m.default);
export const image = f => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error('No picture: ' + f)); i.src = url(f); });
const flat = names => [...new Set(names.flat(9).filter(Boolean))];
export const have = (...names) => flat(names).every(n => got[n]);
export const missing = (...names) => flat(names).filter(n => !got[n]);
const wait = ms => new Promise(ok => setTimeout(ok, ms)), tries = {};
function one(n) {
  if (got[n]) return Promise.resolve(); if (!list[n]) return Promise.reject(Error('No pack: ' + n));
  return coming[n] ||= (async () => { for (let k = 0; ; k++) try { step('get ' + n); await list[n].load(tries[n] || 0); got[n] = true; step('got ' + n); return; } catch (e) { tries[n] = (tries[n] || 0) + 1; if (k) throw e; await wait(700); } })().finally(() => { delete coming[n]; });
}
let busy = 0;
/* Something on screen is still on its way, like a sky. Nothing is fetched ahead of it. */
export const first = p => { busy++; p.finally(() => { busy--; }); return p; };
/* All of these, together. tell(0 to 1) hears as each arrives, by size. Rejects if one can't be fetched after two tries; ask again to try again. */
export async function need(names, tell) {
  const L = missing(names), all = L.reduce((s, n) => s + (list[n]?.kb || 1), 0); let done = 0; if (!L.length) return; busy++;
  try { await Promise.all(L.map(n => one(n).then(() => { done += list[n].kb; tell?.(done / all); }))); } finally { busy--; }
}
/* Fetching ahead. Nothing is fetched ahead when the phone is set to save data, or on a very slow line. */
let queue = [], running = false, quiet = false;
export const saving = () => { const c = navigator.connection; return !!(c && (c.saveData || /2g/.test(c.effectiveType || ''))); };
export const hush = v => { quiet = v; }; // while a fight is on, nothing heavy is loaded ahead, so the picture never stutters
export async function soon(...names) {
  if (saving()) return; queue.push(...missing(names).filter(n => !queue.includes(n))); if (running) return; running = true;
  while (queue.length) { const at = busy ? -1 : queue.findIndex(n => !(quiet && list[n]?.heavy)); if (at < 0) { await wait(400); continue; } const [n] = queue.splice(at, 1); await one(n).catch(() => {}); await wait(120); }
  running = false;
}
