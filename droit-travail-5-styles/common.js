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
// time warp (voice-over version): window.WARP = [[orig, new], ...]. Inside a stretched segment the first 60 % of the
// original time plays at real speed (entrances keep their snap) and the remaining 40 % is slowed to fill the rest.
function warpFns(K) {
  const o2n = o => {
    for (let i = 0; i < K.length - 1; i++) { const [a0, n0] = K[i], [a1, n1] = K[i + 1]; if (o > a1 && i < K.length - 2) continue;
      const A = a1 - a0, N = n1 - n0, d = o - a0; if (N <= A * 1.0001) return n0 + d * (A ? N / A : 0);
      const p = .6 * A; return d < p ? n0 + d : n0 + p + (d - p) * (N - p) / (.4 * A); }
    return o; };
  const n2o = n => {
    for (let i = 0; i < K.length - 1; i++) { const [a0, n0] = K[i], [a1, n1] = K[i + 1]; if (n > n1 && i < K.length - 2) continue;
      const A = a1 - a0, N = n1 - n0, d = n - n0; if (N <= A * 1.0001) return a0 + d * (N ? A / N : 0);
      const p = .6 * A; return d < p ? a0 + d : a0 + p + (d - p) * (.4 * A) / (N - p); }
    return n; };
  return { o2n, n2o };
}
export function install(render, dur, ev) {
  let R = render;
  if (window.WARP) {
    const { o2n, n2o } = warpFns(window.WARP);
    dur = window.VO_DUR; ev = ev.map(e => ({ ...e, t: +o2n(e.t).toFixed(3) }));
    R = t => render(Math.min(n2o(t), window.WARP[window.WARP.length - 1][0] - 1e-3));
  } else if (window.VO_DUR) dur = window.VO_DUR;
  window.DUR = dur; window.EV = ev;
  window.render = t => { REG = []; R(t); };
  window.TEXTS = t => { REG = []; R(t); return REG.filter(r => r.x1 > 0 && r.y1 > 0 && r.x0 < W && r.y0 < H); };
  window.READY = true;
}
// French typography: narrow no-break space before ; : ! ? and inside guillemets
export const fr = s => s.replace(/ ([;:!?»])/g, ' $1').replace(/« /g, '« ').replace(/'/g, '’');

// ---- Inspiratech brand: real logo files (brand/), Montserrat, gold + charcoal
export const BRAND = { gold1: '#FBED79', gold2: '#F2C52A', gold: '#F2C52A', amber: '#E9A80C', ink: '#2C2C2C', night: '#1C1C1E', white: '#FFFFFF' };
export const MONT = (w, s, it) => `${it ? 'italic ' : ''}${w} ${s}px "Montserrat"`;
export async function brand() {
  for (const [f, it] of [['Montserrat.ttf', 0], ['Montserrat-Italic.ttf', 1]]) { const ff = new FontFace('Montserrat', `url(fonts/${f})`, { weight: '100 900', style: it ? 'italic' : 'normal' }); await ff.load(); document.fonts.add(ff); }
  const L = {}; for (const k of ['logo-sombre', 'logo-clair', 'logo-noir', 'logo-blanc', 'anneaux', 'logo-anneaux', 'logo-texte']) { const r = await fetch(`brand/${k}.png`); L[k] = await createImageBitmap(await r.blob()); }
  return L;
}
// draw a logo centred at (cx, cy), width w; registers the wordmark for readcheck
export function drawLogo(g, img, cx, cy, w, a = 1, id) {
  if (a <= 0) return; const h = w * img.height / img.width; g.save(); g.globalAlpha *= a; g.drawImage(img, cx - w / 2, cy - h / 2, w, h); g.restore();
  if (id && a > .8) { const m = g.getTransform(); const p = (x, y) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]; const [x0, y0] = p(cx - w / 2, cy - h * .12), [x1, y1] = p(cx + w / 2, cy + h * .12); reg(id, 'INSPIRATECH', x0, y0, x1, y1); }
}
export function goldGrad(g, x0, x1) { const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, BRAND.gold1); gr.addColorStop(1, BRAND.gold2); return gr; }
// tint a logo layer to one flat colour (for print plates, neon tubes…)
export function tint(img, col) { const o = new OffscreenCanvas(img.width, img.height), x = o.getContext('2d'); x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, img.width, img.height); return o; }
