import { Builder, circle, rect, slot } from './geo.js';
import { M } from './materials.js';
import * as P from './parts.js';
// PELICAN-70: muzzle-loaded 70 mm shoulder launcher. Smooth-bore tube with a staved heat guard, bell at the back, sight on an arm to the left so the eye clears the tube.
export const SIGHT_X = -78;
export default function pelican() {
  const b = new Builder(), mag = new Builder(), trig = new Builder(), sel = new Builder(), A = M.black, C = { ...M.olive, rough: .62 }, R = 40, o = { seg: 72, b: 1 };
  // tube, mouth crown, stepped collars, blast bell
  b.set(C).lathe([[-318, R], [262, R]], o); b.set(M.dark).lathe([[-330, 35.6], [300, 35.6]].reverse(), { seg: 48, b: 0 }); b.lathe([[40, 35.8], [40, .1]], { seg: 32 });
  b.set(A).lathe([[258, 39], [258, 44], [262, 46], [286, 46], [290, 44], [300, 44], [302, 42], [302, 37], [296, 35.4]], { ...o, b: 1.2 }); for (let i = 0; i < 18; i++) b.at(0, 0, 0, () => b.box(5.4, 1.6, 17, 0, 46.2, -274, .6, 2), 0, 0, i * 20);
  for (const [u, w] of [[126, 8], [-34, 8], [-86, 10], [-212, 10]]) b.set(A).lathe([[u, R - 1], [u, R + 3.4], [u + w, R + 3.4], [u + w, R - 1]], o);
  b.set(M.steel).lathe([[-316, R - 1], [-316, 45], [-326, 46], [-338, 44], [-352, 43], [-376, 50], [-404, 62], [-414, 64], [-418, 62], [-414, 58], [-380, 44], [-352, 36], [-330, 35]], { ...o, seg: 80, b: 1.4 }); for (let i = 0; i < 12; i++) b.at(0, 0, 0, () => b.box(3, 5, 30, 0, 49, 356, .8), 0, 0, i * 30 + 15);
  // heat guard: eight slotted staves standing off the tube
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
  // sight arm: two clamped struts carrying a short rail and the window
  b.set(A).prism([[-42, 6, 3], [-30, 22, 3], [-60, 26, 4], [-90, 22, 3], [-92, 12, 3], [-62, 12, 4]].map(([x, y, r]) => [x, y, r]), { plane: 'front', d: 13, w: -26, b: 1.6, bs: 2 }); b.prism([[-42, 6, 3], [-30, 22, 3], [-60, 26, 4], [-90, 22, 3], [-92, 12, 3], [-62, 12, 4]], { plane: 'front', d: 13, w: -76, b: 1.6, bs: 2 });
  b.set(M.graphite).lathe([[18, 4.2], [84, 4.2]], { x: -56, y: 19, seg: 24 }); let g; b.at(SIGHT_X, 0, 0, () => { P.rail(b, 10, 92, 32, A, { floor: 9 }); g = P.reflex(b, 52, 32, { cy: 36, w: 40, h: 33, depth: 26 }); }); g.x = SIGHT_X; g.style = { reticle: 'rocket', color: 0xffa020 };
  // the round: dark motor and folded fins inside, ogive warhead out of the mouth
  mag.set(M.graphite).lathe([[58, .1], [58, 22], [66, 27], [262, 27], [270, 31]], { seg: 40, b: 1 }); for (let i = 0; i < 6; i++) mag.at(0, 0, 0, () => mag.set(M.steel).box(1.4, 6, 74, 0, 29.4, -110, .4), 0, 0, i * 60);
  mag.set(M.steel).lathe([[268, 27], [268, 33.4], [276, 34.2], [306, 34.2], [310, 32.4]], { seg: 64, b: .9 }); mag.set(M.red).lathe([[310, 32.4], [310, 34], [320, 34], [320, 32.4]], { seg: 64, b: .4 }); mag.set({ ...M.olive, col: [.150, .152, .082], rough: .5 }).lathe([[320, 34], [324, 35], [376, 35], [398, 33.6], [424, 28.4], [446, 21], [452, 18.6]], { seg: 72, b: 1 });
  mag.set(M.orange).lathe([[338, 35], [338, 35.5], [360, 35.5], [360, 35]], { seg: 72, b: .2 }); mag.set(M.steel).lathe([[450, 18], [452, 20], [458, 19.4], [462, 16], [476, 9], [480, 8], [488, 7], [490, 5], [490, .1]], { seg: 48, b: .8 }); for (let i = 0; i < 20; i++) mag.at(0, 0, 0, () => mag.set(M.steel).box(1.6, 1.2, 5, 0, 19.6, -455, .3), 0, 0, i * 18);
  return {
    parts: { body: b, mag, trigger: trig, selector: sel }, glass: [g], muzzle: [0, 0, -306], eject: [0, 0, 420], ejectDir: [0, 0, 1], caseMm: 1, caseR: 1, pivots: { trigger: [0, -62, 0], selector: [0, -52, 10] }, travel: {}, sight: { x: SIGHT_X, y: g.y, u: 52, eye: 205 }, kind: 'launcher', camo: 0x4a4636, seed: .37,
    decals: [{ t: 'PELICAN-70', s: 'L', u: 4, v: -52, h: 7, d: 17.15 }, { t: '70 MM  SN P70-0412', s: 'R', u: 26, v: -51, h: 3.6, d: 17.15 }, { icon: 'chevrons', s: 'L', u: -150, v: 0, h: 10, d: 40.3 }, { t: 'CLEAR REAR 15 M', s: 'L', u: -150, v: -12, h: 5, d: 38.6 }],
  };
}
