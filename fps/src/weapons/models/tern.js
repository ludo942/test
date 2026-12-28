import { Builder } from './geo.js';
import { M } from './materials.js';
import * as P from './parts.js';
import { receiver, guard, stock, brake } from './found.js';
// TERN-7: the hostiles' rifle. Stamped steel, walnut, long curved magazine.
export default function tern() {
  const b = new Builder(), bolt = new Builder(), mag = new Builder(), charge = new Builder(), trig = new Builder(), sel = new Builder(), top = 28;
  receiver(b, bolt, charge, sel, trig); P.rail(b, -62, 92, top, M.black, { floor: 10 }); guard(b, 118, 326); stock(b, 168);
  b.set(M.barrel).lathe([[110, 12], [150, 12], [160, 9.4], [430, 9], [440, 8.4], [556, 8.2], [556, 5]], { seg: 40, b: .7 }); b.set(M.steel).lathe([[320, 7.6], [430, 7.6]], { seg: 28, y: 13 }); b.lathe([[330, .1], [330, 2.4], [540, 2.4], [548, 3.4], [552, .1]], { seg: 14, y: -13.6 });
  b.set(M.blued).box(20, 42, 24, 0, 4, -438, 2); b.lathe([[426, 11], [452, 11], [454, 9]], { seg: 28, y: 13, b: 1 }); P.pin(b, 438, -4, 10, 2.2); b.set(M.blued).box(17, 26, 24, 0, -1, -528, 2); b.prism([[518, 8], [540, 8], [533, 40, 2], [524, 40, 2]], { d: 7, b: .8 }); b.mirror(() => b.prism([[519, 34, 2], [537, 34, 2], [534, 52, 3], [523, 52, 3]], { d: 2.4, w: 6.6, b: .7 })); b.set(M.steel).box(2.2, 12, 2.4, 0, 44, -528, .4); P.pin(b, 528, -8, 8.6, 1.8);
  brake(b, 556, 612, 12); b.set(M.blued).prism([[250, -30], [262, -30], [262, -36, 2], [250, -36, 2]], { d: 20, b: .8 }); P.slingLoop(b, -13, -14, 438);
  P.magazine(mag, { u: 72, top: -20, len: 66, w: 24.4, h: 172, curve: 25, m: M.black, ribs: 4, rounds: 3, cal: 7, caseL: 40, window: false });
  const glass = [P.reflex(b, 14, top, { w: 30, h: 27, depth: 34 })]; glass[0].style = { color: 0xff7a10 };
  return {
    parts: { body: b, bolt, charge, mag, trigger: trig, selector: sel }, glass, muzzle: [0, 0, -614], eject: [16, 2, -64], ejectDir: [1, .5, .3], caseMm: 39, caseR: 5.4, pivots: { trigger: [0, -43, 0], selector: [0, -29, 42] }, travel: { bolt: 66, charge: 70, chargeRecip: true }, sight: { y: glass[0].y, u: 14, eye: 168 }, kind: 'rifle', seed: .41, wear: 1,
    decals: [{ t: 'T7  39117', s: 'L', u: -70, v: -6, h: 4.4, d: 14.75 }, { t: '7.62', s: 'L', u: 48, v: -9, h: 3, d: 14.75 }],
  };
}
