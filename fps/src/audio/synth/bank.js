// Every sound in the game by name: how many takes, at what rate, at which mix level, and the pure function that renders a take.
import { SR, hash, makeRand, resample, svf } from './dsp.js';
import * as G from './guns.js';
import * as W from './world.js';
import * as M from './music.js';
import { ROAD, AR as RR } from './road.js';
import { ARSENAL, AR } from './arsenal.js';
export const BANK = {};
const def = (name, n, gainDb, f, o = {}) => { BANK[name] = { n, gain: Math.pow(10, gainDb / 20), sr: SR, f, ...o }; };

for (const [id, g] of Object.entries(G.GUNS)) {
  def(`gun.${id}.shot`, 5, -4, (r) => G.shot(g, r)); def(`gun.${id}.out`, 3, -11 + 3 * Math.log2(g.tail), (r) => G.tail(g, r, 'out'), { sr: G.TSR }); def(`gun.${id}.in`, 3, -8 + 3 * Math.log2(g.tail), (r) => G.tail(g, r, 'in'), { sr: G.TSR });
  def(`gun.${id}.far`, 4, -3, (r) => G.far(g, r), { sr: G.TSR }); def(`gun.${id}.mech`, 3, -17, (r) => G.mechOnly(g, r));
  for (const k of Object.keys(G.FOLEY)) def(`foley.${id}.${k}`, k === 'adsIn' || k === 'adsOut' || k === 'dry' ? 3 : 2, { dry: -12, adsIn: -25, adsOut: -26, pouch: -20, grip: -21, equip: -14, tap: -17, magRelease: -15, magOut: -16, magIn: -12.5, boltBack: -14, boltHome: -12, magDrop: -21, selector: -20, shellIn: -14 }[k], (r) => G.foley(k, g, r));
}
export const SURFACES = ['concrete', 'metal', 'wood', 'dirt', 'water', 'glass'];
for (const s of SURFACES) for (const [g, lv] of [['walk', -13.5], ['sprint', -10], ['crouch', -21]]) def(`step.${s}.${g}`, 6, lv, (r) => W.footstep(s, g, r));
for (const [k, n, lv] of [['jump', 3, -17], ['land', 3, -12], ['slide', 2, -14], ['mantle', 2, -16], ['crawl', 4, -20], ['stance', 3, -23], ['blow', 3, -7], ['hurt', 5, -9], ['death', 2, -8], ['enemyPain', 6, -15], ['enemyDeath', 5, -12], ['breathIn', 3, -23], ['breathOut', 3, -22], ['heart', 2, -10], ['ringing', 1, -24]]) def(`body.${k}`, n, lv, W.BODY[k], k === 'ringing' ? { sr: W.HSR } : {});
for (const [k, lv] of Object.entries({ concrete: -8, metal: -8, wood: -9, dirt: -11, water: -10, glass: -8, flesh: -9 })) def(`impact.${k}`, 6, lv, W.IMPACT[k]);
def('bullet.ricochet', 6, -12, W.ricochet); def('bullet.snap', 6, -4, W.snap); def('bullet.whiz', 5, -9, W.whiz);
for (const s of SURFACES) def(`shell.${s}`, 5, -25, (r) => W.shell(s, r));
def('shell.shotgun', 4, -23, (r) => W.shell('wood', r, 2.4));
def('grenade.pin', 2, -14, W.GRENADE.pin); def('grenade.throw', 3, -16, W.GRENADE.throw); def('grenade.bounce', 4, -10, W.GRENADE.bounce); def('grenade.bounce.metal', 4, -9, (r) => W.GRENADE.bounce(r, 'metal'));
def('explosion.near', 3, 7, (r) => W.explosion(r)); def('explosion.far', 3, -1, (r) => W.explosion(r, 'far'));
for (const [k, lv] of Object.entries({ hit: -13, head: -10, kill: -10, hover: -27, click: -18, back: -19, deny: -18, pickup: -15 })) def(`ui.${k}`, k === 'hit' ? 4 : k === 'head' || k === 'kill' ? 3 : 2, lv, W.UI[k]);
def('amb.wind', 1, -19, W.AMB.wind, { sr: W.AR, loop: true }); def('amb.water', 1, -14, W.AMB.water, { sr: W.AR, loop: true }); def('amb.hum', 1, -22, W.AMB.hum, { sr: W.AR, loop: true });
def('amb.fire', 1, -10, W.AMB.fire, { sr: W.AR, loop: true }); def('amb.steam', 1, -21, W.AMB.steam, { sr: W.AR, loop: true });
for (const [k, n, lv] of [['zap', 6, -11], ['horn', 2, -20], ['gull', 5, -22], ['creak', 4, -17], ['clang', 4, -20], ['drip', 5, -26]]) def(`amb.${k}`, n, lv, W.AMB[k], k === 'drip' || k === 'zap' ? {} : { sr: W.HSR });
for (const [k, lv] of [['van', -15], ['tyre', -21], ['wind', -20], ['car', -9], ['moto', -10]]) def(`chase.${k}`, 1, lv, ROAD[k], { sr: RR, loop: true });
for (const [k, n, lv] of [['crash', 4, -4], ['skid', 3, -11], ['pop', 2, -5]]) def(`chase.${k}`, n, lv, ROAD[k]);
def('rocket.launch', 2, 3, ARSENAL.launch); def('rocket.motor', 1, -3, ARSENAL.motor, { sr: AR, loop: true });
for (const [k, n, lv] of [['stick', 2, -9], ['beep', 1, -13], ['click', 2, -8]]) def(`c4.${k}`, n, lv, ARSENAL[k]);
def('glass.crack', 3, -9, ARSENAL.crack); def('glass.burst', 2, -4, ARSENAL.burst); def('engine.fail', 2, -5, ARSENAL.fail, { sr: AR }); def('explosion.deep', 2, 5, ARSENAL.deep, { sr: AR }); def('explosion.debris', 2, -7, ARSENAL.debris, { sr: AR });
for (const k of Object.keys(W.ROOMS)) def(`room.${k}`, 1, 0, (r) => W.room(k, r));
for (const [k, lv] of Object.entries({ drone: -18, pulse: -17, perc: -14, drive: -14, brass: -15 })) def(`music.${k}`, 1, lv, M.STEMS[k], { sr: M.MSR, loop: true });
def('music.menu', 1, -12, M.menuTheme, { sr: M.MSR, loop: true });
for (const [k, lv] of Object.entries({ wave: -11, win: -10, lose: -11, death: -11 })) def(`sting.${k}`, 1, lv, M.STINGS[k], { sr: M.MSR });

for (const [k, lv] of Object.entries({ streak: -15, medal: -20, recon: -17, resupply: -13, crate: -7, jet: -5 })) def(`game.${k}`, 1, lv, W.GAME[k], k === 'jet' ? { sr: W.HSR } : {});

// Compact set for phones: fewer takes, one channel wherever the sound is placed in the world anyway, and no more bandwidth than the material has.
const LITE = [[/^(room|ui)\./, 1, 0, 9], [/^music\.menu/, 1, 22050, 1], [/^(music|sting)\./, 1, 24000, 1], [/^gun\..*\.far|^explosion\.far/, 1, 16000, 2], [/^gun\..*\.(out|in)/, 2, 24000, 2], [/^gun\..*\.shot/, 1, 0, 3], [/^explosion\.near/, 2, 32000, 2], [/^amb\.wind/, 2, 16000, 1], [/^(amb|chase)\./, 1, 24000, 2], [/^step\./, 1, 32000, 3], [/^(rocket|glass|c4)\./, 1, 32000, 2], [/^(body|impact|shell|bullet|foley)\./, 1, 32000, 3], [/./, 1, 0, 2]];
const lite = (name) => LITE.find((q) => q[0].test(name));
export const takesOf = (name, small) => (small ? Math.min(BANK[name].n, lite(name)[3]) : BANK[name].n);
export function render(name, v = 0, small = false) {
  const d = BANK[name], o = { name, v, sr: d.sr, ch: d.f(makeRand(hash(name) + v * 7919)) }; if (!small) return o; const [, chs, sr] = lite(name);
  if (chs === 1 && o.ch.length > 1 && !/^room/.test(name)) { const [a, b] = o.ch, n = a.length; for (let i = 0; i < n; i++) a[i] = (a[i] + b[i]) * .6; o.ch = [a]; }
  if (sr && sr < o.sr) { const q = o.sr / sr; o.ch = o.ch.map((x) => { svf(x, 'lp', sr * .43, .6, o.sr); if (d.loop) svf(x, 'lp', sr * .43, .6, o.sr); return resample(x, q); }); o.sr = sr; } return o;
}

// Load order: what the first seconds of play need comes first, takes interleaved so every sound exists before any has all its variations.
const takes = (names, from = 0, to = 99) => { const o = []; for (let v = from; v < to; v++) { let any = false; for (const n of names) if (v < BANK[n].n) { o.push([n, v]); any = true; } if (!any) break; } return o; };
const PRE = /^(ui|room|step\.concrete|impact\.(concrete|metal|flesh|glass)|bullet|body|explosion|glass|c4|rocket|engine|chase|music\.menu|amb\.wind|game\.medal|grenade)\b/;
const all = (re) => Object.keys(BANK).filter((k) => re.test(k));
export const gunNames = (id) => [...all(new RegExp(`^(gun|foley)\\.${id}\\.`))].filter((n) => !/shellIn/.test(n) || id === 'shotgun');
export function loadPlan(guns = ['rifle', 'pistol'], later = ['smg', 'sniper'], hostile = 'hostile', small = false) {
  if (small) { const now = [...guns.flatMap(gunNames), ...all(new RegExp(`^gun\\.${hostile}\\.(shot|far)`)), ...all(PRE)], late = all(/^(music\.(?!menu)|sting|step\.(metal|wood)|shell\.concrete|foley\.hostile\.(magOut|magIn|boltHome))/); return [...takes(now, 0, 1), ...takes(now, 1), ...takes(late)].filter(([n, v], i, a) => v < takesOf(n, true) && a.findIndex((q) => q[0] === n && q[1] === v) === i); }
  const first = [...guns.flatMap(gunNames), ...all(new RegExp(`^gun\\.${hostile}\\.(shot|far)`)), ...all(/^(step\.concrete|impact|bullet|body|ui|room)\./)], rest = [...later.flatMap(gunNames), ...all(/^gun\.hostile\.(out|in)|^foley\.hostile\.(magOut|magIn|boltHome)|^gun\.shotgun\.(shot|out|in|far)|^(step|shell|grenade|explosion|game)/)].filter((n) => !first.includes(n));
  return [...takes(all(/^ui\.(hover|click|back)/)), ...takes(first, 0, 1), ...takes(all(/^(chase|rocket|c4|glass|engine|explosion\.(deep|debris))\./), 0, 1), ...takes(all(/^explosion\.(deep|debris)$/), 0, 1), ...takes(['music.menu']), ...takes(first, 1, 2), ...takes(all(/^(explosion|shell\.concrete|amb\.(wind|water|hum))/), 0, 1), ...takes(rest.filter((n) => /^(gun|foley)/.test(n)), 0, 2), ...takes(all(/^(music\.(?!menu)|sting)/)), ...takes(rest, 0, 2), ...takes(first, 2), ...takes(rest, 2), ...takes(all(/^(amb|chase)\./))]
    .filter((e, i, a) => a.findIndex((q) => q[0] === e[0] && q[1] === e[1]) === i);
}
