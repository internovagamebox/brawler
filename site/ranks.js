// The world ranking: which countries win the most global Fights, today and since the start [owner, Dec 30, 2026]. The numbers come from the server (server/ranks.js).
const $ = id => document.getElementById(id), wins = n => n + (n === 1 ? ' win' : ' wins');
export const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const the = (F, id) => (['us', 'gb', 'ae', 'nl', 'ph', 'cd', 'cf', 'do', 'bs', 'gm', 'mv', 'km', 'sc', 'sb', 'mh'].includes(id) ? 'the ' : '') + F[id][0];
export const rowOf = (list, id) => { const i = list.findIndex(r => r[0] === id); return i < 0 ? null : { at: i + 1, n: list[i][1] }; };
export const clock = s => s >= 3600 ? `${s / 3600 | 0} h ${(s % 3600) / 60 | 0} min` : s >= 60 ? `${s / 60 | 0} min` : 'a moment';
export class Ranks {
  /* g: FLAGS · sprite(el, id) · flag() the player's country · fight() the gold button */
  constructor(g) {
    Object.assign(this, { g, data: null, tab: 'today', got: 0, bad: false }); $('rankB').hidden = false; $('rankB').onclick = () => this.open(); $('rkX').onclick = () => this.shut(); $('rkGo').onclick = () => { this.shut(); g.fight(); }; $('rkR').onclick = () => this.load();
    for (const b of $('rkH').children) b.onclick = () => { this.tab = b.dataset.v; this.draw(); $('rkL').scrollTop = 0; };
  }
  get shown() { return !$('ranks').hidden; }
  async get() { const r = await fetch('/ranks', { signal: AbortSignal.timeout?.(9000) }); if (!r.ok) throw Error(); const d = await r.json(), ok = l => l.filter(q => this.g.FLAGS[q[0]]); this.got = Date.now(); return this.data = { today: ok(d.today), all: ok(d.all), left: d.left }; }
  open() { $('ranks').hidden = false; this.tab = 'today'; this.draw(); this.load(); $('rkGo').focus({ preventScroll: true }); this.timer = setInterval(() => document.hidden || this.load(), 30000); }
  shut() { clearInterval(this.timer); $('ranks').hidden = true; $('rankB').focus({ preventScroll: true }); }
  async load() { this.bad = false; try { await this.get(); } catch { this.bad = true; } if (this.shown) this.draw(); }
  row([id, n], i, tag = 'li') { const li = document.createElement(tag), p = document.createElement('b'), f = document.createElement('i'), t = document.createElement('span'), w = document.createElement('em'); p.textContent = i ? nth(i) : '–'; this.g.sprite(f, id); t.textContent = this.g.FLAGS[id][0]; w.textContent = wins(n); li.append(p, f, t, w); if (id === this.g.flag()) li.className = 'you'; return li; }
  draw() {
    const D = this.data, l = D?.[this.tab] || [], me = this.g.flag(), mine = rowOf(l, me), today = this.tab === 'today'; for (const b of $('rkH').children) { b.classList.toggle('on', b.dataset.v === this.tab); b.setAttribute('aria-pressed', b.dataset.v === this.tab); }
    $('rkT').textContent = today ? 'Global Fights won.' + (D ? ' Starts again in ' + clock(Math.max(0, D.left - (Date.now() - this.got) / 1000)) + '.' : '') : 'Every global Fight ever won.';
    const top = $('rkL').scrollTop; $('rkL').replaceChildren(...l.map((r, i) => this.row(r, i + 1))); $('rkL').scrollTop = top; $('rkL').hidden = !l.length;
    const E = $('rkE'); E.hidden = !!l.length; E.firstChild.textContent = !D ? this.bad ? 'The ranking is not loading. Check your connection.' : 'Getting the ranking…' : today ? 'Nobody has won yet today. Be the first.' : 'Nobody has won yet. Be the first.'; $('rkR').hidden = !(this.bad && !D);
    $('rkM').hidden = !D; if (D) { $('rkM').replaceChildren(this.row([me, mine?.n || 0], mine?.at || 0, 'div')); }
  }
  /* After a win in the global Fight: what it did for your country. */
  async after(el) { el.hidden = true; try { const d = await this.get(), q = rowOf(d.today, this.g.flag()); if (!q) return; el.textContent = `Win ${q.n} today for ${the(this.g.FLAGS, this.g.flag())}: ${nth(q.at)} in the world`; el.hidden = false; } catch {} }
}
