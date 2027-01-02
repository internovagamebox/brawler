// Paying for the two passes and coins with real money, through Stripe [owner, Dec 30, 2026]. The card is typed on Stripe's own page. We never see it.
// What somebody bought is written here, in their account, and only after Stripe itself says it was paid. A phone's word is never enough.
// No refunds from the game [owner, Dec 30, 2026]. If the money goes back anyway (from Stripe's own site, or by a bank), the pass switches off.
// Switched on by one setting: STRIPE_KEY (secret). A key that starts with sk_test_ means pretend money; what was bought in a test never counts once the real shop opens. TEST_CODES (secret, optional): free unlocks for testers.
import { BASE, PACKS, champIn, packIn, priceIn, sold, upIn } from '../site/prices.js';
export const SHOP = { reuse: 30e5, tries: 10, late: 300 };
const enc = new TextEncoder(), hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''), hash = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s))), CS = /^cs_[A-Za-z0-9_]{10,120}$/, PI = /^pi_[A-Za-z0-9_]{6,80}$/;
const same = async (a, b) => await hash(String(a)) === await hash(String(b)); // compares fingerprints, so the time it takes tells nothing
const KEY = /^[sr]k_(test|live)_./; export const shopOn = env => KEY.test(env.STRIPE_KEY || ''), modeOf = env => KEY.exec(env.STRIPE_KEY || '')?.[1] || 'test';
/* Stripe takes its questions as a form: { a: { b: 1 } } is a[b]=1. */
const form = (o, at = '', out = new URLSearchParams()) => { for (const [k, v] of Object.entries(o)) { const n = at ? `${at}[${k}]` : k; if (v && typeof v === 'object') form(v, n, out); else out.append(n, v); } return out; };
async function stripe(env, method, path, body) {
  const r = await fetch((env.STRIPE_AT || 'https://api.stripe.com') + '/v1' + path, { method, headers: { Authorization: 'Bearer ' + env.STRIPE_KEY, 'Stripe-Version': '2026-12-16.endive', ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) }, ...(body ? { body: form(body).toString() } : {}) }), j = await r.json().catch(() => ({}));
  if (!r.ok) throw Error('stripe ' + r.status + ' ' + String(j.error?.code || j.error?.type || '').slice(0, 60)); return j;
}

/* What an account has bought. Kept beside the save (account.js), in the same small storage. how: stripe or code (the World Tour Pass), champ (the Champion Pass), up (from the first to the second) · coins-600 · and open, open-champ, open-up, open-600 while only the payment page was opened. off: given back. */
const PASS = ['stripe', 'code', 'champ', 'up'], OPEN = { '': 'open', champ: 'open-champ', up: 'open-up' };
export class Bought {
  constructor(sql) { this.sql = sql; }
  get here() { return [...this.sql.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'bought'")].length > 0; }
  make() { this.sql.exec('CREATE TABLE IF NOT EXISTS bought (id TEXT PRIMARY KEY, how TEXT, mode TEXT, at INTEGER, off INTEGER)'); }
  rows(mode) { return this.here ? [...this.sql.exec('SELECT id, how, at, off FROM bought WHERE mode = ? ORDER BY at', mode)] : []; }
  /* The phone hears only this. */
  pass(mode) { const l = this.rows(mode).filter(r => !r.off && PASS.includes(r.how)).map(r => r.how), has = h => l.includes(h); return !l.length ? { on: 0 } : { on: 1, how: l.every(h => h === 'code') ? 'code' : 'stripe', ...(has('champ') || has('up') && (has('stripe') || has('code')) ? { top: 1 } : {}) }; } // the step up counts for the first pass if that one was given back: they did pay
  /* How many coins they have paid for, in all. What they spent is in their own list. */
  coins(mode) { return this.rows(mode).reduce((t, r) => t + (!r.off && +/^coins-(\d{1,5})$/.exec(r.how)?.[1] || 0), 0); }
  open(id, mode, how = 'open', now = Date.now()) { this.make(); this.sql.exec('INSERT INTO bought VALUES (?, ?, ?, ?, 0) ON CONFLICT (id) DO NOTHING', id, how, mode, now); }
  waiting(mode, how = 'open', now = Date.now()) { return this.rows(mode).filter(r => r.how === how && now - r.at < SHOP.reuse).pop()?.id || ''; }
  /* The same payment told twice counts once, and an old message can't bring back what was refunded. */
  grant(id, how, mode, now = Date.now()) { this.make(); this.sql.exec("INSERT INTO bought VALUES (?, ?, ?, ?, 0) ON CONFLICT (id) DO UPDATE SET how = excluded.how, at = excluded.at WHERE bought.how LIKE 'open%'", id, how, mode, now); }
  off(id, off) { if (this.here) this.sql.exec('UPDATE bought SET off = ? WHERE id = ?', off ? 1 : 0, id); }
  /* A wrong code is counted, so nobody can guess for ever. */
  tried(mode) { this.make(); const id = 'tries-' + mode, n = [...this.sql.exec('SELECT at FROM bought WHERE id = ?', id)][0]?.at || 0; if (n >= SHOP.tries) return false; this.sql.exec("INSERT INTO bought VALUES (?, 'open', 'none', ?, 1) ON CONFLICT (id) DO UPDATE SET at = excluded.at", id, n + 1); return true; }
}

/* Tells Stripe where to send its messages, the first time it is needed, and keeps the secret that proves they are Stripe's. */
const NEWS = ['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'charge.refunded', 'refund.failed', 'charge.dispute.funds_withdrawn', 'charge.dispute.funds_reinstated'];
export class Till {
  constructor(sql, env) { Object.assign(this, { sql, env, busy: null, bad: 0 }); }
  get() { this.sql.exec('CREATE TABLE IF NOT EXISTS till (id INTEGER PRIMARY KEY, data TEXT)'); const r = [...this.sql.exec('SELECT data FROM till WHERE id = 1')][0]; return r ? JSON.parse(r.data) : {}; }
  ready(at) { const d = this.get(); if (d.secret) return Promise.resolve(d); if (Date.now() - this.bad < 60000) return Promise.resolve(null); return this.busy ||= this.build(at).catch(e => { this.bad = Date.now(); console.log('shop', e.message); return null; }).finally(() => { this.busy = null; }); }
  async build(at) {
    const url = at + '/buy/hook'; for (const h of (await stripe(this.env, 'GET', '/webhook_endpoints?limit=100')).data) if (h.url === url) await stripe(this.env, 'DELETE', '/webhook_endpoints/' + h.id); // Stripe tells the secret only once
    const d = { secret: (await stripe(this.env, 'POST', '/webhook_endpoints', { url, enabled_events: NEWS, api_version: '2026-12-16.endive', description: 'Brawler shop' })).secret }; this.sql.exec('INSERT INTO till VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET data = excluded.data', JSON.stringify(d)); return d;
  }
}

/* A payment belongs to an account when we opened it for that account. */
const who = s => s?.metadata?.app === BASE && /^[0-9a-f]{40}$/.test(s.client_reference_id || '') ? s.client_reference_id : '', settled = s => s.payment_status === 'paid', kind = s => /^\d{1,5}$/.test(s.metadata?.coins || '') ? 'coins-' + s.metadata.coins : s.metadata?.tier === 'champ' || s.metadata?.tier === 'up' ? s.metadata.tier : 'stripe';
/* open(name): that player's account. till: the shop's own storage. */
export async function buy(req, env, open, till) {
  const u = new URL(req.url), what = u.pathname.match(/^\/buy\/(shop|start|check|code|hook)$/)?.[1]; if (!what) return new Response('Not found', { status: 404 }); const say = (o, status = 200) => Response.json(o, { status, headers: { 'Cache-Control': 'no-store' } }), mode = modeOf(env);
  if (what === 'shop') { const on = shopOn(env); return say(on ? { on: 1, test: mode === 'test' ? 1 : 0, codes: env.TEST_CODES ? 1 : 0, country: String(req.cf?.country || env.COUNTRY || '').toLowerCase() } : { on: 0 }); }
  if (!shopOn(env) || req.method !== 'POST' || +(req.headers.get('Content-Length') || 0) > 2e5) return say({}, 404);
  if (what === 'hook') {
    const text = await req.text(), d = await till.ready(u.origin); if (!d) return say({}, 503); const s = (req.headers.get('Stripe-Signature') || '').split(',').map(p => p.trim().split('=')), t = s.find(p => p[0] === 't')?.[1]; if (!t || !(Math.abs(Date.now() / 1000 - t) <= SHOP.late)) return say({}, 403);
    const k = await crypto.subtle.importKey('raw', enc.encode(d.secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), h = hex(await crypto.subtle.sign('HMAC', k, enc.encode(t + '.' + text))); let ours = false; for (const [n, v] of s) if (n === 'v1' && await same(h, v)) ours = true; if (!ours) return say({}, 403);
    let e; try { e = JSON.parse(text); } catch { return say({}, 400); } const x = e.data?.object || {}, w = who(x);
    if (/^checkout\.session\.(completed|async_payment_succeeded)$/.test(e.type) && w && settled(x) && CS.test(x.id)) await open(w).buys('grant', x.id, kind(x), mode);
    const off = e.type === 'charge.refunded' && x.refunded === true || e.type === 'charge.dispute.funds_withdrawn', back = e.type === 'refund.failed' || e.type === 'charge.dispute.funds_reinstated';
    if ((off || back) && PI.test(x.payment_intent || '')) for (const c of (await stripe(env, 'GET', '/checkout/sessions?limit=5&payment_intent=' + x.payment_intent)).data) if (who(c)) await open(who(c)).buys('off', c.id, off);
    return say({ ok: 1 });
  }
  if ((URL.canParse(req.headers.get('Origin') || '') ? new URL(req.headers.get('Origin')).host : '') !== u.host) return say({}, 403); let m; try { m = JSON.parse(await req.text()); } catch { return say({}, 400); }
  const [name, key] = String(m?.k || '').split('.'); if (!/^[0-9a-f]{40}$/.test(name) || !/^[0-9a-f]{48}$/.test(key || '')) return say({}, 403); const K = open(name); if (!await K.known(await hash(key), Date.now())) return say({}, 403); const pass = () => K.buys('pass', mode), all = async () => ({ pass: await pass(), coins: await K.buys('coins', mode) });
  if (what === 'code') { if (!env.TEST_CODES) return say({}, 404); if (!await K.buys('tried', mode)) return say({ why: 'many' }); const c = String(m.c || '').trim().toUpperCase().slice(0, 60); let yes = false; for (const t of env.TEST_CODES.split(',')) if (t.trim().length >= 6 && await same(t.trim().toUpperCase(), c)) yes = true; if (!yes) return say({ why: 'no' }); await K.buys('grant', 'code-' + (await hash(c)).slice(0, 16), 'code', mode); return say({ pass: await pass() }); }
  try {
    const d = await till.ready(u.origin); if (!d) return say({ why: 'later' });
    /* Asks Stripe itself about one payment, so nobody waits for a message to arrive. */
    const look = async id => { const c = await stripe(env, 'GET', '/checkout/sessions/' + id); if (who(c) === name && settled(c)) await K.buys('grant', id, kind(c), mode); return c; };
    if (what === 'check') { const c = CS.test(m.t || '') && await look(m.t); return say({ ...await all(), ...(c && who(c) === name && settled(c) ? { paid: 1 } : {}) }); }
    const pack = m.coins === undefined ? 0 : PACKS.some(p => p[0] === m.coins) ? m.coins : -1; if (pack < 0) return say({}, 400);
    if (m.tier !== undefined && (m.tier !== 'champ' || pack)) return say({}, 400); const has = pack ? {} : await pass(); if (!pack && (m.tier ? has.top : has.on)) return say({ pass: has }); const tier = !m.tier ? '' : has.on ? 'up' : 'champ'; const at = String(req.cf?.country || env.COUNTRY || '').toLowerCase(), price = pack ? packIn(pack, at) : tier === 'up' ? upIn(at) : tier ? champIn(at) : priceIn(at), how = pack ? 'open-' + pack : OPEN[tier]; if (!sold(at)) return say({ why: 'where' }); const old = await K.buys('waiting', mode, how);
    /* Only one payment page at a time can be paid, so nobody pays twice. */
    if (!pack) for (const h of Object.values(OPEN)) if (h !== how) { const id = await K.buys('waiting', mode, h); if (!id) continue; const c = await look(id); if (settled(c)) return say({ pass: await pass() }); if (c.status === 'open') await stripe(env, 'POST', '/checkout/sessions/' + id + '/expire', {}); } // nor for both passes
    if (old) { const c = await look(old); if (settled(c) && !pack) return say({ pass: await pass() }); if (c.status === 'open') { if (c.amount_total === price && c.url) return say({ t: old, to: c.url }); await stripe(env, 'POST', '/checkout/sessions/' + old + '/expire', {}); } }
    const c = await stripe(env, 'POST', '/checkout/sessions', { mode: 'payment', client_reference_id: name, metadata: { app: BASE, ...(pack ? { coins: String(pack) } : tier ? { tier } : {}) }, expires_at: Math.floor(Date.now() / 1000) + SHOP.reuse / 1000, line_items: [{ quantity: 1, price_data: { currency: 'usd', unit_amount: price, product_data: pack ? { name: pack.toLocaleString('en') + ' coins', description: 'Coins for the Brawler shop. Paid once. No refunds.' } : tier ? { name: tier === 'up' ? 'Champion Pass (upgrade)' : 'Champion Pass', description: 'Everything in the World Tour Pass, with Rook, Juno, Night Blade, five outfits and the Gold cape. Paid once. No refunds.' } : { name: 'World Tour Pass', description: 'World Tour stops 2 to 8, your own rooms, the flag cape, and Rook or Juno. Paid once. No refunds.' } } }], payment_intent_data: { description: pack ? `Brawler ${pack} coins` : tier ? 'Brawler Champion Pass' : 'Brawler World Tour Pass', metadata: { app: BASE } }, success_url: u.origin + '/#paid', cancel_url: u.origin + '/#unpaid' }); await K.buys('open', c.id, mode, how); return say({ t: c.id, to: c.url });
  } catch (e) { console.log('buy', what, e.message); return say({ why: 'later' }); }
}
