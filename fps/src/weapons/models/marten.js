import { Builder, circle, rect } from './geo.js';
import { M } from './materials.js';
import * as P from './parts.js';
// MARTEN 9: striker-fired sidearm with an optic-cut slide, tilting barrel and undercut frame.
export default function marten() {
  const b = new Builder(), s = new Builder(), mag = new Builder(), trig = new Builder(), F = M.polyGrey, S = { ...M.graphite, rough: .38 };
  const cs = (o) => [[-12.8, -8.4], [12.8, -8.4], ...(o ? [[12.8, -1.5], [8.4, -1.5], [8.4, 9], [5, 9.6], [5, 17]] : [[12.8, 7.4, 1.4], [9.2, 15.6, 1.4], [8.2, 17]]), [-8.2, 17], [-9.2, 15.6, 1.4], [-12.8, 7.4, 1.4]];
  s.set(S).prism(cs(), { plane: 'front', d: 68, w: 46, b: .7, bs: 2 }); s.prism(cs(1), { plane: 'front', d: 50, w: -13, b: .3 }); s.prism(cs(), { plane: 'front', d: 76, w: -76, b: .9, bs: 2, holes: [circle(7.5, 32, 0, 2), circle(3.4, 20, 0, -5.6 + .9)] });
  // relief cuts, serrations, extractor
  P.serrate(s, -74, 7, 5.2, -6, 6.4, 12.9, 4, 1.5, 2.6); P.serrate(s, 62, 6, 5.2, -6, 6.4, 12.9, 4, 1.5, 2.6); s.set(S).mirror(() => { s.prism([[97, -7.6], [112.6, -7.6], [112.6, 3], [105, 7, 2], [94, 7, 1]], { d: 1, w: 12.9, b: .4 }); s.prism([[-30, 1, 1], [52, 1, 1], [56, 7, 1], [-26, 7, 1]], { d: 1, w: 12.6, b: .4 }); });
  s.set(M.steel).box(1.4, 3.4, 26, 12.7, 3.4, 27, .4); s.set(M.dark).prism(circle(4.6, 24), { plane: 'front', d: .4, w: 80.2, b: 0 }); s.set(M.steel).prism(circle(3.6, 20, 0, -1), { plane: 'front', d: 1.4, w: 80, b: .4 });
  s.set(M.black).prism([[96, 16.6], [106, 16.6], [104, 19.4, .8], [99, 19.4, .8]], { d: 3.4, b: .4 }); s.set(M.black).prism([[-9, 16.6], [9, 16.6], [8, 22, 1], [2, 22, .3], [2, 19.2, .3], [-2, 19.2, .3], [-2, 22, .3], [-8, 22, 1]], { plane: 'front', d: 8, w: 73, b: .4 });
  // rear plate: inset cover, striker window, parting line, sight dovetail
  s.set(M.black).prism([[-10.6, -6.6, 1], [10.6, -6.6, 1], [10.6, 6.6, 1.2], [7.6, 13.2, 1.2], [-7.6, 13.2, 1.2], [-10.6, 6.6, 1.2]], { plane: 'front', d: 1, w: 80, b: .35, bs: 2, holes: [circle(4.7, 28, 0, -1)] }); s.set(M.dark).box(17.4, .4, .3, 0, 5.2, 80.5, .1); s.set(M.graphite); for (let i = 0; i < 4; i++) s.box(12.6 - i * .8, .8, .6, 0, 7 + i * 1.5, 80.6, .2); s.set(M.pin); s.mirror(() => s.at(7.6, -3.6, 80.3, () => s.prism(circle(1.2, 16), { plane: 'front', d: .7, b: .2 }))); s.set(M.steel).prism(circle(1.5, 18, 0, -1), { plane: 'front', d: .8, w: 81, b: .3 });
  // barrel and chamber hood stay with the frame
  b.set(M.bolt).lathe([[-12, .1], [-12, 7], [38, 7], [40, 6.8], [118, 6.8], [118, 4.7], [90, 4.6]], { seg: 40, y: 2, b: .6 }); b.box(15.6, 13, 47, 0, 2, -13.6, .8, 2); b.set(M.dark).lathe([[92, 4.6], [92, .1]], { seg: 20, y: 2 }); b.set(M.steel).lathe([[36, 3], [113, 3], [113, .1]], { seg: 20, y: -5, b: .5 }); b.set(M.brass).lathe([[-14, .1], [-14, 4.7], [-10, 4.7]], { seg: 20, y: 2 });
  // frame
  b.set(F).prism([[-70, -8.8], [108, -8.8], [108, -20, 3], [103, -25, 3], [40, -26, 2], [24, -28, 4], [-22, -28, 5], [-58, -25, 6], [-76, -14, 4], [-82, -10, 2]], { d: 25.4, b: 1.6, bs: 3 }); b.set(M.black); b.mirror(() => { b.prism([[46, -20.6, 1], [104, -20.6, 1], [104, -17.4, 1], [46, -17.4, 1]], { d: 1.6, w: 12.6, b: .5 }); }); for (const u of [58, 70, 82, 94]) b.set(M.dark).box(20, 1.6, 4.4, 0, -25.4, -u, .4);
  b.set(F).prism([[30, -25], [29, -34], [25, -58, 6], [-12, -60, 5], [-26, -50, 5], [-28, -25]], { d: 12.4, b: 1.8, bs: 3, holes: [[[23.5, -28, 5], [20.4, -53, 5], [-9, -55, 6], [-19, -47, 6], [-19.5, -28, 4]]] }); for (let i = 0; i < 5; i++) b.box(9, 1.6, 1.4, 0, -37 - i * 4, -28.4 + i * .8, .4);
  P.trigger(trig, 2, -26, M.black, false); trig.set(M.steel).prism([[4.4, -34], [6, -34], [9.6, -50, 1], [7.4, -50, 1]], { d: 2.6, b: .4 });
  P.pistolGrip(b, -36, -27, -66, -124, [[0, 24, 12.6, 3, 1], [.12, 23, 13.2, 2.9, 0], [.35, 20.4, 14.6, 2.7, -.8], [.6, 21.8, 15.2, 2.7, .6], [.85, 21.6, 15, 2.8, 0], [1, 24.4, 15.6, 3, 1]], { frame: F });
  b.set(F).loft([0, 6].map((d) => Array.from({ length: 40 }, (_, i) => { const t = i / 40 * Math.PI * 2, c = Math.cos(t), q = Math.sin(t); return [Math.sign(q) * Math.abs(q) ** .7 * (15.6 + d * .3), -120 - d - Math.sign(c) * Math.abs(c) ** .7 * 7.4, 64 + d * .3 - Math.sign(c) * Math.abs(c) ** .7 * (25 + d * .3)]; })), { cap: 1 });
  b.set(M.steel).at(-12.9, -14, 14, () => { b.prism([[-20, -3, 1.5], [14, -3, 1.5], [17, 1.5, 2], [6, 4.4, 2], [-20, 3, 1.5]], { plane: 'front', d: 2.2, w: .4, b: .6, bs: 2 }); for (let i = 0; i < 5; i++) b.box(1, 3.4, .8, -2 + i * 2.6, 0, 1.6, .25); }, 0, -90); b.mirror(() => b.set(M.steel).box(2, 4, 9, 12.8, -15.4, -26, .6, 1.4)); b.set(M.black).at(-13.2, -36, 22, () => b.prism(rect(-5, -4, 5, 4, 2.4), { plane: 'front', d: 3, b: .9, bs: 2 }), 0, -90); P.pin(b, -8, -20, 12.8, 1.8); P.pin(b, -50, -18, 12.8, 1.8); P.pin(b, 26, -17, 12.8, 1.8);
  mag.at(0, -34, 40, () => P.magazine(mag, { u: 0, top: 0, len: 33, w: 21.5, h: 88, m: M.steel, ribs: 0, rounds: 2, cal: 9.4, caseL: 19, window: true, base: .9 }), -16.6);
  const g = P.microReflex(s, -43, 17); g.part = 'slide'; g.style = { reticle: 'dot', color: 0xff2410 };
  return {
    parts: { body: b, slide: s, mag, trigger: trig }, glass: [g], muzzle: [0, 2, -120], eject: [10, 12, -12], ejectDir: [1, .8, .35], caseMm: 19, caseR: 4.9, pivots: { trigger: [0, -27, -2] }, travel: { slide: 45 }, sight: { y: g.y, u: -43, eye: 208 }, kind: 'pistol', camo: 0x2a2e30, seed: .37,
    decals: [{ t: 'MARTEN 9', s: 'L', u: 26, v: 3.9, h: 4.6, d: 13.12, part: 'slide' }, { t: 'BLACKTIDE ORDNANCE', s: 'R', u: 70, v: -3.4, h: 0.1, d: 13, part: 'slide' }, { t: '9x19', s: 'R', u: 40, v: 4, h: 3.2, d: 13.12, part: 'slide' }, { t: 'SN M9-22816', s: 'R', u: 76, v: -13.4, h: 2.6, d: 12.72 }, { icon: 'mark', s: 'L', u: 88, v: -13.6, h: 6, d: 12.72 }],
  };
}
