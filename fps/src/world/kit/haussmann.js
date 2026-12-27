import * as THREE from 'three';
import { lowDetail, surfPrim } from '../builder.js';
import { makeRng } from '../../core/rng.js';
import { streetWall, pierDressing } from './detail.js';
import { injectRooms, roomId } from './rooms.js';
import { hatter } from './hatter.js';
import { display, roomPrim, shopMaterials, STOCK, ROOM } from './shops.js';
const PI = Math.PI;

// ---- window sheet -------------------------------------------------------------------------------------------
// One sheet holds every window: French casements dark or lit, dormers, shutters, shop interiors and the railing pattern next to it.
const CW = 128, CH = 256, W = 1024, H = 1024;
export function createWindows(low) {
  const R = makeRng(31), k = low ? .5 : 1, mk = () => { const c = document.createElement('canvas'); c.width = W * k; c.height = H * k; const g = c.getContext('2d'); g.scale(k, k); return [c, g]; }, [cA, a] = mk(), [cE, e] = mk(), cells = {};
  a.fillStyle = '#0b0d10'; a.fillRect(0, 0, W, H); e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
  const cell = (n, x, y, w, h, draw) => { for (const c of [a, e]) { c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); } draw(w, h); a.restore(); e.restore(); cells[n] = [(x + 1.5) / W, 1 - (y + h - 1.5) / H, (x + w - 1.5) / W, 1 - (y + 1.5) / H]; };
  const grad = (c, y0, y1, s) => { const g = c.createLinearGradient(0, y0, 0, y1); s.forEach(([t, col]) => g.addColorStop(t, col)); return g; };
  const frame = (w, h, col = '#a9a69b', sh = '#6d6b63', lit = 0) => { // casement: two leaves, transom, glazing bars
    const bar = (x, y, bw, bh) => { a.fillStyle = sh; a.fillRect(x - 1, y - 1, bw + 2, bh + 2); a.fillStyle = col; a.fillRect(x, y, bw, bh); e.fillStyle = lit ? 'rgba(26,14,5,1)' : '#000'; e.fillRect(x - 1, y - 1, bw + 2, bh + 2); };
    bar(0, 0, w, 7); bar(0, h - 26, w, 26); bar(0, 0, 7, h); bar(w - 7, 0, 7, h); bar(w / 2 - 6, 0, 12, h); for (const y of [.36, .62]) bar(0, h * y, w, 5); a.fillStyle = '#c9b37a'; a.fillRect(w / 2 - 2, h * .56, 4, 12); };
  const dark = (i) => (w, h) => { a.fillStyle = grad(a, 0, h, [[0, '#1d2733'], [.5, '#10161d'], [1, '#0a0d11']]); a.fillRect(0, 0, w, h); a.fillStyle = 'rgba(120,130,135,.10)'; for (let n = 0; n < 3; n++) { const x = R() * w; a.beginPath(); a.moveTo(x, 0); a.lineTo(x + 26, 0); a.lineTo(x - 40, h); a.lineTo(x - 66, h); a.fill(); } if (i) { a.fillStyle = 'rgba(150,146,136,.34)'; for (const s of [0, 1]) for (let q = 0; q < 6; q++) { a.fillStyle = `rgba(${150 - q % 2 * 40},${146 - q % 2 * 40},${136 - q % 2 * 38},.36)`; a.fillRect(s ? w - 8 - q * 6 : 8 + q * 6, 0, 6, h); } } frame(w, h); };
  // lit panes: masks for the ray-cast room, see rooms.js. side: curtain width, sheer: a full voile, blind: how far the blind is down, gap: heavy curtains left open by that much
  const lit = ({ side = 0, sheer = 0, blind = 0, gap = 0 }) => (w, h) => {
    a.fillStyle = '#15120e'; a.fillRect(0, 0, w, h); e.fillStyle = sheer ? '#5a7800' : '#ff0000'; e.fillRect(0, 0, w, h); const fold = (x, q, k) => { const v = (.35 + .4 * Math.abs(Math.sin(q * 1.9))) * k; e.fillStyle = `rgb(0,${v * 255 | 0},0)`; e.fillRect(x, 0, 3.2, h); a.fillStyle = q % 2 ? '#4a3a28' : '#66523a'; a.fillRect(x, 0, 3.2, h); };
    if (sheer) for (let q = 0; q < 24; q++) { e.fillStyle = `rgba(${q % 2 ? 40 : 120},${q % 2 ? 60 : 200},0,.35)`; e.fillRect(q * w / 24, 0, w / 24, h); }
    if (side) for (let q = 0; q * 3 < side; q++) { fold(7 + q * 3, q, .62); fold(w - 10 - q * 3, q + 1, .62); } if (gap) for (let q = 0; q * 3 < w; q++) if (Math.abs(q * 3 - w * .54) > gap) fold(q * 3, q, .5);
    if (blind) { e.fillStyle = 'rgb(18,190,0)'; e.fillRect(0, 0, w, h * blind); e.fillStyle = 'rgb(0,90,0)'; e.fillRect(0, h * blind - 5, w, 5); a.fillStyle = '#8d8474'; a.fillRect(0, 0, w, h * blind); }
    frame(w, h, '#8f8b80', '#4d4a44', 1); };
  const names = ['d0', 'd1', 'd2', 'w0', 'w1', 'w2', 'c0', 'dm'], draws = [dark(0), dark(1), dark(1), lit({ side: 22 }), lit({ blind: .4 }), lit({ sheer: 1 }), lit({ side: 34 }), lit({ gap: 9 })]; draws.forEach((d, i) => cell(names[i], i * CW, 0, CW, CH, d));
  // shutters: louvred leaf in white paint, tinted by stone light; closed roller; panelled door; gate
  [['sh', 0, '#8f908b', '#62635f', '#a9aaa4'], ['sh1', 640, '#a7a69d', '#75746c', '#bdbcb2'], ['sh2', 704, '#7c8280', '#545a59', '#959b98']].forEach(([nm, at, c0, c1, c2]) => cell(nm, at, CH, 64, CH, (w, h) => { a.fillStyle = c0; a.fillRect(0, 0, w, h); for (let y = 8; y < h - 6; y += 6) { a.fillStyle = c1; a.fillRect(7, y, w - 14, 3); a.fillStyle = c2; a.fillRect(7, y + 3, w - 14, 1.4); } a.fillStyle = c0; a.fillRect(0, h * .48, w, 9); a.fillStyle = 'rgba(40,36,30,.25)'; for (let i = 0; i < 26; i++) a.fillRect(R() * w, R() * h, 1.5, R() * 40); }));
  cell('door2', 768, CH, 128, CH, (w, h) => { a.fillStyle = '#4a2c17'; a.fillRect(0, 0, w, h); for (const x of [7, w / 2 + 3]) for (const [y, q] of [[12, 40], [62, 96], [172, 70]]) { a.fillStyle = '#29170b'; a.fillRect(x, y, w / 2 - 12, q); a.fillStyle = '#6b4224'; a.fillRect(x + 4, y + 4, w / 2 - 20, q - 9); a.fillStyle = '#38200f'; a.fillRect(x + 9, y + 9, w / 2 - 30, q - 19); a.strokeStyle = '#8a5a34'; a.lineWidth = 1.5; a.beginPath(); a.ellipse(x + w / 4 - 6, y + q / 2, 11, Math.min(26, q / 2 - 12), 0, 0, 7); a.stroke(); } a.fillStyle = '#160c05'; a.fillRect(w / 2 - 1.5, 0, 3, h); a.fillStyle = '#c3a253'; for (const s of [-9, 9]) { a.beginPath(); a.arc(w / 2 + s, h * .6, 4.5, 0, 7); a.fill(); } });
  cell('roll', 64, CH, 192, CH, (w, h) => { a.fillStyle = '#4b4f52'; a.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) { a.fillStyle = '#33373a'; a.fillRect(0, y, w, 2.4); a.fillStyle = '#6b7073'; a.fillRect(0, y + 3, w, 1.2); } a.lineCap = 'round'; a.strokeStyle = 'rgba(150,146,134,.4)'; a.lineWidth = 5; a.beginPath(); a.arc(70, 170, 22, .6, 5.6); a.moveTo(110, 196); a.bezierCurveTo(118, 120, 140, 230, 166, 150); a.stroke(); });
  cell('door', 256, CH, 128, CH, (w, h) => { a.fillStyle = '#16332a'; a.fillRect(0, 0, w, h); for (const x of [8, w / 2 + 4]) for (const [y, q] of [[14, 66], [90, 72], [172, 70]]) { a.fillStyle = '#0c2019'; a.fillRect(x, y, w / 2 - 14, q); a.fillStyle = '#204a3c'; a.fillRect(x + 4, y + 4, w / 2 - 22, q - 9); } a.fillStyle = '#0a0f0d'; a.fillRect(w / 2 - 1.5, 0, 3, h); a.fillStyle = '#c3a253'; for (const s of [-9, 9]) { a.beginPath(); a.arc(w / 2 + s, h * .56, 4.5, 0, 7); a.fill(); } });
  cell('gate', 384, CH, 256, CH, (w, h) => { a.fillStyle = '#10110f'; a.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) for (const [y, q] of [[10, 74], [94, 80], [186, 60]]) { a.fillStyle = '#2a2019'; a.fillRect(i * w / 4 + 6, y, w / 4 - 12, q); a.fillStyle = '#3b2c20'; a.fillRect(i * w / 4 + 11, y + 5, w / 4 - 22, q - 11); } });
  // shop interiors, 1:1
  const shop = (base, dot, kind) => (w, h) => {
    a.fillStyle = '#241a12'; a.fillRect(0, 0, w, h); e.fillStyle = grad(e, 0, h, [[0, base[0]], [.45, base[1]], [1, base[2]]]); e.fillRect(0, 0, w, h);
    if (kind === 'books') for (let r = 0; r < 5; r++) { const y = 26 + r * 42; e.fillStyle = 'rgba(16,8,3,.9)'; e.fillRect(0, y + 34, w, 5); for (let x = 4; x < w;) { const bw = R.range(4, 11), bh = R.range(20, 33); if (R() < .9) { e.fillStyle = R.pick(dot); e.globalAlpha = .8; e.fillRect(x, y + 34 - bh, bw - 1, bh); e.globalAlpha = 1; } x += bw; } }
    else if (kind === 'bread') { for (let r = 0; r < 4; r++) { const y = 60 + r * 44; e.fillStyle = 'rgba(30,14,4,.85)'; e.fillRect(8, y + 22, w - 16, 5); for (let x = 14; x < w - 24; x += R.range(15, 24)) { e.fillStyle = R.pick(dot); e.beginPath(); e.ellipse(x + 8, y + 15, R.range(8, 12), R.range(5, 8), .1, 0, 7); e.fill(); } } }
    else if (kind === 'dress') { e.fillStyle = 'rgba(20,14,12,.55)'; e.fillRect(6, 40, w - 12, h - 70); for (const y of [58, 150]) { for (let x = 12; x < w - 16;) { const q = R.range(7, 14), l = R.range(48, 76); e.fillStyle = R.pick(dot); e.globalAlpha = .9; e.fillRect(x, y + 5, q, l); e.globalAlpha = .35; e.fillStyle = '#000'; e.fillRect(x + q - 2, y + 5, 2, l); e.globalAlpha = 1; x += q + R.range(0, 3); } e.fillStyle = '#c9a868'; e.fillRect(8, y, w - 16, 3); } }
    else { e.fillStyle = 'rgba(24,12,4,.85)'; e.fillRect(0, h * .62, w, h * .1); for (let i = 0; i < 26; i++) { e.fillStyle = R.pick(dot); const x = R() * w, q = R.range(10, 26); e.fillRect(x, h * .62 - q, R.range(4, 8), q); } for (const x of [.2, .5, .8]) { e.fillStyle = 'rgba(255,240,205,1)'; e.beginPath(); e.arc(w * x, h * .2, 10, 0, 7); e.fill(); } }
    a.fillStyle = 'rgba(120,130,140,.08)'; a.beginPath(); a.moveTo(w * .2, 0); a.lineTo(w * .4, 0); a.lineTo(w * .1, h); a.lineTo(0, h); a.fill(); };
  [['s_books', shop(['#ffcf8e', '#e09a50', '#5a3216'], ['#5c1f16', '#1f3a4a', '#20402c', '#c9a868', '#6a4a2c', '#8a2c20'], 'books')], ['s_bread', shop(['#ffdca4', '#ffb866', '#7a4418'], ['#e8a24c', '#c97a2c', '#f2c078', '#9a5a20'], 'bread')], ['s_dress', shop(['#f2e4ff', '#d8b8d8', '#4a3040'], ['#7a1428', '#141c30', '#efe6da', '#2c4a40'], 'dress')], ['s_bar', shop(['#ffc070', '#d88438', '#4a240c'], ['#ffdf9a', '#7ac08a', '#e06a30', '#fff0d0'], 'bar')]].forEach(([n, d], i) => cell(n, i * 256, CH * 2, 256, 256, d));
  // modern block: office panes with their frames, opening lights and blinds, and the tall foyer glazing. Masks for rooms.js too.
  const office = (blinds, tall) => (w, h) => { const n = tall ? 2 : 3, q = w / n; a.fillStyle = '#0a0e12'; a.fillRect(0, 0, w, h); e.fillStyle = '#ff0000'; e.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) if (blinds[i]) { const H = h * blinds[i]; for (let y = 0; y < H; y += 7) { e.fillStyle = 'rgb(40,130,0)'; e.fillRect(i * q, y, q, 5); e.fillStyle = 'rgb(90,30,0)'; e.fillRect(i * q, y + 5, q, 2); a.fillStyle = '#6f7476'; a.fillRect(i * q, y, q, 5); } }
    const bar = (x, y, bw, bh) => { a.fillStyle = '#262a2d'; a.fillRect(x, y, bw, bh); a.fillStyle = '#5a6165'; a.fillRect(x, y, bw > bh ? bw : 1.5, bw > bh ? 1.5 : bh); e.fillStyle = '#000'; e.fillRect(x, y, bw, bh); }; for (let i = 0; i <= n; i++) bar(i * q - 4, 0, 8, h); bar(0, 0, w, 6); bar(0, h - 8, w, 8); if (tall) { bar(0, h * .46, w, 7); bar(0, h * .22, w, 5); } else { bar(0, h * .26, w, 6); bar(q + 4, h * .28, q - 8, 5); bar(q + 4, h * .28, 5, h * .7); bar(2 * q - 9, h * .28, 5, h * .7); bar(q + 4, h - 14, q - 8, 6); } };
  [['of0', 0, office([0, .55, 0])], ['s_foyer', 256, office([0, 0], 1)], ['of1', 512, office([.3, .3, 1])], ['of2', 768, office([0, 0, .26])]].forEach(([n, x, d]) => cell(n, x, CH * 3, 256, 256, d));
  const tx = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = low ? 4 : 8; t.wrapS = THREE.RepeatWrapping; return t; };
  const windows = new THREE.MeshStandardMaterial({ name: 'world_windows', map: tx(cA), emissiveMap: tx(cE), emissive: 0xffffff, emissiveIntensity: 1.6, roughness: .22, metalness: 0 }); injectRooms(windows, low);
  // wrought iron, 1 m wide, 1 m tall, cut out by alpha
  const ic = document.createElement('canvas'), S = low ? 128 : 256; ic.width = ic.height = S; const g = ic.getContext('2d'); g.scale(S / 256, S / 256); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = 'round';
  const line = (w, ...p) => { g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); }, arc = (w, x, y, r, s = 0, t = 7) => { g.lineWidth = w; g.beginPath(); g.arc(x, y, r, s, t); g.stroke(); };
  line(12, 0, 8, 256, 8); line(9, 0, 44, 256, 44); line(9, 0, 214, 256, 214); line(11, 0, 248, 256, 248); for (const x of [0, 128, 256]) line(11, x, 0, x, 256); for (const c of [64, 192]) { arc(8, c, 128, 34); arc(7, c, 128, 14); for (const s of [-1, 1]) { arc(7, c + s * 40, 76, 19, s > 0 ? 1.2 : -1.7, s > 0 ? 5 : 2); arc(7, c + s * 40, 180, 19, s > 0 ? 1.4 : -2, s > 0 ? 5.2 : 1.8); } line(7, c, 44, c, 94); line(7, c, 162, c, 214); } for (let x = 32; x < 256; x += 64) arc(6, x, 26, 11), arc(6, x, 231, 10);
  const d = g.getImageData(0, 0, S, S), m = d.data; for (let i = 0; i < m.length; i += 4) { m[i] = 24; m[i + 1] = 27; m[i + 2] = 29; } g.putImageData(d, 0, 0); const it = tx(ic); it.wrapS = it.wrapT = THREE.RepeatWrapping;
  const iron = new THREE.MeshStandardMaterial({ name: 'world_iron', map: it, alphaTest: .42, side: THREE.DoubleSide, roughness: .5, metalness: .4 });
  const sm = shopMaterials(windows.emissiveMap, low); return { cells, windows, iron, display_v: sm.display, shoproom: sm.room, shopglass: sm.pane };
}

// ---- primitives ---------------------------------------------------------------------------------------------
// Profile [[z, y], ...] swept along X between mitred ends; travelling up the profile the outside is on +Z. m0, m1: how much each end grows per metre of z.
export function stripPrim(L, pts, m0 = 0, m1 = 0, uvH = 0) {
  const g = { p: [], n: [], u: [], i: [], s: [] }; let v = uvH ? 0 : .014;
  for (let k = 0; k < pts.length - 1; k++) { const [z0, y0] = pts[k], [z1, y1] = pts[k + 1], dz = z1 - z0, dy = y1 - y0, l = Math.hypot(dz, dy) || 1, n = g.p.length / 3; for (const [s, z, y, w] of [[-1, z0, y0, v], [1, z0, y0, v], [1, z1, y1, v + l], [-1, z1, y1, v + l]]) { const x = s < 0 ? -L / 2 - z * m0 : L / 2 + z * m1; g.p.push(x, y, z); g.n.push(0, -dz / l, dy / l); g.s.push(dz > .3 * l ? .5 + .3 * Math.min(1, z * 3) : 1); g.u.push(x, uvH ? w / uvH : w); } g.i.push(n, n + 1, n + 2, n, n + 2, n + 3); v += l; }
  return g;
}
// Wall panel with one opening and its reveals. Origin at the base centre, front face at z = 0.
// lid: how dark the wall gets just under the ledge above it (1 = not at all).
export function holePrim(w, h, hw, y0, y1, depth, arch = 0, lid = 1, seg = 0, soffit = true) {
  const g = { p: [], n: [], u: [], i: [], s: [] }, q = (a, b, c, d, n) => { const k = g.p.length / 3; for (const p of [a, b, c, d]) { g.p.push(...p); g.s.push((p[2] < -.02 ? .42 : n[1] < 0 ? .6 : 1) * (p[1] > h - .01 ? lid : p[1] < .01 && lid < 1 ? .9 : 1)); g.n.push(...n); g.u.push(n[0] ? p[2] : p[0], n[1] ? p[2] : p[1]); } g.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }, W = w / 2, X = hw / 2, F = [0, 0, 1];
  q([-W, 0, 0], [-X, 0, 0], [-X, h, 0], [-W, h, 0], F); q([X, 0, 0], [W, 0, 0], [W, h, 0], [X, h, 0], F); if (y0 > 0) q([-X, 0, 0], [X, 0, 0], [X, y0, 0], [-X, y0, 0], F); if (y1 < h && !arch) q([-X, y1, 0], [X, y1, 0], [X, h, 0], [-X, h, 0], F);
  q([-X, y0, 0], [-X, y0, -depth], [-X, y1, -depth], [-X, y1, 0], [1, 0, 0]); q([X, y0, -depth], [X, y0, 0], [X, y1, 0], [X, y1, -depth], [-1, 0, 0]); if (y0 > 0) q([-X, y0, 0], [X, y0, 0], [X, y0, -depth], [-X, y0, -depth], [0, 1, 0]);
  if (!arch) q([-X, y1, -depth], [X, y1, -depth], [X, y1, 0], [-X, y1, 0], [0, -1, 0]);
  else { const N = seg || (lowDetail() ? 6 : 10); for (let i = 0; i < N; i++) { const a = PI - i * PI / N, b = PI - (i + 1) * PI / N, p = [Math.cos(a) * X, y1 + Math.sin(a) * arch], r = [Math.cos(b) * X, y1 + Math.sin(b) * arch]; q([p[0], p[1], 0], [r[0], r[1], 0], [r[0], h, 0], [p[0], h, 0], F); const m = (a + b) / 2; if (soffit) q([p[0], p[1], -depth], [r[0], r[1], -depth], [r[0], r[1], 0], [p[0], p[1], 0], [-Math.cos(m), -Math.sin(m), 0]); } }
  return g;
}
// Dressed ring of an arch: voussoirs standing proud of the wall with joints that run to the centre, and the soffit behind them. The texture climbs the arc, so its courses become the stones.
export function archPrim(rx, ry, y1, band, proud, depth, N) {
  const g = { p: [], n: [], u: [], i: [], s: [] }, L = PI * (rx + ry) / 2, C = Math.max(5, Math.round(L / .5) | 1) * .5, at = (a, r) => [Math.cos(a) * (rx + r), y1 + Math.sin(a) * (ry + r)], q = (P, n, U, S) => { const k = g.p.length / 3; P.forEach((p, i) => { g.p.push(...p); g.n.push(...n[i]); g.u.push(...U[i]); g.s.push(S[i]); }); g.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }, F = [0, 0, 1], e = .012;
  for (let i = 0; i < N; i++) { const a = PI - i * PI / N, b = PI - (i + 1) * PI / N, v = .014 + C * i / N, w = .014 + C * (i + 1) / N, [A, B, A1, B1, Ae, Be] = [at(a, e), at(b, e), at(a, band), at(b, band), at(a, 0), at(b, 0)], o = (t, s) => [Math.cos(t) * s, Math.sin(t) * s, 0], oa = o(a, 1), ob = o(b, 1), ia = o(a, -1), ib = o(b, -1);
    q([[...A, proud], [...B, proud], [...B1, proud], [...A1, proud]], [F, F, F, F], [[.06, v], [.06, w], [.06 + band, w], [.06 + band, v]], [1, 1, .92, .92]); q([[...A1, proud], [...B1, proud], [...B1, 0], [...A1, 0]], [oa, ob, ob, oa], [[.45, v], [.45, w], [.48, w], [.48, v]], [1, 1, .8, .8]);
    q([[...Ae, proud - e], [...Be, proud - e], [...B, proud], [...A, proud]], [ia, ib, F, F], [[.04, v], [.04, w], [.06, w], [.06, v]], [.9, .9, 1, 1]); q([[...Ae, -depth], [...Be, -depth], [...Be, proud - e], [...Ae, proud - e]], [ia, ib, ib, ia], [[depth + .5, v], [depth + .5, w], [.5, w], [.5, v]], [.5, .5, .8, .8]); }
  return g;
}
const quad = (w, h, [u0, v0, u1, v1], flip = false) => ({ p: [-w / 2, 0, 0, w / 2, 0, 0, w / 2, h, 0, -w / 2, h, 0], n: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], u: flip ? [u1, v0, u0, v0, u0, v1, u1, v1] : [u0, v0, u1, v0, u1, v1, u0, v1], i: [0, 1, 2, 0, 2, 3] });
const LIT = new Set(['w0', 'w1', 'w2', 'c0', 'dm']);
const _p = new THREE.Vector3();
export const pane = (b, c, p, off) => { _p.set(...p).applyMatrix4(b.mat); const k = roomId(Math.abs(_p.x * .731 + _p.z * .417 + _p.y * .193) % 1, off); return [c[0] + k, c[1], c[2] + k, c[3]]; };
export const win = (b, K, name, w, h, p, o = {}) => b.noShadow(() => b.add(quad(w, h, LIT.has(name) ? pane(b, K.cells[name], p) : K.cells[name], o.flip), 'windows', b.xf(p, o), { uv: 'keep' }));
export const rail = (b, L, z, y, h = .95, m0 = 0, m1 = 0) => b.noShadow(() => { b.add(stripPrim(L, [[z, y], [z, y + h]], m0, m1, h), 'iron', null, { uv: 'keep' }); b.add(stripPrim(L, [[z + .03, y + h - .01], [z + .03, y + h + .04], [z - .03, y + h + .04], [z - .03, y + h - .01]], m0, m1), 'iron_black', null); });

// ---- facades ------------------------------------------------------------------------------------------------
export const FL = [4.2, 3.4, 3.5, 3.2, 3.1, 2.8];
const SHOPCOL = ['shop_green', 'shop_red', 'shop_blue', 'shop_black', 'shop_cream'], AWN = ['awning_red', 'awning_green', 'awning_cream'];
// Runs along world points a -> c with the street on the left hand seen from above (east-going faces south).
// o: bays, floors (heights), y0, ground 'shops' | 'plain' | 'none', m0/m1 mitres, open(i, f) -> { w, y0, y1, frame } real opening | 'blank', lit, seed, roof
export function facade(b, K, a, c, o = {}) {
  const { A } = K, dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx), F = o.floors || FL, n = o.bays || Math.max(1, Math.round(L / 2.62)), w = L / n, R = makeRng((o.seed || 1) * 97 + Math.round(a[0] * 7 + a[1] * 13)), m0 = o.m0 || 0, m1 = o.m1 || 0, th = .4, far = !!o.far, low = lowDetail(), S = o.mat || 'limestone';
  const T = F.reduce((p, q) => p + q, 0), open = o.open || (() => null), strip = (name, pts, oo) => b.add(stripPrim(L, pts, m0, m1), name, null, oo), shutters = R() < .6, low2 = low && !far, TONES = [[1, .99, .97], [.9, .9, .92], [1, .95, .88], [.82, .81, .8], [.97, .97, .99], [.93, .87, .8]], first = R.int(0, 5), house = []; { let q = 0, t = first; while (q < n) { const l = n - q < 7 ? n - q : R.int(3, 5); for (let i = 0; i < l; i++) house.push([t % 6, i === 0 && q > 0]); q += l; t += R.int(1, 4); } } const keep = [b.tone, b.detail]; if (b.proxy) { b.at((a[0] + c[0]) / 2, o.y0 || 0, (a[1] + c[1]) / 2, ry, () => b.shadowBox(L + .3, T, .4, [0, 0, -.3])); b.detail = true; }
  b.at((a[0] + c[0]) / 2, o.y0 || 0, (a[1] + c[1]) / 2, ry, () => {
    let y = 0; const bays = [];
    for (let f = 0; f < F.length; f++) {
      const h = F[f], runs = []; let run = null;
      for (let i = 0; i < n; i++) {
        const X = -L / 2 + (i + .5) * w, op = open(i, f), lid = f === 0 ? .62 : f === 1 || f === 4 ? .5 : .74, wall = (hw, y0, y1, dep = .3, arch = 0) => b.add(holePrim(w, h, hw, y0, y1, dep, arch, lid), S, b.xf([X, y, 0], {}), { uv: 'world' });
        b.tone = TONES[house[i][0]]; if (house[i][1] && f && !far) b.box('zinc', [.09, h, .09], [X - w / 2, y, .1], { c: 0 }); // rainwater pipe where two houses meet
        if (op && op !== 'blank') { if (!f) bays[i] = { t: 'open', occ: op.w / 2 }; wall(op.w, op.y0 || 0, op.y1, th, op.arch || 0); const s = (w - op.w) / 2, top = op.y1; for (const q of [-1, 1]) { b.solid(s, h, th, X + q * (op.w + s) / 2, y, -th / 2, { nav: f > 0, cover: f === 0 }); if (!f) b.solid(s, h - .6, th, X + q * (op.w + s) / 2, y, -th / 2, { collide: false }); } b.solid(op.w, h - top, th, X, y + top, -th / 2, { nav: false }); if (op.y0) b.solid(op.w, op.y0, th, X, y, -th / 2, { cover: true }); run = null; continue; }
        if (!run) runs.push(run = [i, i + 1]); else run[1] = i + 1;
        if (op === 'blank') { b.add({ p: [-w / 2, 0, 0, w / 2, 0, 0, w / 2, h, 0, -w / 2, h, 0], n: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], u: [0, 0, w, 0, w, h, 0, h], i: [0, 1, 2, 0, 2, 3] }, S, b.xf([X, y, 0], {}), { uv: 'world' }); continue; }
        if (f === 0 && o.ground !== 'none') {
          const r = R(), t = o.kind?.(i) || (o.ground === 'plain' ? (r < .16 ? 'door' : 'window') : r < .72 ? 'shop' : r < .82 ? 'door' : 'roll');
          if (t !== 'shop' && t !== 'roll') bays[i] = { t, occ: t === 'door' ? .93 : .6 }; if (t === 'shop' || t === 'roll') { const hw = w - .5, col = o.star === i ? 'shop_green' : SHOPCOL[(i * 3 + (o.seed || 0)) % SHOPCOL.length], ht = Math.min(3.1, h - .8); bays[i] = { t, occ: hw / 2, hw, ht, col }; const star = o.star === i, on = R() < (o.shopLit ?? .46) || star; wall(hw, 0, ht + .62, t === 'shop' ? .47 : .36);
            if (t === 'roll') win(b, K, 'roll', hw, ht, [X, y, -.2]); else { const kind = o.sign?.type?.(i) || STOCK[R.int(0, 6)], ty = star ? (hatter(b, K, X, y, hw, ht), 2) : far ? ROOM[kind] : display(b, kind, hw, X, y + .64, on, R); b.noShadow(() => { b.add(roomPrim(hw, .6, ht + .1, ty + 4 * R.int(0, 3) + (on ? star ? 32 : 16 : 0)), 'shoproom', b.xf([X, y, -.45], {}), { uv: 'keep' }); b.add({ p: [-hw / 2, .62, 0, hw / 2, .62, 0, hw / 2, ht, 0, -hw / 2, ht, 0], n: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], u: [0, 0, 1, 0, 1, 1, 0, 1], i: [0, 1, 2, 0, 2, 3] }, 'shopglass', b.xf([X, y, -.1], {})); b.box(on ? 'disp_brown' : 'car_trim', [hw, .04, .36], [X, y + .6, -.27], { c: 0 }); }); b.box(col, [hw, .62, .1], [X, y, -.12], { c: far ? 0 : .015 }); for (const q of [-1, 0, 1]) b.box(col, [q ? .1 : .055, ht - .6, .1], [X + q * (hw / 2 - .05), y + .6, -.12], { c: far ? 0 : .012 }); if (on) K.lamp([X, y + 1.9, .5], [0xffd2a0, 0xffbe80, 0xe6dcff, 0xffc890][R.int(0, 3)], 3, 5, 'shop', b); }
            b.box(col, [hw + .16, .52, .2], [X, y + ht + .06, -.06], { c: far ? 0 : .02 }); b.box(col, [hw + .3, .08, .34], [X, y + ht + .58, .04], { c: far ? 0 : .02 }); if (o.sign) o.sign(b, i, X, y + ht + .32, .05, hw); if (t === 'shop' && R() < .42) { const m = R.pick(AWN); b.add(stripPrim(hw, [[1.25, ht - .62], [1.25, ht - .4], [.02, ht + .04]]), m, b.xf([X, y, 0], {})); b.add(stripPrim(hw, [[.02, ht], [1.24, ht - .44]].reverse()), m, b.xf([X, y, 0], { })); } }
          else if (t === 'door') { wall(1.36, 0, 3.05, .34); win(b, K, R() < .5 ? 'door' : 'door2', 1.36, 3.05, [X, y, -.3]); if (!far) for (const q of [-1, 1]) { b.box(S, [.2, 3.05, .12], [X + q * .8, y, .04], { uv: 'world', c: .02 }); b.box(S, [.26, .34, .24], [X + q * .8, y + 2.86, .1], { uv: 'world', c: .04 }); } b.box(S, [1.8, .22, .3], [X, y + 3.16, .06], { uv: 'world', c: .03 }); }
          else { wall(1.15, 1.05, 3.05, .38); win(b, K, R() < .2 ? 'w0' : R() < .12 ? 'w2' : 'd1', 1.15, 2, [X, y + 1.05, -.34]); b.box(S, [1.4, .1, .22], [X, y + .95, .06], { uv: 'world', c: .02 }); if (!far) b.noShadow(() => b.add(stripPrim(1.15, [[-.04, 1.1], [-.04, 2]], 0, 0, .9), 'iron', b.xf([X, y, 0], {}), { uv: 'keep' })); }
        } else if (f > 0 || o.ground === 'none') {
          const top = f === F.length - 1, hh = top ? 1.75 : f === 1 ? 2.55 : 2.35, y0 = top ? .55 : .12, ww = top ? 1 : 1.12; wall(ww, y0, y0 + hh, .4); const lit = R() < (o.lit ?? .32), nm = lit ? R.pick(['w0', 'w1', 'w2', 'w1', 'w0', 'c0', 'dm', 'dm', 'w2', 'dm']) : R.pick(['d0', 'd1', 'd2']); win(b, K, nm, ww, hh, [X, y + y0, -.36], { flip: R() < .5 }); if (!far) { const k = (i * 7 + f * 3 + (o.seed || 0)) % 4; if (k < 3) K.A.put(b, 'soot' + (k & 1), [X, y - .57, .004], { w: ww + .5, h: .8, flip: k > 1 }); }
          if (!far) { const s = .11; for (const q of [-1, 1]) b.add(stripPrim(hh, [[0, 0], [.05, 0], [.05, s], [0, s]].map(([z, u]) => [z, u - s / 2])), S, b.xf([X + q * (ww / 2 + s / 2), y + y0 + hh / 2, 0], { rz: PI / 2 }), { uv: 'keep', detail: true }); b.add(stripPrim(ww + .5, [[0, 0], [.07, .02], [.07, .16], [.16, .22], [.16, .27], [0, .3]]), S, b.xf([X, y + y0 + hh, 0], {}), { uv: 'keep', detail: true }); }
          if (shutters && !top && f !== 1 && (!far || f < 3)) for (const q of [-1, 1]) { const g = quad(.52, hh, K.cells[['sh', 'sh1', 'sh', 'sh2', 'sh', 'sh1'][house[i][0]]]); b.noShadow(() => b.add(g, 'windows', b.xf([X + q * (ww / 2 + .28), y + y0, .05], {}), { uv: 'keep' })); }
          if (f > 1 && f !== 2 && !top && !far) b.noShadow(() => { b.add(stripPrim(ww + .1, [[.09, .1], [.09, .82]], 0, 0, .72), 'iron', b.xf([X, y, 0], {}), { uv: 'keep' }); if (R() < .3) { b.box('terracotta', [.86, .17, .2], [X, y + .3, .2], { c: 0 }); b.box('leaves_dark', [.94, .2, .28], [X, y + .45, .22], { c: .06 }); for (let k = 0; k < 4; k++) b.box('awning_red', [.09, .08, .09], [X - .36 + k * .24 + R() * .06, y + .56 + R() * .07, .26], { c: 0, ry: R() }); } });
        }
      }
      for (const [i, j] of runs) { const lo = f ? h : h - .6, X = -L / 2 + (i + j) / 2 * w; b.solid((j - i) * w, lo, th, X, y, -th / 2, { nav: f === 0, cover: f === 0 }); if (!f) b.solid((j - i) * w, .6, th, X, y + lo, -th / 2, { nav: false }); } // nav gives walls a pointed top, which must stay under the floor above
      if (!f && !far && o.ground !== 'none') { b.tone = null; streetWall(b, K, { L, w, h, bays, breaks: house.map((q) => q[1]), seed: (o.seed || 1) }); }
      b.tone = TONES[first]; // ledges between floors, running balconies on the second and fifth
      if (f === 0) strip(S, [[0, h - .34], [.12, h - .3], [.2, h - .1], [.2, h], [0, h + .02]], { uv: 'keep' }); else if (f < F.length - 1) strip(S, [[0, h + y - .16], [.09, h + y - .1], [.09, h + y], [0, h + y + .02]], { uv: 'keep' });
      if ((f === 2 || f === 5 || (F.length < 6 && f === F.length - 1)) && !o.noBalc) { const d = f === 2 ? .86 : .62; if (b.proxy) b.detail = false; strip(S, [[0, y - .2], [d - .1, y - .15], [d, y - .1], [d, y + .03], [0, y + .03]], { uv: 'keep' }); if (b.proxy) b.detail = true; rail(b, L, d - .06, y + .03, .92, m0, m1); if (!far) for (let i = 0; i <= n; i += low ? 2 : 1) b.box(S, [.2, .42, d * .7], [-L / 2 + i * w, y - .56, d * .3], { uv: 'world', c: .04 }); }
      y += h;
    }
    strip(S, [[0, T - .42], [.1, T - .38], [.14, T - .2], [.42, T - .1], [.48, T + .06], [.48, T + .14], [-.1, T + .16]], { uv: 'keep' });
    if (o.roof !== false) mansard(b, K, L, T + .12, n, w, m0, m1, R, o);
  }); [b.tone, b.detail] = keep; return T;
}
function mansard(b, K, L, T, n, w, m0, m1, R, o) {
  const h = 3.1, d = o.depth || 6; b.add(stripPrim(L, [[-.08, T], [-.2, T + .3], [-1.25, T + h], [-1.15, T + h + .06], [-1.3, T + h + .14], [-d, T + h + 1]], m0, m1), 'zinc', null, {}); const low = lowDetail();
  for (let i = 0; i < n; i++) { if ((i + (o.seed || 0)) % 2 && !o.dense) continue; const X = -L / 2 + (i + .5) * w; b.box('zinc', [1.36, 1.95, 1.25], [X, T + .45, -.86], { c: low ? 0 : .03 }); win(b, K, R() < .36 ? R.pick(['w0', 'w2', 'dm']) : 'd0', .98, 1.6, [X, T + .55, -.225]); b.box('zinc', [1.6, .12, 1.5], [X, T + 2.4, -.8], { c: low ? 0 : .03 }); }
  // chimney stacks with rows of terracotta pots
  for (let x = -L / 2 + 3.5 + R() * 3; x < L / 2 - 2; x += 8 + R() * 5) { b.box('brick', [.62, 3.4, 2.4], [x, T + h - .6, -2.9], { uv: 'world', c: 0 }); b.box('limestone', [.74, .16, 2.55], [x, T + h + 2.8, -2.9], { uv: 'world', c: low ? 0 : .02 }); for (let k = 0; k < 5; k++) b.cyl('terracotta', .13, .55 + R() * .25, [x, T + h + 2.94, -3.85 + k * .47], { r2: .1, seg: low ? 5 : 10, open: low, c: 0 }); if (R() < .5) { b.cyl('metal_dark', .02, 2.6, [x, T + h + 3, -2], { seg: 5 }); for (const y of [1.6, 1.9, 2.2]) b.box('metal_dark', [1.1, .02, .02], [x, T + h + 3 + y, -2], { c: 0 }); } }
}
// A chain of facades with mitred corners. segs[i] are the options of side i.
export function facades(b, K, pts, segs, closed = false) {
  const n = pts.length - 1, ang = (i) => Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]), miter = (i, j) => { let t = -(ang(j) - ang(i)); while (t > PI) t -= 2 * PI; while (t < -PI) t += 2 * PI; return Math.tan(Math.max(-1.3, Math.min(1.3, t)) / 2); };
  for (let i = 0; i < n; i++) facade(b, K, pts[i], pts[i + 1], { m0: i ? miter(i - 1, i) : closed ? miter(n - 1, 0) : 0, m1: i < n - 1 ? miter(i, i + 1) : closed ? miter(n - 1, 0) : 0, ...segs[i] });
}

// ---- arcade -------------------------------------------------------------------------------------------------
export const ARC = { pitch: 3.4, pier: .7, spring: 3.1, H: 5.4, d: .85 };
// Arcade along X from bay k0 to k1 (centres at k * pitch), street face at z, walk behind it `walk` metres deep.
export function arcade(b, K, z, k0, k1, { walk = 3.6, lampEvery = 2 } = {}) {
  const { pitch: p, pier, spring, H, d } = ARC, r = (p - pier) / 2, zb = z + d + walk, low = lowDetail(), AS = low ? 16 : 26;
  b.at(0, 0, z, PI, () => { // local +Z looks at the street (north), local x is mirrored
    for (let k = k0; k <= k1; k++) b.cast(() => {
      const X = -k * p; b.add(holePrim(p, H, r * 2, 0, spring, d, r, 1, AS, false), 'limestone', b.xf([X, 0, 0], {}), { uv: 'world' }); b.noShadow(() => b.add(archPrim(r, r, spring, .4, .03, d, AS), 'limestone', b.xf([X, 0, 0], {}), { uv: 'keep' })); b.noShadow(() => b.at(X, 0, -d, PI, () => b.add(holePrim(p, H, r * 2, 0, spring, .01, r, 1, AS, false), 'limestone', null, { uv: 'world' })));
      b.box('limestone', [.36, .62, d + .16], [X, spring + r - .06, -d / 2], { uv: 'world', c: .03 }); // keystone
      const px = X + p / 2; for (const [y, h, e, t] of [[0, .5, .06, .62], [spring - .2, .07, .03, 1], [spring - .13, .08, .06, 1], [spring - .05, .06, .09, 1]]) { const old = b.tone; if (t < 1) b.tone = [t, t * .97, t * .92]; b.box('limestone', [pier + e * 2, h, d + e * 2], [px, y, -d / 2], { uv: 'world', c: .025 }); b.tone = old; }
      for (const q of [-1, 1]) for (const Z of [0, -d]) b.box('limestone', [.034, spring - .2 - .5, .034], [px + q * pier / 2, .5, Z], { uv: 'world', c: 0, ry: PI / 4 }); // worn arris
      pierDressing(b, K, k, px, pier, d); b.solid(pier, H, d, px, 0, -d / 2, { cover: true }); b.solid(p, H - spring - r, d, X, spring + r, -d / 2, { nav: false }); for (const q of [-1, 1]) b.solid(r * .32, r * .75, d, X + q * r * .84, spring + r * .3, -d / 2, { nav: false });
      // flat plaster ceiling between transverse arches, one per pier
      const hz = walk / 2, C = spring + r + .28, rib = .5; b.noShadow(() => b.plane('limestone', p, walk, [X, C, -d - hz], { rx: PI / 2, uv: 'world' })); b.at(px, 0, -d - hz, PI / 2, () => { const E = C - spring + .12, g = holePrim(walk, C, walk - .5, 0, spring - .35, rib, E, 1, AS, false); b.noShadow(() => b.add(archPrim(walk / 2 - .25, E, spring - .35, .2, .02, rib, AS), 'limestone', b.xf([0, 0, rib / 2], {}), { uv: 'keep' })); for (const [z, y] of [[rib / 2, 0], [rib / 2, PI]]) b.at(0, 0, y ? -z : z, y, () => b.add(y ? holePrim(walk, C, walk - .5, 0, spring - .35, .01, E, 1, AS, false) : g, 'limestone', null, { uv: 'world' })); });
      for (const q of [0, 1]) b.at(X, 0, -d - (q ? walk : 0), q ? 0 : PI, () => b.add(stripPrim(p, [[0, C - .22], [.05, C - .2], [.07, C - .1], [.16, C - .03], [.16, C]]), 'limestone', null, { uv: 'world' }));
      if (k % lampEvery === 0) { K.lantern(b, X, 3.35, -d - hz, spring + r + .28 - 3.97); K.lamp([X, 3.55, -d - hz], 0xffbe7c, 9, 9, 'lantern', b); }
    }, () => { const X = -k * p; b.caster(holePrim(p, H, r * 2, 0, spring, d, r, 1, 6), new THREE.Matrix4().copy(b.mat).multiply(b.xf([X, 0, 0], {}))); b.shadowBox(p, .2, .1, [X, H - .2, -d - walk]); });
    const L = (k1 - k0 + 1) * p, cx = -(k0 + k1) / 2 * p; b.solid(L, .4, walk + .4, cx, H - .2, -d - walk / 2, { nav: false });
    b.add(stripPrim(L, [[0, H - .3], [.14, H - .26], [.24, H - .06], [.24, H + .04], [0, H + .06]]), 'limestone', b.xf([cx, 0, 0], {}), { uv: 'world' });
  });
  return { zb };
}
