import { circle, rect, slot, sring } from './geo.js';
import { M } from './materials.js';
import * as P from './parts.js';
// Shared by the guns taken from the dead: stamped steel and oiled wood, matching src/enemies/build/guns.py. u is the distance forward of the trigger in mm.

// Stamped receiver with a domed cover, an open port on the right and the bolt behind it.
export function receiver(b, bolt, charge, sel, trig, A = M.blued) {
  const cs = [[-14, -14], [14, -14], [14.6, -10, 1], [14.6, 4, 3], [11, 15, 5], [4, 19, 4], [-4, 19, 4], [-11, 15, 5], [-14.6, 4, 3], [-14.6, -10, 1]], open = [[-14, -14], [14, -14], [14.6, -10, 1], [14.6, -7, .4], [-5, -9], [-10, -4, 4], [-10, 6, 5], [-5, 12], [12.4, 12, .4], [11, 15, 3], [4, 19, 4], [-4, 19, 4], [-11, 15, 5], [-14.6, 4, 3], [-14.6, -10, 1]];
  b.set(A).prism(cs, { plane: 'front', d: 146, w: 45, b: .7, bs: 2 }); b.prism(open, { plane: 'front', d: 70, w: -63, b: .4 }); b.prism(cs, { plane: 'front', d: 16, w: -106, b: .7, bs: 2 }); b.set(M.dark).box(1, 18, 68, -9.4, 1, -63, 0);
  for (let i = 0; i < 4; i++) b.set(A).box(23.6, 3, 5, 0, 13.6, 34 + i * 20, 1.2);                                     // pressed ribs across the cover
  b.set(A).prism([[-118, -13], [114, -13], [114, -35, 3], [108, -40, 3], [38, -40, 3], [32, -47, 4], [-30, -47, 4], [-42, -51, 5], [-68, -48, 6], [-84, -36, 7], [-118, -31, 4]], { d: 26.6, b: 1.1, bs: 2 });
  b.mirror(() => { b.set(A).prism([[34, -18, 2], [110, -18, 2], [110, -37, 2], [36, -37, 2]], { d: 1.6, w: 13.6, b: .6, holes: [slot(72, -27.5, 54, 8)] }); b.prism([[-112, -17, 1.5], [18, -17, 1.5], [18, -21, 1.5], [-112, -21, 1.5]], { d: 1.2, w: 13.4, b: .4 }); });
  for (const [u, v, r] of [[104, -20, 2.6], [104, -34, 2.6], [26, -26, 2.8], [26, -40, 2.4], [-20, -26, 2.8], [-60, -26, 3], [-104, -22, 2.8], [-90, -30, 2.4]]) P.pin(b, u, v, 13.6, r);
  b.set(A).prism([[33, -44], [30, -74, 5], [-16, -79, 7], [-36, -64, 5], [-38, -44]], { d: 12, b: 1, bs: 2, holes: [[[28.5, -40], [26.4, -70, 5], [-14.4, -75, 6], [-31, -62, 5], [-32, -46, 4]]] }); P.trigger(trig, 0, -43, M.steel, false);
  P.pistolGrip(b, -46, -45, -72, -146, [[0, 20, 13, 2.8, 2], [.12, 18.4, 13.4, 2.6, 0], [.3, 17.6, 14.4, 2.5, -1], [.55, 19, 15.4, 2.5, 0], [.8, 19.6, 15, 2.5, 0], [1, 23, 15, 2.8, 2]]);
  b.mirror(() => b.at(13.8, -29, 42, () => b.set(M.steel).prism(circle(7.2, 36), { plane: 'front', d: 2.4, b: .7, bs: 2 }), 0, 90)); sel.set(M.steel).mirror(() => sel.at(15.4, -29, 42, () => sel.prism([[-5, -5, 4], [4, -5.6, 4], [30, -3, 2], [36, -6, 2], [38, 1, 2], [30, 3, 2], [4, 5, 4], [-5, 5, 4]], { plane: 'front', d: 2.4, w: .6, b: .8, bs: 2 }), 0, 90));
  bolt.set(M.bolt).lathe([[-24, 10.4], [30, 10.4], [32, 9.4], [44, 9.4], [46, 10.4], [82, 10.4], [84, 8.6], [104, 7.4], [104, .1]], { seg: 40, b: .7 }); bolt.box(5, 3.4, 30, 8.4, 4, -68, .6); bolt.box(7, 4, 60, 0, 10, -42, .6);
  charge.set(M.steel).at(-20.6, -.6, -112, () => { charge.box(10, 5, 12, 4.4, 0, 0, .8); charge.at(-9, 0, 0, () => { charge.lathe([[-7, .1], [-7, 4], [-4, 6.4], [4, 6.4], [7, 4], [7, .1]], { seg: 28, b: 1.4 }); }); }); b.set(M.dark).box(.6, 5, 92, -14.7, -.6, -66, 0);
}
// Two-piece wooden handguard: a grooved lower half in the hand, a vented upper half over the gas tube.
export function guard(b, u0, u1, wood = M.wood, { half = 20.5, up = true } = {}) {
  const N = 48, ring = (u, k) => sring(40, half * k, 17.4 * k, 3, (p, q) => [p, -14 + q - (k > .99 ? 1 : 0), -u]), rings = []; for (let i = 0; i <= N; i++) { const t = i / N, u = u0 + (u1 - u0) * t, g = t > .14 && t < .86 ? Math.max(0, Math.cos((t - .5) * Math.PI * 2 * 6.5)) ** 6 * .075 : 0; rings.push(ring(u, .93 + .07 * Math.sin(Math.PI * (.12 + .76 * t)) - g)); }
  b.set(wood).loft(rings, { cap: 1.4 });
  if (up) { b.set(wood).loft(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return sring(32, 14.6 - t * 1.4, 8.6 - t * .8, 2.6, (p, q) => [p, 11.4 + q, -(u0 + 8 + (u1 - u0 - 16) * t)]); }), { cap: 1.2 }); b.mirror(() => { for (let i = 0; i < 4; i++) b.set(M.dark).prism(slot(u0 + 40 + i * 42, 11.4, 26, 4.4), { d: .8, w: 13.9 - i * .22, b: 0 }); }); }
  b.set(M.steel); for (const [u, h] of [[u0 - 2, 1.02], [u1 + 2, .98]]) b.loft([sring(40, half * h, 18 * h, 3, (p, q) => [p, -14 + q, -(u - 5)]), sring(40, half * h, 18 * h, 3, (p, q) => [p, -14 + q, -(u + 5)])], { cap: 1 }); P.screw(b, half * .98, -14, -(u1 + 2), 0, 90, 2.8, 'slot');
}
export function stock(b, len, wood = M.wood, hole = false) {
  const e = -(118 + len); b.set(wood).prism([[-108, 5, 3], [-150, 3, 8], [e, -4, 4], [e, -114, 6], [e + 26, -111, 10], [e + (hole ? 60 : 118), hole ? -86 : -52, 18], [-150, hole ? -58 : -44, 10], [-108, -34, 4]], { d: 36, b: 10, bs: 5, ...(hole ? { holes: [[[-150, -22, 8], [e + 62, -26, 10], [e + 56, -62, 12], [-168, -44, 10]]] } : {}) });
  b.set(M.blued).prism(rect(e - 5, -115, e + 1, -3, 2), { d: 34, b: 1.2, bs: 2 }); b.set(M.rubber).prism([[e - 4, -4, 5], [e - 16, -8, 6], [e - 18, -110, 7], [e - 4, -115, 4]], { d: 35, b: 4, bs: 3 }); for (let i = 0; i < 9; i++) b.box(35.6, 1.6, 6, 0, -18 - i * 10, -(e - 11), .4);
  b.set(M.steel).prism([[-104, 6], [-126, 7, 2], [-146, 5.6, 2], [-146, 3], [-104, 3]], { d: 13, b: .6 }); P.screw(b, 0, 6.6, 136, -90, 0, 3.2, 'slot'); P.slingLoop(b, -19, -34, e + 60);
}
// Muzzle brake: discs joined by two bars.
export function brake(b, u0, u1, r) { const n = 4, L = u1 - u0; b.set(M.steel); for (let i = 0; i < n; i++) b.prism(circle(r, 32), { plane: 'front', d: i % (n - 1) ? 5 : 11, w: -(u0 + 5.5 + (L - 11) * i / (n - 1)), b: .8, bs: 2, holes: [circle(r * .46, 24)] }); for (const s of [1, -1]) b.box(r * .9, r * .42, L - 4, 0, s * r * .72, -(u0 + u1) / 2, .8); }
