import { Builder, circle, rect, slot } from './geo.js';
import { M } from './materials.js';
import * as P from './parts.js';
// KESTREL-5: short-stroke carbine with a monolithic upper, ported octagonal fore-end and side charging handle.
export default function kestrel() {
  const b = new Builder(), bolt = new Builder(), mag = new Builder(), charge = new Builder(), trig = new Builder(), A = M.black, C = { ...M.slate, camo: 1 }, top = 30;
  // upper: rear block, port block, front block share one section so the joints read as machined seams
  const cs = [[-12.5, -13], [12.5, -13], [14.4, -9.5, 1], [14.4, 7, 2], [9.6, 18, 2], [9.6, 23], [-9.6, 23], [-9.6, 18, 2], [-14.4, 7, 2], [-14.4, -9.5, 1]];
  b.set(A).prism(cs, { plane: 'front', d: 116, w: 29, b: .5 }); b.prism(cs, { plane: 'front', d: 24, w: -106, b: .5 });
  b.prism([[-12.5, -13], [12.5, -13], [14.4, -9.5, 1], [14.4, -6.4, .4], [-4, -8], [-9.6, -4, 4], [-9.6, 6, 6], [-4, 12.4], [12.2, 12.4, .4], [9.6, 18, 2], [9.6, 23], [-9.6, 23], [-9.6, 18, 2], [-14.4, 7, 2], [-14.4, -9.5, 1]], { plane: 'front', d: 65, w: -61.5, b: .4 });
  b.set(M.dark).box(1, 18, 62, -8.8, 2, -61.5, 0); 
  // port frame, open dust cover, brass deflector
  b.set(A).prism(rect(25, -10.4, 98, 14, 3), { d: 1.6, w: 14.3, b: .5, holes: [rect(31.5, -5.4, 92, 11, 2.2)] });
  b.set(M.steel); b.at(15.2, -8.2, -61.5, () => { b.at(0, 0, 0, () => b.prism(rect(-29.5, -17, 29.5, 0, 1.6), { d: 1.1, w: 1.4, b: .35 }), 0, 0, 24); for (const k of [-27, 0, 27]) b.lathe([[k - 4, .1], [k - 4, 1.7], [k + 4, 1.7], [k + 4, .1]], { seg: 12 }); });
  b.set(A).prism([[13, -7, 1], [25, -9, 1], [25, 11, 1.4], [19, 13, 2], [13, 4, 2]], { d: 6, w: 15.4, b: 1.4, bs: 2 });
  // left side relief plates and the charging-handle raceway
  b.set(M.graphite).prism([[-80, -9, 1.5], [14, -9, 1.5], [24, 1, 1.5], [24, 6.6, 1.5], [-80, 6.6, 1.5]], { d: 1.4, w: -14.6, b: .45 });
  b.set(A).prism(rect(30, -10.6, 116, 5.6, 2.2), { d: 1.6, w: -14.6, b: .5, holes: [slot(74, -.6, 74, 5.6)] }); b.set(M.dark).prism(rect(34, -5, 113, 4), { d: .4, w: -14.5, b: 0 });
  b.set(A); for (let i = 0; i < 6; i++) b.prism([[-76 + i * 6, 8.6], [-73.4 + i * 6, 8.6], [-70.4 + i * 6, 15], [-73 + i * 6, 15]], { d: 25.6, b: .5 });
  P.rail(b, -86, 402, top, A, { floor: 9 });
  // lower receiver
  const low = [[-88, -12.6], [104, -12.6], [107, -24, 2], [103.5, -72, 2], [27.5, -78, 3], [25, -50, 5], [16, -44, 4], [-28, -44, 5], [-40, -56, 6], [-64, -52, 5], [-74, -36, 8], [-88, -31, 4]];
  b.set(A).prism(low, { d: 24.6, b: 1, bs: 2 });
  b.mirror((s) => { b.set(A).prism([[31, -20, 3], [98, -18, 3], [100, -34, 2], [97, -66, 3], [33, -70, 3]], { d: 1.8, w: 12.9, b: .6, holes: [[[41, -28, 3], [90, -26.5, 3], [89, -46, 3], [42, -48, 3]]] }); b.set(M.graphite); for (let i = 0; i < 4; i++) b.prism([[41.6 + i * 12.6, -52], [48 + i * 12.6, -52], [45.4 + i * 12.6, -63], [39 + i * 12.6, -63]], { d: 1.5, w: 13.2, b: .5 }); b.set(M.graphite).prism([[-84, -16, 1], [-30, -16, 1], [-24, -22, 1.5], [-24, -38, 2], [-60, -38, 2], [-72, -29, 3], [-84, -27, 2]], { d: 1.3, w: 12.6, b: .45 }); });
  b.set(A).loft([0, 3.4, 8.4, 9.6].map((d, i) => { const g = [0, 1.7, 2.6, 1.6][i], L = 39 + g, W = 12.6 + g; return [[W, -L, 4], [W, L, 4], [-W, L, 4], [-W, -L, 4]].flatMap(([x, u], k) => { const r = 3.2, a = [[1, -1], [1, 1], [-1, 1], [-1, -1]][k], t0 = [-90, 0, 90, 180][k]; return Array.from({ length: 5 }, (_, j) => { const t = (t0 + j * 22.5) * Math.PI / 180, U = u - a[1] * r + Math.sin(t) * r, X = x - a[0] * r + Math.cos(t) * r; return [X, -71.5 - d - (65.5 - U - 39) * .072 * .9, -(65.5 + U)]; }); }); }), { cap: .6 });
  // trigger guard and grip
  b.set(A).prism([[30, -44], [28, -74, 4], [-16, -79, 5], [-36, -64, 5], [-38, -44]], { d: 13, b: 1.2, bs: 2, holes: [[[23.5, -40], [22.8, -69, 5], [-13.6, -73.6, 5], [-28.5, -61, 5], [-29, -46, 5]]] });
  P.trigger(trig, 0, -43); 
  P.pistolGrip(b, -46, -45, -78, -146, [[0, 21, 13, 2.8, 2], [.12, 19, 13.4, 2.6, 0], [.3, 17.8, 14.2, 2.5, -1], [.55, 19, 15.2, 2.5, 0], [.8, 19.6, 15, 2.5, 0], [1, 23, 14.6, 2.8, 2]]);
  b.set(A).prism([[-58, -34], [-80, -34], [-86, -44, 4], [-70, -54, 6], [-60, -58]], { d: 21, b: 2.2, bs: 3 });
  // controls
  const sel = new Builder(); b.mirror((s) => { b.set(M.steel); b.at(12.9, -29, 40, () => { b.prism(circle(7.2, 36), { plane: 'front', d: 2.4, b: .7, bs: 2 }); }, 0, 90); });
  sel.set(M.steel).mirror(() => sel.at(14.6, -29, 40, () => { sel.prism([[-4.6, -5, 4], [4, -5.4, 4], [19, -3, 1.6], [19, 1.6, 1.6], [4, 4.8, 4], [-4.6, 4.8, 4]], { plane: 'front', d: 3.2, w: .8, b: .9, bs: 2 }); for (let i = 0; i < 4; i++) sel.box(1, 4.4, 1, 8.5 + i * 2.7, -.8, 2.6, .3); }, 0, 90));
  b.set(M.steel); b.at(-13.4, -26, -16, () => b.prism([[-6, -8, 2], [5, -10, 2], [8, 8, 2], [3, 12, 2], [-7, 11, 2]], { plane: 'front', d: 3, w: .6, b: .9, bs: 2 }), 0, -90); b.set(M.pin); for (let i = 0; i < 5; i++) b.at(-15.6, -32 + i * 3.1, -16, () => b.prism(rect(-5, -.6, 6, .6), { plane: 'front', d: 1, b: .3 }), 0, -90);
  b.at(13.2, -34, -18, () => { b.set(A).prism(circle(7.4, 30), { plane: 'front', d: 2.6, b: .6, holes: [circle(5, 24)] }); b.set(M.steel).prism(circle(4.7, 24), { plane: 'front', d: 3.6, w: .6, b: .8, bs: 2 }); }, 0, 90);
  P.pin(b, 15.5, -36, 12.7, 2.4); P.pin(b, -18, -34, 12.7, 2.4); P.pin(b, -76, -20, 13, 4.2); P.pin(b, 95, -19.5, 13, 4.2);
  // fore-end: eight plates with real cut-outs around the barrel, then end frame
  const u0 = 119, u1 = 402, uc = (u0 + u1) / 2, L = u1 - u0, plate = (h, holes) => ({ o: rect(-L / 2, -h / 2, L / 2, h / 2, 1), holes });
  const pl = (x, y, rz, h, holes, d = 2.8, m = C) => { b.set(m); b.at(x, y, -uc, () => b.prism(rect(-L / 2, -h / 2, L / 2, h / 2, 1), { d, b: .55, holes }), 0, 0, rz); };
  const ml = (n, p, len, h, o = 0, a = 0) => Array.from({ length: n }, (_, i) => slot((i - (n - 1) / 2) * p + o, 0, len, h, a));
  b.mirror(() => {
    pl(20.2, -5, 0, 19.6, ml(6, 45, 33, 7.4)); pl(15.2, 11.5, 39, 17.4, ml(9, 30, 17, 5.4, 0, 0)); pl(15.6, -21.8, -34, 17.6, ml(6, 45, 28, 6, 8));
    b.set(C); for (let i = 0; i < 5; i++) { const u = uc + (i - 2) * 45; b.prism([[u - 4, -13.4], [u + 1.4, -13.4], [u + 4, 3.4], [u - 1.4, 3.4]], { d: .9, w: 21.7, b: .35 }); }
    for (const u of [128, 392]) P.screw(b, 21.6, -5, -u, 0, 90, 3.1, 'torx'); });
  b.set(C); b.at(0, -29.2, -uc, () => b.prism(rect(-L / 2, -11.4, L / 2, 11.4, 1), { plane: 'top', d: 2.8, b: .55, holes: ml(6, 45, 32, 7) }));
  const oct = (g) => [[-11 - g, -30.4 - g], [11 + g, -30.4 - g], [21.4 + g, -15], [21.4 + g, 5], [10.2 + g, 20], [-10.2 - g, 20], [-21.4 - g, 5], [-21.4 - g, -15]].map((p) => [p[0], p[1], 2]);
  b.set(A).prism(oct(.6), { plane: 'front', d: 7, w: -u1 + 1, b: 1, bs: 2, holes: [circle(12.6, 32)] }); b.prism(oct(.7), { plane: 'front', d: 5, w: -u0, b: .8, bs: 2 });
  // barrel group
  b.set(M.barrel).lathe([[104, 13], [150, 13], [156, 10.4], [262, 9.6], [266, 9.6], [330, 9.2], [330, 8.6], [444, 8.6]], { seg: 40, b: .6 }); b.set(M.steel).lathe([[300, 11.8], [301, 12.4], [326, 12.4], [327, 11.8]], { seg: 32 }); b.lathe([[120, 5.2], [304, 5.2], [304, 3.4]], { seg: 20, y: 14 }); b.box(11, 12, 24, 0, 11, -313, .8, 3); 
  // muzzle brake: ring stack joined by spines leaves true side ports
  const br = (r) => circle(r, 8, 0, 0, Math.PI / 8).map((p) => [p[0], p[1], 1.4]); b.set(M.steel); b.lathe([[440, 9.2], [441, 11.4], [452, 11.4], [453, 10]], { seg: 32 }); for (let i = 0; i < 6; i++) b.prism(rect(-1.6, -12, 1.6, 12), { plane: 'front', d: 8, w: -446.5, b: .4 }); 
  for (const [u, d, r] of [[457, 7, 13.4], [467.4, 4.6, 13.4], [477, 4.6, 13.4], [486.6, 4.6, 13.4], [497, 7.4, 13.8]]) b.prism(br(r), { plane: 'front', d, w: -u, b: .9, bs: 2, holes: [circle(u > 490 ? 5.4 : 6.6, 28)] });
  b.box(11, 4.6, 40, 0, 10, -477, .7); b.box(11, 4.6, 40, 0, -10, -477, .7); b.set(M.dark).lathe([[454, 6.4], [494, 6.4]], { seg: 20 });
  // stock
  b.set(M.steel).lathe([[-87, 17], [-93, 17], [-93, 14.6], [-206, 14.6], [-206, .1]].reverse(), { seg: 40, y: -6 }); b.set(M.polyGrey);
  b.prism([[-138, 12, 4], [-292, 12, 5], [-296, 6, 3], [-296, -112, 8], [-280, -116, 6], [-262, -92, 14], [-214, -46, 14], [-148, -34, 6], [-138, -26, 4]], { d: 34, b: 3, bs: 3, holes: [[[-218, -30, 5], [-278, -30, 6], [-279, -84, 9], [-262, -72, 9]]] });
  b.set(M.poly).prism([[-150, 14, 4], [-286, 14, 4], [-286, 21, 5], [-162, 19, 5]], { d: 27, b: 3.4, bs: 3 }); b.set(M.rubber).prism([[-295, 9, 4], [-309, 6, 5], [-311, -108, 6], [-295, -113, 4]], { d: 33, b: 3.4, bs: 3 }); for (let i = 0; i < 12; i++) b.prism(rect(-312.6, -100 + i * 9, -309, -96 + i * 9, .8), { d: 26, b: .7 });
  b.set(A).mirror(() => { b.at(17.4, -14, 176, () => b.prism(circle(6.6, 30), { plane: 'front', d: 2, b: .6, holes: [circle(4.4, 24)] }), 0, 90); P.screw(b, 17.2, -20, 282, 0, 90, 3, 'torx'); }); b.set(M.poly).prism([[-150, -34, 3], [-178, -40, 3], [-176, -46, 3], [-148, -40, 3]], { d: 14, b: 1.6, bs: 2 });
  P.slingLoop(b, -17, 2, -96); P.slingLoop(b, -24, -5, 372);
  // moving parts
  bolt.set(M.bolt).lathe([[-20, 9.4], [28, 9.4], [30, 8.6], [40, 8.6], [42, 9.4], [70, 9.4], [72, 8], [78, 8], [78, 6.4], [98, 6.4], [98, .1]], { seg: 40, b: .7 }); bolt.box(5, 3.4, 26, 7.4, 3.6, -64, .6); bolt.box(6, 4, 60, 0, 10, -40, .6); for (let i = 0; i < 5; i++) bolt.box(1.2, 8, 1.6, 9, 0, -46 - i * 4, .3); bolt.set(M.steel).box(3.4, 5, 16, 8.4, -1, -84, .6);
  charge.set(M.steel).prism(rect(96, -3, 110, 1.9, 1), { d: 7, w: -17, b: .7 }); charge.at(-20.5, -.6, -104, () => { charge.prism(rect(-6.4, -4.2, 6.4, 4.2, 2), { d: 4, b: 1, bs: 2 }); charge.set(M.pin); charge.at(-9, 0, 0, () => { charge.prism([[-6, -5.4, 3.4], [6, -4.4, 3.4], [7.4, 5.4, 3.4], [-4, 5.4, 3.4]], { d: 15, b: 1.8, bs: 3 }); for (let i = 0; i < 5; i++) charge.box(1.1, 8.4, 1.3, -5 + i * 2.5, 0, 6.2, .4); }); });
  P.magazine(mag, { u: 66, top: -18, len: 62, w: 21.6, h: 158, curve: 17, m: M.polyGrey, ribs: 6, rounds: 3, cal: 5.7, caseL: 45 });
  const glass = [P.reflex(b, 26, top, { w: 30, h: 27, depth: 34 })];
  P.backupSight(b, -58, top); P.backupSight(b, 322, top, true); P.laser(b, 366, top); P.foregrip(b, 214, -31, M.poly, 74);
  b.set(M.rubber).tube([[-9, 40, -340], [-14, 38, -330], [-13, 26, -320], [-13.6, 22, -290], [-13.4, 22, -262]], 1.7, { n: 40, seg: 8 }); b.box(12, 3.4, 40, -15.6, 14.4, -244, 1.2);
  return {
    parts: { body: b, bolt, charge, mag, trigger: trig, selector: sel }, glass, muzzle: [0, 0, -503], eject: [16, 2, -62], ejectDir: [1, .42, .22], caseMm: 45, caseR: 4.8,
    pivots: { trigger: [0, -43, 0], selector: [0, -29, 40] }, travel: { bolt: 62, charge: 66 }, sight: { y: glass[0].y, u: 26, eye: 168 }, kind: 'rifle', camo: 0x20282d,
    decals: [
      { t: 'KESTREL-5', s: 'L', u: -38, v: -1.6, h: 6.2 }, { t: 'CAL 5.7x45  DD9 ARMOURY', s: 'L', u: -33, v: -7.2, h: 2.6 }, { t: 'SN K5-0091774', s: 'L', u: -56, v: -34.5, h: 2.7, d: 13.3 }, { t: 'SAFE', s: 'L', u: -56, v: -21, h: 2.5, d: 13.3 }, { t: 'AUTO', s: 'L', u: -28, v: -35.5, h: 2.5, d: 13.3 }, { t: 'SEMI', s: 'L', u: -29, v: -20.6, h: 2.5, d: 13.3 },
      { t: 'KESTREL', s: 'L', u: 65, v: -37, h: 6, d: 12.4 }, { t: 'BLACKTIDE ORDNANCE', s: 'R', u: -40, v: -2, h: 4, d: 14.5 }, { t: 'KESTREL-5', s: 'R', u: 65, v: -37, h: 6, d: 12.4 }, { t: 'K5 / 30', s: 'L', u: 74, v: -98, h: 6.5, d: 10.95, part: 'mag' }, { icon: 'chevrons', s: 'L', u: 150, v: -5, h: 9, d: 21.7 }, { icon: 'laser', s: 'L', u: 352, v: 41, h: 9, d: 16.1 } ],
  };
}
