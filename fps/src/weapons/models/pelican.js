import { Builder, circle, rect, slot } from './geo.js';
import { M } from './materials.js';
import * as P from './parts.js';
const { screw } = P;
// PELICAN-70: muzzle-loaded 70 mm shoulder launcher. Wound composite tube with a staved heat guard, flared mouth cut by loading notches, bell at the back, folding sight on the left so the eye clears the tube.
export const SIGHT_X = -72;
const SY = 50, SU = 6, SW = 27, SH = 22;   // window centre and size of the folding sight
// Inside of a tube: profile from the mouth inwards, [u, r].
function bore(b, pts, seg = 48) { for (let i = 0; i < pts.length - 1; i++) { const [u0, r0] = pts[i], [u1, r1] = pts[i + 1], l = Math.hypot(u1 - u0, r1 - r0), nr = (u1 - u0) / l, nu = (r0 - r1) / l; let p, q; for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), A = b.vert(c * r0, s * r0, -u0, c * nr, s * nr, -nu), B = b.vert(c * r1, s * r1, -u1, c * nr, s * nr, -nu); if (k) b.quad(p, A, B, q); p = A; q = B; } } }
export default function pelican() {
  const b = new Builder(), mag = new Builder(), trig = new Builder(), sel = new Builder(), A = M.black, G = M.ring, C = M.wound, R = 40, o = { seg: 72, b: 1 };
  // wound tube with a second wrap at the front and back, open bore, stepped collars, blast bell
  b.set(C).lathe([[-318, R], [262, R]], o); for (const [u0, u1] of [[138, 170], [-300, -262]]) b.lathe([[u0, R - .5], [u0 + 3, R + 1.3], [u1 - 3, R + 1.3], [u1, R - .5]], { seg: 72, b: 0 });
  b.set(M.matte); bore(b, [[300, 36.2], [-40, 36.2]]); b.lathe([[-41, 36.2], [-40, 36.2], [-40, .1]].reverse(), { seg: 32, b: 0 });
  // mouth: clamp ring, then a flared lip cut by four loading notches, so it reads as an open pipe from behind
  b.set(G).lathe([[250, R - 1], [250, R + 4.6], [266, R + 4.6], [266, R - 1]], { ...o, b: 1.5 }); b.lathe([[264, 38], [264, 41.4], [276, 41.8], [288, 43.6]], o); b.set(M.matte); bore(b, [[288, 41], [276, 38.6], [262, 36.2]], 72); b.set(G);
  const lip = [[286, 43.3], [303, 48.6, 1], [307, 48.8, 1.2], [307, 46.2, 1.2], [288, 40.9]]; for (let i = 0; i < 4; i++) b.at(0, 0, 0, () => {
    b.lathe(lip.slice(0, 4), { seg: 22, b: 1.2, arc: 68 / 360 }); b.at(0, 0, 0, () => { b.set(M.matte); for (let k = 0; k < 16; k++) { const f = (j) => (j * 68 / 16) * Math.PI / 180, n = [.94, .34], v = (r, u, a) => b.vert(Math.cos(a) * r, Math.sin(a) * r, -u, -Math.cos(a) * n[0], -Math.sin(a) * n[0], -n[1]); b.quad(v(40.9, 288, f(k)), v(40.9, 288, f(k + 1)), v(46.2, 307, f(k + 1)), v(46.2, 307, f(k))); } b.set(G); });
    for (const [q, w] of [[0, .5], [68, -.5]]) b.at(0, 0, 0, () => b.prism(lip.map(([u, r]) => [u, -r]), { plane: 'top', d: 1.6, w, b: .5 }), 0, 0, q); }, 0, 0, i * 90 + 11);
  b.mirror(() => b.at(R + 3, 0, -258, () => { b.set(M.steel).prism(rect(-6, -9, 6, 9, 2), { plane: 'front', d: 7, w: 2, b: 1, bs: 2 }); b.set(M.pin).prism(circle(3.2, 6), { plane: 'front', d: 3, w: 6, b: .5 }); }, 0, 90));
  b.set(M.yellow).lathe([[226, R - .4], [226, R + .5], [242, R + .5], [242, R - .4]], { seg: 72, b: .3 }); b.set(M.dark); for (const u of [222.6, 243.4]) b.lathe([[u, R - .4], [u, R + .35], [u + 2, R + .35], [u + 2, R - .4]], { seg: 72, b: .1 });
  for (const [u, w] of [[126, 9], [-34, 9], [-86, 11], [-212, 11]]) b.set(G).lathe([[u, R - 1], [u, R + 4], [u + w, R + 4], [u + w, R - 1]], { ...o, b: 1.5 });
  b.set({ ...M.steel, wear: 1 }).lathe([[-316, R - 1], [-316, 45], [-326, 46], [-338, 44], [-352, 43], [-376, 50], [-404, 62], [-414, 64], [-418, 62], [-414, 58], [-380, 44], [-352, 36], [-330, 35]], { ...o, seg: 80, b: 1.4 }); b.set(M.steel); for (let i = 0; i < 12; i++) b.at(0, 0, 0, () => b.box(3, 5, 30, 0, 49, 356, .8), 0, 0, i * 30 + 15);
  // heat guard: nine slotted staves standing off the tube
  for (let i = 0; i < 10; i++) { if (i === 5) continue; b.at(0, 0, 0, () => { b.set(M.poly).prism([[-24, -10.4, 2], [124, -10.4, 2], [124, 10.4, 2], [-24, 10.4, 2]], { plane: 'side', d: 4.6, w: 45.4, b: 1.3, bs: 3, holes: [slot(0, 0, 32, 7), slot(38, 0, 32, 7), slot(76, 0, 32, 7), slot(110, 0, 18, 7)] }); }, 0, 0, i * 36 + 90); }
  // fire-control housing under the tube
  b.set(M.poly).prism([[-82, -34], [84, -34], [92, -46, 4], [84, -60, 6], [26, -64, 4], [-24, -64, 4], [-66, -62, 8], [-90, -48, 5]], { d: 34, b: 2.4, bs: 3 });
  b.set(M.poly).prism([[52, -60], [50, -98, 6], [-10, -101, 6], [-30, -86, 6], [-34, -60]], { d: 14, b: 2, bs: 3, holes: [[[44.4, -62], [43.6, -92, 6], [-7.6, -95, 6], [-23, -82, 6], [-24, -62, 5]]] }); P.trigger(trig, 0, -62, M.steel);
  P.pistolGrip(b, -44, -63, -72, -164, [[0, 22, 13.6, 2.9, 2], [.14, 19.4, 13.6, 2.7, 0], [.35, 18, 14.4, 2.6, -1], [.6, 19.4, 15.4, 2.6, 0], [.85, 19.8, 15.2, 2.7, 0], [1, 23, 15, 3, 2]]);
  b.mirror(() => { b.set(M.polyGrey).prism([[-74, -45, 2], [-30, -45, 2], [-22, -51, 2], [-26, -58, 2], [-62, -57, 3], [-76, -52, 2]], { d: 1.6, w: 17.2, b: .5 }); for (let i = 0; i < 5; i++) b.set(M.poly).prism([[42 + i * 7, -56], [45 + i * 7, -56], [49 + i * 7, -44], [46 + i * 7, -44]], { d: 1.5, w: 17.2, b: .5 });  });
  for (const u of [72, 30, -14]) P.pin(b, u, -40, 17.2, 2.4); b.mirror(() => b.at(17.2, -52, 10, () => b.set(M.steel).prism(circle(7, 36), { plane: 'front', d: 2.2, b: .7, bs: 2 }), 0, 90)); sel.set(M.orange).at(-18.8, -52, 10, () => sel.prism([[-4, -4.4, 3.4], [4, -4.4, 3.4], [15, -2.2, 1.4], [15, 1.8, 1.4], [4, 4.4, 3.4], [-4, 4.4, 3.4]], { plane: 'front', d: 3, w: .6, b: .9, bs: 2 }), 0, -90);
  // cocking handle on the right, firing cable to the bell
  b.set(M.steel).at(22, -46, -58, () => { b.prism(circle(5.4, 28), { plane: 'front', d: 12, b: .9, bs: 2 }); b.at(0, 0, 9, () => b.prism([[-6, -6, 3], [6, -6, 3], [8, 18, 4], [-8, 18, 4]], { plane: 'front', d: 6, b: 1.8, bs: 3 })); }, 0, 90);
  b.set(M.rubber).tube([[14, -50, 82], [20, -44, 108], [24, -37, 150], [24, -36, 240], [26, -38, 300], [30, -36, 330]], 3.1, { n: 60, seg: 12 }); for (const u of [-150, -236]) b.set(A).box(10, 5, 9, 26, -35.4, -u, 1);
  // vertical foregrip on its own shoe
  b.set(A).prism([[104, -36], [206, -36], [200, -50, 4], [110, -50, 4]], { d: 28, b: 1.6, bs: 2 }); P.foregrip(b, 158, -49, M.poly, 76);
  // shoulder rest: foam saddle on a polymer yoke
  b.set(M.poly).prism([[-206, -34], [-96, -34], [-100, -52, 6], [-122, -58, 8], [-182, -58, 8], [-202, -52, 6]], { d: 52, b: 3, bs: 3 }); b.set(M.rubber).prism([[-198, -54, 4], [-104, -54, 4], [-108, -66, 6], [-128, -73, 14], [-176, -73, 14], [-194, -66, 6]], { d: 62, b: 5, bs: 4 }); for (let i = 0; i < 7; i++) b.box(63, 1.6, 2.4, 0, -72.6, 134 + i * 6, .6);
  // top rail stub, sling, clamps
  b.set(A).prism([[-196, 38], [-104, 38], [-108, 46, 3], [-192, 46, 3]], { d: 24, b: 1.4 }); P.rail(b, -190, -110, 54, A, { floor: 9 }); P.slingLoop(b, -42, -10, -92); P.slingLoop(b, -42, -10, 132);
  b.mirror(() => { for (const u of [130, -30, -81, -207]) P.screw(b, 43.4, 0, -u, 0, 90, 2.8, 'torx'); });
  // folding sight: block on the left of the tube, knuckled hinge along the bore, relieved arm, small open window
  b.set(A).prism([[-37, -13, 2], [-52, -11, 3], [-54, 3, 3], [-49, 12, 3], [-36, 16, 2]], { plane: 'front', d: 46, w: -SU, b: 1.4, bs: 2 }); for (const k of [-15, 15]) screw(b, -53, -5, -SU + k, 0, -90, 3, 'torx');
  for (const [u, w, m] of [[-21, 12, G], [-8, 28, M.graphite], [21, 12, G]]) b.set(m).lathe([[SU + u, .1], [SU + u, 5.6], [SU + u + w - 1, 5.6], [SU + u + w - 1, .1]], { x: -58, y: 9, seg: 28, b: .9 }); b.set(M.bolt).lathe([[SU - 25, .1], [SU - 25, 2.6], [SU + 36, 2.6], [SU + 36, .1]], { x: -58, y: 9, seg: 18, b: .6 });
  b.set(A).prism([[-59, 5, 3], [-52, 12, 3], [-60, 26, 3], [-61, 34, 1], [-83, 34, 1], [-83, 30, 2], [-72, 25, 4], [-66, 8, 3]], { plane: 'front', d: 24, w: -SU - 5, b: 1.2, bs: 2 }); b.set(M.steel).prism([[SU - 5, 14, 2], [SU + 1, 14, 2], [SU + 3, 27, 2], [SU - 3, 27, 2]], { d: 2, w: -68.2, b: .5 }); b.set(M.red).at(-57, 15, -SU + 9.2, () => b.prism(circle(1.7, 14), { plane: 'front', d: 1.2, b: .4 }));
  b.at(SIGHT_X, 0, 0, () => {
    const W = SW / 2, H = SH / 2, y = SY, win = (k) => [[-W - k, y - H - k, 2 + k], [W + k, y - H - k, 2 + k], [W + k, y + H + k, 5], [-W - k, y + H + k, 5]], out = (k) => [[-W - k, y - H - k - 3, 1.5], [W + k, y - H - k - 3, 1.5], [W + k, y + H + k, 6], [-W - k, y + H + k, 6]];
    b.set(A).prism(out(2.2), { plane: 'front', d: 13, w: -SU, b: .8, bs: 2, holes: [win(0)], bore: M.matte }); b.set(G).prism(out(2.9), { plane: 'front', d: 3, w: -SU - 6, b: .9, bs: 2, holes: [win(-.2)], bore: M.matte }); b.set(M.satin).prism(out(2.7), { plane: 'front', d: 2.6, w: -SU + 6, b: .8, bs: 2, holes: [win(-.2)], bore: M.matte });
    b.set(M.graphite).box(16, 7, 17, 0, y - H - 6.4, -SU, 1); b.set(M.dark).box(7, 2.4, 3, 0, y - H + .8, -SU + 1, .5); b.at(W + 3, y - H - 5.6, -SU, () => { b.set(M.graphite).prism(circle(4.4, 28), { plane: 'front', d: 5, w: 0, b: .7, bs: 2 }); b.set(M.dark).prism(rect(-2.6, -.5, 2.6, .5, .2), { plane: 'front', d: .4, w: 2.5, b: 0 }); }, 0, 90);
    b.mirror(() => screw(b, W + .9, y - H - 3.4, -SU + 7.4, 0, 0, 1, 'torx')); b.set(M.white); for (const k of [-1, 0, 1]) b.box(.3, k ? .7 : 1.1, .2, k * 1.4, y + H + 1.3, -SU + 7.35, 0);
  });
  const g = { kind: 'reflex', x: SIGHT_X, y: SY, w: SW + .6, h: SH + .6, uFront: SU + 1, uRear: SU - 6, u: SU, style: { reticle: 'rocket', color: 0xffa020 } };
  // the round: dark motor and folded fins inside, ogive warhead out of the mouth
  mag.set(M.graphite).lathe([[58, .1], [58, 22], [66, 27], [262, 27], [270, 31]], { seg: 40, b: 1 }); for (let i = 0; i < 6; i++) mag.at(0, 0, 0, () => mag.set(M.steel).box(1.4, 6, 74, 0, 29.4, -110, .4), 0, 0, i * 60);
  mag.set(M.steel).lathe([[268, 27], [268, 33.4], [276, 34.2], [306, 34.2], [310, 32.4]], { seg: 64, b: .9 }); mag.set(M.red).lathe([[310, 32.4], [310, 34], [320, 34], [320, 32.4]], { seg: 64, b: .4 }); mag.set({ ...M.olive, col: [.150, .152, .082], rough: .5 }).lathe([[320, 34], [324, 35], [376, 35], [398, 33.6], [424, 28.4], [446, 21], [452, 18.6]], { seg: 72, b: 1 });
  mag.set(M.orange).lathe([[338, 35], [338, 35.5], [360, 35.5], [360, 35]], { seg: 72, b: .2 }); mag.set(M.steel).lathe([[450, 18], [452, 20], [458, 19.4], [462, 16], [476, 9], [480, 8], [488, 7], [490, 5], [490, .1]], { seg: 48, b: .8 }); for (let i = 0; i < 20; i++) mag.at(0, 0, 0, () => mag.set(M.steel).box(1.6, 1.2, 5, 0, 19.6, -455, .3), 0, 0, i * 18);
  return {
    parts: { body: b, mag, trigger: trig, selector: sel }, glass: [g], muzzle: [0, 0, -306], eject: [0, 0, 420], ejectDir: [0, 0, 1], caseMm: 1, caseR: 1, pivots: { trigger: [0, -62, 0], selector: [0, -52, 10] }, travel: {}, sight: { x: SIGHT_X, y: SY, u: SU, eye: 150 }, kind: 'launcher', camo: 0x4a4636, seed: .37,
    decals: [{ t: 'PELICAN-70', s: 'L', u: 4, v: -52, h: 7, d: 17.15 }, { t: '70 MM  SN P70-0412', s: 'R', u: 26, v: -51, h: 3.6, d: 17.15 },
      { t: 'PELICAN-70', s: 'L', u: 196, cyl: R, a: 128, h: 9, col: 0xb9b48c }, { t: '70 MM  LOT 0412-KT', s: 'L', u: 196, cyl: R, a: 144, h: 4.6, col: 0xb9b48c }, { t: 'LOAD FROM THIS END', s: 'L', u: 234, cyl: R + .5, a: 134, h: 4.4, col: 0x0c0c0a }, { icon: 'arrow', s: 'L', u: 206, cyl: R, a: 158, h: 6, col: 0xbf8a10 },
      { t: 'CLEAR REAR', s: 'L', u: -55, cyl: R, a: 118, h: 5, col: 0xbf8a10 }, { t: '15 M', s: 'L', u: -49, cyl: R, a: 127, h: 5, col: 0xbf8a10 }, { icon: 'chevrons', s: 'L', u: -64, cyl: R, a: 127, h: 5, col: 0xbf8a10 }, { t: 'PELICAN-70', s: 'L', u: -140, cyl: R, a: 142, h: 13, col: 0xb9b48c }, { t: 'INSPECT SEAL BEFORE FIRING', s: 'L', u: -240, cyl: R, a: 128, h: 4, col: 0xb9b48c }],
  };
}
