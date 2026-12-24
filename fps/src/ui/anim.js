// DOM builder, cached writers, and tweens that run on game-loop time so captures are reproducible.
export function h(sel, props, ...kids) {
  const [tag, ...cls] = sel.split('.'), el = document.createElement(tag || 'div'); if (cls.length) el.className = cls.join(' ');
  if (props && (props.nodeType || typeof props !== 'object' || Array.isArray(props))) { kids.unshift(props); props = null; }
  if (props) for (const k in props) { const v = props[k]; if (v == null || v === false) continue; if (k === 'html') el.innerHTML = v; else if (k[0] === '_') el[k] = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k in el && k !== 'list' && !k.startsWith('aria')) el[k] = v; else el.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat(3)) if (c != null && c !== false) el.append(c.nodeType ? c : String(c));
  return el;
}
export const text = (el, v) => { if (el._t !== v) { el._t = v; el.textContent = v; } };
export const show = (el, on) => { on = !!on; if (el._on !== on) { el._on = on; el.classList.toggle('off', !on); } };
export const flag = (el, c, on) => { on = !!on; const k = '_c_' + c; if (el[k] !== on) { el[k] = on; el.classList.toggle(c, on); } };
export const alpha = (el, v) => { v = Math.round(v * 100) / 100; if (el._o !== v) { el._o = v; el.style.opacity = v; } };
export const move = (el, v) => { if (el._m !== v) { el._m = v; el.style.transform = v; } };
export const px = (v) => Math.round(v * 4) / 4;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, k) => a + (b - a) * k;
export const out3 = (k) => 1 - (1 - k) ** 3;
export const out5 = (k) => 1 - (1 - k) ** 5;
export const inOut = (k) => k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
const active = [];
export class Tween {
  constructor(dur, step, done) { this.dur = dur; this.step = step; this.done = done; this.t = 0; this.on = this.listed = false; }
  play(delay = 0) { this.t = -delay; this.on = true; if (!this.listed) { this.listed = true; active.push(this); } if (!delay) this.step(0); return this; }
  stop() { this.on = false; return this; }
}
export function tick(dt) {
  for (let i = active.length - 1; i >= 0; i--) {
    const a = active[i];
    if (a.on) { a.t += dt; if (a.t < 0) continue; const k = Math.min(1, a.t / a.dur); a.step(k); if (k < 1 || a.t < a.dur) continue; a.on = false; }
    a.listed = false; active.splice(i, 1); if (a.t >= a.dur) a.done?.();
  }
}
