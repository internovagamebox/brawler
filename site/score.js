// The boss fight's own numbers, and the card that shows them while the winner celebrates [owner, Dec 31, 2026: "a character celebration and stats for the fight as is usually done in fighting games"].
// Score only listens to what the match tells everybody; nothing here changes a fight.
const GAP = 1.3, WITH = { none: 'Bare hands', sword: 'Sword', hammer: 'Hammer', pike: 'Spear', gun: 'Stun gun' }, HOW = { limit: 'Limit Break', chase: 'Air chase', throw: 'Throw', dive: 'Diving attack', riposte: 'Counter' }, EL = { fire: 'Fire', ice: 'Ice', bolt: 'Lightning' };
const side = () => ({ dealt: 0, hits: 0, best: 0, run: 0, at: -9, blocks: 0 });
export class Score {
  constructor() { this.on = false; }
  /* foe: the boss. Everything before this moment belongs to the way there. */
  start(w, foe) { const p = w.f[0]; Object.assign(this, { on: true, foe: foe.id, t0: w.t, t1: w.t, me: side(), them: side(), base: [p.dealt, foe.dealt], how: '', hurt: -9, orbs: 0 }); }
  see(w, e) {
    if (!this.on) return; const { foe } = this; if (e.type === 'prize' && !e.id) this.orbs++;
    if (e.type === 'block') { if (!e.id && e.by === foe) this.me.blocks++; if (e.id === foe && !e.by) this.them.blocks++; }
    if (e.type !== 'hit' && e.type !== 'elem' || !(e.dmg > 0)) return; const mine = e.id === foe && e.by === 0, his = e.id === 0 && e.by === foe; if (!mine && !his) return; const a = mine ? this.me : this.them, b = mine ? this.them : this.me;
    a.hits++; a.run = w.t - a.at < GAP ? a.run + 1 : 1; a.at = w.t; a.best = Math.max(a.best, a.run); b.run = 0; if (mine) { const p = w.f[0]; this.hurt = w.t; this.how = e.type === 'elem' ? EL[e.kind] : HOW[e.kind] || (p.fistT > 0 ? 'Golden Fists' : p.weapon === 'sword' && p.blade === 'laser' ? 'Laser Sword' : WITH[p.weapon]) || 'Bare hands'; }
  }
  end(w) { if (!this.on) return; this.t1 = w.t; this.me.dealt = w.f[0].dealt - this.base[0]; this.them.dealt = w.f[this.foe].dealt - this.base[1]; if (w.t - this.hurt > 6) this.how = 'A fall'; }
  rows() { const { me: a, them: b } = this, r = Math.round; return [['Damage dealt', r(a.dealt), r(b.dealt)], ['Hits landed', a.hits, b.hits], ['Longest combo', a.best, b.best], ['Blocks', a.blocks, b.blocks]]; }
  get secs() { return Math.max(0, Math.round(this.t1 - this.t0)); }
  get time() { const t = Math.max(0, Math.round(this.t1 - this.t0)); return `${t / 60 | 0}:${String(t % 60).padStart(2, '0')}`; }
}
const CSS = `#cheer.boss{cursor:default;display:block;padding:0}#cheer.boss>.who,#cheer.boss>p,#cheer.boss>small{display:none}#score{display:none}#cheer.boss #score{position:absolute;display:grid;gap:9px;right:calc(22px + var(--r,0px));top:50%;transform:translateY(-50%);width:min(47vw,430px);text-align:left}
#cheer #score h2{margin:0;white-space:nowrap;font-size:min(48px,calc(100vw / var(--n)),calc(920px / var(--n)));line-height:1}#score .tb{display:grid;grid-template-columns:1fr auto auto;border-radius:12px;overflow:hidden;background:#0d1129d9;font:700 16px/1.2 Rubik,sans-serif}#score .tb>*{padding:7px 14px;-webkit-text-stroke:0}#score .tb b{min-width:78px;text-align:right;font:400 21px/1.1 "Lilita One",Rubik,sans-serif;font-variant-numeric:tabular-nums}
#score .hd{font-size:14px;background:#ffffff1c}#score b.hd{font:700 14px/1.2 Rubik,sans-serif}#score .up{color:#ffd21f}#score .ft{display:flex;gap:10px}#score .ft span{flex:1;border-radius:12px;background:#0d1129d9;padding:8px 14px;font:700 13px/1.2 Rubik,sans-serif;-webkit-text-stroke:0}#score .ft b{display:block;font:400 21px/1.15 "Lilita One",Rubik,sans-serif;color:#fff}
#score .end{display:flex;gap:12px;justify-content:flex-end;align-items:center}#score .end .pick{min-height:46px;font-size:16px;white-space:nowrap;-webkit-text-stroke:0}#score .go{font-size:20px;min-height:50px}#score .late{opacity:0;transform:translateX(28px)}#score.in .late{opacity:1;transform:none;transition:opacity .26s,transform .3s cubic-bezier(.2,1.2,.4,1);transition-delay:calc(var(--i)*.13s)}@media(prefers-reduced-motion:reduce){#score .late{transform:none}}
@media(max-height:400px) and (orientation:landscape){#cheer.boss #score{gap:6px}#score .tb>*{padding:4px 12px}#score .ft span{padding:5px 12px}#score .go{min-height:44px}}@media(orientation:portrait){#cheer #score h2{font-size:min(48px,calc(190vw / var(--n)))}#cheer.boss #score{right:0;left:0;margin:auto;top:auto;bottom:calc(20px + var(--b,0px));transform:none;width:min(92vw,440px)}#score h2{text-align:center}#score .end{justify-content:center}}`;
export class ScoreCard {
  constructor(box, next, calm, dare = () => {}) { const st = document.createElement('style'); st.textContent = CSS; document.head.append(st); this.box = box; this.calm = calm; const e = this.el = document.createElement('div'); e.id = 'score'; box.append(e); e.onclick = v => { v.stopPropagation(); const b = v.target.closest('button'); if (b) b.className.includes('dare') ? dare(b) : next(); }; }
  open(s, say, name, dare) {
    const rows = s.rows(); this.box.classList.add('boss'); this.el.className = ''; this.el.innerHTML = `<h2 class="late" style="--i:0;--n:${say.length}">${say}</h2><div class="tb late" style="--i:0" role="table" aria-label="The fight in numbers"><span class="hd"></span><b class="hd">You</b><b class="hd">${name}</b>${rows.map(([t, a, b], i) => `<span class="late" style="--i:${i + 1}">${t}</span><b class="late${a > b ? ' up' : ''}" style="--i:${i + 1}" data-n="${a}">${a}</b><b class="late${b > a ? ' up' : ''}" style="--i:${i + 1}" data-n="${b}">${b}</b>`).join('')}</div><div class="ft late" style="--i:6"><span>Fight time<b>${s.time}</b></span><span>Finished with<b>${s.how || 'A fall'}</b></span></div><div class="end late" style="--i:8">${dare ? '<button class="pick dare">Challenge a friend</button>' : ''}<button class="go">Continue</button></div>`; this.t = 0; this.shown = 0; this.nums = [...this.el.querySelectorAll('[data-n]')];
  }
  /* Returns 1 each time another row lands, for the sound. */
  tick(dt) {
    if (!this.box.classList.contains('boss')) return 0; this.t += dt; const t = this.t - 1.5; if (t < 0) return 0; let hit = 0; if (!this.shown) { this.el.classList.add('in'); this.shown = 1; hit = 1; } this.nums.forEach((b, i) => { const k = this.calm ? 1 : Math.max(0, Math.min(1, (t - .15 - (i >> 1) * .13) / .5)), n = Math.round(b.dataset.n * k); if (+b.textContent !== n) b.textContent = n; }); const at = 1 + Math.min(4, Math.floor(t / .2)); if (at > this.shown) { this.shown = at; hit = 1; } return hit;
  }
  shut() { this.box.classList.remove('boss'); }
}
