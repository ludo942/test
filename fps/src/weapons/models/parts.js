import { circle, rect, slot, sring } from './geo.js';
import { M } from './materials.js';
// Furniture shared between weapons. u is the distance forward of the trigger in mm; z = -u.

export function rail(b, u0, u1, top, m, { floor = 8, skip } = {}) {
  b.set(m); const L = u1 - u0, c = -(u0 + u1) / 2;
  b.prism([[-7.6, top - floor], [7.6, top - floor], [7.6, top - 5.8], [10.3, top - 3.1], [-10.3, top - 3.1], [-7.6, top - 5.8]], { plane: 'front', d: L, w: c, b: .3 });
  const n = Math.floor((L + 4.7) / 10.01), s = u0 + (L - (n - 1) * 10.01) / 2;
  for (let i = 0; i < n; i++) { const u = s + i * 10.01; if (skip && u > skip[0] && u < skip[1]) continue; b.prism([[-10.6, top - 3.3], [10.6, top - 3.3], [10.6, top - 2.7], [7.9, top], [-7.9, top], [-10.6, top - 2.7]], { plane: 'front', d: 5.3, w: -u, b: .42, bs: 1 }); }
}
// Fasteners sit on a face whose outward normal is local +Z after the rotation.
export function screw(b, x, y, z, rx, ry, r = 3, kind = 'hex', m = M.pin) {
  b.set(m); b.at(x, y, z, () => { const h = kind === 'slot' ? rect(-r * .72, -r * .16, r * .72, r * .16, .1) : kind === 'torx' ? Array.from({ length: 24 }, (_, i) => { const a = i / 24 * Math.PI * 2, q = r * (.5 + .085 * Math.cos(a * 6)); return [Math.cos(a) * q, Math.sin(a) * q, 0]; }) : circle(r * .56, 6);
    b.prism(circle(r, 28), { plane: 'front', d: 1.5, w: .35, b: .35, bs: 2, holes: [h] }); b.set(M.dark).prism(circle(r * .75, 12), { plane: 'front', d: .3, w: -.2, b: 0 }); b.set(m); }, rx, ry);
}
export const side = (s) => [0, s > 0 ? 90 : -90];   // rotation that aims local +Z at +X or -X
export function pin(b, u, v, half, r, m = M.pin) { b.set(m); b.mirror(() => b.at(half, v, -u, () => { b.prism(circle(r, 24), { plane: 'front', d: 1.4, w: 0, b: .5, bs: 2 }); b.prism(circle(r * .42, 14), { plane: 'front', d: .4, w: .8, b: .12 }); }, 0, 90)); }

export function trigger(b, u, top, m = M.steel, skeleton = true) {
  b.set(m); b.prism([[u - 5, top], [u + 4, top], [u + 3, top - 8, 6], [u + 5.5, top - 18, 9], [u + 11, top - 27, 1.4], [u + 8, top - 29.5, 1.6], [u - 1, top - 20, 8], [u - 4, top - 9, 6]], { d: 7.4, b: 1.5, bs: 3 });
  if (skeleton) for (let i = 0; i < 4; i++) b.prism(rect(u + 1.4 + i * 1.1, top - 12.5 - i * 3.3, u + 3.2 + i * 1.2, top - 11.4 - i * 3.3, .3), { d: 7.9, b: .3 });
}
// Grip axis runs from (u0,v0) to (u1,v1); prof entries: [t, halfDepth, halfWidth, exponent, forwardOffset]
export function pistolGrip(b, u0, v0, u1, v1, prof, { m = M.grip, frame = M.poly, n = 40, cap = true } = {}) {
  const du = u1 - u0, dv = v1 - v0, l = Math.hypot(du, dv), au = dv / l, av = -du / l;   // axis of section depth, perpendicular to grip axis
  const lerp = (t) => { let i = 0; while (i < prof.length - 2 && t > prof[i + 1][0]) i++; const a = prof[i], c = prof[i + 1], q0 = prof[Math.max(0, i - 1)], q1 = prof[Math.min(prof.length - 1, i + 2)], k = (t - a[0]) / (c[0] - a[0]); return [1, 2, 3, 4].map((j) => { const m0 = (c[j] - q0[j]) / (c[0] - q0[0]) * (c[0] - a[0]), m1 = (q1[j] - a[j]) / (q1[0] - a[0]) * (c[0] - a[0]), k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * a[j] + (k3 - 2 * k2 + k) * m0 + (3 * k2 - 2 * k3) * c[j] + (k3 - k2) * m1; }); };
  const ring = (t, grow = 0) => { const [a, w, e, f] = lerp(t); return sring(n, a + grow, w + grow, e, (p, q) => { const taper = 1 - .16 * Math.max(0, -p / (a + grow)) ; const s = -(p) + -f; return [q * taper, v0 + dv * t + av * s, -(u0 + du * t + au * s)]; }); };
  const seg = (t0, t1, k, mt, grow, c) => { b.set(mt); b.loft(Array.from({ length: k + 1 }, (_, i) => ring(t0 + (t1 - t0) * i / k, grow)), { cap: c }); };
  seg(0, .15, 4, frame, .4, .5); seg(.15, .88, 18, m, 0, .1); seg(.88, 1, 3, frame, .5, .8);
  return ring;
}
// Straight or curved box magazine. path: angle in degrees reached at the bottom for curvature.
export function magazine(b, { u, top, len, w, h, curve = 0, m = M.poly, ribs = 5, rounds = 2, cal = 5.7, caseL = 44, window = true, base = 1 }) {
  const f = (d) => { const a = curve * RADq * (d / h) ** 1.35, k = d; return [Math.sin(a) * k * .9, -Math.cos(a * .4) * k, a]; };
  const ringAt = (d, gu, gw, r = 3) => { const [ou, ov, a] = f(d), c = Math.cos(a * 1.5), s = Math.sin(a * 1.5), L = len / 2 + gu, W = w / 2 + gw, P = []; const cs = [[L, W], [-L, W], [-L, -W], [L, -W]]; const q = [[1, 0], [0, 1], [-1, 0], [0, -1]]; for (let i = 0; i < 4; i++) for (let j = 0; j <= 4; j++) { const t = (i + j / 4) * Math.PI / 2, cx = cs[i][0] - Math.sign(cs[i][0]) * r, cy = cs[i][1] - Math.sign(cs[i][1]) * r; const x = cx + Math.cos(t) * r, y = cy + Math.sin(t) * r; const uu = u + ou + x * c, vv = top + ov + x * s; P.push([y, vv, -uu]); } return P; };
  const n = 16, skin = [ringAt(13, -3, -1.8, 2.4), ringAt(.6, -3, -1.8, 2.4), ringAt(0, -2.4, -1.2, 2.6)]; b.set(m); for (let i = 0; i <= n; i++) skin.push(ringAt(h * i / n, 0, 0)); b.loft(skin, { cap: .5 });
  if (ribs) { b.mirror(() => { for (const q of [-.30, -.10, .10, .30]) { const n1 = 9; for (let i = 0; i < n1; i++) { const d = h * (.06 + .30 * (i + .5) / n1), [ou, ov, a] = f(d); b.at(w / 2 + .1, top + ov, -(u + ou + len * q), () => b.box(1.5, h * .30 / n1 + .4, 3.2, 0, 0, 0, .4), a * 57.3 * 1.5); } } }); b.loft([.03, .1, .3, .5, .7, .9].map((t) => { const d = h * t, [ou, ov] = f(d), c = -(u + ou - len / 2); return [[-3.4, top + ov, c - 1], [-3, top + ov, c + 1.8], [3, top + ov, c + 1.8], [3.4, top + ov, c - 1]]; }), { cap: .4 }); }
  b.set(m); for (let i = 0; i < ribs; i++) { const d = h * (.42 + .46 * i / Math.max(1, ribs - 1)); b.loft([ringAt(d - 2.1, .2, .2), ringAt(d - 1.3, 1.1, .9), ringAt(d + 1.3, 1.1, .9), ringAt(d + 2.1, .2, .2)], { cap: 0 }); }
  b.set({ ...m, type: 4 }); b.loft([ringAt(h - 1, .6, .6), ringAt(h + 1, 2.6, 1.8), ringAt(h + 6 * base, 2.8, 2), ringAt(h + 9 * base, 1.4, .8)], { cap: 1 }); b.set(m); b.loft([ringAt(h + 7 * base, 3.4, .2), ringAt(h + 10.5 * base, 1.6, -1)], { cap: .8 });
  if (window) b.mirror(() => { const a = [], c = []; for (let i = 0; i <= 10; i++) { const d = h * (.36 + .5 * i / 10), R = ringAt(d, 0, 0), mid = (R[7][2] + R[2][2]) / 2, y = (R[7][1] + R[2][1]) / 2; a.push([w / 2 + .05, y, mid - 2.6]); c.push([w / 2 + .05, y, mid + 2.6]); } b.set(M.brass); for (let i = 0; i < 9; i++) { const y = (a[i][1] + a[i + 1][1]) / 2, z = (a[i][2] + c[i][2]) / 2; b.box(.6, 2.6, 4.6, w / 2 + .1, y, z, .25, 1.1); } });
  // feed lips and top rounds
  const rr = cal / 2 * 1.02 * (caseL > 30 ? 1.65 : 1), lz = u - len * .12, ll = len * .52; b.set(M.steel); b.mirror(() => { b.box(1.3, 12, ll, w / 2 - 2.3, top - 1.5, -lz, .4); b.at(w / 2 - 2.6, top + 4.8, -lz, () => b.box(1.3, 5, ll, -1.4, 1, 0, .4), 0, 0, 52); }); b.set(M.poly).box(w - 6, 2, len - 9, 0, top - 11.5, -u, .5);
  for (let i = 0; i < rounds; i++) cartridge(b, (i % 2 ? -1 : 1) * Math.max(.6, w / 2 - 3.6 - rr) * (caseL > 30 ? .9 : .2), top + 3.2 - i * rr * 1.55, u - len / 2 + 3.2, cal, caseL);
}
const RADq = Math.PI / 180;
export function cartridge(b, x, y, u, r2, caseL, bullet = true) {
  const r = r2 / 2 * 1.02 * (caseL > 30 ? 1.65 : 1.0), neck = caseL > 30; b.set(M.brass);
  const pts = neck ? [[0, .1], [0, r], [1.1, r], [1.4, r * .84], [2.4, r * .84], [3, r * .98], [caseL * .78, r * .94], [caseL * .86, r * .62], [caseL, r * .62], [caseL, r * .5]] : [[0, .1], [0, r], [1, r], [1.3, r * .86], [2, r * .86], [2.5, r * .98], [caseL, r * .97], [caseL, r * .8]];
  b.lathe(pts.map((p) => [u + p[0], p[1]]), { seg: 18, x, y, b: .2 });
  if (bullet) { const q = neck ? r * .58 : r * .92, L = neck ? caseL * .36 : caseL * .55; b.set(M.copper); b.lathe(Array.from({ length: 8 }, (_, i) => { const t = i / 7; return [u + caseL - .5 + L * t, Math.max(.05, q * Math.sqrt(Math.max(0, 1 - t ** 2.1)))]; }), { seg: 16, x, y, b: 0 }); }
}

// Open-window reflex sight. Returns the glass description used by glass.js.
export function reflex(b, u, base, { cy = 35, w = 31, h = 27, depth = 30, m = M.black, accent = M.graphite, big = 1 } = {}) {
  const y = base + cy, W = w / 2, H = h / 2, o = 2.7;
  const outer = [[-W - o, -H - 5, 1.5], [W + o, -H - 5, 1.5], [W + o + .8, H * .1, 3], [W + o - .4, H + o - 6, 2], [W - 4.4, H + o + .4, 3], [-W + 4.4, H + o + .4, 3], [-W - o + .4, H + o - 6, 2], [-W - o - .8, H * .1, 3]].map((p) => [p[0], p[1] + y, p[2]]);
  const win = (g = 0) => [[-W - g, -H - g, 2.6 + g], [W + g, -H - g, 2.6 + g], [W + g, H + g - 3, 4], [W + g - 5.5, H + g, 5], [-W - g + 5.5, H + g, 5], [-W - g, H + g - 3, 4]].map((p) => [p[0], p[1] + y, p[2]]);
  b.set(m); b.prism(outer, { plane: 'front', d: depth - 8, w: -u, b: .9, bs: 2, holes: [win(0)], bore: M.matte });
  const grow = (k) => outer.map((p) => [p[0] + Math.sign(p[0]) * k, p[1] + (p[1] > y ? k : 0), p[2]]);
  b.set(M.satin); b.prism(grow(.8), { plane: 'front', d: 5, w: -u - depth / 2 + 2.4, b: .8, bs: 2, holes: [win(-.4)], bore: M.matte }); b.prism(grow(.5), { plane: 'front', d: 4, w: -u + depth / 2 - 2, b: .8, bs: 2, holes: [win(-.4)], bore: M.matte });
  // top guard with grip cuts, side plates
  b.set(accent); for (let i = 0; i < 4; i++) b.box(W * 1.05, 1.3, 2.1, 0, y + H + o + .9, -u - 5.4 + i * 3.7, .4);
  b.set(m); b.mirror(() => { b.at(W + o + .7, y - H * .35, -u, () => b.prism([[-8, -7.4, 1], [8, -7.4, 1], [8, 4, 2], [3, 8, 2], [-8, 8, 2]], { d: 1.8, b: .5 })); });
  // battery / brightness turret on the right, keypad on the left
  b.at(W + o + 1.5, y - 7, -u + 1, () => { b.set(accent); b.prism(circle(7.6, 40), { plane: 'front', d: 6, w: 2, b: .8, bs: 2 }); b.set(M.steel); const g = []; for (let i = 0; i < 60; i++) { const a = i / 60 * 6.2832, r = i % 3 === 0 ? 6.0 : 6.7; g.push([Math.cos(a) * r, Math.sin(a) * r, 0]); } b.prism(g, { plane: 'front', d: 5, w: 7, b: .5 }); b.set(M.dark).prism(rect(-4.4, -.7, 4.4, .7, .3), { plane: 'front', d: .4, w: 9.45, b: 0 }); }, 0, 90);
  b.at(-W - o - 1.6, y - 6, -u, () => { b.set(M.rubber); b.prism(rect(-7, -4, 7, 4, 2.4), { plane: 'front', d: 2, w: .4, b: .5, bs: 2 }); b.set(M.polyGrey); for (const q of [-3.4, 3.4]) b.prism(circle(2.3, 18, q, 0), { plane: 'front', d: 1.4, w: 1.6, b: .5, bs: 2 }); }, 0, -90);
  // rear face: corner screws and index marks, riser: relieved web with a cross bolt and height scale
  b.mirror(() => screw(b, W + o * .5 - .2, y - H - 2.2, -u + depth / 2, 0, 0, 1.15, 'torx')); b.set(M.white); for (const k of [-1, 0, 1]) b.box(.35, k ? .8 : 1.3, .2, k * 1.6, y + H + o * .55, -u + depth / 2 + .02, 0);
  { const rz = -u + (depth + 6) / 2, rb = base + 8, rt = y - H - 7; b.set(M.graphite).prism([[-9.5, rb], [9.5, rb], [8.6, rt, 1], [-8.6, rt, 1]], { plane: 'front', d: 1.2, w: rz, b: .4, holes: [[[-7.4, rb + 1.6, .8], [7.4, rb + 1.6, .8], [6.8, rt - 1.4, .8], [-6.8, rt - 1.4, .8]]] }); b.set(M.dark).box(14, rt - rb - 3, .3, 0, (rt + rb) / 2, rz + .1, 0); b.set(M.steel); for (let i = 0; i < 4; i++) b.box(.9, rt - rb - 4, .9, -4.8 + i * 3.2, (rt + rb) / 2, rz + .3, .25); b.mirror(() => { for (let i = 0; i < 3; i++) b.set(M.dark).box(.5, 1, 14, 13.2, base + 8.5 + i * 2.2, -u, .1); }); }
  // emitter shelf, base, clamp
  b.set(M.dark); b.box(w - 6, 1, depth - 6, 0, y - H - .1, -u, .2); b.set(m); b.prism([[-5, y - H - .6], [5, y - H - .6], [3.2, y - H + 3.4, 1.2], [-3.2, y - H + 3.4, 1.2]], { plane: 'front', d: 8, w: -u + depth / 2 - 8, b: .5 }); b.set(M.red); b.at(0, y - H + 1.7, -u + depth / 2 - 12.3, () => b.prism(circle(1.2, 14), { plane: 'front', d: .5, b: .1 }));
  const bt = y - H - 4.6; b.set(m); b.prism([[-12.4, base + 1], [12.4, base + 1], [15, base + 6, 2], [12.6, bt - 1, 2], [-12.6, bt - 1, 2], [-15, base + 6, 2]], { plane: 'front', d: depth + 6, w: -u, b: .8, bs: 2 }); b.set(accent); b.prism([[-W + 2, bt - 2], [W - 2, bt - 2], [W + 1, bt + 1.5], [-W - 1, bt + 1.5]], { plane: 'front', d: depth - 2, w: -u, b: .5 });
  b.set(m); b.mirror(() => b.prism([[10.8, base + 2.5], [14.4, base + 2.5], [14.4, base - 5.2, 1], [8.4, base - 6.2, .6], [10.6, base - 3.2, .4]], { plane: 'front', d: depth + 4, w: -u, b: .5 }));
  for (const k of [-10.5, 10.5]) { screw(b, 14.8, base - .6, -u + k, 0, 90, 3.6, 'torx'); b.set(M.pin); b.at(-14.4, base - .6, -u + k, () => b.prism(circle(3.9, 6), { plane: 'front', d: 3, w: .8, b: .4 }), 0, -90); }
  screw(b, 0, y - H - 4 + H + H + o + 5.2, -u + depth / 2 - 5.6, -90, 0, 1.5, 'hex');
  return { kind: 'reflex', y, w: w + .6, h: h + .6, uFront: u + depth / 2 - 7, uRear: u - depth / 2 + 5, u };
}

export function foregrip(b, u, y, m = M.poly, len = 66) {
  b.set(m); b.prism([[u - 26, y], [u + 24, y], [u + 24, y - 6, 2], [u + 17, y - 9, 2], [u - 17, y - 9, 2], [u - 26, y - 6, 2]], { d: 25, b: .8, bs: 2 }); b.mirror(() => b.set(m).box(4, 8, 42, 11.6, y + 2, -u, .6)); for (const k of [-15, 15]) screw(b, 13.8, y + 1, -u - k, 0, 90, 2.8);
  pistolGrip(b, u + 2, y - 8, u - 4, y - len, [[0, 15.5, 13, 2.6, 0], [.25, 14, 12.4, 2.6, 0], [.6, 15, 13.4, 2.6, 0], [.86, 16.5, 14.4, 2.6, 0], [1, 17, 15, 2.8, 0]], { m: M.grip, frame: m });
}
export function laser(b, u, y, { m = M.polyGrey, x = 0 } = {}) {
  b.at(x, 0, 0, () => { b.set(m); b.prism([[u - 27, y + 1], [u + 25, y + 1], [u + 27, y + 7, 2], [u + 24, y + 19, 2.5], [u - 17, y + 19, 2.5], [u - 27, y + 12, 3]], { d: 32, b: 1.3, bs: 2 }); b.set(M.black); b.mirror(() => b.prism(rect(u - 18, y - 5, u + 18, y + 5, 1.4), { d: 3.4, w: 13, b: .5 }));
    for (const [cx, r] of [[-8, 6.2], [7.6, 5]]) { b.set(M.black); b.lathe([[u + 24, 0.1], [u + 24, r], [u + 31, r], [u + 31, r - 1.1], [u + 28, r - 1.3], [u + 28, .1]], { x: cx, y: y + 10, seg: 28 }); b.set(cx < 0 ? M.white : M.red); b.at(cx, y + 10, -u - 28.3, () => b.prism(circle(r - 1.5, 20), { plane: 'front', d: .3, b: 0 })); }
    b.set(M.rubber); b.at(5, y + 19.2, -u + 8, () => b.prism(rect(-6, -5, 6, 5, 2.4), { plane: 'top', d: 1.8, b: .6, bs: 2 })); b.set(M.black); b.at(-7, y + 19, -u + 6, () => { b.prism(circle(4.4, 26), { plane: 'top', d: 2.4, b: .6 }); b.prism(rect(-4, -.8, 4, .8), { plane: 'top', d: 1.4, w: 1.5, b: .3 }); }); screw(b, 0, y + 19, -u - 17, -90, 0, 2); b.mirror(() => screw(b, 16, y + 7, -u - 13, 0, 90, 2.1)); });
}
// Row of forward-leaning serrations on both sides.
export function serrate(b, u0, n, pitch, v0, v1, half, lean = 3, d = 1.2, wd = 1.7) { b.mirror(() => { for (let i = 0; i < n; i++) { const u = u0 + i * pitch; b.prism([[u, v0], [u + wd, v0], [u + wd + lean, v1], [u + lean, v1]], { d, w: half, b: .35 }); } }); }
export function slingLoop(b, x, y, u, ry = 90) { b.at(x, y, -u, () => { b.set(M.steel); b.tube([[-9, 0, 0], [-9, -7, 0], [-6, -11, 0], [6, -11, 0], [9, -7, 0], [9, 0, 0]], 1.6, { n: 28 }); b.at(0, 1, 0, () => b.prism(rect(-11, -2.4, 11, 3, 2), { plane: 'front', d: 5, b: .8, bs: 2 })); }, 0, ry); }
export function backupSight(b, u, y, front) { b.set(M.black); b.prism([[-9.6, y + .4], [9.6, y + .4], [9.6, y + 5, 1.5], [-9.6, y + 5, 1.5]], { plane: 'front', d: 27, w: -u, b: .7 }); b.set(M.graphite); b.at(0, y + 6.4, -u + (front ? 2 : -2), () => { b.prism(rect(-10, -6, 10, 6, 2), { plane: 'top', d: 3.4, b: .6, holes: [circle(3.4, 16)] }); }); screw(b, 9.6, y + 2.8, -u, 0, 90, 2, 'slot'); b.set(M.black); b.mirror(() => b.prism(rect(u - 10, y - 4.6, u + 10, y + 2, 1), { d: 2.6, w: 11, b: .4 })); }
export { circle, rect, slot, sring };

// Octagonal free-float fore-end from eight pierced plates. Shape matches the KESTREL section.
export function forend(b, u0, u1, C, A, { n = 6, cap = true, vents = 9, s = 1 } = {}) {
  const uc = (u0 + u1) / 2, L = u1 - u0, p = L / (n + .3), ml = (k, pt, len, h, o = 0) => Array.from({ length: k }, (_, i) => slot((i - (k - 1) / 2) * pt + o, 0, len, h));
  const pl = (x, y, rz, h, holes) => { b.set(C); b.at(x * s, y * s, -uc, () => b.prism(rect(-L / 2, -h * s / 2, L / 2, h * s / 2, 1), { d: 2.8, b: .55, holes }), 0, 0, rz); };
  b.mirror(() => { pl(20.2, -5, 0, 19.6, ml(n, p, p * .72, 7.4)); pl(15.2, 11.5, 39, 17.4, ml(vents, L / (vents + .4), L / vents * .56, 5.4)); pl(15.6, -21.8, -34, 17.6, ml(n, p, p * .62, 6)); b.set(C); for (let i = 1; i < n; i++) { const u = uc + (i - n / 2) * p; b.prism([[u - 3, -13.4 * s], [u + 1, -13.4 * s], [u + 3, 3.4 * s], [u - 1, 3.4 * s]], { d: .9, w: 21.7 * s, b: .35 }); } });
  b.set(C); b.at(0, -29.2 * s, -uc, () => b.prism(rect(-L / 2, -11.4 * s, L / 2, 11.4 * s, 1), { plane: 'top', d: 2.8, b: .55, holes: ml(n, p, p * .7, 7) }));
  const oct = (g) => [[-11 - g, -30.4 - g], [11 + g, -30.4 - g], [21.4 + g, -15], [21.4 + g, 5], [10.2 + g, 20], [-10.2 - g, 20], [-21.4 - g, 5], [-21.4 - g, -15]].map((q) => [q[0] * s, q[1] * s, 2]);
  b.set(A); if (cap) b.prism(oct(.6), { plane: 'front', d: 7, w: -u1 + 1, b: 1, bs: 2, holes: [circle(12.6 * s, 32)] }); b.prism(oct(.7), { plane: 'front', d: 5, w: -u0, b: .8, bs: 2 });
}
// Low-power variable scope: tube, bell, turrets, throw lever, cantilever mount.
export function scope(b, u0, u1, y, base, { m = M.black, r = 15 } = {}) {
  b.set(m); const o = { seg: 64, y, b: .9 };
  b.set(M.satin).lathe([[u0 + 7, 19.5], [u0 + 5.6, 19.5], [u0 + 5.4, 20.1], [u0 + 3.4, 20.1], [u0 + 3.2, 20.7], [u0 + 1.2, 20.8], [u0 + .3, 21.2], [u0, 21.6], [u0 + .3, 22.1], [u0 + 1, 22.4], [u0 + 8, 22.4]], { seg: 128, y, b: .25 }); b.set(m).lathe([[u0 + 4, 21.4], [u0 + 4.4, 22.3], [u0 + 30, 22.3], [u0 + 36, 20.4], [u0 + 40, 20.4]], { ...o, seg: 96 }); b.set(M.rubber).lathe([[u0 + 6, 22.4], [u0 + 7, 22.9], [u0 + 26, 22.9], [u0 + 27, 22.4]], { ...o, b: .5 }); for (let i = 0; i < 40; i++) b.at(0, y, 0, () => b.box(1.7, .9, 17, 0, 23.0, -u0 - 16.5, .3), 0, 0, i * 9);
  for (let i = 0; i < 48; i++) b.at(0, y, 0, () => b.set(M.dark).box(.5, i % 4 ? .7 : 1.1, .25, 0, 20.95, -u0 - .62, 0), 0, 0, i * 7.5); b.set(M.white); for (const k of [-3, 0, 3]) b.at(0, y, 0, () => b.box(.28, k ? .6 : 1, .3, 0, 21, -u0 - .5, 0), 0, 0, k - 32);
  b.set(m).lathe([[u0 + 40, 19.4], [u0 + 41, 21.2], [u0 + 60, 21.2], [u0 + 61, 19.4]], o); for (let i = 0; i < 30; i++) b.at(0, y, 0, () => b.box(2, 1, 16, 0, 21.4, -u0 - 50.5, .35), 0, 0, i * 12);
  b.lathe([[u0 + 61, 18.6], [u0 + 70, r], [u1 - 36, r], [u1 - 26, 17], [u1 - 2, 17.4], [u1, 16.8], [u1, 14.6], [u1 - 9, 14.4]], o); b.set(M.dark).lathe([[u0 + 9, .1], [u0 + 9, 20.2]], { seg: 48, y }); b.lathe([[u1 - 9, 14.5], [u1 - 9, .1]].reverse(), { seg: 40, y });
  const ut = (u0 + u1) / 2 + 12; b.set(m).prism([[-17, y - 17, 3], [17, y - 17, 3], [17, y + 17, 3], [-17, y + 17, 3]], { plane: 'front', d: 32, w: -ut, b: 2.4, bs: 3 });
  const turret = (rx, ry) => b.at(0, y, -ut, () => { b.set(m).prism(circle(11.5, 40), { plane: 'front', d: 6, w: 18, b: .8 }); b.set(M.graphite).prism(circle(13.4, 48), { plane: 'front', d: 11, w: 26, b: 1, bs: 2 }); for (let i = 0; i < 30; i++) b.at(0, 0, 26, () => b.box(1.3, 1.1, 8, 0, 13.4, 0, .3), 0, 0, i * 12); b.set(M.white); for (let i = 0; i < 12; i++) b.at(0, 0, 21.2, () => b.box(.5, .3, i % 3 ? 1.4 : 2.4, 0, 11.6, 0, 0), 0, 0, i * 30); screw(b, 0, 0, 31.4, 0, 0, 4, 'slot'); }, rx, ry); turret(-90, 0); turret(0, 90); b.at(0, y, -ut, () => { b.set(m).prism(circle(10.5, 40), { plane: 'front', d: 13, w: 22, b: 1 }); b.set(M.orange).prism(circle(4.4, 24), { plane: 'front', d: .6, w: 28.6, b: .1 }); }, 0, -90);
  b.set(M.pin); b.at(0, y, -u0 - 50, () => b.prism([[-3, 19], [3, 19], [2.2, 33, 2], [-2.2, 33, 2]], { plane: 'front', d: 8, b: .9 }), 0, 0, 58);
  for (const u of [ut - 34, ut + 34]) { b.set(M.black).prism(circle(r + 4.6, 40, 0, y), { plane: 'front', d: 15, w: -u, b: .8, holes: [circle(r - .4, 40, 0, y)] }); b.prism([[-12, base + 2], [12, base + 2], [15, y - 8, 3], [-15, y - 8, 3]], { plane: 'front', d: 15, w: -u, b: .8 }); b.mirror(() => { b.set(M.black).box(6, 11, 15, r + 5.4, y, -u, .8); for (const k of [-4, 4]) screw(b, r + 3.4 + 2, y + 5.6, -u + k, -90, 0, 2, 'torx'); }); }
  b.set(M.black).prism([[ut - 46, base], [ut + 46, base], [ut + 46, base + 9, 2], [ut - 46, base + 9, 2]], { d: 27, b: 1 }); for (const k of [-24, 24]) { screw(b, 13.6, base + 3, -ut + k, 0, 90, 4, 'hex'); b.set(M.pin).box(5, 6, 16, -14.6, base + 3, -ut + k, .8, 2); }
}
// Compact enclosed slide-mounted reflex.
export function microReflex(b, u, base, { m = M.black } = {}) {
  const y = base + 15.6, W = 12, H = 9.2, win = [[-W, y - H, 2.4], [W, y - H, 2.4], [W, y + H - 3, 3], [W - 4.5, y + H, 4], [-W + 4.5, y + H, 4], [-W, y + H - 3, 3]];
  b.set(m).prism([[u - 22, base - .4], [u + 22, base - .4], [u + 23, base + 3.6, 1.4], [u + 14, base + 6.4, 1.4], [u - 14, base + 6.4, 1.4], [u - 23, base + 3.8, 1.4]], { d: 25.6, b: .7, bs: 2 }); b.set(m).prism([[-W - 2.9, y - H - 2.6, 1], [W + 2.9, y - H - 2.6, 1], [W + 3.3, y, 2], [W + 2.7, y + H - 1, 3], [W - 3.4, y + H + 3, 3], [-W + 3.4, y + H + 3, 3], [-W - 2.7, y + H - 1, 3], [-W - 3.3, y, 2]], { plane: 'front', d: 24, w: -u, b: .8, bs: 2, holes: [win], bore: M.matte });
  b.set(M.graphite); for (let i = 0; i < 3; i++) b.box(15, .9, 1.7, 0, y + H + 3, -u - 5 + i * 3.4, .3); b.mirror(() => { b.set(M.rubber).box(1.4, 5, 8, W + 3.4, y - 3, -u + 2, .5, 1.6); }); for (const x of [-9, 9]) screw(b, x, base + 6.2, -u - 17.5 + 4, -90, 0, 1.9, 'torx'); 
  return { kind: 'reflex', y, w: 2 * W + .5, h: 2 * H + .5, uFront: u + 8, uRear: u - 10, u };
}
export function rods(b, u0, u1, x, y, r, m = M.steel) { b.set(m); b.mirror(() => b.lathe([[u0, .1], [u0, r], [u1, r], [u1, .1]], { x, y, seg: 20, b: .6 })); }
