import * as THREE from 'three';
import { Builder } from '../builder.js';
import { createKit } from '../common.js';
import { buildColliders, buildNav, buildCover } from '../collision.js';
import { createDynamics } from '../dynamics.js';
import { makeRng } from '../../core/rng.js';
import { createWindows, facades, facade, arcade, stripPrim, win, rail, holePrim, FL, ARC } from '../kit/haussmann.js';
import * as S from '../kit/street.js';
import { car, CARS } from '../kit/cars.js';
import { wallRun } from '../kit/buildings.js';
import { sandbags, jersey, crate, railing, steelStair } from '../kit/props.js';
const PI = Math.PI, HP = PI / 2;

// Place de la Bastille by night, compressed: a round square to the north, a cross street, and an arcaded street to the south.
// Ground 0 is the pavement; roadways lie 14 cm lower.
export const B = { x0: -48, x1: 40, z0: -50, z1: 34.4 };
const SQ = { x: 0, z: -26, r: 24, ring: 19.2, isle: 8.6 }, ROAD = -.14, F1 = FL[0];
const ARRIVE = { x: 33, z: -28.4 }; // the armoured van stops here, nose to the column
const N_ARC = [[-23.2, -32], [-19, -40.7], [-11, -47.3], [0, -50], [11, -47.3], [19, -40.7], [23.2, -32]];
const SIGNS = ['MAISON ORVELLE', 'LIBRAIRIE TASSEL', 'BOULANGERIE VIREVAL', 'CHAPELLERIE DUVANEL', 'HORLOGERIE MIRANCOURT', 'FLEURS ODALINE', 'VINS & SPIRITUEUX', 'PAPETERIE', 'TAILLEUR', 'ANTIQUITÉS'];

function art({ c, R, reg, txt, wear }) {
  const serif = (s, x, y, size, col, max) => { c.fillStyle = col; c.font = `bold ${size}px Georgia, "Liberation Serif", serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.letterSpacing = '3px'; c.fillText(s, x, y, max); c.letterSpacing = '0px'; };
  SIGNS.forEach((s, i) => reg('sg' + i, 2, .36, 420, 72, (w, h) => { serif(s, w / 2 + 1, h * .55 + 2, h * .62, 'rgba(0,0,0,.6)', w * .94); serif(s, w / 2, h * .55, h * .62, '#e2c377', w * .94); }));
  reg('sgcafe', 4, .5, 640, 78, (w, h) => { serif('CAFÉ LE CORMORAN', w / 2, h * .56, h * .74, '#f0d48c', w * .96); });
  [['bast', 'PLACE DE LA', 'BASTILLE', '4'], ['riv', 'RUE DE', 'RIVOLI', '4'], ['sant', 'RUE', 'SAINT-ANTOINE', '4'], ['court', 'PASSAGE', 'DES TONNELIERS', '4']].forEach(([n, a, b, q]) => reg('st_' + n, .95, .55, 230, 134, (w, h) => { c.fillStyle = '#0d3b27'; c.fillRect(0, 0, w, h); c.fillStyle = '#10296b'; c.fillRect(9, 9, w - 18, h - 18); c.strokeStyle = 'rgba(240,240,232,.85)'; c.lineWidth = 2; c.strokeRect(11, 11, w - 22, h - 22); txt(q + 'e Arrt', w / 2, h * .2, h * .13, '#f1efe4', { weight: 'normal' }); txt(a, w / 2, h * .43, h * .2, '#f1efe4', { max: w * .8 }); txt(b, w / 2, h * .7, h * .29, '#f1efe4', { max: w * .84 }); }));
  reg('metro', 2.3, .5, 420, 92, (w, h) => { c.fillStyle = '#d9b45c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1d4a35'; c.lineWidth = 7; c.strokeRect(3, 3, w - 6, h - 6); c.save(); c.translate(w / 2, h * .56); c.scale(1.3, 1); serif('MÉTRO', 0, 0, h * .72, '#1d4a35', w * .7); c.restore(); });
  reg('station', 3, .7, 460, 108, (w, h) => { c.fillStyle = '#e8e6dc'; c.fillRect(0, 0, w, h); c.fillStyle = '#143a86'; c.fillRect(6, 6, w - 12, h - 12); txt('BASTILLE', w / 2, h * .54, h * .62, '#f3f1e8', { sp: 8, max: w * .9 }); });
  reg('press', 1.8, .26, 360, 52, (w, h) => txt('JOURNAUX  ·  REVUES', w / 2, h * .55, h * .62, '#e6d9a8', { sp: 3, max: w * .96 }));
  const posters = [['#7a1c1c', '#efd9a0', 'LE GRAND', 'VERTIGE', 'THÉÂTRE DES LANTERNES'], ['#12324a', '#f0b24a', 'NUIT', 'ORCHESTRE', 'SALLE AUBIGNAC'], ['#d9cfb2', '#1f2b26', 'SALON', 'DES ROSES', 'JARDIN COUVERT'], ['#1c2a1e', '#e2693a', 'CIRQUE', 'MALVOISIN', 'TOUS LES SOIRS']];
  posters.forEach(([bg, fg, a, b, d], i) => reg('poster' + i, .92, 1.7, 180, 332, (w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = fg; c.lineWidth = 3; c.strokeRect(8, 8, w - 16, h - 16); c.globalAlpha = .9; c.fillStyle = fg; if (i === 0) { for (let k = 0; k < 9; k++) { c.globalAlpha = .12 + k * .09; c.beginPath(); c.arc(w / 2 + Math.sin(k) * 10, h * .5, 74 - k * 8, 0, 7); c.lineWidth = 4; c.stroke(); } } else if (i === 1) { c.beginPath(); c.arc(w * .62, h * .44, 46, 0, 7); c.fill(); for (let k = 0; k < 6; k++) c.fillRect(26 + k * 9, h * (.4 + k * .035), 4, h * .3); } else if (i === 2) { for (let k = 0; k < 16; k++) { c.fillStyle = k % 3 ? '#a33a44' : '#4c6b3c'; c.beginPath(); c.arc(w * .5 + Math.cos(k * 2.4) * k * 4, h * .5 + Math.sin(k * 2.4) * k * 4, 13, 0, 7); c.fill(); } } else { c.beginPath(); c.moveTo(w / 2, h * .28); c.lineTo(w * .88, h * .46); c.lineTo(w * .12, h * .46); c.fill(); for (let k = 0; k < 5; k++) { c.globalAlpha = k % 2 ? .3 : .85; c.fillRect(w * .16 + k * w * .136, h * .47, w * .136, h * .22); } } c.globalAlpha = 1; serif(a, w / 2, h * .12, 25, fg, w * .8); serif(b, w / 2, h * .2, 27, fg, w * .84); txt(d, w / 2, h * .9, 13, fg, { max: w * .84 }); wear(w, h, 60, .5); }));
  reg('zebra', 4, .5, 300, 38, (w, h) => { c.fillStyle = 'rgba(206,203,192,.92)'; c.fillRect(0, 0, w, h); wear(w, h, 150, .35); });
  reg('dash', .14, 2.4, 14, 150, (w, h) => { c.fillStyle = 'rgba(200,197,186,.85)'; c.fillRect(0, 0, w, h); wear(w, h, 60, .4); });
  reg('menu', .6, .9, 110, 165, (w, h) => { c.fillStyle = '#131512'; c.fillRect(0, 0, w, h); txt('Ce soir', w / 2, 20, 18, '#e8e2cf', { weight: 'normal' }); c.fillStyle = 'rgba(232,226,207,.75)'; for (let i = 0; i < 8; i++) c.fillRect(14, 42 + i * 14, 40 + R() * 40, 2.4); });
}

// Flat visual ground split round rectangular holes.
function carve(r, holes) { let out = [r]; for (const h of holes) out = out.flatMap(([a, c, d, e]) => { const x0 = Math.max(a, h[0]), x1 = Math.min(c, h[1]), z0 = Math.max(d, h[2]), z1 = Math.min(e, h[3]); if (x0 >= x1 || z0 >= z1) return [[a, c, d, e]]; return [[a, c, d, z0], [a, c, z1, e], [a, x0, z0, z1], [x1, c, z0, z1]].filter((q) => q[1] - q[0] > .01 && q[3] - q[2] > .01); }); return out; }
const flat = (b, mat, [a, c, d, e], y) => b.noShadow(() => b.plane(mat, c - a, e - d, [(a + c) / 2, y, (d + e) / 2], { rx: -HP, uv: 'world' }));

// Métro: two stairs in the ring pavement joined by a tiled passage under the square.
const ME = { z: -39, top: 16.3, foot: 10, y: -3.8, w: 2.6, hall: 4 };
const HOLES = [-1, 1].map((s) => [Math.min(s * ME.top, s * ME.foot), Math.max(s * ME.top, s * ME.foot), ME.z - ME.w / 2, ME.z + ME.w / 2]);

function ground(b, K) {
  const all = [B.x0 - 42, B.x1 + 42, B.z0 - 4, B.z1 + 3]; for (const r of carve(all, HOLES)) b.solid(r[1] - r[0], 1.06, r[3] - r[2], (r[0] + r[1]) / 2, ROAD - 1.06, (r[2] + r[3]) / 2, { walk: true });
  const setts = [[-24.4, 24.4, -50.4, -1.4], [-48.4, -24.4, -32.4, -19.6], [24.4, 82, -32.4, -19.6], [-7.2, 7.2, -1.4, 14.4], [-41, -7.2, -19.6, 14.4]]; for (const s of setts) for (const r of carve(s, HOLES)) flat(b, 'setts', r, ROAD);
  for (const r of [[-90, 82, 14.4, 31], [-48.4, -41, -19.6, 14.4], [33, 40.4, -19.6, 14.4]]) flat(b, 'yard', r, ROAD);
  const pave = (x0, x1, z0, z1, kerb = '') => { flat(b, 'paving', [x0, x1, z0, z1], 0); b.solid(x1 - x0, .4, z1 - z0, (x0 + x1) / 2, -.4, (z0 + z1) / 2, { walk: true }); const k = (w, d, x, z) => b.box('kerb', [w, .3, d], [x, -.29, z], { c: .025, uv: 'world' }); if (kerb.includes('s')) k(x1 - x0, .28, (x0 + x1) / 2, z1 - .13); if (kerb.includes('n')) k(x1 - x0, .28, (x0 + x1) / 2, z0 + .13); if (kerb.includes('e')) k(.28, z1 - z0, x1 - .13, (z0 + z1) / 2); if (kerb.includes('w')) k(.28, z1 - z0, x0 + .13, (z0 + z1) / 2); };
  pave(-41, -4.4, 14, 17, 's'); pave(4.4, 33, 14, 17, 's'); pave(B.x0 - 1.4, B.x1, 27, B.z1 + .4, 'n'); pave(-7, -4.4, -2.6, 14, 'e'); pave(4.4, 7, -2.6, 14, 'w'); pave(-42.4, -41, -20, 17, 'w'); pave(-48, -46.8, -32, 14, 'e'); pave(33, 34.3, -20, 17, 'e'); pave(38.8, 40, -20, 14, 'w');
  pave(-46.8, -23.2, -32, -30.4, 's'); pave(23.2, 40, -32, -30.4, 's'); pave(-41, -24, -21.6, -20, 'n'); pave(24, 34.3, -21.6, -20, 'n'); pave(B.x0 - 42, B.x0 - 1.4, 27, 31, 'n'); pave(B.x1, 82, 27, 31, 'n'); pave(B.x0 - 42, B.x0, 12, 16.4, 's'); pave(B.x1, 82, 12, 16.4, 's');
  // ring pavement in sectors, open where streets enter
  const N = 48, da = 2 * PI / N, open = (x, z) => (Math.abs(x) < 5.4 && z > SQ.z) || (Math.abs(x) > 15 && z > -30.6 && z < -21.4), plat = (x, z) => Math.abs(z - ME.z) < 3.3 && Math.abs(x) > 8.6 && Math.abs(x) < 19;
  for (let i = 0; i < N; i++) { const a = (i + .5) * da, r0 = SQ.ring, r1 = 26.2, rm = (r0 + r1) / 2, x = SQ.x + Math.cos(a) * r0, z = SQ.z + Math.sin(a) * r0; if (open(x, z)) continue; const mx = SQ.x + Math.cos(a) * rm, mz = SQ.z + Math.sin(a) * rm, out = HOLES.some((h) => { for (let t = r0 - .6; t < r1; t += .4) for (const e of [-.5, -.25, 0, .25, .5]) { const X = Math.cos(a + e * da) * t, Z = SQ.z + Math.sin(a + e * da) * t; if (X > h[0] - .25 && X < h[1] + .25 && Z > h[2] - .25 && Z < h[3] + .25) return true; } return false; });
    b.at(mx, 0, mz, -a + HP, () => { const w0 = 2 * r0 * Math.tan(da / 2), w1 = 2 * r1 * Math.tan(da / 2), l = r1 - r0; if (!out) { b.noShadow(() => b.add({ p: [-w0 / 2, 0, -l / 2, w0 / 2, 0, -l / 2, w1 / 2, 0, l / 2, -w1 / 2, 0, l / 2], n: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], u: [0, 0, 1, 0, 1, 1, 0, 1], i: [0, 2, 1, 0, 3, 2] }, 'paving', null, { uv: 'world' })); b.box('kerb', [w0 + .01, .3, .28], [0, -.288, -l / 2 + .14], { c: .025 }); b.solid(w1, .4, l, 0, -.4, 0, { walk: true }); } });
  }
  for (const s of [-1, 1]) for (const r of carve([Math.min(s * 9, s * 19.6), Math.max(s * 9, s * 19.6), -42.2, -35.8], HOLES)) { flat(b, 'paving', r, .004); b.solid(r[1] - r[0], .4, r[3] - r[2], (r[0] + r[1]) / 2, -.4, (r[2] + r[3]) / 2, { walk: true }); } for (const s of [-1, 1]) { b.box('kerb', [.28, .3, 6.4], [s * 9.13, -.286, ME.z], { c: .025 }); for (const z of [-42.07, -35.93]) b.box('kerb', [10.6, .3, .28], [s * 14.3, -.286, z], { c: .025 }); }
  // central island
  b.lathe('kerb', [[SQ.isle, ROAD], [SQ.isle, -.02], [SQ.isle - .02, 0], [SQ.isle - .3, 0]], [SQ.x, 0, SQ.z], { seg: 48 }); b.noShadow(() => b.lathe('setts', [[SQ.isle - .3, .001], [6, .001]], [SQ.x, 0, SQ.z], { seg: 48, uv: 'world' })); for (let k = 0; k < 8; k++) b.solid(SQ.isle * 2 * Math.tan(PI / 16) * .99, .4, SQ.isle * 1.99, SQ.x, -.4, SQ.z, { ry: k * PI / 8, walk: true });
  // crossings and lane marks
  const G = (n, x, z, ry, o) => K.A.ground(b, n, x, z, ry, { y: ROAD, ...o }); for (let i = 0; i < 9; i++) { G('zebra', -3.9 + i * .98, 15.6, HP, { w: 2.8 }); G('zebra', -9.2, 17.8 + i * 1.02, 0, { w: 3 }); G('zebra', 9.2, 17.8 + i * 1.02, 0, { w: 3 }); } for (let i = 0; i < 9; i++) for (const s of [-1, 1]) G('dash', s * (13.6 + i * 4.4), 22, HP); for (let i = 0; i < 9; i++) G('zebra', -3.9 + i * .98, -3.4, HP, { w: 2.6 });
}

function metro(b, K) {
  const { z, top, foot, y, w, hall } = ME, H = -1.2 - y, wall = (sx, sz, x, zz, y0, y1) => { b.box('tile', [sx, y1 - y0, sz], [x, y0, zz], { c: 0 }); b.solid(sx, y1 - y0, sz, x, y0, zz); };
  flat(b, 'paving', [-foot, foot, z - hall / 2, z + hall / 2], y); b.solid(foot * 2 + .4, .5, hall + 1, 0, y - .5, z, { walk: true }); b.noShadow(() => b.plane('wall_white', foot * 2, hall, [0, -1.205, z], { rx: HP })); for (const s of [-1, 1]) wall(foot * 2, .3, 0, z + s * (hall / 2 + .15), y - .1, -1.1);
  for (const s of [-1, 1]) { const q = (hall - w) / 2; for (const t of [-1, 1]) wall(.3, q, s * (foot + .15), z + t * (w + q) / 2, y - .1, -1.1); const L = top - foot, n = 22; for (const t of [-1, 1]) wall(L + .3, .3, s * (top + foot) / 2 + s * .1, z + t * (w / 2 + .15), y - .3, -.02);
    for (let i = 0; i < n; i++) { const h = -(i + 1) * -y / n; b.box('kerb', [L / n + .02, .5, w], [s * (top - (i + .5) * L / n), h - .5 + -y / n, z], { c: .012, uv: 'world' }); } b.ramp([s * foot, y, z], [s * top, 0, z], w, {}); for (const t of [-1, 1]) b.tube('brass', [[s * top, .9, z + t * (w / 2 - .08)], [s * foot, y + .95, z + t * (w / 2 - .08)]], .024); S.metroGate(b, K, K.A, s * top, z, s > 0 ? PI : 0, L, w); }
  for (let i = 0; i < 4; i++) { const x = -7.5 + i * 5; b.noShadow(() => b.box('globe', [1.5, .05, .16], [x, -1.27, z], { c: 0 })); K.lamp([x, -1.6, z], 0xffe2b0, 10, 7, 'metro'); } for (const s of [-1, 1]) { K.A.put(b, 'station', [s * 4, y + 1.55, z + s * -(hall / 2 - .012)], { ry: s > 0 ? 0 : PI }); K.A.put(b, 'poster1', [s * 8, y + 1.3, z + s * -(hall / 2 - .012)], { ry: s > 0 ? 0 : PI, w: 1.3, h: 1.7 }); }
  b.box('wood', [2.6, .08, .45], [0, y + .42, z - 1.6]); b.box('metal_dark', [2.2, .42, .1], [0, y, z - 1.6]); b.solid(2.6, .5, .45, 0, y, z - 1.6, { surf: 'wood' }); S.block(b, -2.4, z + 1.2, .1, y); S.block(b, 3.2, z - .7, 1.45, y);
}

// ---- blocks ----------------------------------------------------------------------------------------------------
const PL = 'limestone', slab = (b, x0, x1, z0, z1, y, mat = 'wood', th = .3) => { b.box(mat, [x1 - x0, .04, z1 - z0], [(x0 + x1) / 2, y - .04, (z0 + z1) / 2], { c: 0, uv: 'world' }); b.box('wall_white', [x1 - x0, .04, z1 - z0], [(x0 + x1) / 2, y - th, (z0 + z1) / 2], { c: 0, uv: 'world' }); b.solid(x1 - x0, th, z1 - z0, (x0 + x1) / 2, y - th, (z0 + z1) / 2, { walk: true, surf: mat === 'wood' ? 'wood' : 'concrete' }); };
const core = (b, x0, x1, z0, z1, y0, y1) => { b.box('concrete', [x1 - x0, y1 - y0, z1 - z0], [(x0 + x1) / 2, y0, (z0 + z1) / 2], { c: 0, uv: 'world' }); b.solid(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, y0, (z0 + z1) / 2, { nav: y0 < 1 }); };
const inner = (b, a, c, y0, y1, ops, mat = 'wall_white') => wallRun(b, mat, a, c, y0, y1, .12, ops, {});
const sign = (k) => (b, i, X, Y, Z, w) => { const e = K_.A; e.put(b, 'sg' + (i * 7 + k) % SIGNS.length, [X, Y, Z], { w: Math.min(w * .92, 2), h: .36 }); }; let K_ = null;

function westBlock(b, K) {
  const gate = { w: 2.3, y0: 0, y1: 3.1, arch: .42 }, door = { w: 1.3, y0: 0, y1: 2.7 }, french = { w: 1.3, y0: 0, y1: 2.6 };
  facades(b, K, [[-41, 14], [-7, 14], [-7, -3], [-18, -10], [-23, -20], [-41, -20], [-41, 14]], [
    { bays: 13, seed: 3, sign: sign(1), shops: () => null, open: (i, f) => f === 0 && i === 6 ? gate : f === 1 && (i === 10 || i === 11) ? french : null },
    { bays: 6, seed: 5, sign: sign(3), open: (i, f) => f === 0 && i === 3 ? door : f === 1 && (i === 0 || i === 1) ? { w: 1.2, y0: .75, y1: 2.6 } : null },
    { bays: 5, seed: 8, sign: sign(5), roofless: 0 }, { bays: 4, seed: 9, sign: sign(2) }, { bays: 7, seed: 4, ground: 'plain', open: (i, f) => f === 0 && i === 2 ? gate : null }, { bays: 13, seed: 6, ground: 'plain', lit: .2 }], true);
  const X0 = -41, T = 18; // courtyard x -32..-17, z -7..8
  for (const [q, m] of [[[-31.2, -16.6, -7.2, 8.2], 'setts'], [[-25.2, -22.8, 8.2, 14], 'paving'], [[-30.7, -28.2, -20, -7.2], 'paving']]) { flat(b, m, q, 0); b.solid(q[1] - q[0], .4, q[3] - q[2], (q[0] + q[1]) / 2, -.4, (q[2] + q[3]) / 2, { walk: true }); }
  // porte-cochère, passage and the masses round the court
  core(b, -40.4, -25.15, 8.45, 13.5, 0, T); core(b, -22.85, -17.2, 8.45, 13.5, 0, T); core(b, -25.15, -22.85, 8.45, 13.5, 3.9, T); core(b, -40.4, -31.5, -7.4, 8, 0, T); core(b, -40.4, -30.6, -19.5, -7.45, 0, T); core(b, -28.3, -23.4, -19.5, -7.45, 0, T); core(b, -30.6, -28.3, -19.5, -7.45, 3.6, T); core(b, -23.4, -18.6, -9.4, -7.45, 0, T); core(b, -23.4, -21, -13.6, -9.4, 0, T); core(b, -18.6, -16.6, -8.6, -7.45, 0, T); core(b, -16.55, -7.5, -2.6, 2.5, 0, T); core(b, -16.55, -14, -6.6, -2.6, 0, T); core(b, -14, -10.6, -4.6, -2.6, 0, T);
  // court elevations
  facades(b, K, [[-17, -7], [-17, 8], [-31, 8], [-31, -7], [-17, -7]], [
    { bays: 6, seed: 11, lit: .4, open: (i, f) => f === 0 && i === 4 ? door : f === 1 && i === 5 ? { w: 1.2, y0: 0, y1: 2.5 } : null },
    { bays: 5, seed: 12, lit: .25, open: (i, f) => f === 0 && i === 2 ? { ...gate, y1: 2.9 } : null }, { bays: 6, seed: 13, lit: .3 },
    { bays: 5, seed: 14, lit: .3, open: (i, f) => f === 0 && i === 0 ? { ...gate, y1: 2.9 } : null }].map((s) => ({ floors: [4.2, 3.4, 3.5, 3.2], ground: 'plain', noBalc: true, ...s, roof: false })), true);
  for (const [x0, x1, z0, z1] of [[-25.15, -22.85, 8, 14], [-30.6, -28.3, -20, -7]]) { K.lantern(b, (x0 + x1) / 2, 2.9, (z0 + z1) / 2, .5); K.lamp([(x0 + x1) / 2, 2.7, (z0 + z1) / 2], 0xffb060, 12, 8, 'lantern'); b.noShadow(() => b.plane('wall_white', x1 - x0, z1 - z0, [(x0 + x1) / 2, 3.58, (z0 + z1) / 2], { rx: HP })); for (const s of [-1, 1]) b.box(PL, [.03, 3.6, z1 - z0 - .8], [s < 0 ? x0 + .01 : x1 - .01, 0, (z0 + z1) / 2], { c: 0, uv: 'world' }); }
  // stair hall z 2.5..6.2 and the flight z 6.2..7.8
  slab(b, -16.7, -6.9, 2.5, 7.9, 0, 'paving', .3); 
  inner(b, [-16.7, 2.56], [-7.3, 2.56], 0, 3.9, []); inner(b, [-15, 6.26], [-9.1, 6.26], 0, 3.9, []); slab(b, -16.7, -7.3, 2.5, 6.2, F1, 'wood', .32); inner(b, [-16.7, 6.14], [-7.3, 6.14], F1, 7.5, []);
  { const n = 22, L = 6.8, x0 = -8.0; for (let i = 0; i < n; i++) b.box('wood', [L / n + .02, .19, 1.6], [x0 - (i + .5) * L / n, (i + 1) * F1 / n - .19, 7.05], { c: .008 }); b.ramp([x0, 0, 7.05], [x0 - L, F1, 7.05], 1.6, { surf: 'wood' }); b.solid(L * .55, 1.4, 1.5, x0 - L * .725, 0, 7.05, { collide: false }); b.tube('iron_black', [[x0, .95, 6.36], [x0 - L, F1 + .95, 6.36]], .022); }
  slab(b, -16.7, -14.8, 6.2, 7.9, F1); slab(b, -16.7, -7.3, 7.9, 13.7, F1); inner(b, [-16.7, 7.9], [-7.3, 7.9], F1, 7.5, [{ s0: .35, s1: 1.65, y0: F1, y1: F1 + 2.4 }]); inner(b, [-16.66, 7.9], [-16.66, 13.7], F1, 7.5, []); core(b, -16.7, -7.5, 2.5, 13.5, 7.55, T); core(b, -16.7, -7.4, 8, 13.5, 0, F1 - .3);
  K.lamp([-12, 2.9, 4.4], 0xffc890, 12, 8, 'room'); b.noShadow(() => b.lathe('globe', [[0, -.12], [.12, -.06], [.12, .04], [0, .1]], [-12, 3.2, 4.4], { seg: 10 })); b.cyl('iron_black', .01, .5, [-12, 3.3, 4.4], { seg: 4 }); K.lamp([-12, F1 + 2.4, 10.8], 0xffb878, 16, 8, 'room'); b.noShadow(() => b.lathe('globe', [[0, -.16], [.2, -.1], [.24, 0], [0, .06]], [-12, F1 + 2.7, 10.8], { seg: 12 }));
  // balcony over the arcaded street, bays 10 and 11
  const bx0 = -15.0, bx1 = -9.4, bz = 15.15; b.box(PL, [bx1 - bx0, .2, bz - 14], [(bx0 + bx1) / 2, F1 - .2, (bz + 14) / 2], { uv: 'world', c: .02 }); b.solid(bx1 - bx0, .2, bz - 13.6, (bx0 + bx1) / 2, F1 - .2, (bz + 13.6) / 2, { walk: true }); b.at((bx0 + bx1) / 2, F1, bz - .06, 0, () => rail(b, bx1 - bx0, 0, 0, 1)); for (const s of [-1, 1]) b.at((bx0 + bx1) / 2 + s * ((bx1 - bx0) / 2 - .03), F1, (bz + 14) / 2, HP, () => rail(b, bz - 14, 0, 0, 1)); b.solid(bx1 - bx0, 1.02, .08, (bx0 + bx1) / 2, F1, bz - .06, { surf: 'metal', cover: true }); for (const s of [-1, 1]) b.solid(.08, 1.02, bz - 14, (bx0 + bx1) / 2 + s * ((bx1 - bx0) / 2 - .03), F1, (bz + 14) / 2, { surf: 'metal' }); for (let x = bx0 + .3; x < bx1; x += 1.25) b.box(PL, [.22, .5, .8], [x, F1 - .7, 14.4], { uv: 'world', c: .05 });
  // furniture as cover
  b.box('wood', [2.2, .8, .7], [-9.2, F1, 9], { c: .02 }); b.solid(2.2, .8, .7, -9.2, F1, 9, { surf: 'wood', cover: true }); b.box('shop_red', [.9, .44, 2.1], [-15.9, F1, 11.4], { c: .06 }); b.box('shop_red', [.24, .5, 2.1], [-16.25, F1 + .4, 11.4], { c: .06 }); b.solid(.95, .85, 2.1, -15.95, F1, 11.4, { surf: 'wood' }); b.box('awning_red', [3, .012, 2.2], [-12, F1, 11], { c: 0 });
  // iron stair from the court to the landing: a second way up
  steelStair(b, -19.05, 0, .1, PI, F1, { w: 1.1, mat: 'iron_black' }); b.box('metal_floor', [2.7, .06, 1.5], [-18.3, F1 - .06, 6.9], { c: .005 }); b.solid(3.1, .1, 1.5, -18.1, F1 - .1, 6.9, { walk: true, surf: 'metal' }); railing(b, [[-19.62, F1, 6.2], [-19.62, F1, 7.62], [-17.05, F1, 7.62]], { mat: 'iron_black', kick: false }); railing(b, [[-18.45, F1, 6.18], [-17.05, F1, 6.18]], { mat: 'iron_black', kick: false }); for (const [x, z] of [[-19.5, 7.5], [-18.5, 6.25]]) { b.cyl('iron_black', .05, F1, [x, 0, z], { seg: 8 }); b.solid(.12, F1 - .2, .12, x, 0, z, { surf: 'metal' }); }
}

function eastBlock(b, K) {
  const T = 18, door = { w: 1.5, y0: 0, y1: 2.8 }, bay = { w: 1.9, y0: .82, y1: 3 }, back = { w: 1.5, y0: 0, y1: 2.7 };
  facades(b, K, [[33, -20], [23, -20], [18, -10], [7, -3], [7, 14], [33, 14], [33, -20]], [
    { bays: 4, seed: 21, sign: sign(4) }, { bays: 4, seed: 22, sign: sign(6) }, { bays: 5, seed: 23, lit: .5, open: (i, f) => f ? null : i === 2 ? door : bay }, { bays: 6, seed: 24, lit: .45, sign: sign(0), open: (i, f) => f ? null : i === 0 || i === 1 ? bay : i === 2 ? door : null }, { bays: 10, seed: 25, sign: sign(7), open: (i, f) => f === 0 && i === 2 ? back : null }, { bays: 13, seed: 26, ground: 'plain', lit: .2 }], true);
  // café: x 7.4..18, from the diagonal front to z 8, back corridor to the arcaded street at x 12.6..14.4
  const X1 = 18; b.box('mosaic', [10.4, .03, 17.2], [12.6, -.03, -.6], { c: 0, uv: 'world' }); b.solid(11, .4, 18, 12.5, -.4, -.9, { walk: true }); flat(b, 'paving', [12.6, 14.4, 8, 14], .002); b.solid(1.8, .4, 6.1, 13.5, -.4, 11, { walk: true });
  core(b, 7.5, 12.5, 8.12, 13.5, 0, T); core(b, 14.5, 32.5, 8.12, 13.5, 0, T); core(b, 12.5, 14.5, 8.12, 13.5, 2.9, T); core(b, 18.12, 32.5, -9.6, 8.12, 0, T); core(b, 23.4, 32.5, -19.5, -9.6, 0, T); core(b, 20.6, 23.4, -14.5, -9.6, 0, T);
  core(b, 7.5, 18.12, -2.5, 8.12, 4, T); core(b, 11, 18.12, -5, -2.5, 4, T); core(b, 14.6, 18.12, -7.3, -5, 4, T); b.noShadow(() => b.plane('wall_white', 11, 18, [12.6, 3.62, -.9], { rx: HP })); b.solid(11, .3, 10.6, 12.6, 3.65, 2.8, { nav: false });
  inner(b, [7.4, 7.98], [18, 7.98], 0, 3.7, [{ s0: 5.3, s1: 6.9, y0: 0, y1: 2.5 }], 'wall_cream'); inner(b, [17.94, 8], [17.94, -9.8], 0, 3.7, [], 'wall_cream'); for (const x of [12.62, 14.38]) b.box('wall_white', [.03, 2.9, 5.7], [x, 0, 11.1], { c: 0 }); b.noShadow(() => b.plane('wall_white', 1.8, 6, [13.5, 2.88, 11], { rx: HP }));
  // zinc bar with a mirrored back wall
  b.box('shop_red', [.62, 1.02, 7], [15.4, 0, 1.2], { c: .02 }); b.box('zinc', [.78, .06, 7.2], [15.38, 1.02, 1.2], { c: .02 }); for (let i = 0; i < 7; i++) b.box('brass', [.03, .5, .72], [15.08, .24, -1.8 + i], { c: .01 }); b.tube('brass', [[14.96, .2, -2.2], [14.96, .2, 4.6]], .022); b.solid(.76, 1.08, 7.1, 15.4, 0, 1.2, { surf: 'metal', cover: true }); b.box('wood', [.4, .95, 6], [17.66, 0, 1.2]); b.solid(.45, .95, 6, 17.66, 0, 1.2, { surf: 'wood' }); b.at(17.86, 1.05, 1.2, -HP, () => { for (const X of [-2, 0, 2]) win(b, K, 's_bar', 1.9, 1.9, [X, 0, 0]); });
  for (const z of [-1.4, .2, 1.8, 3.4]) { b.cyl('brass', .025, .72, [14.4, 0, z], { seg: 6 }); b.cyl('shop_red', .18, .07, [14.4, .72, z], { seg: 12 }); b.solid(.3, .78, .3, 14.4, 0, z, { surf: 'metal' }); }
  for (const [x, z, f] of [[9.2, .2], [9.3, 5.6], [11.9, -3.2, 1], [12.4, 3, 1], [15.6, -6.2]]) { S.cafeTable(b, x, z, 0, f); if (!f) { S.rattan(b, x + .1, z + .72, PI + .2); S.rattan(b, x - .15, z - .74, .1); } } for (const z of [6.9]) { b.box('shop_red', [3.4, .46, .55], [9.6, 0, 7.55], { c: .05 }); b.box('shop_red', [3.4, .6, .14], [9.6, .46, 7.8], { c: .05 }); b.solid(3.4, .5, .6, 9.6, 0, 7.6, { surf: 'wood' }); }
  for (const [x, z] of [[9.6, 2.8], [12.6, -.8], [15.4, 5.4], [13.2, -4.8]]) { b.cyl('brass', .012, .7, [x, 2.9, z], { seg: 4 }); b.noShadow(() => b.lathe('globe', [[0, -.15], [.13, -.09], [.16, 0], [.11, .1], [0, .13]], [x, 2.8, z], { seg: 12 })); } K.lamp([10.4, 2.6, 3], 0xffb468, 22, 9, 'cafe'); K.lamp([13.4, 2.6, -3.4], 0xffb468, 22, 9, 'cafe'); K.lamp([13.5, 2.4, 11], 0xffc890, 8, 6, 'room');
  // front: sign, awning, terrace
  b.at(12.5, 0, -6.5, Math.atan2(7, -11) , () => { K.A.put(b, 'sgcafe', [0, 3.72, .06], { w: 6.2, h: .5 }); b.box('shop_red', [12.6, .62, .06], [0, 3.42, .02], { c: .01 }); b.add(stripPrim(12.4, [[2.1, 2.62], [2.1, 2.86], [.04, 3.4]]), 'awning_red', null, {}); b.add(stripPrim(12.4, [[.04, 3.36], [2.08, 2.84]]), 'awning_red', null, {}); K.lamp([-3, 2.6, 1.4], 0xffa858, 20, 9, 'cafe', b); K.lamp([3, 2.6, 1.4], 0xffa858, 20, 9, 'cafe', b); for (const X of [-4.2, 0, 4.2]) b.noShadow(() => b.lathe('globe', [[0, -.1], [.1, -.05], [.11, .03], [0, .09]], [X, 2.5, 1.2], { seg: 8 }));
    for (const [X, Z, f] of [[-5, 1.7], [-3, 2.1], [2.7, 1.9, 1], [4.7, 1.8]]) { S.cafeTable(b, X, Z, 0, f); if (!f) { S.rattan(b, X + .7, Z, -HP + .2); S.rattan(b, X - .7, Z + .1, HP); } } for (const X of [-6, 6]) { b.box('shop_green', [.9, .5, .4], [X, 0, 2.4], { c: .03 }); b.lathe('leaves_dark', [[.1, .45], [.36, .6], [.42, .85], [.3, 1.15], [0, 1.25]], [X - .2, 0, 2.4], { seg: 8 }); b.lathe('leaves_dark', [[.1, .45], [.34, .6], [.36, .85], [.24, 1.05], [0, 1.15]], [X + .25, 0, 2.4], { seg: 8 }); b.solid(.95, 1.1, .5, X, 0, 2.4, { surf: 'wood', cover: true }); } });
}

// ---- perimeter -------------------------------------------------------------------------------------------------
function perimeter(b, K) {
  const E = (o) => ({ ground: 'plain', ...o });
  // west: alley wall, west street, and the bow of the square as far as the curved front
  facades(b, K, [[-48, 14], [-48, -32], [-23.2, -32], [-19, -40.7], [-11, -47.3], [0, -50], [8, -48.4]], [E({ seed: 31, lit: .25 }), { seed: 32, sign: sign(8) }, { seed: 33, sign: sign(9) }, { seed: 34, sign: sign(3) }, { seed: 35, sign: sign(5) }, { seed: 36, sign: sign(1) }]);
  curvedFront(b, K, [[8, -48.4], [11, -47.3], [19, -40.7], [23.2, -32], [40, -32]]);
  facades(b, K, [[40, -20], [40, 14]], [E({ seed: 37, lit: .25 })]);
  // streets running on past the barricades
  const far = (p, q, s, o = {}) => facade(b, K, p, q, { far: true, seed: s, shopLit: .35, ...o }); far([-90, 14], [-48, 14], 41); far([40, 14], [82, 14], 42); far([B.x0 - 1.3, 30], [-90, 30], 43); far([82, 30], [B.x1 - .9, 30], 44); far([40, -32], [78, -32], 45); far([78, -20], [40, -20], 46); far([-90, 30], [-90, 14], 47); far([82, 14], [82, 30], 48); far([78, -32], [78, -20], 49);
  // arcade and the storeys above it
  arcade(b, K, 30, -14, 11); const p = ARC.pitch, xa = -14.5 * p, xb = 11.5 * p; facades(b, K, [[xb, 30], [xa, 30]], [{ bays: 26, y0: ARC.H, floors: [3.4, 3.5, 3.2, 3.1, 2.8], ground: 'none', seed: 51, lit: .4 }]);
  facades(b, K, [[xb, 34.45], [xa, 34.45]], [{ bays: 26, floors: [5.4], seed: 52, sign: sign(2), shopLit: .5, roof: false, noBalc: true, kind: (i) => i % 9 === 4 ? 'door' : i % 5 === 3 ? 'roll' : 'shop' }]);
  b.box('zinc', [xb - xa, .3, 5], [(xa + xb) / 2, 24, 33], { c: 0 }); core(b, xa, xb, 35, 36, 0, 22);
  const mass = (x0, x1, z0, z1, h = 20) => core(b, x0, x1, z0, z1, 0, h); mass(-54, -48.45, -34, 13.5); mass(40.45, 46, -19.5, 13.5); mass(-49, -24, -38, -32.5);
  // end walls of the arcade walk and the barricades that close the streets
  for (const [x, s] of [[B.x0 - .6, 1], [B.x1 - 1.6, -1]]) { b.box(PL, [.4, 5.4, 3.9], [x, 0, 32.6], { uv: 'world', c: 0 }); b.solid(.4, 5.4, 4, x, 0, 32.6); }
  const shut = (x, z0, z1, s, gap = null) => { const n = Math.round((z1 - z0) / 2.42); for (let i = 0; i < n; i++) if (!gap || z0 + (i + 1) * (z1 - z0) / n < gap[0] || z0 + i * (z1 - z0) / n > gap[1]) jersey(b, K.A, x, z0 + (i + .5) * (z1 - z0) / n, HP + b.rng.range(-.03, .03), { y: ROAD, stripe: i % 2 === 0, cover: false }); b.solid(.5, 7, z1 - z0 + .6, x + s * .4, ROAD, (z0 + z1) / 2, { clip: true }); b.solid(1, 3, z1 - z0 + .6, x + s * .7, ROAD, (z0 + z1) / 2, { collide: false }); };
  shut(B.x0 + .4, 14, 30, -1); shut(B.x1 - .5, 14, 30, 1); shut(B.x1 - .5, -32, -20, 1, [ARRIVE.z - 1.7, ARRIVE.z + 1.7]); // the van came in through this gap
  for (const [x0, x1, z0, z1] of [[-60, B.x0, 13, 14.2], [B.x1, 50, 13, 14.2]]) b.solid(x1 - x0, 7, z1 - z0, (x0 + x1) / 2, 0, (z0 + z1) / 2, { clip: true });
}
// Glass and pale stone hall on the bow of the square: stacked bands over a tall lit foyer.
function curvedFront(b, K, pts) {
  const n = pts.length - 1; for (let i = 0; i < n; i++) { const a = pts[i], c = pts[i + 1], dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx); b.at((a[0] + c[0]) / 2, 0, (a[1] + c[1]) / 2, ry, () => { const m = Math.max(1, Math.round(L / 3.1)), w = L / m, ext = L + .16;
    for (let k = 0; k < m; k++) { const X = -L / 2 + (k + .5) * w; b.noShadow(() => { const Q = (y, h, z, n, q = K.cells[n]) => b.add({ p: [X - w / 2, y, z, X + w / 2, y, z, X + w / 2, y + h, z, X - w / 2, y + h, z], n: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], u: [q[0], q[1], q[2], q[1], q[2], q[3], q[0], q[3]], i: [0, 1, 2, 0, 2, 3] }, 'windows', null, { uv: 'keep' }); Q(.4, 5.2, -.5, 's_foyer'); for (let f = 0; f < 4; f++) Q(6.6 + f * 3.5, 2.5, -.3, 's_glass' + (k * 3 + f * 5 + i) % 4); }); b.cyl('marble', .28, 6, [X - w / 2, 0, -.18], { seg: 14 }); b.solid(.5, 6, .4, X - w / 2, 0, -.18); for (let f = 0; f < 4; f++) b.box('metal_dark', [.07, 2.5, .2], [X - w / 2, 6.6 + f * 3.5, -.22], { c: 0 }); }
    for (const [y, h, z] of [[0, .4, .02], [5.6, 1, .35], [9.1, 1, .2], [12.6, 1, .2], [16.1, 1, .2], [19.6, 1.5, .5]]) b.box('marble', [ext, h, .8], [0, y, z - .4], { uv: 'world', c: .03 }); b.solid(L, 21, .6, 0, 0, -.8, { cover: true }); b.solid(L, .4, .5, 0, 0, -.25); b.box('metal_dark', [L, 21, .3], [0, 0, -1.2], { c: 0 }); b.box('metal_dark', [ext, .3, 8], [0, 20.9, -4.4], { c: 0 }); if (i < 3) K.lamp([0, 3.4, 1.6], 0xffe0b0, 26, 12, 'foyer', b); }); }
}
function dress(b, K) {
  const A = K.A, P = (x, z, ry, o) => S.lampPost(b, K, x, z, ry, o);
  S.column(b, K, SQ.x, SQ.z);
  // lamps: ring, streets
  for (const a of [.62, 1.12, 2.02, 2.52, 3.62, 4.22, 5.2, 5.8]) P(SQ.x + Math.cos(a) * 20.4, SQ.z + Math.sin(a) * 20.4, -a); for (const [x, z] of [[-5.2, 5.2], [5.2, -1], [-38, 16.2], [-28.4, 16.2], [-17.6, 16.2], [18.4, 16.2], [30, 16.2], [-34, -21], [30.4, -21], [-34, -31.2], [32, -31.2]]) P(x, z, Math.abs(z) > 14 ? 0 : HP); for (const [x, z] of [[-41.8, 2], [-47.4, -12], [33.7, 4], [39.4, -8]]) P(x, z, 0, { twin: false, h: 3.7 });
  // trees round the square and on the arcaded street
  for (const a of [.86, 1.3, 1.84, 2.28, 3.5, 3.86, 4.5, 4.94, 5.36]) { const x = Math.cos(a) * 21.6, z = SQ.z + Math.sin(a) * 21.6; if (HOLES.some((h) => x > h[0] - 1.6 && x < h[1] + 1.6 && z > h[2] - 1.4 && z < h[3] + 1.4)) continue; S.planeTree(b, x, z, 0, 8.4 + b.rng() * 1.6); } for (const x of [-34, -21.2, 14.4, 26.4]) S.planeTree(b, x, 28.1, 0, 7.6, true);
  S.morris(b, A, -19.4, -13.6); S.morris(b, A, 11.2, 27.9); S.newsstand(b, K, A, 17.6, -14.8, -2.3); S.newsstand(b, K, A, -8.6, 28.2, PI); S.wallace(b, 20.6, -35.0); S.wallace(b, -12.4, 15.4); S.shelter(b, K, A, 24.2, 15.5, 0); S.shelter(b, K, A, -33.2, 15.5, 0);
  for (const [x, z, r] of [[-9.6, -47.0 + 1.3, .42], [4.4, -47.6, 0], [-21.9, -20.4, 1.7], [18.2, 27.9, PI], [-28, 27.9, PI], [-29.6, -31, 0], [-26.4, 5.6, PI], [-29.9, .6, HP]]) S.bench(b, x, z, r); for (const [x, z] of [[-5.6, 12.6], [5.7, 12.4], [20.6, 16.4], [-26.2, 16.4], [-17.2, -11.8], [6.4, -46.6], [35, 27.6], [-41.7, -8]]) S.bin(b, x, z);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) S.bollard(b, s * 4.75, 1.4 + i * 2.6 + (s > 0 ? 1 : 0)); for (let a = .5; a < 2.7; a += .16) if (Math.abs(Math.cos(a) * 19.5) > 6) S.bollard(b, Math.cos(a) * 19.55, SQ.z + Math.sin(a) * 19.55);
  // street-name plates
  const plate = (n, x, y, z, ry) => A.sign(b, 'st_' + n, [x, y, z], { ry }); plate('riv', -8, 3.5, 14.05, 0); plate('riv', 8, 3.5, 14.05, 0); plate('sant', -6.95, 3.5, 12.9, HP); plate('sant', 6.95, 3.5, 12.9, -HP); plate('bast', -8.3, 3.5, -3.72, Math.atan2(7, -11) + PI + 2 * Math.atan2(11, 7) * 0 + 0); plate('court', -21.9, 3.4, 14.05, 0); plate('bast', -23.0, 3.5, -31.8, 0);
  // vehicles
  const V = (k, x, z, ry, o) => car(b, k, x, z, ry, { y: ROAD, ...o }); V('sedan', -30, 18.2, HP, { paint: 'car_white' }); V('hatch', -36.4, 25.9, HP + .04, { paint: 'car_red' }); V('van', -20.4, 22.6, .5, { paint: 'car_white', head: true }); V('suv', 27.6, 24.2, 1.2, { paint: 'car_paint', tail: true }); V('hatch', 16.8, 18.1, -HP, { paint: 'car_blue' }); V('sedan', 1.2, 19.9, 1.95, { burnt: true }); V('sedan', -13.6, -12.6, 2.36, { paint: 'car_paint', head: true }); V('hatch', 16.2, -30.6, .3, { paint: 'car_yellow' }); V('van', -31.4, -26.4, 1.15, { paint: 'car_blue' }); V('hatch', -44.6, -4.4, .06, { paint: 'car_white', flat: 1 }); V('suv', 36.6, 8.6, -.1, { paint: 'car_white' }); V('sedan', -3.2, 4.4, .3, { paint: 'car_green' }); V('suv', 8.4, -43.4, 1.9, { paint: 'car_black' });
  // combat works
  const bag = (x, z, ry, o = {}) => sandbags(b, x, z, ry, { rows: 6, len: 3, y: ROAD, ...o }); bag(2.2, 9.6, .1); bag(-9.8, 24.4, 1.5); bag(11.4, 21, 1.62); bag(-1.6, -15, .1, { curve: .5 }); bag(11.6, -20.6, 1.9); bag(-34.6, 21.6, 1.57); bag(34, 20.8, 1.5); bag(-40, -26.6, 1.5, { len: 2.6 }); bag(27.4, -23.4, 1.4); bag(-44.4, 6.6, 0, { len: 2.4 }); bag(36.8, -4, .05, { len: 2.4 }); bag(-12.6, 32.6, HP, { y: 0, len: 2.2 }); bag(13.6, 31.8, HP, { y: 0, len: 2 }); bag(-21.6, .2, .2, { y: 0, len: 2.6 });
  for (const [x, z, r] of [[-2.2, -1.2, .08], [.4, -.6, -.2], [22, -26.4, 1.5], [21.6, -23, 1.7], [-22.6, -28.4, 1.5], [-6.4, 21, .2], [6.6, 24.4, -.1], [-26, 24.6, .3], [21.6, 21.4, 1.3], [-37.6, -23.2, .1], [9.6, -36.4, .8], [-9.8, -34.8, -.7], [-44, -17.4, .1], [36.2, -14.6, 0]]) S.block(b, x, z, r, ROAD); for (const [x, z, r] of [[-1, 12.6, .1], [-15, -22.4, 1.2], [14.6, -14.6, -.7], [-41.4, 19.4, 1.4], [37.6, -25.2, 1.3], [38.6, -31.1, .5], [2.4, -43.8, .1]]) S.crowdFence(b, x, z, r, ROAD);
  // builders' hoardings break the long view under the arcade
  for (const [x, z] of [[-23.8, 32.7], [25.4, 32.7]]) { b.box('pallet_wood', [2.6, 2.6, .06], [x, 0, 30.98], { c: 0 }); for (const s of [-1, 1]) { b.box('pallet_wood', [.06, 2.6, 3.4], [x + s * 1.3, 0, z], { c: 0 }); } b.solid(2.7, 2.6, 3.5, x, 0, z, { surf: 'wood', cover: true }); A.put(b, 'poster3', [x - 1.336, 1.4, 32.2], { ry: -HP }); A.put(b, 'poster0', [x + 1.336, 1.4, 32.2], { ry: HP }); }
  for (const [x, z, y, s] of [[-28.6, 6.4, 0, 1], [-19.2, -5.6, 0, 1.1], [-20.4, -5.9, 0, .8], [30.6, 32.9, 0, 1], [-34.8, 33.2, 0, 1.1], [-42.6, -17.4, 0, .9]]) crate(b, A, x, y, z, b.rng() * .6, [1.1 * s, 1 * s, 1 * s]);
}
export const audioZoneAt = ({ x, y, z }) => y < -.9 ? 'steel' : z > 30.2 ? 'alley' : x > 7.3 && x < 18 && z < 14 && z > -9 && (x - 7) * -7 / 11 - 3 < z ? 'steel' : x > -16.8 && x < -7.3 && z > 2.4 && z < 13.8 ? 'steel' : x > -31 && x < -17 && z > -7 && z < 8 ? 'alley' : x < -41 || x > 33 ? 'alley' : null;

// Roofs, domes and the far tower: silhouettes only.
function skyline(b) {
  const R = makeRng(5); for (let i = 0; i < 150; i++) { const a = R() * 6.283, d = R.range(78, 330), x = Math.cos(a) * d, z = -8 + Math.sin(a) * d; if (Math.abs(x) < 86 && z > -56 && z < 40) continue; const w = R.range(16, 34), q = R.range(12, 22), h = R.range(18, 26) + d * .015; b.at(x, 0, z, Math.round(R() * 6) * .26, () => { b.box('limestone', [w, h, q], [0, 0, 0], { c: 0, uv: 'world' }); b.prism('zinc', [[-q / 2, h], [q / 2, h], [q / 2 - 1.6, h + 3.6], [0, h + 4.6], [-q / 2 + 1.6, h + 3.6]], w, [0, 0, 0], { ry: HP }); for (let k = 0; k < 3; k++) b.box('brick', [2.4, 3, .8], [R.range(-w * .4, w * .4), h + 3.4, 0], { c: 0 }); b.noShadow(() => { for (let k = 0; k < 5; k++) b.box(R() < .6 ? 'lamp_window' : 'lamp_dim', [1.1, 1.9, .1], [R.range(-w * .45, w * .45), h - 2.8 - R.int(0, 2) * 3.2, (x * Math.sin(0) + z > 0 ? -1 : 1) * (q / 2 + .02)], { c: 0 }); }); }); }
  for (const [x, z, r, h] of [[-150, -210, 13, 40], [120, -260, 10, 36], [210, 120, 9, 34]]) { b.cyl('limestone', r, h, [x, 0, z], { seg: 20, c: 0 }); b.lathe('zinc', [[r, h], [r * .96, h + r * .4], [r * .74, h + r * .84], [r * .3, h + r * 1.1], [r * .24, h + r * 1.2], [r * .24, h + r * 1.6], [0, h + r * 2]], [x, 0, z], { seg: 24 }); }
  // the tower, down the arcaded street to the west: four splayed legs, two decks, a tapering shaft
  b.at(-560, 0, 44, .3, () => { const H = 150, prof = (y) => 31 * (1 - y / H) ** 1.9 + 1.2; for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let k = 0; k < 9; k++) { const y0 = H * (k / 9) ** 1.25, y1 = H * ((k + 1) / 9) ** 1.25, w = k < 3 ? 7 - k * 1.3 : 2; b.beam('iron_black', [sx * prof(y0), y0, sz * prof(y0)], [sx * prof(y1), y1, sz * prof(y1)], w, w, { c: 0 }); } for (const [y, w] of [[28, 48], [58, 27], [H, 5]]) b.box('iron_black', [w, 3, w], [0, y, 0], { c: 0 }); b.box('iron_black', [1.4, 14, 1.4], [0, H, 0], { c: 0 }); b.noShadow(() => { for (const [y, s] of [[31, 40], [61, 22]]) for (const q of [-1, 1]) { b.box('lamp_warm', [s, .5, .4], [0, y, q * s * .56], { c: 0 }); b.box('lamp_warm', [.4, .5, s], [q * s * .56, y, 0], { c: 0 }); } b.box('lamp_warm', [1.6, 2, 1.6], [0, H + 14, 0], { c: 0 }); }); });
}

export async function createMap(ctx) {
  const { scene, physics, materials } = ctx, root = new THREE.Group(); root.name = 'level'; scene.add(root); const low = ctx.settings?.quality === 'low', W = createWindows(low), R = makeRng(77), basic = (n, hex, k) => { const m = new THREE.MeshBasicMaterial({ name: 'world_' + n }); m.color.setHex(hex).multiplyScalar(k); return m; };
  const own = { windows: W.windows, iron: W.iron, leaves: S.leafMaterial(low, R), gilt: new THREE.MeshStandardMaterial({ name: 'world_gilt', color: 0xd09a3a, roughness: .3, metalness: 1, emissive: 0x3a2406, emissiveIntensity: .6 }), lamp_window: basic('lamp_window', 0xffb060, 1.1), lamp_dim: basic('lamp_dim', 0x9a7a58, .5) };
  Object.assign(own, { kerb: materials.get('paving'), trunk: materials.get('bark'), mosaic: materials.get('tile'), leaves_dark: materials.get('awning_green') });
  const K = createKit(ctx, { art, own, skip: /^(l_|c_|s_|ship|screen|g_b|chalk)/ }); K_ = K; const lamps = []; Object.assign(K, W, { lantern: S.lantern, lamp(p, color, intensity, range, kind, b) { const v = new THREE.Vector3(...p); if (b) v.applyMatrix4(b.mat); lamps.push({ position: v, color, intensity, range, kind }); } });
  if (low) { const c = new THREE.Color(), lin = (hex, k) => { c.setHex(hex); return [c.r, c.g, c.b].map((v) => Math.round(Math.min(1, v * k / 9) * 255)); }; Object.assign(K.alias, { lamp_window: ['lamp_v', lin(0xffb060, 1.1)], lamp_dim: ['lamp_v', lin(0x9a7a58, .5)], mosaic: K.alias.tile_white, leaves_dark: K.alias.awning_green, kerb: ['paving'], trunk: K.alias.bark }); }
  const b = new Builder(12, { alias: K.alias, proxy: low });
  ground(b, K); metro(b, K); westBlock(b, K); eastBlock(b, K); perimeter(b, K); dress(b, K);
  const statics = b.bake(K.resolve, { noShadow: ['decal', 'glass', 'glass_broken', 'windows', 'iron', 'leaves'], ...(low ? { split: 18000, cell: 12000 } : {}) }); for (const m of statics.children) { if (m.name.startsWith('decal')) m.renderOrder = 1; else if (m.name.startsWith('glass')) m.renderOrder = 2; } root.add(statics);
  const far = new Builder(4, { chunk: 1000, alias: K.alias }); skyline(far); const sky = far.bake((n) => K.resolve(n)); for (const m of sky.children) m.castShadow = false; root.add(sky);
  // the player's van stands in its own group: a chase hides it until the moving one has stopped on the same spot
  const vb = new Builder(9, { chunk: 1e6, alias: low ? { ...K.alias, ...K.alias.vehicle } : null }); car(vb, 'carrier', ARRIVE.x, ARRIVE.z, HP, { y: ROAD, paint: 'car_olive', tail: true, head: true }); const van = vb.bake(K.resolve, { noShadow: ['car_glass'] }); van.name = 'arrival_van'; root.add(van);
  const solids = b.solids.concat(vb.solids); buildColliders(physics, solids); const navMeshes = [buildNav(solids)], coverPoints = buildCover(solids, { x0: B.x0 + 1, x1: B.x1 - 1.4, z0: B.z0 + .6, z1: 34 });
  const dyn = createDynamics(ctx, K.A, K.resolve, K.alias, { cone: [[-6.6, ROAD, 18.6], [-4, ROAD, 24.8], [8.6, ROAD, 25.8], [24.6, ROAD, -22.4], [-24.6, ROAD, -24.2], [3.4, ROAD, -14.4], [-43, ROAD, 20]], crate: [[-29.4, 0, 4.6, .3], [-18.6, 0, -4.2, .5], [31.4, 0, 31.8, .2], [-34.6, 1.1, 33.2, .4], [15.9, 0, 6.9, .2]] }); root.add(dyn.root);
  const V = (x, y, z) => new THREE.Vector3(x, y, z), look = (x, z, tx, tz, y = 0) => ({ position: V(x, y, z), yaw: Math.atan2(-(tx - x), -(tz - z)) });
  const playerSpawns = [{ position: V(0, 0, 32), yaw: 0 }, look(-6.8, 32.4, -8, 10), look(6.8, 32.4, 8, 10), look(-17, 32.2, -18, 10), look(17, 32.4, 17.4, 10), look(-30.6, 32.6, -30, 10), look(34, 32.2, 34, 10), look(-39.6, 32.2, -44, 0)];
  const enemySpawns = [[-8, -44.6], [13.6, -34], [-19.6, -33.4], [-15.6, -20], [20.4, -17.6], [-36, -29.4], [37.2, -21.4], [-46.8, -14], [35, -9.6], [-20.6, -1.8]].map(([x, z]) => V(x, 0, z)); enemySpawns.push(V(5.6, ME.y, ME.z - .4));
  const zones = [V(.6, ROAD, 6.6), V(-24.6, 0, 1.4), V(11.2, 0, 1.6), V(1.2, ROAD, -12.8), V(26, ROAD, -26.6)];
  const cam = (f, t, l, l2, fov = 48) => ({ from: V(...f), to: V(...t), look: V(...l), look2: V(...l2), fov }), cameraShots = [cam([4, 1.4, -5], [2, 2.6, -8], [0, 14, -26], [0, 18, -26], 60), cam([-30, 1.4, 28.6], [-24, 1.8, 28.4], [0, 3, 24], [10, 3, 24]), cam([19, 1.6, -13], [16, 2.2, -11], [8, 2.4, -4], [8, 2, -2], 54)];
  const api = { root, mood: 'night', lamps, kit: K, arrival: { position: V(ARRIVE.x, ROAD, ARRIVE.z), yaw: HP, from: V(74, ROAD, ARRIVE.z), vehicle: { kind: 'carrier', paint: 'car_olive', length: CARS.carrier.L, width: CARS.carrier.W, object: van }, exit: { position: V(31, 0, -25.2), yaw: HP } }, zones, audioZoneAt, fxPoints: [{ type: 'steam', position: V(-11, .05, -22), direction: V(0, 1, 0) }, { type: 'smoke', position: V(1.2, 1, 19.9), scale: .8 }, { type: 'fire', position: V(1.8, .5, 19.6) }], cameraShots, navMeshes, coverPoints, bounds: new THREE.Box3(V(B.x0, -5, B.z0), V(B.x1, 34, B.z1)), playerSpawns, enemySpawns, solids, dynamics: dyn, stats: { colliders: solids.length, statics: b.hash, triangles: statics.userData.tris, skyline: sky.userData.tris },
    update(dt) { for (const m of statics.userData.near) { const s = m.geometry.boundingSphere; m.visible = s.center.distanceTo(ctx.camera.position) - s.radius < 16; } dyn.update(dt); } };
  return api;
}
