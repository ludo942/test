import { Builder, circle, rect, slot } from './geo.js';
import { M } from './materials.js';
import * as P from './parts.js';
// BITTERN-60: belt-fed machine gun of the van. Long square receiver under a hinged feed cover, slotted jacket around a heavy barrel, bipod folded along it, olive belt box hung on the left. `one` gathers every part in a single builder, for the copy Sarcelle carries.
const PATH = [[-46, -40], [-49, -24], [-49, -8], [-45, 7], [-36, 17], [-24, 21], [-10, 21]];   // centres of the rounds between the box and the feed tray [x, y]
export const FEED = [.0048, .0136];                        // metres the belt climbs for each shot
export default function bittern(one) {
  const b = one || new Builder(), mag = one || new Builder(), belt = one || new Builder(), trig = one || new Builder(), A = M.black, S = M.steel;
  // receiver, side ribs, feed cover with its latch, tray lip on the left
  b.set(A).prism([[-96, -20, 3], [236, -20, 2], [236, 15, 2], [-96, 15, 3]], { d: 44, b: 1.6, bs: 2 });
  b.mirror(() => { b.set(A).prism(rect(-84, -13, 40, -5, 2), { d: 2, w: 22.4, b: .7 }); b.set(M.graphite).prism([[150, -15, 2], [230, -15, 2], [230, 10, 2], [162, 10, 3]], { d: 2.4, w: 22.6, b: .8 }); for (const u of [-88, 146, 226]) P.screw(b, 23.6, -14 + (u > 200 ? 18 : 0), -u, 0, 90, 3, 'torx'); for (let i = 0; i < 5; i++) b.set(M.dark).prism(slot(168 + i * 13, -3, 15, 6, 62), { d: .5, w: 23.8, b: 0 }); });
  b.set(M.graphite).prism([[-72, 14], [156, 14], [156, 31, 6], [138, 39, 5], [-54, 39, 5], [-72, 30, 6]], { d: 41, b: 3, bs: 3 }); b.set(A); for (const u of [-34, 20, 74]) b.prism([[u, 38], [u + 34, 38], [u + 30, 41, 1], [u + 4, 41, 1]], { d: 30, b: .8 });
  b.set(S).at(0, 27, 76, () => b.prism(rect(-16, -6, 16, 6, 3), { plane: 'front', d: 9, b: 1.6, bs: 2 })); b.lathe([[150, .1], [150, 5.4], [160, 5.4], [160, .1]], { y: 24, x: 23, seg: 20 }); b.lathe([[150, .1], [150, 5.4], [160, 5.4], [160, .1]], { y: 24, x: -23, seg: 20 });
  b.set(S).prism([[44, 10], [140, 10], [140, 15, 1], [44, 15, 1]], { d: 16, w: -28, b: .8 }); b.set(M.dark).box(3, 13, 92, -20.8, 21.5, -92, .4);
  P.rail(b, -46, 134, 48, A, { floor: 9 });
  // ejection side: port, deflector, cocking handle on its track
  b.set(A).prism(rect(34, -12, 112, 11, 3), { d: 2, w: 22.4, b: .6, holes: [rect(41, -7, 105, 7, 2)] }); b.set(M.dark).prism(rect(40, -8, 106, 8), { d: .5, w: 22.3, b: 0 }); b.set(M.bolt).prism(rect(48, -5, 88, 5, 1), { d: 1.2, w: 22.4, b: .4 }); b.set(A).prism([[20, -10, 1], [33, -12, 1], [33, 12, 1], [26, 14, 2]], { d: 9, w: 24, b: 1.4, bs: 2 });
  b.set(S).at(26, 4, -128, () => { b.prism(circle(4.6, 24), { plane: 'front', d: 14, w: 4, b: .8, bs: 2 }); b.at(0, 0, 14, () => b.prism([[-7, -6, 3], [7, -6, 3], [9, 14, 4], [-9, 14, 4]], { plane: 'front', d: 9, b: 2, bs: 3 })); }, 0, 90);
  // trigger group and grip share the seat of the rifles, so the right hand closes on it the same way
  b.set(M.lower).prism([[-88, -19], [34, -19], [30, -47, 4], [-28, -46, 5], [-40, -56, 6], [-64, -52, 5], [-74, -36, 8], [-88, -31, 4]], { d: 25, b: 1.2, bs: 2 });
  b.set(A).prism([[30, -44], [28, -74, 4], [-16, -79, 5], [-36, -64, 5], [-38, -44]], { d: 13, b: 1.2, bs: 2, holes: [[[23.5, -40], [22.8, -69, 5], [-13.6, -73.6, 5], [-28.5, -61, 5], [-29, -46, 5]]] }); P.trigger(trig, 0, -43);
  P.pistolGrip(b, -46, -45, -78, -146, [[0, 21, 13, 2.8, 2], [.12, 19, 13.4, 2.6, 0], [.3, 17.8, 14.2, 2.5, -1], [.55, 19, 15.2, 2.5, 0], [.8, 19.6, 15, 2.5, 0], [1, 23, 14.6, 2.8, 2]]);
  b.mirror(() => { b.set(S).at(12.9, -30, 40, () => b.prism(circle(7, 32), { plane: 'front', d: 2.6, b: .7, bs: 2 }), 0, 90); P.pin(b, 14, -32, 12.8, 2.6); });
  // stock on a tube
  b.set(M.tube).lathe([[-94, 19], [-104, 19], [-104, 15], [-210, 15], [-210, .1]].reverse(), { seg: 36, y: -5 }); b.set(M.poly).prism([[-150, 13, 5], [-304, 15, 6], [-310, 6, 4], [-310, -112, 9], [-294, -116, 6], [-270, -92, 14], [-222, -44, 14], [-158, -32, 6], [-150, -24, 4]], { d: 40, b: 4, bs: 3, holes: [[[-226, -28, 6], [-290, -28, 6], [-291, -84, 9], [-272, -70, 9]]] });
  b.set(M.rubber).prism([[-309, 12, 4], [-326, 9, 6], [-328, -108, 6], [-309, -113, 4]], { d: 40, b: 4, bs: 3 });
  // jacket: eight slotted plates around the barrel, the lower three closed by the grip rail
  b.set(M.slate); for (let i = 0; i < 8; i++) { const low = i === 6; b.at(0, 0, 0, () => b.prism(rect(236, -10, 486, 10, 1), { d: 2.8, w: 24, b: .6, holes: low ? [] : Array.from({ length: 6 }, (_, k) => slot(262 + k * 40 - (i & 1) * 12 + 6, 0, 29, 9)) }), 0, 0, i * 45); }
  for (const u of [238, 484]) b.set(A).prism(circle(27.6, 8, 0, 0, Math.PI / 8).map((p) => [p[0], p[1], 2]), { plane: 'front', d: 9, w: -u, b: 1.2, bs: 2, holes: [circle(16, 32)] });
  b.set(M.barrel).lathe([[230, 14.4], [300, 14.4], [310, 12.4], [600, 11.2], [600, 9]], { seg: 40, b: .8 }); for (let i = 0; i < 7; i++) b.lathe([[318 + i * 22, 11], [318 + i * 22, 14.2], [324 + i * 22, 14.2], [324 + i * 22, 11]], { seg: 32, b: .5 });
  b.set(S).lathe([[486, 5.4], [566, 5.4], [566, 3]], { seg: 20, y: -21 }); b.prism([[552, -28, 3], [578, -28, 3], [576, 14, 3], [556, 14, 3]], { d: 21, b: 2, bs: 2 }); P.backupSight(b, 566, 15, true);
  // flash hider: four prongs
  b.lathe([[596, 11], [598, 14.6], [622, 14.6], [624, 13.6]], { seg: 32, b: .7 }); for (let i = 0; i < 4; i++) b.at(0, 0, 0, () => b.prism([[620, 7.6], [668, 9.4], [672, 13.8, 2], [620, 14.4]], { d: 10.5, b: 1 }), 0, 0, i * 90 + 45); b.set(M.dark).lathe([[622, 7], [650, 7]], { seg: 20 });
  // bipod folded back along the jacket, carry handle laid over to the right
  b.set(A).prism(rect(500, -40, 540, -20, 5), { d: 34, b: 2.4, bs: 2 }); b.mirror(() => { b.set(M.tube).tube([[17, -34, -520], [20, -39, -430], [21, -41, -340]], 5.2, { n: 10, seg: 12 }); b.set(M.rubber).lathe([[326, .1], [326, 8.4], [346, 7], [346, .1]], { x: 21, y: -41, seg: 20, b: 1.4 }); });
  b.set(S).tube([[20, 18, -206], [40, 30, -214], [52, 34, -232], [52, 34, -318], [44, 30, -334], [24, 20, -340]], 3.6, { n: 40, seg: 10 }); b.set(M.rubber).lathe([[236, .1], [236, 8.6], [312, 8.6], [312, .1]], { x: 52, y: 34, seg: 24, b: 2.4 });
  b.set(A).prism([[246, -25], [330, -25], [326, -34, 3], [250, -34, 3]], { d: 22, b: 1.2, bs: 2 }); P.foregrip(b, 288, -33, M.poly, 76);
  P.slingLoop(b, -24, -8, -84); P.slingLoop(b, -27, -10, 470);
  // belt box: pressed steel, ribs, hinged lid with a catch, hung under the tray
  mag.set(M.olive).prism(rect(34, -146, 146, -40, 7), { d: 78, w: -18, b: 3, bs: 3 }); mag.prism(rect(31, -48, 149, -38, 3), { d: 81, w: -18, b: 1.6, bs: 2 }); for (const v of [-66, -126]) mag.prism(rect(33, v - 4, 147, v + 4, 3), { d: 80.6, w: -18, b: 1.3, bs: 2 }); mag.set(S).prism(rect(70, -62, 110, -40, 3), { d: 2.4, w: -59.2, b: .8 }); mag.at(-61, -52, -90, () => mag.prism(rect(-11, -4, 11, 4, 2), { plane: 'front', d: 3, b: .9, bs: 2 }), 0, -90);
  mag.set(S).tube([[-18, -39, -34], [-18, -30, -30], [-18, -26, -24]], 2.6, { n: 8, seg: 8 }); mag.set(A).prism([[60, -40], [128, -40], [126, -22, 3], [62, -22, 3]], { d: 26, w: -2, b: 1.4 });
  // belt: brass between dark links
  PATH.forEach(([x, y], i) => { P.cartridge(belt, x, y, 58, 7.6, 51, true); const q = PATH[i + 1]; if (!q) return; const r = Math.atan2(q[1] - y, q[0] - x) * 57.3; for (const u of [72, 92]) belt.set(M.graphite).at((x + q[0]) / 2, (y + q[1]) / 2, -u, () => belt.prism(rect(-8.6, -7.2, 8.6, 7.2, 4), { plane: 'front', d: 9, b: .8 }), 0, 0, r); });
  const glass = [P.reflex(b, 20, 48, { w: 33, h: 28, depth: 36 })];
  return {
    parts: { body: b, mag, belt, trigger: trig }, glass, muzzle: [0, 0, -676], eject: [26, 0, -72], ejectDir: [1, .1, .3], caseMm: 51, caseR: 6, pivots: { trigger: [0, -43, 0] }, travel: {}, sight: { y: glass[0].y, u: 20, eye: 176 }, kind: 'rifle', camo: 0x22282a, seed: .61,
    decals: [{ t: 'BITTERN-60', s: 'L', u: -44, v: 0, h: 8, d: 22.1 }, { t: 'BLACKTIDE ORDNANCE  SN B60-0217', s: 'L', u: -36, v: -17, h: 2.8, d: 22.1 }, { t: '200 RDS', s: 'L', u: 90, v: -84, h: 13, d: 57.2, col: 0xb9a24a, part: 'mag' }, { t: 'CAL 7.6 LINKED', s: 'L', u: 90, v: -106, h: 7, d: 57.2, col: 0xb9a24a, part: 'mag' }, { icon: 'chevrons', s: 'L', u: 196, v: -3, h: 9, d: 24.2 }],
  };
}
