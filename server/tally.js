// The daily totals: how many, never who. No address, no id and no time is kept, only a number for each thing on each day.
const FLAG = /^flag-[a-z]{2}$/, KNOWN = new Set(['open', 'invite', 'dare-won', ...['fight', 'friend', 'custom', 'tour', 'dare'].flatMap(k => ['start-' + k, 'end-' + k]), ...Array.from({ length: 8 }, (_, i) => ['reach-' + i, 'win-' + i]).flat()]);
export const HOMES = ['brawler-murex.vercel.app']; // the website may send its totals here too
/* What a phone sent, as [name, how many]. Anything unknown or silly is dropped, so nobody can fill the list or make up big numbers. */
export function read(text) { if (typeof text !== 'string' || text.length > 1500) return []; const m = new Map(); for (const l of text.split('\n').slice(0, 40)) { const [k, n] = l.split(' '); if ((KNOWN.has(k) || FLAG.test(k)) && /^\d{1,2}$/.test(n) && +n > 0) m.set(k, Math.min(20, +n)); } return [...m]; }
export const day = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
/* Whoever opens the page must know the key. Compared by fingerprint, so the answer's speed gives nothing away. */
export async function allowed(sent, key) { if (!key || key.length < 12 || !sent) return false; const h = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), [a, b] = await Promise.all([h(sent), h(key)]); let d = 0; a.forEach((x, i) => { d |= x ^ b[i]; }); return !d; }
/* A phone on which the game broke says what it was doing: plain letters and numbers only, so nothing in it can do harm where it is read. Kept a week, 200 at most, without an address. */
export const words = t => typeof t === 'string' ? t.replace(/[^\w .,:|@+-]/g, '').slice(0, 1400).trim() : '';
/* sql is Cloudflare's storage for one Durable Object: exec(words, ...values) gives rows. */
export class Totals {
  constructor(sql) { this.sql = sql; sql.exec('CREATE TABLE IF NOT EXISTS totals (day TEXT, name TEXT, n INTEGER, PRIMARY KEY (day, name)) WITHOUT ROWID'); sql.exec('CREATE TABLE IF NOT EXISTS faults (at INTEGER, what TEXT)'); }
  broke(what, at = Date.now()) { if (!what) return; this.sql.exec('INSERT INTO faults VALUES (?, ?)', at, what); this.sql.exec('DELETE FROM faults WHERE at < ? OR rowid <= (SELECT MAX(rowid) FROM faults) - 200', at - 7 * 864e5); }
  faults() { return [...this.sql.exec('SELECT at, what FROM faults ORDER BY at DESC LIMIT 60')].map(r => new Date(r.at).toISOString().slice(0, 16) + ' ' + r.what).join('\n'); }
  add(list, d = day()) { for (const [k, n] of list) this.sql.exec('INSERT INTO totals VALUES (?, ?, ?) ON CONFLICT (day, name) DO UPDATE SET n = n + excluded.n', d, k, n); }
  all(days = 90) { return [...this.sql.exec('SELECT day, name, n FROM totals WHERE day > ? ORDER BY day', day(Date.now() - days * 864e5))]; }
}
