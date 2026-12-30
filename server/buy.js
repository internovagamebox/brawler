// Paying for All-access with real money. Paddle is the seller: it shows the payment page, takes the card, adds tax and sends the receipt. We never see a card, a name or an email.
// What somebody bought is written here, in their account, and only after Paddle itself says it was paid. A phone's word is never enough.
// Switched on by two settings: PADDLE_KEY (secret) and PADDLE_TOKEN. A token that starts with test_ means pretend money; what was bought in a test never counts once the real shop opens. TEST_CODES (secret, optional): free unlocks for testers.
import { BASE, PRICE, ELSE, sold } from '../site/prices.js';
export const SHOP = { refund: 7 * 864e5, reuse: 36e5, tries: 10, late: 300 };
const enc = new TextEncoder(), hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''), hash = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s))), TXN = /^txn_[a-z0-9]{10,60}$/;
const same = async (a, b) => await hash(String(a)) === await hash(String(b)); // compares fingerprints, so the time it takes tells nothing
export const shopOn = env => !!(env.PADDLE_KEY && env.PADDLE_TOKEN), modeOf = env => String(env.PADDLE_TOKEN || '').startsWith('live_') ? 'live' : 'test';
async function paddle(env, method, path, body) {
  const r = await fetch((env.PADDLE_AT || (modeOf(env) === 'live' ? 'https://api.paddle.com' : 'https://sandbox-api.paddle.com')) + path, { method, headers: { Authorization: 'Bearer ' + env.PADDLE_KEY, 'Content-Type': 'application/json', 'Paddle-Version': '1' }, ...(body ? { body: JSON.stringify(body) } : {}) }), j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = Error('paddle ' + r.status + ' ' + String(j.error?.code || '').slice(0, 60)); e.code = j.error?.code; throw e; } return j.data;
}

/* What an account has bought. Kept beside the save (account.js), in the same small storage. how: open (a payment page was opened), paddle, code. off: given back. */
export class Bought {
  constructor(sql) { this.sql = sql; }
  get here() { return [...this.sql.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'bought'")].length > 0; }
  make() { this.sql.exec('CREATE TABLE IF NOT EXISTS bought (id TEXT PRIMARY KEY, how TEXT, mode TEXT, at INTEGER, off INTEGER)'); }
  rows(mode) { return this.here ? [...this.sql.exec('SELECT id, how, at, off FROM bought WHERE mode = ? ORDER BY at', mode)] : []; }
  /* The phone hears only this. until: the last moment for a refund. */
  pass(mode, now = Date.now()) { const l = this.rows(mode).filter(r => !r.off && r.how !== 'open'), p = l.find(r => r.how === 'paddle') || l[0]; return p ? { on: 1, how: p.how, ...(p.how === 'paddle' && now - p.at < SHOP.refund ? { until: p.at + SHOP.refund } : {}) } : { on: 0 }; }
  open(id, mode, now = Date.now()) { this.make(); this.sql.exec('INSERT INTO bought VALUES (?, ?, ?, ?, 0) ON CONFLICT (id) DO NOTHING', id, 'open', mode, now); }
  waiting(mode, now = Date.now()) { return this.rows(mode).filter(r => r.how === 'open' && now - r.at < SHOP.reuse).pop()?.id || ''; }
  /* The same payment told twice counts once, and an old message can't bring back what was refunded. */
  grant(id, how, mode, now = Date.now()) { this.make(); this.sql.exec("INSERT INTO bought VALUES (?, ?, ?, ?, 0) ON CONFLICT (id) DO UPDATE SET how = excluded.how, at = excluded.at WHERE bought.how = 'open'", id, how, mode, now); }
  off(id, off) { if (this.here) this.sql.exec('UPDATE bought SET off = ? WHERE id = ?', off ? 1 : 0, id); }
  paid(mode, now = Date.now()) { return this.rows(mode).find(r => r.how === 'paddle' && !r.off && now - r.at < SHOP.refund)?.id || ''; }
  /* A wrong code is counted, so nobody can guess for ever. */
  tried(mode) { this.make(); const id = 'tries-' + mode, n = [...this.sql.exec('SELECT at FROM bought WHERE id = ?', id)][0]?.at || 0; if (n >= SHOP.tries) return false; this.sql.exec("INSERT INTO bought VALUES (?, 'open', 'none', ?, 1) ON CONFLICT (id) DO UPDATE SET at = excluded.at", id, n + 1); return true; }
}

/* The shop sets itself up in Paddle the first time it is needed: the product, one price for each group of countries, and the address Paddle sends its messages to. When prices.js changes, Paddle's price changes with it. */
export class Till {
  constructor(sql, env) { Object.assign(this, { sql, env, busy: null, bad: 0 }); }
  get() { this.sql.exec('CREATE TABLE IF NOT EXISTS till (id INTEGER PRIMARY KEY, data TEXT)'); const r = [...this.sql.exec('SELECT data FROM till WHERE id = 1')][0]; return r ? JSON.parse(r.data) : {}; }
  set(d) { this.sql.exec('INSERT INTO till VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET data = excluded.data', JSON.stringify(d)); return d; }
  ready(at) { if (Date.now() - this.bad < 60000) return Promise.resolve(null); return this.busy ||= this.build(at).catch(e => { this.bad = Date.now(); console.log('shop', e.message); return null; }).finally(() => { this.busy = null; }); }
  async build(at) {
    const d = this.get(), usd = n => ({ amount: String(n), currency_code: 'USD' }), price = { name: 'All-access', description: 'Brawler All-access, paid once', unit_price: usd(ELSE), tax_mode: 'location', quantity: { minimum: 1, maximum: 1 }, unit_price_overrides: Object.entries(PRICE).map(([p, l]) => ({ country_codes: l.split(' ').filter(sold).map(c => c.toUpperCase()), unit_price: usd(p) })) }, sig = await hash(JSON.stringify(price)); if (d.sig === sig && d.secret) return d;
    const go = (m, p, b) => paddle(this.env, m, p, b), ours = l => l.find(x => x.custom_data?.app === BASE);
    d.product ||= (ours(await go('GET', '/products?status=active&per_page=200')) || await go('POST', '/products', { name: 'All-access', description: 'World Tour stops 2 to 8, your own rooms and the flag cape. Paid once.', tax_category: 'standard', custom_data: { app: BASE } })).id; this.set(d);
    d.price ||= ours(await go('GET', '/prices?status=active&per_page=200&product_id=' + d.product))?.id; if (d.price) await go('PATCH', '/prices/' + d.price, price); else d.price = (await go('POST', '/prices', { ...price, product_id: d.product, custom_data: { app: BASE } })).id; this.set(d);
    if (!d.secret) { const to = at + '/buy/hook', h = (await go('GET', '/notification-settings')).find(x => x.destination === to) || await go('POST', '/notification-settings', { description: 'Brawler All-access', destination: to, type: 'url', subscribed_events: ['transaction.paid', 'transaction.completed', 'adjustment.created', 'adjustment.updated'] }); d.secret = h.endpoint_secret_key; }
    d.sig = sig; return this.set(d);
  }
}

/* A payment belongs to an account when we opened it for that account and it is for our product. */
const who = (t, d) => t?.items?.length && t.items.every(i => i.price?.product_id === d.product) && /^[0-9a-f]{40}$/.test(t.custom_data?.who || '') ? t.custom_data.who : '', settled = t => ['paid', 'completed'].includes(t.status);
/* open(name): that player's account. till: the shop's own storage. */
export async function buy(req, env, open, till) {
  const u = new URL(req.url), what = u.pathname.match(/^\/buy\/(shop|start|check|refund|code|hook)$/)?.[1]; if (!what) return new Response('Not found', { status: 404 }); const say = (o, status = 200) => Response.json(o, { status, headers: { 'Cache-Control': 'no-store' } }), mode = modeOf(env);
  if (what === 'shop') { const on = shopOn(env); return say(on ? { on: 1, test: mode === 'test' ? 1 : 0, token: env.PADDLE_TOKEN, codes: env.TEST_CODES ? 1 : 0, country: String(req.cf?.country || env.COUNTRY || '').toLowerCase() } : { on: 0 }); }
  if (!shopOn(env) || req.method !== 'POST' || +(req.headers.get('Content-Length') || 0) > 2e5) return say({}, 404);
  if (what === 'hook') {
    const text = await req.text(), d = await till.ready(u.origin), s = Object.fromEntries((req.headers.get('Paddle-Signature') || '').split(';').map(p => p.split('='))); if (!d) return say({}, 503); if (!s.ts || !s.h1 || Math.abs(Date.now() / 1000 - s.ts) > SHOP.late) return say({}, 403);
    const k = await crypto.subtle.importKey('raw', enc.encode(d.secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); if (!await same(hex(await crypto.subtle.sign('HMAC', k, enc.encode(s.ts + ':' + text))), s.h1)) return say({}, 403);
    let e; try { e = JSON.parse(text); } catch { return say({}, 400); } const x = e.data || {};
    if (/^transaction\.(paid|completed)$/.test(e.event_type) && settled(x) && TXN.test(x.id)) { const w = who(x, d); if (w) await open(w).buys('grant', x.id, 'paddle', mode); }
    if (/^adjustment\./.test(e.event_type) && TXN.test(x.transaction_id || '')) { const back = ['refund', 'chargeback'].includes(x.action), again = x.action === 'chargeback_reverse' || back && ['rejected', 'reversed'].includes(x.status); if (back || again) { const w = who(await paddle(env, 'GET', '/transactions/' + x.transaction_id), d); if (w && (again || x.type !== 'partial')) await open(w).buys('off', x.transaction_id, !again); } }
    return say({ ok: 1 });
  }
  if ((URL.canParse(req.headers.get('Origin') || '') ? new URL(req.headers.get('Origin')).host : '') !== u.host) return say({}, 403); let m; try { m = JSON.parse(await req.text()); } catch { return say({}, 400); }
  const [name, key] = String(m?.k || '').split('.'); if (!/^[0-9a-f]{40}$/.test(name) || !/^[0-9a-f]{48}$/.test(key || '')) return say({}, 403); const K = open(name); if (!await K.known(await hash(key), Date.now())) return say({}, 403); const pass = () => K.buys('pass', mode);
  if (what === 'code') { if (!env.TEST_CODES) return say({}, 404); if (!await K.buys('tried', mode)) return say({ why: 'many' }); const c = String(m.c || '').trim().toUpperCase().slice(0, 60); let yes = false; for (const t of env.TEST_CODES.split(',')) if (t.trim().length >= 6 && await same(t.trim().toUpperCase(), c)) yes = true; if (!yes) return say({ why: 'no' }); await K.buys('grant', 'code-' + (await hash(c)).slice(0, 16), 'code', mode); return say({ pass: await pass() }); }
  try {
    const d = await till.ready(u.origin); if (!d) return say({ why: 'later' });
    /* Asks Paddle itself about one payment, so nobody waits for a message to arrive. */
    const look = async id => { const t = await paddle(env, 'GET', '/transactions/' + id); if (who(t, d) === name && settled(t)) await K.buys('grant', id, 'paddle', mode); return t; };
    if (what === 'start') { if ((await pass()).on) return say({ pass: await pass() }); const old = await K.buys('waiting', mode); if (old) { const t = await look(old); if (settled(t)) return say({ pass: await pass() }); if (['draft', 'ready'].includes(t.status)) return say({ t: old }); } const t = await paddle(env, 'POST', '/transactions', { items: [{ price_id: d.price, quantity: 1 }], custom_data: { who: name }, checkout: { url: u.origin + '/pay' } }); await K.buys('open', t.id, mode); return say({ t: t.id }); }
    if (what === 'check') { if (TXN.test(m.t || '')) await look(m.t); return say({ pass: await pass() }); }
    const id = await K.buys('paid', mode); if (!id) return say({ why: 'late', pass: await pass() });
    try { await paddle(env, 'POST', '/adjustments', { action: 'refund', type: 'full', transaction_id: id, reason: 'Asked for in the game within 7 days' }); } catch (e) { if (!/adjustment|refund/.test(e.code || '')) throw e; console.log('refund', e.message); return say({ why: 'ask', pass: await pass() }); }
    await K.buys('off', id, true); return say({ back: 1, pass: await pass() }); // Paddle may still look at it; if it says no, All-access comes back
  } catch (e) { console.log('buy', what, e.message); return say({ why: 'later' }); }
}
