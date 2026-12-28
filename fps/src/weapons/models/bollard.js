import { Builder, circle, rect, slot, sring } from './geo.js';
import { M } from './materials.js';
import * as P from './parts.js';
import { brake } from './found.js';
// BOLLARD 12: the breachers' shotgun. Slab-sided receiver, box magazine, ribbed fore-end.
export default function bollard() {
  const b = new Builder(), bolt = new Builder(), mag = new Builder(), charge = new Builder(), trig = new Builder(), sel = new Builder(), A = M.black, top = 28;
  const cs = [[-17, -20], [17, -20], [18, -16, 1], [18, 9, 3], [12, 19, 3], [-12, 19, 3], [-18, 9, 3], [-18, -16, 1]];
  b.set(A).prism(cs, { plane: 'front', d: 140, w: 48, b: .9, bs: 2 }); b.prism([[-17, -20], [17, -20], [18, -16, 1], [18, -10, .4], [-6, -13], [-13, -6, 5], [-13, 6, 6], [-6, 13], [15.4, 13, .4], [12, 19, 3], [-12, 19, 3], [-18, 9, 3], [-18, -16, 1]], { plane: 'front', d: 88, w: -66, b: .4 }); b.prism(cs, { plane: 'front', d: 16, w: -118, b: .9, bs: 2 }); b.set(M.dark).box(1, 24, 86, -12.6, 0, -66, 0);
  b.set(A).prism([[-118, -19], [126, -19], [126, -44, 4], [120, -52, 4], [34, -52, 4], [26, -48, 4], [-30, -47, 4], [-42, -51, 5], [-68, -48, 6], [-84, -38, 7], [-118, -34, 4]], { d: 33, b: 1.3, bs: 2 }); b.mirror(() => { b.set(A).prism([[32, -23, 3], [120, -23, 3], [120, -49, 3], [34, -49, 3]], { d: 2, w: 16.8, b: .7, holes: [rect(42, -43, 110, -29, 4)] }); b.prism([[-112, -4, 2], [10, -4, 2], [18, 4, 2], [18, 9, 2], [-112, 9, 2]], { d: 1.4, w: 18, b: .5 }); for (let i = 0; i < 6; i++) b.set(M.dark).prism(slot(-100 + i * 9, 2.5, 3, 8), { d: .4, w: 18.7, b: 0 }); });
  for (const [u, v, r] of [[20, -34, 3.2], [-20, -34, 2.6], [-60, -30, 2.6], [-106, -26, 3.4]]) P.pin(b, u, v, 16.8, r);
  b.set(A).prism([[33, -46], [30, -76, 5], [-16, -81, 7], [-36, -66, 5], [-38, -46]], { d: 15, b: 1.2, bs: 2, holes: [[[27.5, -42], [25.4, -71, 5], [-14, -76, 6], [-30, -63, 5], [-31, -47, 4]]] }); P.trigger(trig, 0, -43);
  P.pistolGrip(b, -46, -45, -72, -148, [[0, 21, 14, 2.8, 2], [.12, 19, 14.2, 2.6, 0], [.3, 18, 14.8, 2.5, -1], [.55, 19.6, 15.8, 2.5, 0], [.8, 20.4, 15.4, 2.5, 0], [1, 24, 15.6, 2.8, 2]]);
  b.mirror(() => b.at(17, -29, 42, () => b.set(M.steel).prism(circle(7.2, 36), { plane: 'front', d: 2.4, b: .7, bs: 2 }), 0, 90)); sel.set(M.orange).mirror(() => sel.at(18.6, -29, 42, () => sel.prism([[-4.6, -5, 4], [4, -5.4, 4], [19, -3, 1.6], [19, 1.6, 1.6], [4, 4.8, 4], [-4.6, 4.8, 4]], { plane: 'front', d: 3, w: .6, b: .9, bs: 2 }), 0, 90));
  P.rail(b, -110, 126, top, A, { floor: 10 });
  // barrel, gas tube with its cap, clamp, ported choke
  b.set(M.barrel).lathe([[120, 15], [150, 14], [156, 12.4], [576, 12], [576, 9.4]], { seg: 44, b: .8 }); b.set(M.steel).lathe([[318, 11.4], [528, 11.4], [530, 13], [552, 13], [558, 9], [558, .1]], { seg: 36, y: -27, b: 1 }); b.set(M.dark); for (let i = 0; i < 16; i++) b.at(0, -27, -541, () => b.box(1.2, .8, 15, 0, 13, 0, 0), 0, 0, i * 22.5); b.set(A).box(17, 56, 15, 0, -12, -508, 2.4); P.screw(b, 8.6, -14, -508, 0, 90, 3, 'hex');
  b.set(A).lathe([[572, 13], [576, 18], [644, 18.4], [650, 16.6], [650, 9.4], [630, 9.2]], { seg: 48, b: 1.2 }); b.set(M.dark); for (let i = 0; i < 3; i++) for (const a of [38, 142, -38, -142, 90, -90]) b.at(0, 0, -(592 + i * 18), () => b.box(6, 1, 10, 0, 18, 0, .1), 0, 0, a); b.set(A).box(4, 7, 26, 0, 15, -560, .8); b.set(M.white).box(2.4, 2.4, 2, 0, 19, -550, .4);
  // ribbed fore-end
  { const R = [], N = 60; for (let i = 0; i <= N; i++) { const t = i / N, e = Math.min(1, Math.min(t, 1 - t) * 14), rib = t > .08 && t < .92 ? (Math.sin(t * Math.PI * 2 * 12) > .2 ? 1.5 : 0) : 0; R.push(sring(44, 21.4 + e * 1.4 + rib, 27 + e + rib, 3.4, (p, q) => [p, -15 + q, -(134 + 188 * t)])); } b.set(M.poly).loft(R, { cap: 1.6 }); } b.mirror(() => b.set(M.dark).prism(slot(228, -8, 120, 5), { d: 1.2, w: 24.4, b: 0 }));
  b.set(M.steel).lathe([[-236, .1], [-236, 15], [-112, 15], [-112, 18], [-104, 18]], { seg: 40, y: -5 }); b.set(M.poly).prism([[-146, 12, 5], [-290, 8, 5], [-290, -112, 6], [-268, -114, 8], [-226, -62, 16], [-170, -34, 10], [-146, -28, 5]], { d: 34, b: 5, bs: 4, holes: [[[-214, -30, 7], [-272, -28, 7], [-272, -86, 9], [-248, -68, 10]]] }); b.set(M.rubber).prism([[-288, 9, 5], [-306, 5, 7], [-309, -108, 8], [-288, -114, 4]], { d: 36, b: 5, bs: 3 }); for (let i = 0; i < 9; i++) b.box(36.6, 1.8, 7, 0, -8 - i * 10.5, 302, .4); P.slingLoop(b, -18, -26, -250);
  bolt.set(M.bolt).lathe([[-24, 12.6], [40, 12.6], [42, 11.4], [56, 11.4], [58, 12.6], [98, 12.6], [104, 10], [110, .1]], { seg: 40, b: .8 }); bolt.box(5, 4, 34, 11, 5, -74, .6);
  charge.set(M.steel).at(-24, -.6, -116, () => { charge.box(12, 6, 13, 4.6, 0, 0, .8); charge.at(-8, 0, 0, () => charge.lathe([[-8, .1], [-8, 5], [-5, 7.4], [5, 7.4], [8, 5], [8, .1]], { seg: 28, b: 1.4 })); }); b.set(M.dark).box(.6, 6, 92, -18.1, -.6, -70, 0);
  P.magazine(mag, { u: 77, top: -26, len: 78, w: 28, h: 132, curve: 6, m: M.poly, ribs: 4, rounds: 0, window: false }); mag.set(M.brass).lathe([[41, .1], [41, 10.6], [43, 10.6], [44, 9.8], [54, 9.8], [54, 9]], { seg: 24, y: -17 }); mag.set(M.red).lathe([[54, 9.6], [104, 9.6], [108, 7], [109, .1]], { seg: 24, y: -17, b: 1 });
  const glass = [P.reflex(b, 8, top, { w: 30, h: 27, depth: 34 })]; glass[0].style = { color: 0x38ff62 };
  return {
    parts: { body: b, bolt, charge, mag, trigger: trig, selector: sel }, glass, muzzle: [0, 0, -652], eject: [19, 3, -68], ejectDir: [1, .5, .2], caseMm: 60, caseR: 10, pivots: { trigger: [0, -43, 0], selector: [0, -29, 42] }, travel: { bolt: 82, charge: 74, chargeRecip: true }, sight: { y: glass[0].y, u: 8, eye: 168 }, kind: 'shotgun', seed: .2, wear: 1,
    decals: [{ t: 'BOLLARD 12', s: 'L', u: -44, v: 1, h: 6, d: 18.8 }, { t: '12 GA', s: 'R', u: -44, v: 1, h: 5, d: 18.8 }],
  };
}
