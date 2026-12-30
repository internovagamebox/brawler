// The phone check, at /#check: puts the game back together one piece at a time until the picture breaks, says so, and leaves the phone on the best that worked. See recorder.js for the pieces.
import { SAFE, MOST, CUTS, trial, passed, checkOver, beat } from './recorder.js';
const wait = ms => new Promise(r => setTimeout(r, ms)); export const HOLD = { bare: 30000, menu: 14000, fight: 14000 };
export function check({ canvas, fight, playing }) {
  const box = document.createElement('div'); box.id = 'checkBox'; box.setAttribute('role', 'status'); box.style.cssText = 'position:fixed;left:50%;top:calc(70px + var(--t,0px));transform:translateX(-50%);z-index:99;width:min(86vw,360px);padding:14px 18px;border-radius:14px;background:#10204af2;color:#fff;font:600 16px/1.4 Rubik,system-ui,sans-serif;text-align:center'; document.body.append(box);
  const end = text => { checkOver(); box.textContent = text; const b = document.createElement('button'); b.className = 'go'; b.textContent = 'Play'; b.style.cssText = 'display:block;margin:12px auto 0'; b.onclick = () => { history.replaceState(null, '', location.pathname); location.reload(); }; box.append(b); };
  if (trial.was === 'done') return end(trial.broke === undefined ? 'Check finished. Everything works on this phone.' : 'Check finished. We found what breaks and sent it to the team. The game now leaves that part out on this phone.');
  if (SAFE > 10) for (const e of document.body.children) if (e !== box && e !== canvas) e.style.display = 'none';
  let over = false; canvas.addEventListener('webglcontextlost', () => { if (over) return; over = true; clearInterval(tick); end('We found what breaks and sent it to the team. Close the whole browser app, then open the game again.'); });
  box.textContent = `Checking your phone: part ${MOST - SAFE + 1} of ${MOST + 1}. Keep this open and don’t touch anything.`; const tick = setInterval(beat, 2000);
  (async () => { if (SAFE > 6) { await wait(HOLD.bare); if (!over) { over = true; clearInterval(tick); passed(); } return; } await wait(HOLD.menu); if (over) return; fight(); for (let i = 0; i < 80 && !playing(); i++) await wait(500); await wait(HOLD.fight); if (!over) { over = true; clearInterval(tick); passed(); } })();
}
