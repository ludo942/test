import { Builder, circle } from './geo.js';
import { M } from './materials.js';
import * as P from './parts.js';
import { receiver, guard, stock } from './found.js';
// LONGLINE: the hostiles' marksman rifle. Thumbhole walnut stock, long scope, suppressor.
export default function longline() {
  const b = new Builder(), bolt = new Builder(), mag = new Builder(), charge = new Builder(), trig = new Builder(), sel = new Builder(), A = M.black, top = 28;
  receiver(b, bolt, charge, sel, trig); P.rail(b, -98, 470, top, A, { floor: 10, skip: [0, 84] }); guard(b, 118, 334, M.wood, { half: 21 }); stock(b, 186, M.wood, true);
  P.forend(b, 344, 474, A, A, { n: 3, vents: 4, s: .94 }); b.set(M.barrel).lathe([[110, 13], [170, 13], [180, 11], [470, 10.4], [654, 9.6], [654, 7]], { seg: 44, b: .7 });
  b.set(M.black).lathe([[640, 12], [648, 15.5], [656, 20.5], [812, 20.5], [819, 18], [819, 6.4], [806, 6.2]], { seg: 48, b: 1.4 }); b.set(M.graphite); for (let i = 0; i < 6; i++) b.lathe([[672 + i * 22, 20.4], [673 + i * 22, 21.3], [682 + i * 22, 21.3], [683 + i * 22, 20.4]], { seg: 48, b: .4 });
  b.set(A).box(34, 14, 32, 0, -38, -452, 2); b.mirror(() => { b.set(M.steel).lathe([[306, .1], [306, 5.4], [320, 6.4], [322, 4.6], [386, 4.6], [386, 6.6], [452, 6.6], [452, .1]], { x: 17, y: -44, seg: 22, b: .8 }); b.set(M.rubber).lathe([[292, .1], [292, 6], [310, 7.4], [312, 5]], { x: 17, y: -44, seg: 22, b: 1.4 }); P.screw(b, 24, -44, -446, 0, 90, 4, 'hex'); });
  P.magazine(mag, { u: 72, top: -20, len: 66, w: 24.4, h: 118, curve: 5, m: M.black, ribs: 3, rounds: 3, cal: 7.6, caseL: 51, window: false });
  b.set(M.rubber).prism([[-168, 6, 4], [-262, 1, 4], [-262, 16, 7], [-176, 18, 7]], { d: 33, b: 5, bs: 4 }); const y = top + 42; P.scope(b, -84, 166, y, top - 1.4); P.slingLoop(b, -21, -14, 330);
  return {
    parts: { body: b, bolt, charge, mag, trigger: trig, selector: sel }, glass: [{ kind: 'scope', y, r: 18.2, rf: 14.6, uRear: -77.2, uFront: 158 }], muzzle: [0, 0, -824], eject: [16, 3, -66], ejectDir: [1, .45, .25], caseMm: 54, caseR: 6.2, pivots: { trigger: [0, -43, 0], selector: [0, -29, 42] }, travel: { bolt: 68, charge: 72, chargeRecip: true }, sight: { y, u: -84, eye: 50 }, kind: 'dmr', seed: .67, wear: 1,
    decals: [{ t: 'LL  7.62x54', s: 'L', u: -70, v: -6, h: 4, d: 14.75 }],
  };
}
