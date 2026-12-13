// Shared helpers for the five films: fonts, text registry for readcheck, timing helpers.
export { clamp, lerp, seg, ss, eio, eo, ei, back, mulberry, hash, vnoise, TAU } from '/core/lib.js';
import { clamp } from '/core/lib.js';

export const W = innerWidth, H = innerHeight;           // 1080 × 1920 (vertical)
export function canvas() {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  document.body.style.margin = 0; document.body.style.background = '#000';
  document.body.appendChild(c); return c;
}
// fonts: [[family, file, weight-range]]
export async function fonts(list) {
  for (const [fam, file, w] of list) {
    const f = new FontFace(fam, `url(fonts/${file})`, { weight: w || '100 900' });
    await f.load(); document.fonts.add(f);
  }
}
// cubic-bezier(.7,0,.2,1) — the Swiss snap curve, also used as a precise ease elsewhere
export function bez(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const X = u => ((ax * u + bx) * u + cx) * u, Y = u => ((ay * u + by) * u + cy) * u, dX = u => (3 * ax * u + 2 * bx) * u + cx;
  return x => { x = clamp(x); let u = x; for (let i = 0; i < 8; i++) { const d = dX(u); if (Math.abs(d) < 1e-6) break; u -= (X(u) - x) / d; } return Y(clamp(u)); };
}
export const snapE = bez(.7, 0, .2, 1);
export const expo = t => { t = clamp(t); return t === 1 ? 1 : 1 - Math.pow(2, -10 * t); };
export const expoIO = t => { t = clamp(t); return t < .5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2; };

// text registry: films call reg() while drawing; TEXTS(t) renders the frame and returns what was registered
let REG = [];
export function reg(id, text, x0, y0, x1, y1, pass) { REG.push({ id, text, x0: Math.round(x0), y0: Math.round(y0), x1: Math.round(x1), y1: Math.round(y1), ...(pass ? { pass: true } : {}) }); }
export function install(render, dur, ev) {
  window.DUR = dur; window.EV = ev;
  window.render = t => { REG = []; render(t); };
  window.TEXTS = t => { REG = []; render(t); return REG.filter(r => r.x1 > 0 && r.y1 > 0 && r.x0 < W && r.y0 < H); };
  window.READY = true;
}
// French typography: narrow no-break space before ; : ! ? and inside guillemets
export const fr = s => s.replace(/ ([;:!?»])/g, ' $1').replace(/« /g, '« ').replace(/'/g, '’');
