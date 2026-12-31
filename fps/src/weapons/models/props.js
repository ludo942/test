import { Builder, circle, rect, slot, sring } from './geo.js';
import { M } from './materials.js';
export function buildWatch() {
  const b = new Builder(), y = 0; b.at(0, 0, 0, () => {   // axis of the wrist is local Z here
    const ring = (k, z) => Array.from({ length: 56 }, (_, i) => { const a = i / 56 * Math.PI * 2, el = 1 - .15 * Math.cos(2 * a); return [Math.cos(a) * (34.5 * el + k), Math.sin(a) * (34.5 * el + k), z]; });
    b.set({ ...M.rubber, type: 1 }); b.loft([ring(0, -10.5), ring(2.3, -10), ring(2.9, -8), ring(2.9, 8), ring(2.3, 10), ring(0, 10.5)], { cap: 0 }); for (let i = 5; i < 52; i += 2) { const a = i / 56 * Math.PI * 2, el = 1 - .15 * Math.cos(2 * a), r = 34.5 * el + 3; b.at(Math.cos(a) * r, Math.sin(a) * r, 0, () => b.box(1.4, 1.5, 12, 0, 0, 0, .4), 0, 0, i / 56 * 360); }
    b.at(33.2, 0, 0, () => { b.set(M.black); const oct = (r) => circle(r, 8, 0, 0, Math.PI / 8).map((p) => [p[0], p[1], r * .16]); b.prism(oct(22), { plane: 'front', d: 8, w: 4, b: 1.4, bs: 3 }); b.set(M.steel); b.prism(circle(18.4, 56), { plane: 'front', d: 3, w: 9, b: .9, bs: 2, holes: [circle(15, 48)] }); for (let i = 0; i < 24; i++) b.at(Math.cos(i * Math.PI / 12) * 16.8, Math.sin(i * Math.PI / 12) * 16.8, 10.5, () => b.box(.7, i % 6 ? 1.6 : 2.6, .5, 0, 0, 0, .15), 0, 0, i * 15 - 90);
      b.set({ ...M.dark, rough: .12, type: 7 }); b.prism(circle(15.2, 48), { plane: 'front', d: 1.6, w: 8.6, b: .2 }); b.set(M.lume); for (let i = 0; i < 12; i++) b.at(Math.cos(i * Math.PI / 6) * 12.4, Math.sin(i * Math.PI / 6) * 12.4, 9.45, () => b.box(i % 3 ? .8 : 1.4, i % 3 ? 2 : 3, .2, 0, 0, 0, 0), 0, 0, i * 30 - 90); b.at(0, 0, 9.5, () => { b.box(1.2, 7, .2, 0, 3, 0, 0); }, 0, 0, 40); b.at(0, 0, 9.6, () => b.box(.9, 10, .2, 0, 4.4, 0, 0), 0, 0, -65);
      b.set(M.steel); for (const a of [-28, 0, 28]) b.at(Math.cos(a * Math.PI / 180) * 23, Math.sin(a * Math.PI / 180) * 23, 4, () => b.prism(circle(a ? 1.9 : 2.8, 18), { plane: 'front', d: 4, b: .5, bs: 2 }), 0, 90, 0); for (const [x, y] of [[13.4, 13.4], [-13.4, 13.4], [13.4, -13.4], [-13.4, -13.4]]) b.at(x * 1.13, y * 1.13, 8.2, () => b.prism(circle(1.4, 14), { plane: 'front', d: .8, b: .2 })); }, 0, 90, 0);
  }); const g = b.build(); g.rotateX(-Math.PI / 2); return g;
}
export function buildGrenade() {
  const b = new Builder(); b.at(0, 0, 0, () => { b.set({ ...M.olive, type: 6 }); b.lathe([[-31, .1], [-31, 14], [-27, 23], [-12, 27.5], [8, 27.5], [22, 22], [28, 12], [28, .1]], { seg: 44, b: 2.4 }); for (const u of [-14, -3, 8]) { b.set(M.black); b.lathe([[u - 1, 27], [u - .6, 28.1], [u + .6, 28.1], [u + 1, 27]], { seg: 44, b: .2 }); } b.set(M.steel); b.lathe([[27, 11.5], [36, 11.5], [36, 8], [44, 8], [44, .1]], { seg: 28, b: .8 }); b.prism([[44, 4], [44, 13, 3], [30, 22, 5], [-14, 32.5, 6], [-15, 30.5], [28, 19.5, 4], [38, 11, 3], [38, 4]], { d: 11, b: .6 }); b.tube([[9, -2, -40], [19, -8, -40], [22, 4, -41], [13, 11, -40], [8, 2, -40]], 1.1, { closed: true, n: 40, seg: 8 }); }, 90, 0, 0);
  void rect; void sring; return b.build();
}
// Charge: two wrapped blocks taped side by side, receiver with aerial and lamp on the front (+Z). It sticks by its back.
export function c4Body() {
  const b = new Builder(), W = { ...M.olive, col: [.118, .108, .062], rough: .62, type: 1 };
  for (const s of [-1, 1]) { b.set(W).box(73, 60, 30, s * 37.4, 0, 0, 3.2, 4); b.box(66, 9, 1.6, s * 37.4, 21, 15.2, .6, 2); b.set(M.white).box(26, 5, .4, s * 48, -20, 15.3, .1); b.set(M.dark).box(20, 1, .4, s * 48, -13.5, 15.3, .1); }
  b.set(M.rubber); for (const x of [-56, 56]) b.box(9, 61.6, 31.6, x, 0, 0, 3.4, 4); b.box(16, 61.4, 31.4, 0, 0, 0, 3.4, 4);
  b.set(M.polyGrey).box(62, 38, 13, 4, 3, 20.5, 2.4, 4); b.set(M.black).box(54, 30, 1.6, 4, 3, 27.2, .6, 2.4); b.set(M.dark).box(24, 11, 1, -7, 9, 28, .3, 1); for (const [x, y] of [[-23, -12], [31, -12], [-23, 18], [31, 18]]) b.at(x, y, 27, () => { b.set(M.pin).prism(circle(1.9, 12), { plane: 'front', d: 1.4, w: .3, b: .3 }); });
  b.set(M.steel).at(18, 12, 28, () => b.prism(circle(4.6, 24), { plane: 'front', d: 3, b: .7, bs: 2 })); b.set(M.red).at(18, 12, 30, () => b.prism(circle(3, 18), { plane: 'front', d: 2.6, b: 1.1, bs: 3 }));
  b.set(M.orange); for (let i = 0; i < 3; i++) b.box(6.5, 5, 1.6, -13 + i * 10, -5, 28.4, .5, 1.2);
  b.set(M.rubber).tube([[33, 12, 20], [40, 22, 20], [38, 40, 14], [30, 58, 10], [27, 74, 9]], 1.3, { n: 30, seg: 8 }); b.set(M.black).at(27, 76, 9, () => b.prism(circle(2.2, 12), { plane: 'front', d: 4, b: .8 }), 90);
  b.set(M.red).tube([[-26, 0, 20], [-34, -4, 24], [-44, 2, 23], [-48, 10, 15]], 1.2, { n: 30, seg: 8 }); b.set(M.white).tube([[-26, -5, 20], [-37, -12, 25], [-47, -4, 23], [-51, 4, 15]], 1.2, { n: 30, seg: 8 }); b.set(M.steel).at(-49, 7, 16, () => b.prism(circle(3.4, 18), { plane: 'front', d: 5, b: .8 }));
  b.set(M.steel); for (const s of [-1, 1]) for (const y of [-16, 16]) b.at(s * 38, y, -15.6, () => b.prism(circle(8, 24), { plane: 'front', d: 1.8, b: .5 })); return b;
}
export const buildC4 = () => c4Body().build();
// Detonator: ribbed fist grip along Y, control head on top. The guard is hinged at the back and stands open behind the button; `button` is separate so it can travel.
export function buildDetonator() {
  const b = new Builder(), k = new Builder(), ring = (y, a, c, z = 0) => sring(40, a, c, 3, (p, q) => [p, y, q + z]), P = M.poly;
  b.set(P).loft([ring(-50, 13, 15.6), ring(-46, 14, 17), ring(-32, 12.6, 15.6), ring(-8, 13, 16), ring(14, 12.4, 15.6), ring(32, 13.8, 17.4), ring(38, 14.6, 18.4)], { cap: 2.2 }); b.set(M.rubber); for (let i = 0; i < 11; i++) b.loft([ring(-39 + i * 6.3, 13.1, 16.2), ring(-38 + i * 6.3, 14.1, 17.2), ring(-36.4 + i * 6.3, 14.1, 17.2), ring(-35.4 + i * 6.3, 13.1, 16.2)], { cap: 0 });
  // head: two shells with a seam, a screwed top plate and the collar round the button
  b.set(P).at(0, 41.5, 0, () => b.prism([[-20, -16.4, 5], [21, -16.4, 5], [21, 16.4, 5], [-20, 16.4, 5]], { plane: 'top', d: 8.6, b: 1.8, bs: 3 })); b.set(M.polyGrey).at(0, 48.2, 0, () => b.prism([[-19.4, -15.8, 4.6], [20.4, -15.8, 4.6], [20.4, 15.8, 4.6], [-19.4, 15.8, 4.6]], { plane: 'top', d: 4.4, b: 1.2, bs: 3 })); b.set(M.ring).at(0, 50.9, 0, () => b.prism([[-17, -13.4, 3], [17.6, -13.4, 3], [17.6, 13.4, 3], [-17, 13.4, 3]], { plane: 'top', d: 1.6, b: .5, bs: 2 }));
  for (const [x, z] of [[-10.8, -14.6], [-10.8, 14], [10.8, 14]]) b.at(x, 51.9, z, () => { b.set(M.pin).prism(circle(1.9, 18), { plane: 'top', d: 1, b: .3 }); b.set(M.dark).box(2.8, .3, .55, 0, .5, 0, 0); }, 0, x * 7);
  b.set(M.steel).at(0, 53.2, -1, () => b.prism(circle(9.4, 44), { plane: 'top', d: 4, b: 1, bs: 3, holes: [circle(7.5, 40)], bore: M.matte })); b.set(M.dark).at(0, 51.8, -1, () => b.prism(circle(7.6, 24), { plane: 'top', d: .4, b: 0 }));
  k.set({ ...M.red, rough: .34 }).at(0, 56.6, -1, () => k.prism(circle(7, 40), { plane: 'top', d: 7, b: 2, bs: 5 }));
  // guard: a small painted lid on a pin, lips on both sides, rubber stop inside
  const O = { ...M.orange, col: [.29, .082, .030], rough: .55, wear: .9, type: 6 }; b.set(M.bolt).at(0, 53.4, -15.6, () => b.prism(circle(1.5, 16), { plane: 'side', d: 27, b: .3 })); b.set(M.ring); b.mirror(() => b.at(11.4, 53, -15.6, () => b.prism([[-2.6, -2, 1], [2.6, -2, 1], [2.6, 1, 2.2], [-2.6, 1, 2.2]], { plane: 'side', d: 3.4, b: .5 })));
  b.at(0, 54, -16.4, () => { b.set(O); b.at(0, 7.4, 0, () => b.prism([[-12.4, -7, 1], [12.4, -7, 1], [12.4, 6, 3.4], [-12.4, 6, 3.4]], { plane: 'front', d: 1.8, b: .6, bs: 2, holes: [slot(0, 2.6, 11, 2.2)] })); b.mirror(() => b.box(1.5, 10, 4.6, 11.7, 6.4, 2.4, .5, 1)); b.set(O).prism(circle(2.4, 18), { plane: 'side', d: 17, b: .5 }); b.set(M.rubber).box(7, 3.4, 1.4, 0, 3.6, 1.5, .5, 1); }, -14);
  // lamp bezel, label, warning strip, selector
  b.set(M.black).at(-10.4, 52.2, 7, () => b.prism(circle(3.3, 24), { plane: 'top', d: 1.8, b: .5, bs: 2, holes: [circle(2.1, 18)] })); b.set(M.white).box(15, .3, 4.6, 1.6, 51.85, 13.2, 0, .6); b.set(M.dark); for (const [x, w] of [[-3.2, 3.4], [1, 3.6], [5.6, 4]]) b.box(w, .3, 1.1, x, 52, 12.5, 0); b.box(11, .3, .6, .6, 52, 14.4, 0);
  b.set(M.yellow).box(22, 3.4, .4, 0, 41.6, 21.05, 0, .4); b.set(M.dark); for (let i = 0; i < 5; i++) b.at(-8.4 + i * 4.2, 41.6, 21.2, () => b.box(1.7, 3.3, .4, 0, 0, 0, 0), 0, 0, -28);
  b.at(16.4, 42, 3, () => { b.set(M.steel).prism(circle(4.4, 28), { plane: 'front', d: 2.6, w: 1, b: .6, bs: 2 }); b.set(M.black).box(2.4, 7.4, 3, 0, 0, 3, .7, 1.1); }, 0, 90);
  // telescopic aerial: sprung foot, three tapering sections, ball at the tip
  b.at(10.6, 51.4, -13.4, () => { b.set(M.rubber).lathe([[0, .1], [0, 3.2], [3, 3.2], [8, 2.2], [8, .1]], { seg: 20, b: .5 }); b.set(M.barrel); for (const [u0, u1, r0, r1] of [[7, 27, 1.55, 1.4], [26.6, 45, 1.1, 1], [44.6, 62, .75, .62]]) { b.lathe([[u0, .1], [u0, r0], [u1 - 1.6, r1]], { seg: 14, b: .1 }); b.lathe([[u1 - 1.7, r1], [u1 - 1.5, r1 + .35], [u1 - .3, r1 + .35], [u1, r1], [u1, .1]], { seg: 14, b: .1 }); } b.set(M.black).lathe([[61, .1], [61, .8], [61.6, 1.7], [63, 2.15], [64.6, 1.8], [65.4, 1], [65.6, .1]], { seg: 18, b: 0 }); }, 96, 0, -5);
  b.set(M.steel).tube([[-7, -50, 0], [-7, -57, 0], [0, -61, 0], [7, -57, 0], [7, -50, 0]], 1.3, { n: 24, seg: 8 }); return { body: b.build(), button: k.build() };
}
