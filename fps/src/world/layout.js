import { container as cont, L20, L40 } from './kit/containers.js';
import * as P from './kit/props.js';
import { boxTruck, forklift } from './kit/vehicles.js';
import { propeller } from './kit/dock.js';
import { tubePrim, surfPrim } from './builder.js';
const PI = Math.PI, HP = PI / 2;

export const BOUNDS = { x0: -50, x1: 50, z0: -40, z1: 40 };
const ROWS = [
  // west row, between the shed lane and the middle lane
  { x: -11, z: 14, len: 40, col: 'blue', logo: 0, code: 0 }, { x: -10.94, z: 11.2, y: 2.591, ry: .02, col: 'orange', logo: 3, code: 3 },
  { x: -11.2, z: 1.4, ry: .03, col: 'green', doors: 'through', logo: 2, code: 2 },
  { x: -11, z: -11.6, len: 40, col: 'red', logo: 1, code: 1 }, { x: -11.05, z: -11.5, y: 2.591, len: 40, col: 'white', logo: 4, code: 0 }, { x: -10.9, z: -14.2, y: 5.182, ry: -.03, col: 'blue', logo: 2, code: 2 },
  // east row
  { x: 6.6, z: 17.4, ry: HP + .05, col: 'orange', logo: 3, code: 3 }, { x: 8.6, z: 5, len: 40, col: 'grey', logo: 2, code: 2 }, { x: 8.8, z: -7.8, ry: .02, col: 'white', doors: 'open', logo: 4, code: 0 },
  // middle blocks
  { x: -1.6, z: 2.2, ry: HP - .04, col: 'red', doors: 'ajar', logo: 1, code: 1 }, { x: -1.2, z: -13.2, ry: .62, col: 'green', logo: 0, code: 2 },
  // office forecourt and crane apron
  { x: 17.4, z: 2, len: 40, ry: HP, col: 'blue', logo: 0, code: 0 }, { x: 18.6, z: -8.6, ry: HP + .08, col: 'orange', doors: 'through', logo: 3, code: 3 },
  // north yard
  { x: -14.6, z: -27, ry: HP, col: 'blue', logo: 0, code: 0 }, { x: -14.3, z: -26.95, y: 2.591, ry: HP - .02, col: 'white', logo: 4, code: 1 }, { x: -3.4, z: -30.2, len: 40, ry: HP - .03, col: 'orange', logo: 3, code: 3 }, { x: -5.4, z: -30.15, y: 2.591, ry: HP, col: 'grey', logo: 2, code: 2 },
  { x: -39.4, z: -31, ry: HP + .1, col: 'red', doors: 'through', logo: 1, code: 1 }, { x: -46.9, z: -26.4, col: 'green', logo: 2, code: 2 },
  // south-west
  { x: -23.6, z: 27.4, len: 40, ry: HP, col: 'white', logo: 4, code: 0 }, { x: -26.2, z: 27.35, y: 2.591, ry: HP + .02, col: 'blue', logo: 0, code: 0 }, { x: -47.3, z: 26.6, col: 'red', doors: 'through', logo: 1, code: 1 }, { x: -38.6, z: 35.6, ry: HP + .1, col: 'orange', logo: 3, code: 3 },
  // quay
  { x: 36.6, z: 11, col: 'red', logo: 1, code: 1 }, { x: 36.66, z: 11.1, y: 2.591, ry: .03, col: 'white', logo: 4, code: 0 }, { x: 33.4, z: 24.4, len: 40, ry: HP + .02, col: 'green', logo: 2, code: 2 }, { x: 43.4, z: 32.8, ry: HP - .1, col: 'blue', doors: 'open', logo: 0, code: 0 }, { x: 28.2, z: 33.8, ry: .1, col: 'grey', logo: 2, code: 3 },
];

export function ground(b, A) {
  const pl = (m, x0, x1, z0, z1) => b.plane(m, x1 - x0, z1 - z0, [(x0 + x1) / 2, 0, (z0 + z1) / 2], { rx: -HP, uv: 'world', chunk: 'ground' }), so = (x0, x1, z0, z1) => b.solid(x1 - x0, 1, z1 - z0, (x0 + x1) / 2, -1, (z0 + z1) / 2, { walk: true });
  pl('yard', -51, 7.5, -40.6, 40.6); pl('yard', 7.5, 26, -12.6, 40.6); pl('quay', 7.5, 50.4, -40.6, -36.5); pl('quay', 7.5, 26, -15.5, -12.6); pl('quay', 26, 50.4, -15.5, 40.6);
  so(-51, 7.5, -41, 41); so(7.5, 51, -41, -36.5); so(7.5, 51, -15.5, 41);
  b.noShadow(() => {
    for (let x = 32; x < 50; x += 6) b.box('rubber', [.025, .004, 56], [x, .0, 12.5], { c: 0 }); for (let z = -10; z < 40; z += 6) b.box('rubber', [24, .004, .025], [38, 0, z], { c: 0 });
    for (const x of [29, 45]) { b.box('metal_dark', [.36, .006, 55], [x, 0, 12.2], { c: 0 }); b.box('metal', [.075, .018, 55], [x, 0, 12.2], { c: .004 }); }
    // trench drains and covers
    for (const [x, z, L, r] of [[-6.4, 8, 26, 0], [-18.6, -3, 30, 0], [0, 28, 30, HP], [24.8, 14, 40, 0]]) b.at(x, 0, z, r, () => { b.box('metal_dark', [.34, .006, L], [0, 0, 0], { c: 0 }); for (let k = -L / 2 + .1; k < L / 2; k += .16) b.box('rust', [.26, .014, .05], [0, 0, k], { c: 0 }); for (const s of [-1, 1]) b.box('metal', [.03, .016, L], [s * .155, 0, 0], { c: 0 }); });
    for (const [x, z] of [[3, 24], [-15.6, 20], [5, -8], [22, 32], [-32, 32], [-22, -33], [34, 4]]) { b.lathe('metal_dark', [[.36, 0], [.36, .012], [0, .012]], [x, 0, z], { seg: 22 }); b.lathe('concrete', [[.46, 0], [.46, .008], [.35, .008]], [x, 0, z], { seg: 22 }); for (let i = 0; i < 5; i++) b.box('rust', [.5, .006, .03], [x, .011, z - .2 + i * .1], { c: 0 }); }
  });
  const g = (n, x, z, r = 0, o) => A.ground(b, n, x, z, r, o);
  // traffic paint
  for (const x of [-9.4, 5.2]) for (let z = 34; z > -22; z -= 4.02) if (!(x > 0 && z < -14)) g('line_y', x + (x > 0 && z < 22 ? 1.6 : 0) * 0, z, HP); for (let z = 37; z > -36; z -= 5.4) g('line_w', -16.2, z, HP, { w: 2.6 });
  g('t_dock9', 0, 27, 0, { s: 1.25 }); g('arrow', -3, 21.5); g('arrow', 3, 21.5, PI); g('t_slow', -14, 23, 0); g('t_slow', 21, -3.4, PI); g('t_keepclear', -18.2, -8, HP, { s: 1.0 }); g('t_keepclear', -18.2, 4, HP); g('t_keepclear', 37, -6, 0, { s: 1.3 }); g('t_9', 0, 14, 0, { s: 1.2 });
  for (let i = 0; i < 3; i++) { g('hatch', -18.4, -13.8 - i * 3, 0); g('hatch', 29, 6 + i * 3.02, 0, { s: .9 }); } for (let i = 1; i < 6; i++) { g('t_bay' + i, 9 + i * 3.1, 13.2, 0); g('line_w', 7.5 + i * 3.1, 11.1, HP); } for (let z = 6; z < 38; z += 4) { g('line_y', 47.2, z, HP); g('hazard', 30.6, z, HP, { w: 4, h: .26 }); g('hazard', 27.4, z, HP, { w: 4, h: .26 }); } for (let x = 10; x < 48; x += 4) g('line_y', x, -13.9, 0);
  // wear
  const R = b.rng; for (let i = 0; i < 74; i++) { const n = R.pick(['oil0', 'oil1', 'oil2', 'crack0', 'crack1', 'crack2', 'damp0', 'damp1', 'patch', 'dirt0', 'crack0', 'crack2']), x = R.range(-49, 49), z = R.range(-39, 39); if (x > 5 && z < -13) continue; if (x < -20 && x > -46 && z > -25 && z < 24) continue; g(n, x, z, R() * 6.28, { s: R.range(.7, 1.6) }); }
  for (let i = 0; i < 46; i++) { const x = R.range(-22, 48), z = R.range(-37, 38); if ((x > 4 && z < -12) || (x < -19 && z < 24)) continue; g(['patch', 'crack0', 'tyre0', 'patch', 'crack2', 'damp1', 'tyre1'][i % 7], x, z, R.pick([0, HP, .1, 1.5]) + R.range(-.06, .06), { s: R.range(1.6, 2.5) }); }
  for (const [x, z, r] of [[-3, 24, .05], [2, 8, -.1], [-15, 12, .02], [-17, -20, .4], [-16, -4, .03], [12, 34, 1.4], [33, 17, .15], [41, 2, -.1], [22, -12, 1.5], [-32, 29, 1.2], [-5, -20, .3], [-29, -31, 1.5]]) g('tyre' + R.int(0, 1), x, z, r, { s: 1.15 });
  for (let i = 0; i < 10; i++) { const x = R.range(12, 46), z = R.pick([-18, -34, -22, -30]) + R.range(-1, 1); g(R.pick(['damp0', 'damp1', 'oil0', 'dirt0', 'crack1', 'scorch']), x, z, R() * 6, { y: -5.5, s: R.range(.9, 1.6) }); }
}

function wall(b, A, a, c, h = 4.6, { panel = 3.2, seed = 0, wire = true } = {}) {
  const L = Math.hypot(c[0] - a[0], c[1] - a[1]), ry = -Math.atan2(c[1] - a[1], c[0] - a[0]), n = Math.round(L / panel), p = L / n;
  b.at((a[0] + c[0]) / 2, 0, (a[1] + c[1]) / 2, ry, () => {   // yard side is local +Z
    for (let i = 0; i < n; i++) { const X = -L / 2 + (i + .5) * p, m = i * 7 % 3; for (let k = 0; k < 4; k++) b.box('concrete_wall', [p - .2, h / 4 - .012, .16], [X, k * h / 4, 0], { uv: 'world', c: .02 }); b.box('concrete', [.26, h + .12, .34], [X - p / 2, 0, 0], { c: .03 }); if (m === 0) A.put(b, 'leak' + i % 2, [X + .3, h - 1.6, .085], { w: 1.6, h: 3 }); if (m === 1) A.put(b, 'rust' + i % 4, [X - .5, h - .9, .086], { w: .8, h: 1.7 }); A.put(b, 'grime', [X, .42, .087], { w: p - .2, h: .84 }); if (i % 2) A.put(b, 'moss', [X, .2, .088], { w: p - .2, h: .4 }); }
    b.box('concrete', [.26, h + .12, .34], [L / 2, 0, 0], { c: .03 }); b.box('concrete', [L, .12, .3], [0, h - .01, 0], { c: .02, uv: 'world' });
    if (wire) b.noShadow(() => { for (let i = 0; i <= n; i++) b.beam('metal', [-L / 2 + i * p, h, 0], [-L / 2 + i * p, h + .7, .34], .04, .04, { profile: 'L' }); for (const t of [.3, .65, .95]) b.beam('metal', [-L / 2, h + t * .7, t * .34], [L / 2, h + t * .7, t * .34], .006, .006, { c: 0 }); const pts = []; for (let k = 0, m = Math.round(L * 2.6 * 7); k <= m; k++) { const q = k / 7 * 6.283; pts.push([-L / 2 + k / m * L, h + .5 + Math.sin(q) * .27, .2 + Math.cos(q) * .27]); } b.add(tubePrim(pts, .009, 3), 'metal'); });
  });
}
export function perimeter(b, A) {
  const { x0, x1, z0, z1 } = BOUNDS; wall(b, A, [x0, z0 - .05], [x1 + .4, z0 - .05]); wall(b, A, [x0 - .05, z1], [x0 - .05, z0]); wall(b, A, [-4.2, z1 + .05], [x0, z1 + .05]); wall(b, A, [x1 + .4, z1 + .05], [4.2, z1 + .05]);
  b.solid(102, 4.7, .6, 0, 0, z0 - .2); b.solid(102, 4.7, .6, 0, 0, z1 + .2); b.solid(.6, 4.7, 82, x0 - .2, 0, 0);
  for (const [w, d, x, z] of [[104, 1, 0, z0 - .6], [104, 1, 0, z1 + .6]]) b.solid(w, 40, d, x, 4.7, z, { clip: true, nav: false }); b.solid(1, 40, 84, x0 - .6, 4.7, 0, { clip: true, nav: false }); b.solid(1, 44, 24, x1 + 1.0, 1.05, -26, { clip: true, nav: false }); b.solid(1, 44, 58, x1 + .35, 0, 12, { clip: true, nav: false }); b.solid(1, 44, 5, x1 + .35, 0, -38.4, { clip: true, nav: false });
  // main gate, shut
  for (const s of [-1, 1]) { b.box('concrete', [.7, 5.6, .7], [s * 4.35, 0, z1], { c: .05, uv: 'world' }); b.at(s * 2.05, .12, z1 - .1, 0, () => { b.box('metal_painted_blue', [4, 4.2, .05], [0, 0, 0], { c: .008 }); for (const y of [0, 1.4, 2.8, 4.1]) b.box('metal_painted_blue', [4, .12, .1], [0, y, -.05], { c: .012 }); for (let i = 0; i <= 5; i++) b.box('metal_painted_blue', [.08, 4.2, .1], [-1.95 + i * .78, 0, -.05], { c: .012 }); b.beam('metal_painted_blue', [-1.9, .1, -.06], [1.9, 4.1, -.06], .08, .06); A.put(b, 'rust2', [.6, 2.8, -.035], { ry: PI, w: 1.6, h: 2.6 }); }); } b.box('metal', [1.3, .12, .12], [0, 1.4, z1 - .24], { c: .02 }); A.sign(b, 's_ppe', [-5.6, 2.2, z1 - .1], { ry: PI }); A.sign(b, 's_speed', [5.6, 2.3, z1 - .1], { ry: PI }); A.sign(b, 's_dir', [-7.4, 2.4, z1 - .1], { ry: PI }); b.box('metal_painted_blue', [9.4, .5, .3], [0, 5.1, z1], { c: .04 }); A.put(b, 't_dock9', [0, 5.36, z1 - .156], { ry: PI, w: 3, h: .42 });
  // quay edge: kerb, bollards, fenders, guard rail
  b.box('concrete', [.7, .22, 55.8], [49.7, 0, 12.4], { c: .04, uv: 'world' }); b.solid(.7, .22, 55.8, 49.7, 0, 12.4, { walk: true }); b.box('concrete_wall', [.6, 6, 56.6], [50.2, -6.02, 12.4], { uv: 'world', c: 0 }); b.box('concrete_wall', [.6, 6, 5], [50.2, -6.02, -38.4], { uv: 'world', c: 0 }); for (let z = -12; z < 40; z += 6.5) { b.cyl('rubber', .42, 1.7, [50.95, -2, z], { seg: 16 }); b.box('metal_dark', [.2, 2, .7], [50.6, -2.1, z]); } for (let z = -10; z < 38; z += 9.6) P.bollard(b, 48.5, z);
  P.railing(b, [[49.72, .22, -15], [49.72, .22, 6]], { step: 2, kick: false }); P.railing(b, [[49.72, .22, 7.2], [49.72, .22, 39.6]], { step: 2, kick: false }); P.railing(b, [[49.72, 0, -39.6], [49.72, 0, -37]], { step: 1.3 }); for (const z of [2, 20, 34]) A.sign(b, 's_edge', [49.66, .84, z], { ry: -HP, s: .6 });
  // chain across the ladder gap
  b.tube('rust', Array.from({ length: 9 }, (_, i) => [49.72, 1.1 - .22 * Math.sin(i / 8 * PI), 6 + i * .15]), .016); b.solid(.05, 1.1, 1.2, 49.72, .2, 6.6, { surf: 'metal' });
}

export function yard(b, A) {
  for (const c of ROWS) cont(b, A, c);
  boxTruck(b, A, -16.1, 1.6, .05); boxTruck(b, A, 14.4, 35.4, HP - .12, { cab: 'metal_painted_blue', body: 'container_grey' }); forklift(b, A, -16.4, -15.6, 2.5); forklift(b, A, 41.4, 17.4, .5, { lift: .5 }); P.pallet(b, 41.4 - Math.sin(.5) * 1.5, .54, 17.4 - Math.cos(.5) * 1.5, .5); P.crate(b, A, 41.4 - Math.sin(.5) * 1.5, .69, 17.4 - Math.cos(.5) * 1.5, .5, [1.1, .8, .9], { solid: false }); forklift(b, A, -33.5, 5.6, 1.9, { y: 1 });
  const J = (x, z, r, o) => P.jersey(b, A, x, z, r, o), jl = (x, z, r, n, o) => { for (let i = 0; i < n; i++) { const d = (i - (n - 1) / 2) * 2.46; J(x + Math.cos(r) * d, z - Math.sin(r) * d, r + b.rng.range(-.025, .025), { stripe: i % 2 === 0, ...o }); } };
  // middle lane
  jl(-6.2, 24.6, .12, 2); jl(4.4, 23.6, -.1, 2); jl(2.2, 10.6, HP + .1, 2); jl(-6.6, -4.6, .05, 2); jl(3.6, -2.4, -.08, 1); P.sandbags(b, -5.8, 10.2, .1, { len: 3 }); P.sandbags(b, 2.6, -8.6, -.2, { len: 3 }); P.sandbags(b, -3.4, -20.6, PI + .1, { len: 3.5, rows: 6 });
  P.crate(b, A, -7.8, 0, 6.6, .1, [1.3, 1.05, 1.1]); P.crate(b, A, 4.9, 0, -4.9, .5); P.palletStack(b, 3.2, 14.6, .2, 8); P.palletStack(b, -7.4, 17.6, .1, 6); P.reel(b, -4.2, -7.4, .5); P.reel(b, 5.2, 9.4, 1.4, { r: .7 });
  // shed lane
  jl(-15.6, 17.4, 0, 2); jl(-16.8, -9.4, .06, 1); P.crate(b, A, -13.7, 0, 9.6, .02, [1.2, 1.1, 1.2]); P.palletStack(b, -18.7, 11.6, 0, 7); P.ibc(b, -13.6, 0, -4, .1); P.ibc(b, -13.7, 0, -2.6, -.05); P.dumpster(b, A, -13.6, -20.4, .1); P.sandbags(b, -18.2, 22.4, .05, { len: 3 }); P.tarpLoad(b, -16.6, -24, .1, [2.4, 1.35, 1.8]); P.gasRack(b, -21.9 + .2, 9.2 + 6.6, HP);
  // south-west yard
  P.tarpLoad(b, -33, 31, .2, [3, 1.5, 2]); P.palletStack(b, -43, 29.4, .3, 9); jl(-31.4, 24.4, .1, 2); P.pipeStack(b, -45, 33.4, .1, { len: 5 }); P.crate(b, A, -20.2, 0, 34.2, .3); P.crate(b, A, -18.7, 0, 34.6, .1, [1, .8, 1]); P.reel(b, -14.8, 30.6, .3); P.generator(b, A, -11.4, 36.8, .04); jl(-29.6, 36.4, HP, 1);
  // spawn apron
  jl(7.4, 28.6, -.05, 2); P.crate(b, A, -10.6, 0, 27.4, .2, [1.3, 1.1, 1.2]); P.palletStack(b, 9.4, 31.6, .4, 5);
  // office forecourt
  jl(17.4, 9.6, .03, 2); P.sandbags(b, 21.6, 12.6, .2, { len: 3 }); P.palletStack(b, 12.4, 7.4, .1, 8); P.crate(b, A, 12.6, 0, 12.4, .15); P.tarpLoad(b, 24.6, 8.4, HP, [2.4, 1.2, 1.7], { mat: 'tarp_blue' }); P.generator(b, A, 25.2, 21.4, HP);
  // crane apron and quay
  jl(13.4, -12.2, .05, 1); jl(24.2, -4.6, HP + .1, 2); jl(34.6, -3.8, .1, 2); P.reel(b, 39.6, -9.4, .2, { r: 1.05, w: 1, cable: 'rubber' }); P.reel(b, 41.4, -8.2, 1.1, { r: .8 }); P.pipeStack(b, 34.6, 3.6, HP + .03, { len: 5.4, r: .24 }); P.sandbags(b, 41.6, 5.6, -.1, { len: 3 }); P.palletStack(b, 32.6, 15.6, .1, 9); P.tarpLoad(b, 32, 19, .15, [2.6, 1.3, 1.9]); P.crate(b, A, 40.6, 0, 11.8, .1, [1.4, 1.15, 1.2]); P.crate(b, A, 40.8, 0, 13.2, .4, [1, .9, 1]); jl(42.2, 24.2, .1, 2); P.reel(b, 46.6, 26.6, 0, { r: .9 }); P.ibc(b, 36.4, 0, 28.6, .2); P.crate(b, A, 35.2, 0, 34.4, .1); jl(38, 36.6, .02, 1); P.sandbags(b, 24.6, 30.8, HP, { len: 3 });
  // north yard
  boxTruck(b, A, -7.4, -21.4, HP + .34, { cab: 'metal_painted_white', body: 'container_white' }); for (const [x, y, z, r] of [[4.1, 0, -20.6, .1], [4.15, 1.17, -20.6, .16], [2.75, 0, -21, -.08], [2.75, 1.17, -20.96, -.02]]) P.ibc(b, x, y, z, r); jl(-21.2, -29.4, HP, 2); P.palletStack(b, 3.2, -24.6, .1, 8); P.reel(b, 4.2, -26.8, .4); P.pipeStack(b, -26.4, -36.2, HP, { len: 5 }); P.sandbags(b, -24.8, -29.6, .3, { len: 3 }); P.tarpLoad(b, -33.8, -35.2, .1, [2.6, 1.4, 1.8], { mat: 'tarp_blue' }); P.ibc(b, -20.4, 0, -36.8, 0); P.dumpster(b, A, 3.4, -37.8, 0); P.jersey(b, A, 13, -39.3, 0); P.crate(b, A, 21, 0, -38.9, .1, [1.2, 1.1, 1]); P.crate(b, A, 33.6, 0, -38.7, .2); P.jersey(b, A, 39.6, -39.3, 0);
  // back alley
  P.dumpster(b, A, -48.9, 13.4, HP, 'metal_painted_blue'); P.palletStack(b, -46, 7.4, .1, 7); P.crate(b, A, -49, 0, -8, .1); P.crate(b, A, -45.9, 0, -13.6, 0, [1, 1, 1]); P.gasRack(b, -45.55, 4, HP); P.ibc(b, -49.1, 0, 2.6, 0); P.reel(b, -48.8, -17.6, HP, { r: .75 });
  // basin floor
  P.crate(b, A, 13.4, -5.5, -29.6, .3); P.palletStack(b, 13.2, -20.4, .2, 7, { y: -5.5 }); for (const [x, z, r] of [[33.5, -17.4, .2], [21, -34.3, 1.5], [44.6, -20.6, .4]]) P.crate(b, A, x, -5.5, z, r, [1.1, 1, 1]);
  b.at(0, -5.5, 0, 0, () => { P.gasRack(b, 27.8, -17.0, 0); P.generator(b, A, 41, -34.4 + 1.6, .1); P.reel(b, 17.6, -18.4, .4, { r: .7 }); });
}

// Shed 4 working floor, the service alley and the dock bottom: the close-range dressing that gives each lane its own trade.
export function interiors(b, A) {
  const g = (n, x, z, r = 0, o) => A.ground(b, n, x, z, r, { y: 1, ...o }), F = 1;
  for (let z = -10; z < 17; z += 4) { g('line_y', -37.2, z, HP); g('line_y', -27.6, z, HP); } for (let x = -35; x < -28; x += 4) g('line_y', x, 11, 0); g('hatch', -25.2, 4.2, 0, { s: .8 }); g('hatch', -25.2, -8.1, 0, { s: .8 }); g('t_slow', -32.4, 13.4, 0); g('t_keepclear', -32.4, -14.6, 0, { s: .8 }); g('tyre0', -30, 6, .3); g('tyre1', -34, 9, -.5); for (const [n, x, z, s] of [['oil0', -33, 5, 1.2], ['oil1', -30.5, -6, 1.4], ['oil2', -25.4, 12, 1], ['damp0', -31, 7, 1], ['damp1', -33, -9, .9], ['scorch', -26, -2, .8], ['dirt0', -40, 15, 1.1], ['dirt0', -29, 16, .9]]) g(n, x, z, x, { s });
  // hero job on the floor: a screw on its cradle under the hoist
  b.at(-31.6, F, -2.2, .5, () => { b.at(0, .72, 0, 0, () => propeller(b, 0, 0, 0), 0, HP); for (const [x, z, r] of [[0, .95, 0], [0, -.95, 0], [1.05, 0, HP], [-1.05, 0, HP]]) b.box('wood', [2.6, .3, .3], [x, 0, z], { ry: r, c: .02 }); for (const [x, z] of [[-.9, -.9], [.9, .9], [.9, -.9], [-.9, .9]]) b.box('wood', [.35, .3, .35], [x, .3, z], { c: .02, ry: .4 }); b.solid(2.7, 1.1, 2.7, 0, 0, 0, { surf: 'metal', cover: true }); b.tube('rubber', [[1.6, .015, .4], [2.4, .015, 1.4], [3.6, .015, 1], [4.4, .015, 2.6]], .012, { bend: .5 }); }); A.put(b, 'chalk', [-29.6, F + .012, -3.6], { rx: -HP, ry: .5 });
  // engine lathe
  b.at(-34.8, F, -9.2, .04, () => { const G = 'metal_painted_green'; b.box(G, [.9, .62, .7], [-1.5, 0, 0], { c: .03 }); b.box(G, [.7, .62, .6], [1.5, 0, 0], { c: .03 }); b.box(G, [.95, .72, .72], [-1.45, .62, 0], { c: .05 }); b.box('metal', [3, .16, .42], [.35, .62, 0], { c: .02 }); for (const s of [-1, 1]) b.box('metal', [3, .05, .05], [.35, .78, s * .14], { c: .012 }); b.cyl('metal', .2, .14, [-.9, 1.06, 0], { axis: 'x', seg: 18 }); for (let i = 0; i < 3; i++) b.box('metal_dark', [.12, .07, .07], [-.8, 1.06 + Math.cos(i * 2.09) * .12, Math.sin(i * 2.09) * .12], { mid: true }); b.cyl('metal', .055, 1.9, [.1, 1.06, 0], { axis: 'x', seg: 12 }); b.box(G, [.42, .4, .34], [1.35, .8, 0], { c: .05 }); b.cyl('metal', .05, .4, [1.05, 1.06, 0], { axis: 'x', seg: 10 }); P.valve(b, 1.66, 1.06, 0, HP, .13, 'metal'); b.box('metal', [.5, .14, .74], [.25, .8, 0], { c: .02 }); b.box(G, [.44, .34, .1], [.25, .5, .38], { c: .02 }); P.valve(b, .1, .62, .45, 0, .1, 'metal'); b.box('metal_dark', [.16, .16, .16], [.25, .94, -.05]); b.box('metal_dark', [2.6, .04, .8], [.3, .3, 0], { c: .01 }); b.tube('rubber', [[.5, .94, -.2], [.55, 1.35, -.2], [.4, 1.3, -.05]], .012, { bend: .1 }); b.solid(3.9, 1.3, .75, 0, 0, 0, { surf: 'metal', cover: true }); });
  // plate rack, bar stock, welding bay with curtain
  b.at(-24.1, F, -14.4, HP, () => { for (const x of [-1.1, 1.1]) { b.beam('metal_dark', [x, 0, -.6], [x, 0, .6], .1, .1, { profile: 'I' }); for (const s of [-1, 1]) b.beam('metal_dark', [x, .05, s * .5], [x, 1.5, s * .16], .08, .08, { profile: 'I' }); } for (let i = 0; i < 6; i++) b.box(i % 2 ? 'rust' : 'metal_dark', [2.8 - i * .12, 1.25 + (i % 3) * .1, .016], [b.rng.range(-.1, .1), .1, .17 - i * .066], { rx: -.2, c: 0 }); b.solid(2.8, 1.45, .8, 0, 0, 0, { surf: 'metal', cover: true }); });
  b.at(-26, F, .1, HP, () => { for (const x of [-1.3, 1.3]) b.beam('metal', [x, 0, 0], [x, 2, 0], .03, .03, { profile: 'tube' }); b.beam('metal', [-1.3, 1.95, 0], [1.3, 1.95, 0], .03, .03, { profile: 'tube' }); for (const x of [-1.3, 1.3]) b.box('metal', [.06, .04, .7], [x, 0, 0]); for (let i = 0; i < 9; i++) b.add(surfPrim(4, 6, (u, v) => [-1.25 + (i + u) * .278, .2 + v * 1.72, .02 * Math.sin(u * PI + i) + .03 * Math.sin(i * 2 + v) * (1 - v)], { two: true, w: .28, h: 1.7 }), 'plastic_orange'); b.solid(2.7, 2, .08, 0, 0, 0, { surf: 'wood', cover: true }); });
  P.gasRack(b, -24.1, -11.2, HP); b.at(0, F, 0, 0, () => { P.palletStack(b, -30.2, 6.8, .1, 7); P.crate(b, A, -25.2, 0, 8.4, .05, [1.4, 1.15, 1.2]); P.crate(b, A, -25.3, 0, 9.9, -.06, [1.2, 1, 1.1]); P.crate(b, A, -25.3, 1, 9.9, .2, [1, .8, .9], { cover: false }); P.tarpLoad(b, -31.4, -7.9, .12, [2.4, 1.25, 1.6]); P.reel(b, -43.7, 15.8, .6); P.pipeStack(b, -34.3, 1.8, .06, { len: 4, r: .13, rows: 3, base: 6 }); P.ibc(b, -26.8, 0, 14.6, .1); P.crate(b, A, -36.6, 0, -14.6, .2, [1.3, 1.1, 1.2]); P.palletStack(b, -28.4, -12.6, .1, 5); P.drum(b, -44, 0, 6.2, 'metal_painted_blue'); P.drum(b, -44.1, 0, 6.9, 'metal_painted_green'); P.drum(b, -43.4, 0, 6.5, 'rust'); });
  b.at(0, 4.7, 0, 0, () => { P.crate(b, A, -40.2, 0, 1.2, .1, [1.2, 1, 1]); P.palletStack(b, -41.6, -11.2, .1, 6); P.crate(b, A, -34.4, 0, -14, .3, [1.1, .9, 1]); P.tarpLoad(b, -28.6, -18.6, 0, [2, 1.1, 1.1], { mat: 'tarp_blue' }); P.crate(b, A, -43.9, 0, 12.6, 0, [1.1, 1, 1]); });
  // service alley: pipe bridge, cabinets, conduit, propped plate, dripping AC stains
  for (const z of [6.4, -11]) { for (const x of [-49.7, -45.35]) b.beam('metal_dark', [x, 0, z], [x, 4.3, z], .16, .16, { profile: 'I' }); b.beam('metal_dark', [-49.8, 4.3, z], [-45.2, 4.3, z], .16, .22, { profile: 'I' }); b.beam('metal_dark', [-49.6, 3.5, z], [-48.8, 4.2, z], .07, .07); b.beam('metal_dark', [-45.5, 3.5, z], [-46.3, 4.2, z], .07, .07); b.solid(.2, 4.2, .2, -49.7, 0, z, { surf: 'metal' }); }
  for (const [x, r, m] of [[-49.3, .16, 'metal'], [-48.8, .1, 'metal_painted_red'], [-48.45, .1, 'metal_painted_green']]) b.tube(m, [[x, 4.42 + r, 14], [x, 4.42 + r, -20]], r); b.box('metal', [.6, .02, 26], [-47.5, 4.42, -2]); for (const s of [-1, 1]) b.box('metal', [.02, .12, 26], [-47.5 + s * .3, 4.42, -2], { c: 0 }); for (let i = 0; i < 5; i++) P.cableRun(b, [-47.7 + i * .1, 4.47, 11], [-47.7 + i * .1, 4.47, -15], .0, .02, 2); for (const z of [12.4, 5.6, -1, -8, -14.6]) { b.beam('metal_dark', [-49.8, 4.3, z], [-47.2, 4.3, z], .08, .1, { profile: 'I' }); }
  for (const [z, h, m] of [[-9.4, 1.5, 'container_grey'], [-10.4, 1.1, 'container_grey'], [11, 1.7, 'metal_painted_green']]) { b.box(m, [.34, h, .8], [-45.35, .5, z], { c: .02 }); b.box('metal_dark', [.02, .1, .04], [-45.54, .5 + h * .5, z + .28]); b.tube('metal', [[-45.35, .5 + h, z], [-45.35, 4.3, z], [-47.2, 4.44, z]], .025, { bend: .15 }); b.solid(.36, h + .5, .82, -45.35, 0, z, { surf: 'metal' }); A.sign(b, 's_flam', [-45.53, .5 + h * .8, z - .1], { ry: -HP, s: .6 }); }
  P.tarpLoad(b, -48.7, -3.6, .05, [1.5, 1.2, 1.9]); P.palletStack(b, -49, 9, .2, 5); P.pallet(b, -49.62, .1, 4.8, HP, { rx: 1.35 }); P.drum(b, -46, 0, -5.4, 'rust'); P.drum(b, -46.2, 0, -6.1, 'metal_painted_blue'); for (const z of [14.5, -12]) A.put(b, 'leak0', [-45.17, 2.4, z], { ry: -HP, w: 1.4, h: 2.8 }); for (let i = 0; i < 6; i++) { A.ground(b, ['damp0', 'oil1', 'dirt0', 'damp1', 'crack1', 'dirt0'][i], -47.6 + (i % 3 - 1) * .8, 15 - i * 6, i, { s: 1 }); A.put(b, 'grime', [-45.155, .4, 15 - i * 6], { ry: -HP }); A.put(b, 'moss', [-45.15, .22, 13 - i * 5.4], { ry: -HP }); } P.rubble(b, -49.3, -13.4, .7, 26, 'concrete'); P.rubble(b, -45.8, 16.4, .5, 14, 'brick');
  // dock bottom
  b.at(0, -5.5, 0, 0, () => { b.at(24.8, 0, -17.3, .1, () => { for (let i = 0; i < 7; i++) b.box('rust', [2.6 - (i % 3) * .2, .018, 1.4], [b.rng.range(-.08, .08), .12 + i * .024, b.rng.range(-.05, .05)], { ry: b.rng.range(-.05, .05), c: 0 }); for (const x of [-.9, .9]) b.box('wood', [.14, .12, 1.4], [x, 0, 0]); }); for (const [x, z, r] of [[15.6, -30.8, 2.2], [31.6, -21.4, .5], [20.8, -18, .9]]) { b.at(x, 0, z, r, () => { for (let i = 0; i < 3; i++) b.beam('metal_painted_yellow', [0, 1.15, 0], [Math.cos(i * 2.1) * .6, 0, Math.sin(i * 2.1) * .6], .025, .025, { profile: 'tube' }); b.beam('metal', [0, 1.1, 0], [0, 1.9, 0], .02, .02, { profile: 'tube' }); P.floodHead(b, 0, 1.95, 0, 0, -.35, 'lamp_warm'); }); } b.tube('rubber', [[15.6, .02, -30.8], [18, .02, -29.6], [22, .02, -30.4], [27, .02, -29.8], [34, .02, -31], [40, .02, -32.6]], .016, { bend: .9 }); b.tube('container_orange', [[29, .03, -17.6], [28, .03, -19.2], [23, .03, -19.6], [19, .03, -21.4], [14.6, .03, -21]], .024, { bend: .8 }); P.rubble(b, 14, -34, .9, 30, 'rust', { max: .2 }); P.rubble(b, 36, -22, .8, 24, 'rust', { max: .16 }); P.crate(b, A, 38.4, 0, -20.4, .2, [1.3, 1.1, 1.1]); P.palletStack(b, 24.4, -34.6, .1, 6); P.jersey(b, A, 12.6, -25.6, HP + .3); });
}

export function overhead(b, A) {
  P.mast(b, A, 25.6, 14.6, 17); P.mast(b, A, -20.8, 30.4, 17, { ry: .4 }); P.mast(b, A, 5.2, -33.6, 17, { ry: .2 }); P.mast(b, A, 46.6, 37.4, 17, { ry: .7 });
  const po = [[-20.6, 24.4], [-19.6, -21.4], [11.4, 29.8], [2, -36.8], [-46.4, 37.6]]; for (const [x, z] of po) P.pole(b, x, z, x === 2 ? HP : 0, 8.4);
  const run = (a, c, n = 3) => { for (let i = 0; i < n; i++) { const o = -.6 + i * .6; P.cableRun(b, [a[0] + o * .7, a[1] - (i % 2) * .05, a[2]], [c[0] + o * .7, c[1], c[2]], .9 + i * .22, .013); } };
  run([-20.6, 8, 24.5], [-19.6, 8, -21.3]); run([-20.6, 8, 24.5], [11.4, 8, 29.9]); run([-19.6, 8, -21.3], [2, 8, -36.8]); run([-20.6, 7.2, 24.5], [-28, 8.4, 18.2], 1); run([11.4, 7.6, 29.9], [18, 7.4, 27.8], 2); run([-20.6, 8, 24.5], [-46.4, 8, 37.6], 2);
  // slack festoon with work lamps over the middle lane
  const lx = [[-9.8, 5.3, 13], [7.4, 5.1, 8]]; P.cableRun(b, lx[0], lx[1], .7, .016, 16); for (let i = 1; i < 8; i++) { const t = i / 8, x = lx[0][0] + (lx[1][0] - lx[0][0]) * t, y = lx[0][1] + (lx[1][1] - lx[0][1]) * t - .7 * 4 * t * (1 - t), z = lx[0][2] + (lx[1][2] - lx[0][2]) * t; b.cyl('rubber', .03, .09, [x, y - .1, z], { seg: 8 }); b.lathe('lamp_warm', [[0, 0], [.035, .02], [.045, .05], [.02, .09]], [x, y - .19, z], { seg: 10, detail: true }); }
  // process pipes along the back alley wall
  for (const [y, r, m] of [[3.05, .11, 'metal'], [3.4, .075, 'metal_painted_green'], [2.72, .06, 'rust']]) b.tube(m, [[-45.42, y, 17], [-45.42, y, -4.6 + 6], [-45.42, y + 1.4, 1.4], [-45.42, y + 1.4, -5.4], [-45.42, y, -5.4], [-45.42, y, -19]], r, { bend: .25 }); for (let z = -18; z < 17; z += 2.6) if (z < -6 || z > 2) b.box('metal_dark', [.36, .9, .06], [-45.36, 2.55, z], { c: .008 }); P.valve(b, -45.7, 1.5, 9, -HP); b.tube('rust', [[-45.42, 2.7, 9], [-45.42, 1.5, 9], [-45.42, .1, 9]], .06); for (const z of [-12, 14.5]) { b.box('container_white', [.4, .8, 1.1], [-45.36, 3.9, z], { c: .04 }); b.lathe('metal_dark', [[.3, 0], [.33, 0], [.33, .03], [.3, .03]], [-45.57, 4.3, z], { rz: HP, seg: 16 }); } P.lamp(b, -45.18, 4.4, 12, -HP); P.lamp(b, -45.18, 4.4, -16, -HP);
  P.post(b, A, -20.6 + .9, -14.6); P.post(b, A, -19.4, 15.2); for (const x of [13, 18.5, 23.8]) P.post(b, A, x, 15.9);
  for (const [x, z, r, n] of [[-13.4, 21.6, 0, 's_dir'], [11.6, 14.4, .3, 's_crane'], [26.6, 1.4, -HP, 's_crane'], [5.4, -16.6, .2, 's_edge']]) b.at(x, 0, z, r, () => { for (const s of [-1, 1]) b.beam('metal', [s * .4, 0, -.05], [s * .4, 2.7, -.05], .05, .05, { profile: 'tube', seg: 8 }); A.sign(b, n, [0, 2.2, 0], {}); b.solid(.9, 2.6, .1, 0, 0, -.05, { surf: 'metal' }); });
  A.sign(b, 's_ppe', [-22.83, 2.9 + .4, -13], { ry: HP }); A.sign(b, 's_fire', [-22.84, 3.1, 7.4], { ry: HP }); A.put(b, 'g_a', [-46.68 + 0, 1.5, 23.55], { ry: PI, s: .8 }); A.put(b, 'g_a', [-7.6, 1.4, -31.42], { ry: PI, s: 1 }); A.put(b, 'g_b', [-49.85, 1.7, -2], { ry: HP }); A.put(b, 'g_a', [-49.85, 1.6, 18.6], { ry: HP, s: 1.1 }); A.put(b, 'g_b', [10, 1.4, -39.85], {});
}
export { L20, L40 };
