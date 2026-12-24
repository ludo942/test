import { railing, ladder, floodHead, steelStair } from './props.js';
import { container } from './containers.js';
const PI = Math.PI;

// Ship-to-shore gantry. Legs at x0/x1 and z0/z1; the boom runs along X at height H.
export function gantry(b, A, { x0 = 29, x1 = 45, z0 = -12, z1 = 0, H = 25, back = 12, out = 76, col = 'metal_painted_red' } = {}) {
  const D = 'metal_dark', cz = (z0 + z1) / 2, B = (a, c, w, h, o) => b.beam(col, a, c, w, h, o);
  for (const x of [x0, x1]) {
    for (const z of [z0, z1]) {
      B([x, 2.3, z], [x, H - 1, z], .95, 1.15, { c: .06 }); for (const y of [2.5, 8, 14, 20]) b.box(col, [1.12, .1, 1.32], [x, y, z], { c: .02 });
      b.box(col, [1.25, 1.1, 3.2], [x, 1.35, z], { c: .06 }); // bogie
      for (const s of [-1, 1]) { b.prism(D, [[-.95, .35], [.95, .35], [.8, .95], [.25, 1.35], [-.25, 1.35], [-.8, .95]], .7, [x, 0, z + s * 1.05], { ry: PI / 2 }); for (const q of [-1, 1]) { b.cyl('metal', .33, .16, [x, .37, z + s * 1.05 + q * .5], { axis: 'x', seg: 18 }); b.cyl(D, .11, .5, [x, .37, z + s * 1.05 + q * .5], { axis: 'x', seg: 10 }); } }
      b.box(D, [.5, .5, .7], [x + .75, 1.2, z], { c: .04 }); b.cyl(D, .2, .7, [x + .8, 1.75, z], { axis: 'z', seg: 12 }); for (const s of [-1, 1]) { b.box('container_red', [.3, .4, .16], [x, .4, z + s * 2.15], { c: .05 }); A.put(b, 'hazard', [x + s * .63, 1.9, z], { ry: s * PI / 2, w: 3, h: .5 }); }
      b.solid(1.3, 2.5, 4.4, x, 0, z, { surf: 'metal', cover: true }); b.solid(1, H, 1.2, x, 2.4, z, { surf: 'metal', nav: false });
      A.put(b, 't_9', [x + .482, 5.6, z], { ry: PI / 2, w: .8, h: 1.1 }); A.put(b, 'rust0', [x - .482, 4.6, z], { ry: -PI / 2, w: .9, h: 3 }); A.put(b, 'rust2', [x, 6, z + .582], { w: .9, h: 3 });
    }
    B([x, 7.4, z0], [x, 7.4, z1], .8, 1.25, { c: .05 }); B([x, H - 1.2, z0], [x, H - 1.2, z1], .8, 1.3, { c: .05 }); B([x, 8, z0 + .4], [x, H - 2, cz], .38, .38, { profile: 'tube', seg: 10 }); B([x, 8, z1 - .4], [x, H - 2, cz], .38, .38, { profile: 'tube', seg: 10 });
  }
  for (const z of [z0, z1]) { B([x0, 13.2, z], [x1, 13.2, z], .7, 1, { c: .05 }); B([x0 + .4, 13.8, z], [x1 - .4, H - 1.6, z], .36, .36, { profile: 'tube', seg: 10 }); }
  // twin boom girders with lattice between and walkways outside
  for (const s of [-1, 1]) { const z = cz + s * 2.3; B([back, H, z], [out, H, z], .7, 1.7, { c: .04 }); for (let x = back + 2; x < out; x += 4) b.box(col, [.08, 1.75, .8], [x, H - .87, z], { c: 0 }); b.box('metal_floor', [out - back - 2, .04, .8], [(back + out) / 2, H - .6, z + s * .78], { c: 0 }); b.flat = true; railing(b, [[back + 1, H - .56, z + s * 1.18], [out - 1, H - .56, z + s * 1.18]], { solid: false, step: 2.5, mat: 'metal_painted_yellow', kick: false }); b.flat = false; b.box('metal', [out - back - 1, .1, .1], [(back + out) / 2, H - .95, cz + s * 1.75], { c: 0 }); }
  for (let x = back, k = 0; x < out - 3; x += 4, k++) { b.beam(col, [x, H + .8, cz - 2], [x, H + .8, cz + 2], .25, .25, { profile: 'I' }); b.beam(col, [x, H + .8, cz + (k % 2 ? 2 : -2)], [x + 4, H + .8, cz + (k % 2 ? -2 : 2)], .14, .14, { profile: 'tube', seg: 6 }); }
  b.box(col, [.7, 1.8, 5.4], [back, H - .9, cz], { c: .04 }); b.box(col, [.7, 1.8, 5.4], [out, H - .9, cz], { c: .04 });
  // A-frame and stays
  const T = H + 13, ax = x1 - 1; for (const s of [-1, 1]) { B([x1, H, cz + s * 5.6], [ax, T, cz + s * 1.2], .7, .7, { c: .05 }); B([x0, H, cz + s * 5.6], [ax, T, cz + s * 1.2], .42, .42, { profile: 'tube', seg: 10 }); for (const [px, r] of [[60, .16], [73, .16], [back + 2, .14]]) b.beam(col, [ax, T, cz + s * 1.2], [px, H + .8, cz + s * 2.3], r, r, { profile: 'tube', seg: 8 }); B([x1, H + 6.5, cz + s * 3.3], [x0 + 8, H + 6, cz + s * 3.4], .25, .25, { profile: 'tube', seg: 8 }); }
  b.box(col, [1.2, 1, 3.2], [ax, T - .4, cz], { c: .05 }); b.cyl(D, .6, .3, [ax, T + .4, cz], { axis: 'z', seg: 18 }); b.box('metal_floor', [2.6, .05, 3.6], [ax, T + .62, cz]); railing(b, [[ax - 1.3, T + .66, cz - 1.8], [ax + 1.3, T + .66, cz - 1.8], [ax + 1.3, T + .66, cz + 1.8], [ax - 1.3, T + .66, cz + 1.8], [ax - 1.3, T + .66, cz - 1.8]], { solid: false, kick: false, step: 1.3 }); b.cyl(D, .02, 2.6, [ax + .9, T + .7, cz], { seg: 5 }); b.lathe('lamp_red', [[0, 0], [.09, 0], [.09, .14], [0, .18]], [ax + .9, T + 3.3, cz], { seg: 8 });
  // machinery house
  b.box('container_white', [9.5, 3.6, 5.4], [x0 + 4, H + 1.1, cz], { c: .06 }); for (let i = 0; i < 20; i++) for (const s of [-1, 1]) b.box('container_white', [.09, 3.4, .06], [x0 - .5 + i * .475, H + 1.2, cz + s * 2.72], { c: .015 }); b.prism('container_white', [[-3, 0], [3, 0], [0, .7]], 9.9, [x0 + 4, H + 4.7, cz], { ry: PI / 2 }); for (const s of [-1, 1]) { b.box(D, [1.6, 1, .08], [x0 + 5.5, H + 2.8, cz + s * 2.76]); b.box(D, [1, 2.1, .08], [x0 + 1, H + 1.2, cz + s * 2.76]); } A.put(b, 's_shed', [x0 + 4, H + 3.4, cz + 2.8], { w: 7, h: 1.32 }); b.cyl('metal', .3, .8, [x0 + 6, H + 5.2, cz], { seg: 12 });
  // zig-zag access tower on the landward leg
  b.flat = true; let y = 2.6; for (let i = 0; y < H - 3; i++) { const d = i % 2 ? -1 : 1, zz = z1 + 1.1 + (i % 2) * .85, X = x0 + d * 1.6; for (const s of [-1, 1]) b.beam(D, [x0 - d * 1.6, y, zz + s * .36], [x0 + d * 1.6, y + 2.9, zz + s * .36], .04, .2); for (let k = 1; k < 13; k++) b.box('metal_floor', [.26, .025, .7], [x0 - d * 1.6 + d * 3.2 * k / 13, y + 2.9 * k / 13, zz], { c: 0, detail: true }); for (const s of [-1, 1]) b.beam('metal_painted_yellow', [x0 - d * 1.6, y + 1, zz + s * .36], [x0 + d * 1.6, y + 3.9, zz + s * .36], .025, .025, { profile: 'tube', seg: 5 }); y += 2.9; b.box('metal_floor', [.9, .05, 1.8], [X + d * .4, y - .04, z1 + 1.5], { c: 0 }); railing(b, [[X + d * .82, y, z1 + .65], [X + d * .82, y, z1 + 2.4]], { solid: false, kick: false, step: .9 }); b.beam(D, [X + d * .8, y - .1, z1 + .4], [x0, y - 1.2, z1 + .4], .08, .08); } b.flat = false;
  for (const x of [x0 + 2, x1 - 2]) for (const s of [-1, 1]) floodHead(b, x, H - 1.6, cz + s * 3.9, s > 0 ? 0 : PI, 1);
  A.put(b, 's_crane', [x0 - .5, 3.6, z1], { ry: -PI / 2, s: .75 }); A.put(b, 's_crane', [x0, 3.6, z1 + .6], { s: .75 });
}
// Moving load, built about its hang point (origin at the trolley, hangs down). Baked separately so it can sway.
export function craneLoad(b, A, drop = 9.5) {
  const D = 'metal_dark', Y = 'metal_painted_yellow'; for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const q of [-.05, .05]) b.tube(D, [[sx * .8 + q, 0, sz * 1.5], [sx * .7 + q, -drop + 1.1, sz * 1.15]], .018, { seg: 5 });
  b.box(Y, [1.9, .45, 2.9], [0, -drop + .55, 0], { c: .05 }); for (const s of [-1, 1]) { b.cyl(D, .28, .12, [s * .7, -drop + 1.12, 1.15], { axis: 'x', seg: 14 }); b.cyl(D, .28, .12, [s * .7, -drop + 1.12, -1.15], { axis: 'x', seg: 14 }); }
  for (const s of [-1, 1]) { b.box(Y, [.32, .34, 6.02], [s * .62, -drop + .24, 0], { c: .02 }); b.box(Y, [2.44, .3, .3], [0, -drop + .04, s * 2.92], { c: .02 }); for (const q of [-1, 1]) { b.box(D, [.24, .16, .24], [s * 1.12, -drop - .02, q * 2.92], { c: .02 }); b.box(D, [.03, .5, .3], [s * 1.26, -drop - .3, q * 2.6], { c: .01, rz: -s * .15 }); } }
  container(b, A, { y: -drop - 2.62, col: 'blue', logo: 0, collide: false });
}
export function craneTrolley(b, cx, cz, H) { const D = 'metal_dark'; b.box(D, [3.6, .5, 3.8], [cx, H - 1.45, cz], { c: .04 }); for (const s of [-1, 1]) for (const q of [-1, 1]) b.cyl('metal', .22, .14, [cx + s * 1.5, H - .82, cz + q * 1.75], { axis: 'z', seg: 14 }); b.at(cx + 3.6, H - 4, cz + .2, 0, () => { b.box('container_white', [2, .5, 2.1], [0, 0, 0], { c: .06 }); b.box('glass', [1.94, 1.4, 2.04], [0, .5, 0], { c: .06 }); for (const s of [-1, 1]) for (const q of [-1, 1]) b.box('container_white', [.09, 1.5, .09], [s * .96, .45, q * 1.01]); b.box('container_white', [2.06, .2, 2.16], [0, 1.9, 0], { c: .05 }); b.box(D, [.5, 1.3, .5], [0, 2.05, 0]); }); }
