// Boîte à outils de dessin : lettres-personnages, accessoires, minutage. Tout est déterministe (fonction du temps).
export const W = 1080, H = 1920, INK = '#1D1F2B', WH = '#FFFFFF', GOLD = '#F2C52A';
const c = document.createElement('canvas'); c.width = W; c.height = H; document.body.appendChild(c);
export const cv = c, g = c.getContext('2d');
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u;
export const seg = (t, a, b) => clamp((t - a) / (b - a)), eo = u => 1 - Math.pow(1 - u, 3), eio = u => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
export const back = (u, s = 1.9) => 1 + (s + 1) * Math.pow(u - 1, 3) + s * Math.pow(u - 1, 2);
export const E = (t, a, d = .5) => eo(seg(t, a, a + d)), IO = (t, a, d = .5) => eio(seg(t, a, a + d));
export const P = (t, a, d = .38) => t <= a ? 0 : back(seg(t, a, a + d));      // apparition élastique
export const hash = n => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
export const fr = s => s.replace(/ ([;:!?»])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/'/g, '’');
export const F = (w, s) => `${w} ${s}px Montserrat`;
export function at(x, y, s, r, fn) { const [a, b] = Array.isArray(s) ? s : [s, s]; if (Math.abs(a) < .002 || Math.abs(b) < .002) return; g.save(); g.translate(x, y); if (r) g.rotate(r); g.scale(a, b); fn(); g.restore(); }
export function shade(hex, k) { const n = parseInt(hex.slice(1), 16), f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; }
export function rr(x, y, w, h, r, fill, stroke, lw = 8) { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } }
export function circ(x, y, r, fill, stroke, lw = 8) { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 7); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } }
export function line(pts, col, lw = 12, dash) { g.save(); g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.strokeStyle = col; g.lineWidth = lw; g.lineCap = g.lineJoin = 'round'; if (dash) g.setLineDash(dash); g.stroke(); g.restore(); }
export function part(pts, u) { // portion d'une polyligne
  let L = 0; const d = []; for (let i = 1; i < pts.length; i++) { const k = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); d.push(k); L += k; }
  let r = L * clamp(u); const o = [pts[0]]; for (let i = 0; i < d.length; i++) { if (r >= d[i]) { o.push(pts[i + 1]); r -= d[i]; } else { const k = r / d[i]; o.push([lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k)]); break; } } return o; }
export function txt(s, x, y, size, col = INK, { w = 800, al = 'center', max } = {}) { s = fr(s); g.font = F(w, size); if (max) { const m = g.measureText(s).width; if (m > max) { size *= max / m; g.font = F(w, size); } } g.textAlign = al; g.textBaseline = 'alphabetic'; g.fillStyle = col; g.fillText(s, x, y); return size; }
// yeux globuleux : look [-1..1], lid 0 ouvert → 1 fermé
export function eyes(x, y, r, sp, { look = [0, 0], lid = 0, t = 0, id = 0, wide = 1 } = {}) {
  const ph = (t + hash(id) * 3) % 3.1; if (ph < .13) lid = 1; r *= wide;
  for (const s of [-1, 1]) { const ex = x + s * sp; circ(ex, y, r, WH, INK, r * .16);
    circ(ex + look[0] * r * .42, y + look[1] * r * .42, r * .46, INK); circ(ex + look[0] * r * .42 + r * .14, y + look[1] * r * .42 - r * .16, r * .14, WH);
    if (lid > 0) { g.save(); g.beginPath(); g.arc(ex, y, r * 1.04, 0, 7); g.clip(); g.fillStyle = shade(window.LC || '#888888', -.12); g.fillRect(ex - r * 1.1, y - r * 1.1, r * 2.2, r * 2.2 * lid); line([[ex - r, y - r * 1.1 + r * 2.2 * lid], [ex + r, y - r * 1.1 + r * 2.2 * lid]], INK, r * .16); g.restore(); } } }
// position des yeux par lettre (fractions de la hauteur) : x, y, écart, rayon
const EY = { A: [0, -.12, .105, .1], B: [-.06, -.27, .11, .1], C: [0, -.36, .11, .1], D: [-.05, -.34, .11, .1], E: [-.06, -.37, .11, .1], F: [-.06, -.37, .11, .1], G: [0, -.36, .11, .1], H: [0, -.02, .11, .1], I: [0, -.3, .1, .095], J: [.06, -.33, .11, .1], K: [-.2, -.22, .11, .1], L: [-.17, -.25, .11, .1], M: [0, -.12, .12, .1], N: [0, -.06, .12, .1], O: [0, -.37, .11, .1], P: [-.04, -.34, .11, .1], Q: [0, -.38, .11, .1], R: [-.06, -.34, .11, .1], S: [0, -.36, .11, .1], T: [0, -.38, .11, .1], U: [0, -.2, .285, .1], V: [0, -.3, .25, .1], W: [0, -.08, .13, .1], X: [0, -.02, .11, .1], Y: [0, -.06, .105, .1], Z: [0, -.38, .11, .1] };
const MC = {};
export function metr(ch) { if (MC[ch]) return MC[ch]; g.save(); g.font = F(900, 1000); g.textAlign = 'left'; const m = g.measureText(ch), h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent; g.restore(); return MC[ch] = { l: -m.actualBoundingBoxLeft, w: m.actualBoundingBoxRight + m.actualBoundingBoxLeft, a: m.actualBoundingBoxAscent, h }; }
// lettre-personnage centrée en (x,y), hauteur h
export function L(ch, x, y, h, o = {}) {
  const { col = '#FF7A59', rot = 0, sx = 1, sy = 1, t = 0, look, lid, face = 1, mouth, legs = 0, depth = .045, wide, flat } = o, m = metr(ch), k = h / m.h; window.LC = col[0] === '#' ? col : '#888888';
  const r = { w: m.w * k, h };
  at(x, y + h / 2, [sx, sy], rot, () => { g.translate(0, -h / 2);
    if (legs) { const st = o.walk ? Math.sin(t * 14) * h * .05 : 0; for (const s of [-1, 1]) { const lx = ch === 'F' ? -r.w * .29 + s * r.w * .12 : s * r.w * .2; line([[lx, h * .45], [lx + s * st, h * .62]], INK, h * .035); line([[lx + s * st, h * .62], [lx + s * st + h * .06, h * .62]], INK, h * .055); } }
    g.font = F(900, 1000 * k); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; const px = -m.l * k - r.w / 2, py = m.a * k - h / 2;
    if (depth) { g.fillStyle = shade(window.LC, -.35); const n = Math.max(2, Math.round(h * depth / 3)); for (let i = n; i > 0; i--) g.fillText(ch, px + h * depth * i / n, py + h * depth * i / n); }
    g.fillStyle = flat || col; g.fillText(ch, px, py);
    if (face) { const e = EY[ch], ex = e[0] * h, ey = e[1] * h; eyes(ex, ey, e[3] * h, e[2] * h, { look, lid, t, id: ch.charCodeAt(0), wide });
      if (mouth) mth(mouth, ex, ey + h * .17, h * .07, t); } });
  return r; }
export function mth(k, x, y, r, t = 0) { g.lineCap = 'round'; if (k === 'flat') line([[x - r, y], [x + r, y]], INK, r * .32);
  if (k === 'smile') { g.beginPath(); g.arc(x, y - r * .5, r * 1.1, .35, Math.PI - .35); g.strokeStyle = INK; g.lineWidth = r * .32; g.stroke(); }
  if (k === 'o') circ(x, y, r * .55, INK); if (k === 'open') { g.beginPath(); g.arc(x, y - r * .3, r, 0, Math.PI); g.closePath(); g.fillStyle = '#7A1E2C'; g.fill(); g.strokeStyle = INK; g.lineWidth = r * .22; g.stroke(); }
  if (k === 'wob') line([-1, -.5, 0, .5, 1].map((a, i) => [x + a * r, y + (i % 2 ? 1 : -1) * r * .25 * Math.sin(t * 20)]), INK, r * .3); }
// personnage simple (buste rond), chair = fauteuil roulant
export function person(x, y, s, col, skin, { chair, cane, face = 1, t = 0, id = 1, look } = {}) { at(x, y, s, 0, () => {
  if (chair) { const a = t * 3; circ(4, 58, 52, null, INK, 10); for (let i = 0; i < 6; i++) line([[4, 58], [4 + 50 * Math.cos(a + i * 1.047), 58 + 50 * Math.sin(a + i * 1.047)]], INK, 3); circ(74, 96, 15, null, INK, 8); line([[-48, -30], [-44, 34], [44, 34], [72, 88], [96, 88]], INK, 10); rr(-34, -40, 66, 74, 26, col); line([[10, 30], [56, 32], [66, 80]], shade(col, -.3), 22); }
  else { line([[-16, 50], [-16, 108]], INK, 16); line([[16, 50], [16, 108]], INK, 16); rr(-40, -42, 80, 112, 32, col); if (cane) line([[36, 0], [66, 26], [84, 108]], INK, 9); }
  circ(0, -82, 42, skin); if (face) { window.LC = '#C98B63'; eyes(6, -86, 10, 14, { t, id, look }); mth('smile', 6, -64, 10); } }); }
export function bubble(x, y, s, text, { size = 40, col = WH, ink = INK, tail = 1 } = {}) { at(x, y, s, 0, () => { g.font = F(800, size); const w = g.measureText(fr(text)).width + size * 1.1, h = size * 1.75; if (tail) { g.beginPath(); g.moveTo(-18, -4); g.lineTo(tail * 4, size * .75); g.lineTo(22, -4); g.fillStyle = col; g.fill(); } rr(-w / 2, -h, w, h, h / 2.4, col); txt(text, 0, -h / 2 + size * .36, size, ink); }); }
export function heart(x, y, s, col = '#E8415C') { at(x, y, s, 0, () => { g.beginPath(); g.moveTo(0, 30); g.bezierCurveTo(-60, -10, -34, -50, 0, -20); g.bezierCurveTo(34, -50, 60, -10, 0, 30); g.fillStyle = col; g.fill(); }); }
export function star(x, y, r, col, rot = 0, n = 5, k = .46) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot - Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r * k : r; g.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)); } g.closePath(); g.fillStyle = col; g.fill(); }
export function cross(x, y, s, col = '#E03A3E') { at(x, y, s, 0, () => { line([[-70, -70], [70, 70]], WH, 46); line([[70, -70], [-70, 70]], WH, 46); line([[-70, -70], [70, 70]], col, 30); line([[70, -70], [-70, 70]], col, 30); }); }
export function check(x, y, s, u = 1, col = '#22A06B', lw = 18) { at(x, y, s, 0, () => line(part([[-34, 2], [-8, 28], [38, -30]], u), col, lw)); }
export function sweat(x, y, s) { at(x, y, s, 0, () => { g.beginPath(); g.moveTo(0, -26); g.bezierCurveTo(22, 4, 14, 24, 0, 24); g.bezierCurveTo(-14, 24, -22, 4, 0, -26); g.fillStyle = '#7CC8F2'; g.fill(); }); }
export function confetti(t, t0, x, y, n = 50, sp = 1) { const d = t - t0; if (d < 0 || d > 2.2) return; const C = ['#FF7A59', '#F2C52A', '#3B6FE0', '#1F9E8F', '#F48FB1', '#fff']; for (let i = 0; i < n; i++) { const a = hash(i) * 6.28, v = (300 + 700 * hash(i + 50)) * sp, k = 1 - Math.exp(-d * 2.6); at(x + Math.cos(a) * v * k / 1.6, y + Math.sin(a) * v * k / 1.6 + 420 * d * d, clamp(2.2 - d), a + d * 9 * (hash(i + 9) - .5), () => { g.fillStyle = C[i % 6]; g.fillRect(-13, -8, 26, 16); }); } }
export function paper(x, y, w, h, s = 1, r = 0, fn) { at(x, y, s, r, () => { rr(-w / 2 + 10, -h / 2 + 12, w, h, 18, 'rgba(0,0,0,.18)'); rr(-w / 2, -h / 2, w, h, 18, WH); fn && fn(w, h); }); }
