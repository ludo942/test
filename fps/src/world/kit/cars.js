import { surfPrim, lowDetail } from '../builder.js';
const PI = Math.PI;

// Fictional road cars, front toward -Z, origin on the ground at the centre. Every part is its own function so that a map can merge them
// into its static meshes and the chase can bake body, wheels, glass and lights separately.
// deck: [z, half width, sill y, top y] stations from nose to tail; cab: [z at belt front, z roof front, z roof rear, z at belt rear], belt and roof heights, roof half width.
export const CARS = {
  hatch: { L: 3.9, W: 1.72, axle: [-1.2, 1.28], r: .31, tw: .2, deck: [[-1.95, .5, .36, .6], [-1.9, .7, .26, .7], [-1.72, .8, .2, .78], [-1.3, .845, .19, .88], [-.86, .86, .19, .97], [.4, .86, .19, 1], [1.3, .86, .19, 1.02], [1.78, .83, .22, 1.0], [1.92, .74, .3, .94], [1.95, .6, .38, .84]], cab: [-.92, -.2, 1.22, 1.76], belt: .95, roof: 1.48, rw: .6 },
  sedan: { L: 4.6, W: 1.82, axle: [-1.42, 1.38], r: .33, tw: .22, deck: [[-2.3, .52, .36, .58], [-2.24, .74, .24, .68], [-2.02, .85, .19, .76], [-1.4, .9, .18, .86], [-.82, .91, .18, .94], [.6, .91, .18, .98], [1.35, .91, .18, 1], [2, .87, .2, .97], [2.24, .78, .28, .92], [2.3, .6, .4, .82]], cab: [-.95, -.12, .92, 1.62], belt: .93, roof: 1.42, rw: .6 },
  suv: { L: 4.7, W: 1.94, axle: [-1.46, 1.42], r: .39, tw: .27, deck: [[-2.35, .62, .46, .82], [-2.28, .84, .34, .94], [-2.05, .93, .3, 1.02], [-1.4, .965, .29, 1.08], [-.95, .97, .29, 1.14], [.6, .97, .29, 1.16], [1.7, .97, .29, 1.18], [2.15, .94, .32, 1.16], [2.31, .86, .4, 1.1], [2.35, .7, .5, 1]], cab: [-1.02, -.36, 1.62, 2.12], belt: 1.11, roof: 1.78, rw: .7 },
  van: { L: 5.2, W: 2.02, axle: [-1.75, 1.5], r: .35, tw: .24, deck: [[-2.6, .64, .4, .8], [-2.54, .86, .3, .96], [-2.34, .96, .24, 1.08], [-1.98, 1, .22, 1.2], [-1.7, 1.01, .22, 1.26], [2.3, 1.01, .22, 1.26], [2.56, 1, .24, 1.26], [2.6, .97, .3, 1.24]], cab: [-1.86, -1.12, 2.5, 2.56], belt: 1.2, roof: 2.2, rw: .88, panel: -.35 },
};
const near = (s, z) => { const D = s.deck; let i = 0; while (i < D.length - 2 && D[i + 1][0] < z) i++; const a = D[i], b = D[i + 1], t = Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0]))); return a.map((v, k) => v + (b[k] - v) * t); };
// half-section of the lower body from sill to centre line: [share of width, share of height]
const SEC = [[.90, 0], [.975, .1], [1, .34], [.985, .62], [.965, .8], [.9, .93], [.76, .985], [.4, 1.01], [0, 1.02]];
const cabAt = (s, u, v) => { const [a, b, c, d] = s.cab, y = s.belt + (s.roof - s.belt) * v, z0 = a + (b - a) * v, z1 = d + (c - d) * v, z = z0 + (z1 - z0) * u; return [z, y, z0, z1]; };

export function carBody(b, s, paint = 'car_paint') {
  const D = s.deck, n = D.length - 1, m = SEC.length * 2 - 2, low = lowDetail();
  b.add(surfPrim(m, n, (u, v) => { const k = Math.round(u * m), q = D[Math.round(v * n)], [w, h] = SEC[k < SEC.length ? k : m - k], sg = k < SEC.length ? -1 : 1; return [sg * w * q[1], q[2] + (q[3] - q[2]) * h, q[0]]; }, { w: 3, h: s.L, flip: true }), paint, null);
  for (const [i, ry] of [[0, PI], [n, 0]]) { const q = D[i]; b.box('plastic_black', [q[1] * 1.9, (q[3] - q[2]) * .72, .06], [0, q[2] + .02, q[0] + (i ? .0 : 0)], { c: .02 }); }
  b.box('plastic_black', [s.W * .84, .05, s.L * .84], [0, near(s, 0)[2] - .02, 0], { c: 0 });
  // roof, pillars
  const rw = s.rw, N = low ? 4 : 8, [a, bb, c, d] = s.cab; b.add(surfPrim(N, 4, (u, v) => { const X = (u - .5) * 2, z = bb - .04 + (c - bb + .08) * v; return [X * (rw + .03), s.roof + .045 * (1 - X * X) * (1 - (v * 2 - 1) ** 4) - .03 * X ** 8, z]; }, { w: 1.3, h: 1.6, flip: true }), paint, null);
  for (const q of [-1, 1]) { const W = near(s, 0)[1] * .93, P = (u, v) => { const [z, y] = cabAt(s, u, v); return [q * (W + (rw - W) * v), y, z]; }; b.beam(paint, P(0, -.05), P(0, 1), .06, .075, { c: .012 }); b.beam(paint, P(1, -.05), P(1, 1), .08, .11, { c: .012 }); if (s.panel === undefined) b.beam(paint, P(.5, 0), P(.48, 1), .06, .09, { c: .012 }); b.beam(paint, P(0, .99), P(1, .99), .05, .05, { c: .012 });
    if (s.panel !== undefined) { const z0 = s.panel; b.add({ p: [q * W * 1.03, s.belt - .05, z0, q * W * 1.03, s.belt - .05, d, q * (rw + .05), s.roof, c, q * (rw + .05), s.roof, z0], n: Array(4).fill([q * .97, .24, 0]).flat(), u: [0, 0, 3, 0, 3, 1, 0, 1], i: q > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3] }, paint, null); }
    // sill, door gaps, handles, mirrors, arches
    const zs = s.panel !== undefined ? [a + .1, .05] : [a + .12, (a + d) / 2 - .02, d - .35]; for (const z of zs) { const e = near(s, z); b.box('plastic_black', [.008, (e[3] - e[2]) * .72, .012], [q * e[1] * .996, e[2] + .1, z], { c: 0, detail: true }); } for (const z of zs.slice(1)) { const e = near(s, z - .15); b.box(paint, [.03, .028, .15], [q * (e[1] * .985 + .012), e[3] - .2, z - .15], { c: .008 }); } b.box(paint, [.2, .13, .1], [q * (near(s, a)[1] + .06), s.belt + .06, a + .22], { c: .035 });
    for (const z of s.axle) { const e = near(s, z); b.cyl('plastic_black', s.r + .075, .05, [q * (e[1] - .012), s.r + .02, z], { axis: 'x', seg: low ? 14 : 24, c: 0 }); }
  }
  if (s.panel !== undefined) { const g = [d, s.belt - .05, s.roof]; b.box(paint, [near(s, 2)[1] * 1.9, g[2] - g[1], .08], [0, g[1], d - .03], { c: .03 }); }
}
export function carGlass(b, s, mat = 'car_glass') {
  const W = near(s, 0)[1] * .93, rw = s.rw, end = s.panel !== undefined ? (s.panel - s.cab[0]) / (s.cab[3] - s.cab[0]) : 1, P = (q, u, v) => { const [z, y] = cabAt(s, u, v); return [q * (W + (rw - W) * v) * .985, y, z]; }, face = (a, c, d, e) => { const U = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], V = [e[0] - a[0], e[1] - a[1], e[2] - a[2]], n = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]], l = Math.hypot(...n); b.add({ p: [...a, ...c, ...d, ...e], n: Array(4).fill(n.map((v) => v / l)).flat(), u: [0, 0, 1, 0, 1, 1, 0, 1], i: [0, 1, 2, 0, 2, 3] }, mat, null, { detail: true }); };
  b.noShadow(() => { face(P(1, 0, 0), P(-1, 0, 0), P(-1, 0, 1), P(1, 0, 1)); if (end === 1) face(P(-1, 1, 0), P(1, 1, 0), P(1, 1, 1), P(-1, 1, 1)); face(P(-1, 0, 0), P(-1, end, 0), P(-1, end, 1), P(-1, 0, 1)); face(P(1, end, 0), P(1, 0, 0), P(1, 0, 1), P(1, end, 1)); });
}
// Wheel at the origin, axle along X, hub toward +X * side.
export function carWheel(b, s, side = 1, rim = 'metal') {
  b.at(0, 0, 0, side > 0 ? 0 : PI, () => { const r = s.r, w = s.tw, q = { rz: -PI / 2, seg: lowDetail() ? 16 : 26 }; b.lathe('rubber', [[r * .66, -w / 2], [r * .93, -w / 2], [r, -w * .36], [r, w * .36], [r * .93, w / 2], [r * .66, w / 2 - .01]], [0, 0, 0], q); b.lathe(rim, [[r * .67, w / 2 - .012], [r * .62, w / 2 - .03], [r * .58, w * .1], [0, w * .16]], [0, 0, 0], q); for (let i = 0; i < 5; i++) { const a = i * PI * .4; b.beam(rim, [w * .3, Math.sin(a) * r * .1, Math.cos(a) * r * .1], [w / 2 - .03, Math.sin(a) * r * .63, Math.cos(a) * r * .63], .055, .03, { c: 0 }); } b.lathe(rim, [[r * .16, 0], [r * .12, .03], [0, .035]], [w * .32, 0, 0], q); });
}
// head / tail: 'on' uses emissive materials, anything else dark lenses.
export function carLights(b, s, { head = false, tail = false } = {}) {
  const f = near(s, s.deck[2][0] - .12), r = near(s, s.deck.at(-3)[0] + .12); b.noShadow(() => { for (const q of [-1, 1]) { b.box(head ? 'lamp_cool' : 'lamp_off', [.3, .11, .12], [q * (f[1] - .17), f[3] - .2, f[0] - .1], { c: .02, ry: q * -.35 }); b.box(tail ? 'lamp_red' : 'shop_red', [.24, .12, .1], [q * (r[1] - .13), r[3] - .23, r[0] + .05], { c: .02, ry: q * .3 }); } });
}
export const carSolid = (b, s) => { const h = near(s, 0); b.solid(s.W, h[3] + .02, s.L, 0, 0, 0, { surf: 'metal', cover: true }); const [a, c, d, e] = s.cab; b.solid(s.rw * 2 + .1, s.roof - s.belt, (d + e - a - c) / 2, 0, s.belt, (a + c + d + e) / 4, { surf: 'metal', nav: false }); };
// Whole parked car merged into b.
export function car(b, kind, x, z, ry, { y = 0, paint = 'car_paint', head = false, tail = false, burnt = false, flat = 0 } = {}) {
  const s = CARS[kind]; b.at(x, y - flat * .06, z, ry, () => { carBody(b, s, burnt ? 'rust' : paint); if (!burnt) carGlass(b, s); if (!burnt) carLights(b, s, { head, tail }); for (const [i, z0] of s.axle.entries()) for (const q of [-1, 1]) { if (burnt && i === 0 && q > 0) continue; b.at(q * (near(s, z0)[1] - s.tw / 2 + .015), burnt ? s.r * .74 : s.r, z0, 0, () => burnt ? b.cyl('rust', s.r * .7, s.tw, [0, 0, 0], { axis: 'x', seg: 12 }) : carWheel(b, s, q)); } carSolid(b, s); }, 0, flat * .02);
}
