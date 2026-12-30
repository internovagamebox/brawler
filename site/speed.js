// The speed readout, only at /#speed: what a screenshot needs to tell where a phone is slow. Nothing is sent or kept.
const mk = (t, css) => { const e = document.createElement(t); e.style.cssText = css; return e; };
export function speed({ gl, gfx, mode }) {
  const box = mk('div', 'position:fixed;left:50%;transform:translateX(-50%);bottom:max(2px,env(safe-area-inset-bottom));z-index:99999;background:#000c;color:#fff;font:600 11px/1.35 ui-monospace,monospace;padding:4px 8px;border-radius:6px;pointer-events:none;white-space:pre;text-align:left'); box.id = 'speed'; document.body.append(box);
  /* The same small sum again and again: if it takes longer than at the start, the phone has slowed itself down (heat, a low battery). */
  const sum = () => { const s = performance.now(); let x = 1; for (let i = 0; i < 5e4; i++) x = Math.sin(x + i) + x * .5; if (x === 9) console.log(x); return performance.now() - s; }; sum(); sum(); const fresh = Math.min(sum(), sum(), sum()); let beat = 0, pace = fresh, drawn = 0;
  const all = {}; let n = 0, t = 0, own = 0, worst = 0;
  const read = (raw, ms) => { // raw: seconds since the last picture. ms: the game's own work for this one
    if (raw > 1) return; n++; t += raw; own += ms; drawn += read.draw || 0; worst = Math.max(worst, raw * 1000); const m = mode(), a = all[m] ||= { n: 0, t: 0, hitch: 0, worst: 0 }; a.n++; a.t += raw; if (raw > .05) a.hitch++; a.worst = Math.max(a.worst, raw * 1000); if (t < .5) return; if (++beat % 4 === 0) pace = Math.min(sum(), sum());
    const line = k => all[k] ? `${k}: ${(all[k].n / all[k].t).toFixed(0)} fps, ${all[k].hitch} stutters, worst ${all[k].worst.toFixed(0)} ms, ${all[k].t.toFixed(0)} s` : ''; const r = gl.info.render;
    box.textContent = [`now ${(n / t).toFixed(0)} fps, worst ${worst.toFixed(0)} ms, own work ${(own / n).toFixed(1)} ms (drawing ${(drawn / n).toFixed(1)})`, `phone pace ${pace.toFixed(1)} ms, ${fresh.toFixed(1)} at the start`, `level ${gfx.i} (chip ${gfx.ms.toFixed(1)}), ${gl.domElement.width}x${gl.domElement.height}, ${r.calls} draws, ${(r.triangles / 1000).toFixed(0)}k`, line('menu'), line('play')].filter(Boolean).join('\n'); n = t = own = worst = drawn = 0; }; read.draw = 0; return read;
}
