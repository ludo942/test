import { SR, buf, svf, peak, shelf, decay, drive, mix, gain, normalize, fade, dcBlock, blast, nwave, burst, thump, ring, plate, grains, clack, scrape, cloth, impulse, place, decimate } from './dsp.js';

// T: positive phase of the muzzle blast (s). body: [cutoff start, cutoff end, sweep s, tau]. bark: [Hz, dB]. sub: [f0, f1, tau, level].
export const GUNS = {
  rifle: { T: .00042, jets: 20, jetSpan: .007, body: [11000, 850, .022, .052], bark: [760, 6], sub: [190, 54, .06, .75], drive: 2.1, crack: 1, mech: [.011, .046, 2100, .34], len: .42, tail: 1 },
  hostile: { T: .00058, jets: 16, jetSpan: .009, body: [9500, 640, .026, .06], bark: [520, 7], sub: [165, 50, .065, .7], drive: 2.5, crack: .8, mech: [.013, .054, 1500, .2], len: .42, tail: 1 },
  pistol: { T: .00036, jets: 12, jetSpan: .005, body: [10500, 1100, .016, .034], bark: [1150, 6], sub: [230, 78, .036, .55], drive: 1.8, crack: .55, mech: [.009, .037, 2700, .4], len: .34, tail: .72 },
  smg: { T: .0003, jets: 12, jetSpan: .005, body: [10000, 1000, .016, .034], bark: [980, 5], sub: [200, 72, .034, .55], drive: 1.9, crack: .4, mech: [.01, .036, 2000, .5], len: .32, tail: .7 },
  shotgun: { T: .0011, jets: 30, jetSpan: .014, body: [8500, 460, .04, .085], bark: [420, 7], sub: [150, 42, .1, 1], drive: 2.8, crack: .5, mech: [.02, .08, 1100, .2], len: .6, tail: 1.2 },
  sniper: { T: .00085, jets: 30, jetSpan: .013, body: [11000, 560, .034, .08], bark: [480, 6], sub: [160, 40, .11, 1], drive: 2.7, crack: .9, mech: [.03, .09, 1300, .24], len: .65, tail: 1.35 },
  lmg: { T: .00062, jets: 22, jetSpan: .01, body: [11000, 640, .028, .062], bark: [560, 7], sub: [170, 48, .075, .85], drive: 2.6, crack: .9, mech: [.014, .056, 1300, .45], len: .46, tail: 1.1 },
};
export function gunFor(def) {
  if (!def) return 'rifle'; if (def.audio && GUNS[def.audio]) return def.audio; const s = `${def.class || ''} ${def.id || ''}`.toLowerCase();
  return /shotgun/.test(s) ? 'shotgun' : /sniper|marksman|bolt/.test(s) ? 'sniper' : /smg|submachine|pdw/.test(s) ? 'smg' : /lmg|machine ?gun|support/.test(s) ? 'lmg' : /pistol|sidearm|handgun|revolver/.test(s) ? 'pistol' : 'rifle';
}

// The blast alone, mono: everything that leaves the muzzle, before any room.
function muzzle(g, r, len) {
  const x = buf(len), t0 = .0008, j = r.range(.93, 1.07);
  // turbulent gas after the first shock: a decaying cluster of irregular pulses, never periodic
  for (let i = 0; i < g.jets; i++) { const u = Math.pow(r(), 1.7); blast(x, t0 + .0002 + u * g.jetSpan, g.T * r.range(.2, 1.1), r.range(-.7, .85) * Math.pow(1 - u, 1.4) * .75); }
  blast(x, t0, g.T * j, 1.5); if (g.crack) nwave(x, t0 + .0011 * r.range(.7, 1.4), .0002, g.crack * .55);
  const gr = r.range(.0022, .0034); mix(x, svf(x.slice(0, Math.ceil(.02 * SR)), 'lp', 5200, .6), .5, gr);          // ground bounce
  const [f0, f1, sw, tau] = g.body, n = r.noise(x.length); svf(n, 'lp', (s) => f1 + (f0 * j - f1) * Math.exp(-s / sw), .72);
  { const k1 = Math.exp(-1 / (tau * .22 * SR)), k2 = Math.exp(-1 / (tau * SR)); let a = 1, b = .42; for (let i = 0; i < n.length; i++) { n[i] *= (a + b) * Math.min(1, i / 14); a *= k1; b *= k2; } }
  peak(n, g.bark[0] * r.range(.92, 1.08), g.bark[1], .8); mix(x, n, 1.55, t0);
  // mid-range tearing: independent band with a slower, lumpy envelope
  const m = r.noise(x.length); svf(m, 'bp', (s) => g.bark[0] * (1.9 - Math.min(1, s / .05)), .9); let lv = 1, tg = 1; for (let i = 0; i < m.length; i++) { if (r() < 260 / SR) tg = .3 + r() * 1.1; lv += (tg - lv) * .008; m[i] *= lv * Math.exp(-i / SR / (tau * .7)) * Math.min(1, i / 60); } mix(x, m, 1.1, t0 + .0015);
  thump(x, t0 + .0006, r, { f0: g.sub[0] * j, f1: g.sub[1], sweep: .02, tau: g.sub[2] * .62, amp: g.sub[3] * .9, attack: .0014, wander: .14, tone: .4 });
  const lo = r.noise(x.length); svf(lo, 'lp', 135, .8); decay(lo, g.sub[2] * .9, .003); mix(x, lo, g.sub[3] * 2.6, t0);
  const mid = r.noise(x.length); svf(mid, 'bp', (s) => g.bark[0] * (.55 + .5 * Math.exp(-s / .05)), .6); decay(mid, tau * 1.25, .002); mix(x, mid, .85, t0 + .002);
  return x;
}
function action(dst, g, r, k = 1) {
  const [a, b, f, lv] = g.mech; clack(dst, a * r.range(.95, 1.05), r, { f, amp: lv * .7 * k, t60: .05, body: 260 }); clack(dst, b * r.range(.97, 1.03), r, { f: f * 1.18, amp: lv * k, t60: .07, body: 320 });
  scrape(dst, a + .004, r, { dur: b - a, f0: f * .8, f1: f * 1.6, amp: lv * .16 * k }); ring(dst, b + .002, plate(r, { f0: f * .62, n: 9, t60: .16, damp: .6 }), lv * .05 * k, r);
}
export function shot(g, r) {
  const x = muzzle(g, r, g.len); gain(x, 1 / 2.1); drive(x, g.drive, .08); action(x, g, r); shelf(x, 6500, 1.5); dcBlock(x, 28);
  // near-field scatter from the shooter, ground and weapon keeps the two ears different without losing the mono punch
  const L = x.slice(), R = x.slice(); for (let i = 0; i < 12; i++) { const d = r.range(.004, .034), s = svf(x.slice(0, Math.ceil(.11 * SR)), 'lp', r.range(1800, 7000), .6); mix(i & 1 ? L : R, s, .22 * Math.exp(-d / .02) * (r() < .4 ? -1 : 1), d); }
  drive(L, 1.25); drive(R, 1.25); return fade(normalize([L, R]), 0, g.len * .35);
}

export const TSR = 32000;      // tails carry nothing above 12 kHz
const YARD = (r) => impulse(r, { sr: TSR, dur: 2.7, onset: .018, build: .05, late: .3, smear: .006, flutter: .7, dull: .8,
  taps: [[7, .9, -.5], [14, .7, .6], [25, .62, .3], [41, .34, -.7], [58, .36, .8], [83, .24, -.3], [97, .19, .5], [131, .2, -.8], [176, .13, .4], [238, .1, -.2], [330, .06, .6]],
  bands: [[180, 1.7, .3], [700, 2, 1], [2200, 1.5, 1.1], [6000, .85, .7], [16000, .34, .3]] });
const HALL = (r) => impulse(r, { sr: TSR, dur: 1.7, onset: .006, build: .012, late: 1, smear: .002, dull: .5, taps: [[4, .8, -.4], [6.5, .7, .5], [9, .6, .2], [14, .5, -.6], [19, .4, .7], [26, .3, -.2]], bands: [[180, 1.1, .4], [700, 1.4, 1], [2200, 1.15, 1], [6000, .75, .75], [16000, .4, .45]] });
// Tails are the weapon's own blast played into a modelled yard or shed, so tail and shot always belong together.
export function tail(g, r, env) {
  const m = muzzle(g, r, .16); drive(gain(m, .5), g.drive * .8); fade([m], 0, .06); const inn = env === 'in', n = inn ? 1.7 : 2.7, k = Math.floor(r() * 3), o = place(`${env}${k}`, inn ? HALL : YARD, decimate(m, 1.5), Math.ceil(n * TSR));
  for (const c of o) { dcBlock(c, 38, TSR); svf(c, 'lp', inn ? (s) => 1500 + 11000 * Math.exp(-s / .4) : (s) => 900 + 9000 * Math.exp(-s / .38), .6, TSR); shelf(c, 200, -6, false, TSR); }
  return fade(normalize(o, .9), .001, n * .3, TSR);
}
// Heard from 60 m and beyond: softened front, arrival smeared by ground and turbulence, mostly environment.
export function far(g, r) {
  const m = decimate(muzzle(g, r, .3), 1.5), n = 2.4, o = place(`out${Math.floor(r() * 3)}`, YARD, m.slice(0, Math.ceil(.08 * TSR)), Math.ceil(n * TSR)), d = r.range(.006, .012);
  for (const c of o) { mix(c, m, 1.1); mix(c, m, .45, d, TSR); svf(c, 'lp', (s) => 700 + 3000 * Math.exp(-s / .12), .65, TSR); svf(c, 'lp', 5200, .6, TSR); dcBlock(c, 45, TSR); shelf(c, 170, -4, false, TSR); } return fade(normalize(o, .9), .0015, .8, TSR);
}
export function mechOnly(g, r) { const x = buf(.24); action(x, g, r, 2); return fade(normalize([x], .8), 0, .08); }

// ---- handling ------------------------------------------------------------------------------
const small = (g) => g === GUNS.pistol;
export const FOLEY = {
  magRelease: (g, r) => { const x = buf(.12); clack(x, .004, r, { f: 3100, t60: .03, amp: .6, body: 0, n: 8 }); clack(x, .021, r, { f: 2300, t60: .045, amp: .9, body: 300 }); return [x]; },
  magOut: (g, r) => { const x = buf(.42), k = small(g) ? .7 : 1; scrape(x, .01, r, { dur: .15 * k, f0: 1500, f1: 3200, amp: .75, rough: 90 }); clack(x, .13 * k, r, { f: 900, t60: .07, amp: .4, body: 210 }); ring(x, .13 * k, plate(r, { f0: 560, n: 8, t60: .12 }), .06, r); grains(x, .06, r, { n: 9, dur: .2, f: [1800, 6000], tau: [.002, .008], amp: .14, tone: .5 }); cloth(x, .1, r, { dur: .3, amp: .22 }); return [x]; },
  pouch: (g, r) => { const x = buf(.55); cloth(x, 0, r, { dur: .5, amp: .8, f: 900 }); burst(x, .14, r, { dur: .06, tau: .01, type: 'bp', f: 2600, q: .8, amp: .22 }); grains(x, .1, r, { n: 14, dur: .28, f: [900, 3200], tau: [.003, .012], amp: .2, tone: .4, power: 1 }); thump(x, .22, r, { f0: 180, f1: 110, tau: .02, amp: .2 }); return [x]; },
  magIn: (g, r) => { const x = buf(.4), k = small(g) ? .65 : 1; clack(x, .012, r, { f: 1300, t60: .05, amp: .32, body: 200 }); scrape(x, .02, r, { dur: .085 * k, f0: 2600, f1: 1300, amp: .7, rough: 110 }); const t = .1 * k; clack(x, t, r, { f: 1050, t60: .085, amp: 1, body: 165, bright: 7000 }); clack(x, t + .009, r, { f: 2500, t60: .05, amp: .5, body: 0 }); thump(x, t, r, { f0: 210, f1: 92, tau: .028, amp: .65 }); return [x]; },
  tap: (g, r) => { const x = buf(.2); burst(x, .003, r, { dur: .05, tau: .009, f: 1500, amp: .6 }); clack(x, .003, r, { f: 950, t60: .05, amp: .5, body: 150 }); return [x]; },
  boltBack: (g, r) => { const x = buf(.32); scrape(x, 0, r, { dur: .1, f0: 1300, f1: 3000, amp: .75, rough: 160 }); grains(x, .005, r, { n: 22, dur: .1, f: [2500, 6500], tau: [.002, .006], amp: .12, tone: .8, power: 1 }); clack(x, .1, r, { f: g.mech[2] * .8, t60: .07, amp: .85, body: 240 }); return [x]; },
  boltHome: (g, r) => { const x = buf(.36); scrape(x, 0, r, { dur: .035, f0: 3200, f1: 1600, amp: .6 }); clack(x, .032, r, { f: g.mech[2] * .7, t60: .12, amp: 1.1, body: 190 }); clack(x, .041, r, { f: g.mech[2] * 1.6, t60: .06, amp: .5, body: 0 }); ring(x, .034, plate(r, { f0: g.mech[2] * .42, n: 10, t60: .22 }), .07, r); thump(x, .032, r, { f0: 240, f1: 100, tau: .022, amp: .55 }); return [x]; },
  grip: (g, r) => { const x = buf(.4); cloth(x, 0, r, { dur: .3, amp: .55 }); burst(x, .11, r, { dur: .05, tau: .01, f: 1100, amp: .4 }); grains(x, .1, r, { n: 9, dur: .12, f: [1500, 5000], tau: [.002, .008], amp: .18, tone: .6 }); return [x]; },
  magDrop: (g, r) => { const x = buf(.6); let t = .003, a = 1; for (let k = 0; k < 4; k++) { clack(x, t, r, { f: r.range(620, 980), t60: .07, amp: a, body: 190, bright: 4200 }); grains(x, t, r, { n: 8, dur: .05, f: [1400, 5200], tau: [.001, .005], amp: a * .2, tone: .5 }); t += r.range(.05, .13) * (1 - k * .2); a *= r.range(.3, .55); } return [x]; },
  selector: (g, r) => { const x = buf(.1); clack(x, .002, r, { f: 2900, t60: .025, amp: .5, body: 0, n: 7 }); clack(x, .016, r, { f: 2200, t60: .03, amp: 1, body: 380, n: 8 }); return [x]; },
  shellIn: (g, r) => { const x = buf(.28); scrape(x, 0, r, { dur: .07, f0: 1200, f1: 2200, amp: .5 }); clack(x, .07, r, { f: 1500, t60: .05, amp: .7, body: 210 }); clack(x, .1, r, { f: 2600, t60: .04, amp: .4, body: 0 }); return [x]; },
  dry: (g, r) => { const x = buf(.16); clack(x, .002, r, { f: 2500, t60: .035, amp: .55, body: 0 }); clack(x, .011, r, { f: 1700, t60: .05, amp: 1, body: 330 }); return [x]; },
  equip: (g, r) => { const x = buf(.62), k = small(g) ? .8 : 1; cloth(x, 0, r, { dur: .42, amp: .75, f: 800 }); grains(x, .06, r, { n: 18, dur: .3, f: [1100, 4800], tau: [.003, .012], amp: .2, tone: .7, power: 1 }); burst(x, .24 * k, r, { dur: .07, tau: .012, f: 1300, amp: .55 }); clack(x, .245 * k, r, { f: 1400, t60: .07, amp: .5, body: 200 }); clack(x, .36 * k, r, { f: 2400, t60: .05, amp: .38, body: 0 }); return [x]; },
  adsIn: (g, r) => { const x = buf(.3); cloth(x, 0, r, { dur: .22, amp: .7, f: 1300 }); burst(x, .13, r, { dur: .04, tau: .008, f: 1400, amp: .28 }); grains(x, .1, r, { n: 7, dur: .1, f: [2000, 6000], tau: [.001, .005], amp: .16, tone: .7 }); return [x]; },
  adsOut: (g, r) => { const x = buf(.26); cloth(x, 0, r, { dur: .22, amp: .6, f: 900 }); grains(x, .03, r, { n: 5, dur: .1, f: [1800, 4500], tau: [.002, .006], amp: .12, tone: .7 }); return [x]; },
};
export function foley(kind, g, r) { const o = FOLEY[kind](g, r); for (const c of o) dcBlock(c, 60); return fade(normalize(o, .9), .0005, .03); }

// When each reload sound happens: [sound, fraction of the reload, seconds added]. Fractions follow the viewmodel's keys; the negative
// offsets put the loud moment inside a sound (magazine seating, bolt hitting its stop) on the key instead of the sound's start.
const SEAT = -.1, PSEAT = -.065, BACK = -.1, HOME = -.032;
export function reloadPlan(gun, empty) {
  if (gun === 'shotgun') return [['grip', .02, 0], ['shellIn', .16, 0], ['shellIn', .32, 0], ['shellIn', .48, 0], ['shellIn', .64, 0], ...(empty ? [['boltBack', .78, 0], ['boltHome', .87, 0]] : [['grip', .82, 0]])];
  if (gun === 'pistol') return empty ? [['magRelease', .11, -.02], ['magOut', .11, 0], ['magDrop', .11, .56], ['pouch', .27, 0], ['magIn', .56, PSEAT], ['boltBack', .74, BACK], ['boltHome', .86, HOME], ['grip', .9, 0]] : [['magRelease', .14, -.02], ['magOut', .14, 0], ['magDrop', .14, .56], ['pouch', .32, 0], ['magIn', .7, PSEAT], ['grip', .86, 0]];
  return empty ? [['grip', 0, 0], ['magRelease', .1, -.02], ['magOut', .1, 0], ['magDrop', .1, .58], ['pouch', .27, 0], ['magIn', .545, SEAT], ['boltBack', .765, BACK], ['boltHome', .812, HOME], ['grip', .9, 0]] : [['grip', .02, 0], ['magRelease', .225, -.02], ['magOut', .225, 0], ['pouch', .4, 0], ['magIn', .735, SEAT], ['grip', .88, 0]];
}
