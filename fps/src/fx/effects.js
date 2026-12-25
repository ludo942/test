import * as THREE from 'three';
import { BOOK } from './atlas.js';
import { DROP, EMBER } from './streaks.js';

const DUST = { concrete: [.50, .475, .43], brick: [.40, .195, .150], dirt: [.30, .225, .155], wood: [.48, .37, .25], metal: [.30, .29, .28], glass: [.62, .66, .66], flesh: [.24, .19, .17], water: [.6, .65, .68] };
const CHIP = { concrete: [.40, .385, .355], brick: [.29, .098, .066], dirt: [.13, .095, .065], metal: [.20, .19, .18] };

export function createEffects(ctx, sys) {
  const { W, V, K, D, C, rng, lights, scale, shake } = sys, { physics } = ctx, R = rng.range, n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), o = new THREE.Vector3(), t = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), down = new THREE.Vector3(0, -1, 0);
  const cnt = (x) => Math.max(1, Math.round(x * scale)), smoke = () => BOOK.smoke + rng.int(0, BOOK.smokeV - 1) * BOOK.smokeN;
  const basis = (v) => { a.set(Math.abs(v.y) > .9 ? 1 : 0, Math.abs(v.y) > .9 ? 0 : 1, 0).cross(v).normalize(); b.crossVectors(v, a); };
  // Random direction in a cone of the given half angle about v (basis() must have been called for v).
  const cone = (v, ang, out = d) => { const h = rng() * 6.2832, r = Math.sqrt(rng()) * Math.sin(ang), z = Math.sqrt(1 - r * r); return out.copy(v).multiplyScalar(z).addScaledVector(a, Math.cos(h) * r).addScaledVector(b, Math.sin(h) * r); };
  const floorAt = (x, y, z, max = 12) => { o.set(x, y, z); const h = physics.raycast(o, down, max); return h ? h.point.y : y - max; };
  const sunAt = (x, y, z) => { o.set(x, y, z); return physics.raycast(o, ctx.lighting.sunDirection, 90) ? .06 : 1; };

  // axis: unit vector of the bore. s: scale. target pool is either the view-model layer or the world.
  function flash(P, x, y, z, ax, ay, az, s, em, seed = rng()) {
    const life = R(.036, .05), roll = seed * 6.283, hot = () => BOOK.jet + rng.int(0, BOOK.jetV - 1) * BOOK.jetN;
    // Burning gas leaves as one forward plume and three to five short petals from the ports of the muzzle device; all of them root at the bore.
    const tongue = (dx, dy, dz, l, w, f, e) => P.emit({ x: x + dx * .004, y: y + dy * .004, z: z + dz * .004, ax: dx, ay: dy, az: dz, len: l * s, len1: l * 1.12 * s, size0: w * s, size1: w * 1.15 * s, life, fall: .3, tin: 0, alpha: 0, layer: hot(), frames: BOOK.jetN, f0: f, f1: f + .8, em: e * em, emFall: 12, heat: 1.25, flip: rng() < .5 ? 1 : 0, soft: .05 });
    tongue(ax, ay, az, R(.17, .22), R(.070, .095), R(2.4, 3.6), 2.3); tongue(ax, ay, az, R(.10, .13), R(.075, .10), R(1.2, 2), 2.4);
    n.set(ax, ay, az); basis(n); const k = 3 + rng.int(0, 2);
    for (let i = 0; i < k; i++) { const h = roll + (i + R(-.28, .28)) / k * 6.283, c = Math.cos(h), q = Math.sin(h); d.copy(a).multiplyScalar(c).addScaledVector(b, q).addScaledVector(n, R(.25, .8)).normalize(); tongue(d.x, d.y, d.z, R(.085, .15), R(.030, .048), R(1.8, 3.2), R(1.8, 2.3)); }
    P.emit({ x: x + ax * .012 * s, y: y + ay * .012 * s, z: z + az * .012 * s, size0: .024 * s, size1: .030 * s, life: life * .8, fall: .2, tin: 0, alpha: 0, layer: BOOK.glow, frames: 1, dens: 2.05, em: 1.25 * em, heat: 2.6, soft: .05 });
    P.emit({ x, y, z, size0: .13 * s, size1: .15 * s, life, fall: .5, tin: 0, alpha: 0, layer: BOOK.glow, frames: 1, dens: 1.7, em: .30 * em, heat: 1.2, soft: .2 });
  }
  // Propellant gas: bright for an instant, then grey and drifting.
  // Streaked wisps rather than puffs: the gas is thin enough to read the wall behind it.
  const wisp = (x, y, z, dx, dy, dz, l, w, al, life, sun, o) => W.emit({ x, y, z, ax: dx, ay: dy, az: dz, len: l * .55, len1: l, size0: w * .5, size1: w, grow: 2.6, life, alpha: al, tin: .06, fall: 1.5, layer: BOOK.jet + rng.int(0, BOOK.jetV - 1) * BOOK.jetN, frames: BOOK.jetN, f0: R(4, 7), f1: 15, vx: dx * .5, vy: dy * .5 + .10, vz: dz * .5, drag: 2, wind: .5, turb: .4, flip: rng() < .5 ? 1 : 0, r: .60, g: .59, b: .57, sun, soft: .08, dens: .8, near: .28, ...o });
  function gas(x, y, z, ax, ay, az, s, sun, k = 1) {
    if (k < .05) return; n.set(ax, ay, az); basis(n);
    for (let i = 0; i < 2; i++) { cone(n, .5); wisp(x, y, z, d.x, d.y, d.z, R(.16, .30) * s, R(.10, .17) * s, .30 * k, R(.35, .7), sun); }
    cone(n, .3); wisp(x + ax * .1, y + ay * .1, z + az * .1, d.x, d.y + .25, d.z, R(.2, .34) * s, R(.12, .2) * s, .14 * k, R(.6, 1), sun, { f0: 8 });
  }
  function muzzleSparks(x, y, z, ax, ay, az, k, s = 1) { n.set(ax, ay, az); basis(n); for (let i = 0; i < k; i++) { cone(n, .55); const v = R(4, 22) * s; K.spark(x, y, z, d.x * v, d.y * v, d.z * v, { life: R(.05, .2), width: .0011 * s, gain: R(.4, 1), drag: 7, floor: -1e3, shutter: 1 / 130 }, rng()); } }

  let load = 0, loadT = 0;
  function impact(p, nn, dir, surface, body = null, opts = {}) {
    const N = n.copy(nn).normalize(), nx = N.x, ny = N.y, nz = N.z, x = p.x + nx * .012, y = p.y + ny * .012, z = p.z + nz * .012, cam = ctx.camera.position, far = Math.hypot(x - cam.x, y - cam.y, z - cam.z), q = far > 45 ? .3 : far > 22 ? .6 : 1, c = DUST[surface] || DUST.concrete;
    // Dust shrinks when the wall is in the player's face, and a burst into the same spot only tops up what already hangs there.
    const now = sys.time; load = load * Math.exp(-(now - loadT) / .45); loadT = now; const near = THREE.MathUtils.clamp(far / 4.5, .3, 1), thin = 1 / (1 + load * (far < 8 ? 1.1 : .35)), cx = (cam.x - x) / (far || 1), cy = (cam.y - y) / (far || 1), cz = (cam.z - z) / (far || 1); load += 1;
    const refl = t.copy(dir).addScaledVector(N, -2 * dir.dot(N)).lerp(N, .45).normalize(); const rx = refl.x, ry = refl.y, rz = refl.z, sun = sunAt(x + nx * .1, y + ny * .1, z + nz * .1), floor = floorAt(x + nx * .06, y + ny * .06, z + nz * .06); N.set(nx, ny, nz); basis(N);
    const puff = (num, sp, s0, s1, al, life, col = c, dens = 1, buoy = -.25) => { num = Math.max(1, Math.round(num * (.35 + .65 * thin))); for (let i = 0; i < num; i++) { cone(N, .75); const v = sp * near * R(.35, 1.1), dx = d.x * .65 + rx * .35, dy = d.y * .65 + ry * .35, dz = d.z * .65 + rz * .35, k = R(.75, 1.2); W.emit({ x: x + dx * .02, y: y + dy * .02, z: z + dz * .02, vx: dx * v, vy: dy * v, vz: dz * v, drag: R(5, 8), size0: s0 * near, size1: s1 * near * R(.7, 1.25), grow: 3.2, life: life * (.45 + .55 * near * thin) * R(.7, 1.25), alpha: al * (.35 + .65 * thin) * R(.7, 1), tin: .012, fall: 1.7, layer: smoke(), f0: R(0, 4), roll: R(0, 6.28), spin: R(-1.6, 1.6), r: col[0] * k, g: col[1] * k, b: col[2] * k, sun, soft: .16 * near, dens, buoy, turb: .7, wind: .5, floor: floor + .02, near: .22 }); } };
    // Ejecta cone standing off the surface along a direction between the normal and the ricochet. Cards seen end-on would collapse to a star, so those give way to the puffs.
    const plume = (num, len, wide, al, life, col = c, o) => { for (let i = 0; i < num; i++) { cone(N, i ? .45 : .12); d.multiplyScalar(.74).addScaledVector(refl, .26).normalize(); const end = Math.abs(d.x * cx + d.y * cy + d.z * cz), side = 1 - THREE.MathUtils.smoothstep(end, .72, .97); if (side < .08) continue; const l = len * near * (i ? R(.5, .85) : 1), k = R(.85, 1.12); W.emit({ x: x - nx * .01, y: y - ny * .01, z: z - nz * .01, ax: d.x, ay: d.y, az: d.z, len: l * .56, len1: l * .64, size0: l * wide * .54, size1: l * wide * .62, near: .4, life: life * (.5 + .5 * thin) * (i ? R(.7, 1.1) : 1.1), alpha: side * al * (.4 + .6 * thin) * (i ? R(.45, .75) : 1), hold: .12, tin: 0, fall: 1.3, layer: BOOK.spray + (rng() < .5 ? 0 : BOOK.sprayN), frames: BOOK.sprayN, fp: .8, r: col[0] * k, g: col[1] * k, b: col[2] * k, sun, soft: .05, dens: 1.15, flip: rng() < .5 ? 1 : 0, buoy: -.2, ...o }); } };
    const grit = (num, s1, life, col, al = 1) => { for (let i = 0; i < num; i++) W.emit({ x: x + nx * .03, y: y + ny * .03, z: z + nz * .03, vx: nx * 1.3 + rx * .6, vy: ny * 1.3 + ry * .6 + .4, vz: nz * 1.3 + rz * .6, buoy: -5, drag: 2.5, near: .3, size0: .03 * near, size1: s1 * near * R(.8, 1.2), grow: 3, life: life * R(.8, 1.2), alpha: al, tin: 0, fall: .8, layer: BOOK.chips, frames: 1, roll: R(0, 6.28), flip: rng() < .5 ? 1 : 0, r: col[0], g: col[1], b: col[2], sun, soft: .03 }); };
    const specks = (num, col, v0, v1, w, mode = DROP, grav = 9.8) => { for (let i = 0; i < num; i++) { cone(N, 1.15); d.multiplyScalar(.7).addScaledVector(refl, .3).normalize(); const v = R(v0, v1), k = R(.6, 1.2); K.spark(x, y, z, d.x * v, d.y * v, d.z * v, { life: R(.35, .9), width: w * (.35 + 1.5 * Math.pow(rng(), 3)), drag: 1.4, grav, rest: .25, floor, shutter: R(1 / 700, 1 / 180), mode, r: col[0] * k, g: col[1] * k, b: col[2] * k }, rng()); } };
    const chips = (type, num, col, size, v0, v1, shape, life = 5) => { for (let i = 0; i < num; i++) { cone(N, 1.1); d.multiplyScalar(.65).addScaledVector(refl, .35).normalize(); const v = R(v0, v1), k = R(.7, 1.25), s = size * R(.45, 1.6); D.emit(type, x + d.x * .02, y + d.y * .02, z + d.z * .02, d.x * v, d.y * v + .6, d.z * v, { size: s, sx: shape[0] * R(.7, 1.3), sy: shape[1] * R(.7, 1.3), sz: shape[2] * R(.7, 1.3), r: col[0] * k, g: col[1] * k, b: col[2] * k, floor, life: life * R(.7, 1.3), bounce: .3, spin: 60 }); } };
    const mark = (kind, size) => { if (opts.decal !== false) C.add(p, nn, kind, size * R(.85, 1.2), { roll: kind === 'wood' ? 0 : R(0, 6.28), variant: rng.int(0, 5), body, depth: .16, tint: R(.9, 1.08), up: kind === 'wood' ? up : null }); };
    N.set(nx, ny, nz);
    switch (surface) {
      case 'metal': {
        const S = cnt(26 * q); for (let i = 0; i < S; i++) { cone(N, 1.25); d.multiplyScalar(.45).addScaledVector(refl, .55).normalize(); const v = R(2.5, 17) * (rng() < .2 ? 1.5 : 1); K.spark(x, y, z, d.x * v, d.y * v, d.z * v, { life: R(.12, .75), width: R(.0016, .0038), gain: R(.6, 1.6), drag: R(1.5, 4), rest: .5, floor, shutter: 1 / 60 }, rng()); }
        W.emit({ x, y, z, size0: .11, size1: .14, life: .06, tin: 0, fall: .5, alpha: 0, layer: BOOK.star + rng.int(0, BOOK.starN - 1), frames: 1, roll: R(0, 6.28), em: 1.0, heat: 3, soft: .03 }); W.emit({ x: x + nx * .05, y: y + ny * .05, z: z + nz * .05, size0: .36, size1: .40, life: .07, tin: 0, fall: .8, alpha: 0, layer: BOOK.glow, frames: 1, dens: 2.05, em: .22, heat: 1.4, soft: .25 });
        plume(1, .30, .8, .5, .4, [.42, .40, .38]); puff(2, 2, .03, .20, .25, .6, [.42, .40, .38]); chips('chunk', cnt(3 * q), CHIP.metal, .0035, 2, 6, [1, .35, 1], 2); mark('metal', .085); break; }
      case 'wood': plume(cnt(2 * q), .42, .7, .8, .6); puff(cnt(3 * q), 1.8, .04, .24, .3, 1); chips('splinter', cnt(9 * q), [.60, .45, .28], .015, 1.6, 6, [.28, 1.5, .35], 6); specks(cnt(12 * q), [.60, .46, .30], 1.5, 6, .0016); mark('wood', .13); break;
      case 'dirt': { const cc = c; plume(cnt(3 * q), 1.1, .62, 1, .8, [.15, .11, .075], { dens: 1.6 }); puff(cnt(4 * q), 2.2, .08, .42, .4, 1.5, cc); grit(3, .42, .45, CHIP.dirt); chips('chunk', cnt(9 * q), CHIP.dirt, .008, 1.5, 5.5, [1, .8, 1], 4); specks(cnt(26 * q), [.16, .12, .08], 2, 7.5, .003); mark('dirt', .26); break; }
      case 'water': { for (let i = 0; i < 3; i++) { cone(N, .22); const l = R(.4, .85); W.emit({ x, y: y - .02, z, ax: d.x, ay: d.y, az: d.z, len: l * .3, len1: l, size0: .08, size1: R(.15, .26), grow: 2.6, life: R(.4, .6), alpha: .85, tin: 0, fall: 1.1, layer: BOOK.splash, frames: 1, water: .75, r: .10, g: .12, b: .12, sun, soft: .05, flip: i & 1 }); }
        W.emit({ x, y: y + .18, z, vy: 1.5, buoy: -6, size0: .08, size1: .38, grow: 2.5, life: .55, alpha: .8, tin: 0, fall: 1, layer: BOOK.drops, frames: 1, roll: R(0, 6.28), water: .8, r: .1, g: .12, b: .12, sun, soft: .05 });
        puff(2, 1, .05, .32, .13, .7, [.8, .85, .88]); specks(cnt(26 * q), [.75, .82, .85], 1.6, 5.5, .0024); break; }
      case 'glass': plume(cnt(2 * q), .40, .8, .5, .45); puff(cnt(2 * q), 1.8, .03, .2, .25, .6); chips('glass', cnt(12 * q), [.8, .95, .9], .009, 1, 5, [1, 1.2, 1], 6); specks(cnt(22 * q), [.9, 1, 1], 1.5, 7, .0013); mark('glass', .30); break;
      case 'flesh': plume(1, .30, .7, .42, .38, [.30, .27, .235]); plume(1, .17, .7, .6, .28, [.085, .025, .02]); puff(1, .8, .04, .16, .16, .5, [.30, .27, .235], .7); specks(cnt(4 * q), [.055, .016, .013], 1, 3.4, .0017); specks(cnt(5 * q), [.35, .31, .26], 1, 3.5, .0013); break;
      default: { const cc = CHIP[surface] || CHIP.concrete; plume(cnt(3 * q), .66, .74, .95, .75); puff(cnt(6 * q), 1.7, .06, .32, .50, .9); grit(1, .22, .4, cc); chips('chunk', cnt(15 * q), cc, .0075, 1.5, 7.5, [1.5, .42, .85], 5); specks(cnt(40 * q), [cc[0] * 1.15, cc[1] * 1.15, cc[2] * 1.15], 2.5, 11, .0019);
        if (rng() < .35) for (let i = 0; i < 2; i++) { cone(N, 1); const v = R(3, 9); K.spark(x, y, z, d.x * v, d.y * v, d.z * v, { life: R(.08, .2), width: .0014, gain: .4, drag: 3, floor }, rng()); } mark(surface === 'brick' ? 'brick' : 'concrete', .25); }
    }
  }

  function explosion(p, radius = 6) {
    const s = THREE.MathUtils.clamp(radius / 6, .5, 2.2) * 1.55, x = p.x, z = p.z, gy = Math.max(floorAt(x, p.y + .4, z, 6), p.y - 6), high = p.y - gy > 1.5, y = Math.max(p.y, gy + .1), sun = sunAt(x, y + 2 * s, z); o.set(x, p.y + .4, z); const g = physics.raycast(o, down, 6), sf = g?.surface || 'concrete', dust = sf === 'dirt' ? DUST.dirt : sf === 'water' ? DUST.water : [.29, .265, .235];
    lights.flash(1, x, y + 1.1 * s, z, 1, .60, .28, 60 * s * s, 18 * s, .34);
    // The whole fireball is one simulated volume, from white-hot to soot; everything else only roots it in the ground.
    const hs = 3.35 * s; W.emit({ x, y: (high ? y - .5 * s : gy) - .10 * s, z, ax: 0, ay: 1, az: 0, len: hs, len1: hs, size0: hs, size1: hs, life: 4, tin: 0, hold: .55, fall: 1.2, alpha: 1, layer: BOOK.blast, frames: BOOK.blastN, fp: .43, em: 2.45, pop: 0, near: 3, heat: 1, r: .042, g: .039, b: .037, sun, soft: .8 * s, dens: 1.1, flip: rng() < .5 ? 1 : 0, wind: .25, drag: 1 });
    const spray = (h, el, l, w, m, al, life, dens) => { const ca = Math.cos(el), dx = Math.cos(h) * ca, dy = Math.sin(el), dz = Math.sin(h) * ca; W.emit({ x: x + dx * .25 * s, y: gy + .04, z: z + dz * .25 * s, ax: dx, ay: dy, az: dz, len: l * .5, len1: l * .62, size0: w * .5, size1: w * .62, grow: 3, life, hold: .1, fall: 1.4, tin: .01, alpha: al, layer: BOOK.spray + (rng() < .5 ? 0 : BOOK.sprayN), frames: BOOK.sprayN, fp: .75, r: dust[0] * m, g: dust[1] * m, b: dust[2] * m, sun, soft: .35, dens, flip: rng() < .5 ? 1 : 0, buoy: -.5 }); };
    // Earth thrown up in dark fingers through and beside the fireball.
    for (let i = 0, k = cnt(7); i < k; i++) spray(rng() * 6.283, R(.55, 1.25), R(3.2, 5.2) * s, R(1.4, 2.6) * s, R(.16, .30), .95, R(.8, 1.2), 1.7);
    // Ground ring: radial jets hugging the surface, then the dust they leave rolling outward.
    if (!high) { for (let i = 0, k = cnt(18); i < k; i++) spray(i / k * 6.283 + R(-.15, .15), R(.03, .20), R(3.0, 4.8) * s, R(1.1, 1.9) * s, R(.75, 1.05), .8, R(1.1, 1.7), 1.2);
      for (let i = 0, k = cnt(34); i < k; i++) { const h = i / k * 6.283 + R(-.16, .16), v = R(5, 15) * s, m = R(.8, 1.08); W.emit({ x: x + Math.cos(h) * .7 * s, y: gy + R(.05, .22) * s, z: z + Math.sin(h) * .7 * s, vx: Math.cos(h) * v, vy: R(.1, .7), vz: Math.sin(h) * v, drag: 4.4, buoy: .05, wind: .6, size0: .30 * s, size1: R(.9, 1.6) * s, grow: 3, life: R(3, 6), alpha: .50, tin: .05, fall: 1.5, layer: smoke(), roll: R(0, 6.28), spin: R(-.4, .4), r: dust[0] * m, g: dust[1] * m, b: dust[2] * m, sun, soft: .7 * s, turb: .5, floor: gy + .1 }); } }
    // Column that carries on once the simulated volume thins out, leaning with the wind.
    for (let i = 0, k = cnt(24); i < k; i++) { const h = rng() * 6.283, tall = i / k, r = R(.1, .9) * s, m = R(.8, 1.35); W.emit({ delay: R(.5, 1.3), x: x + Math.cos(h) * r, y: y + (.5 + tall * 3.2) * s, z: z + Math.sin(h) * r, vx: Math.cos(h) * R(.1, .5), vy: R(.5, 1) * s, vz: Math.sin(h) * R(.1, .5), drag: .7, buoy: R(.1, .4), wind: .9, size0: R(.8, 1.2) * s, size1: R(1.5, 2.5) * s, grow: 1.6, life: R(5, 9), alpha: .85, tin: .9, fall: 1.4, layer: smoke(), roll: R(0, 6.28), spin: R(-.2, .2), r: .042 * m, g: .040 * m, b: .039 * m, sun, soft: 1.0 * s, turb: .7 }); }
    n.copy(up); basis(n);
    for (let i = 0, k = cnt(90); i < k; i++) { cone(n, 1.45); const v = R(5, 30) * s; K.spark(x, y + .25, z, d.x * v, d.y * v, d.z * v, { life: R(.25, 1.25), width: R(.004, .011), gain: R(.4, 1.1), drag: R(1.2, 3.2), rest: .4, floor: gy + .01, shutter: 1 / 48 }, rng()); }
    for (let i = 0, k = cnt(44); i < k; i++) { cone(n, 1.1); const v = R(1.5, 8) * s; K.spark(x, y + .6 * s, z, d.x * v, d.y * v, d.z * v, { life: R(1.0, 2.8), width: R(.004, .008), gain: R(.4, .9), drag: 1.9, grav: -.35, floor: gy, shutter: 1 / 40, mode: EMBER, delay: R(0, .12) }, rng()); }
    const cc = sf === 'dirt' ? CHIP.dirt : CHIP.concrete; for (let i = 0, k = cnt(46); i < k; i++) { cone(n, 1.2); const v = R(4, 17) * s, m = R(.35, 1), big = i < 9; D.emit('chunk', x + d.x * .2, gy + .12, z + d.z * .2, d.x * v, d.y * v, d.z * v, { size: (big ? R(.045, .11) : R(.010, .038)) * s, sx: R(.7, 1.3), sy: R(.5, 1), sz: R(.7, 1.3), r: cc[0] * m, g: cc[1] * m, b: cc[2] * m, floor: gy, trace: big, bounce: .3, life: R(5, 9), spin: 22, trail: big && i < 6 ? R(.5, .9) : 0 }); }
    for (let i = 0, k = cnt(80); i < k; i++) { cone(n, 1.35); const v = R(4, 20) * s, m = R(.4, 1); K.spark(x, gy + .15, z, d.x * v, d.y * v, d.z * v, { life: R(.6, 1.7), width: R(.005, .014), drag: 1, rest: .2, floor: gy, mode: DROP, shutter: 1 / 260, r: cc[0] * m, g: cc[1] * m, b: cc[2] * m }, rng()); }
    if (!high && g) { C.add(g.point, g.normal, 'scorch', 3.6 * s, { depth: .5, roll: R(0, 6.28), variant: rng.int(0, 1), life: 90, alpha: .92, body: g.body }); }
    shake.explosion(x, y, z, radius);
  }

  function footDust(p, surface, k = 1) {
    if (surface === 'metal' || surface === 'glass') return; if (surface === 'water') { for (let i = 0; i < 6 * k; i++) { n.copy(up); basis(n); cone(n, .9); const v = R(1, 2.6); K.spark(p.x, p.y + .02, p.z, d.x * v, d.y * v, d.z * v, { life: .45, width: .003, mode: DROP, r: .7, g: .78, b: .8, floor: p.y, rest: 0 }, rng()); } return; }
    const c = DUST[surface] || DUST.concrete, sun = sunAt(p.x, p.y + .3, p.z), m = Math.max(1, Math.round(3 * k)); for (let i = 0; i < m; i++) { const h = i / m * 6.283 + rng(), v = R(.4, 1.1) * Math.sqrt(k); W.emit({ x: p.x + Math.cos(h) * .08, y: p.y + .05, z: p.z + Math.sin(h) * .08, vx: Math.cos(h) * v, vy: R(.1, .35), vz: Math.sin(h) * v, drag: 3.5, size0: .05, size1: R(.2, .38) * Math.sqrt(k), grow: 2.4, life: R(.6, 1.2), alpha: .16 * Math.min(1.8, k), tin: .04, fall: 1.6, layer: smoke(), roll: R(0, 6.28), spin: R(-1, 1), r: c[0], g: c[1], b: c[2], sun, soft: .16, wind: .5, floor: p.y + .03 }); }
  }
  function brass(x, y, z, vx, vy, vz, len = 1, rad = 1) { D.emit('brass', x, y, z, vx + R(-.35, .35), vy + R(-.2, .45), vz + R(-.35, .35), { sx: rad, sy: len, sz: rad, size: 1, trace: true, bounce: .42, life: 10, spin: 70 }); }
  // Gas blown out of the ejection port with the case: two torn ribbons, mostly see-through.
  function port(x, y, z, vx, vy, vz, k = 1) { const l = Math.hypot(vx, vy, vz) || 1; for (let i = 0; i < 2; i++) { d.set(vx / l + R(-.35, .35), vy / l + R(.0, .6), vz / l + R(-.35, .35)).normalize(); wisp(x, y, z, d.x, d.y, d.z, R(.05, .085), R(.012, .022), .10 * k, R(.12, .22), .6, { soft: .03, dens: .6, r: .42, g: .42, b: .42 }); } }
  // Cases ring where they land, on whatever they land on.
  const land = { point: new THREE.Vector3(), surface: 'concrete', speed: 0 }; D.onBounce = (type, p, speed, surface) => { if (type !== 'brass' || speed < .7 || p.hits > 3) return; land.point.set(p.x, p.y, p.z); land.surface = surface; land.speed = speed; ctx.events.emit('shell:land', land); };
  D.onTrail = (p, dx, dy, dz) => { const l = Math.hypot(dx, dy, dz) || .01; W.emit({ x: p.x - dx * 2.6, y: p.y - dy * 2.6, z: p.z - dz * 2.6, ax: dx / l, ay: dy / l, az: dz / l, len: l * 1.7, len1: l * 1.8 + .06, f0: rng.int(3, 9), vy: .15, wind: .6, drag: 2, size0: p.radius * 1.2 + .02, size1: p.radius * R(2.6, 4) + .12, grow: 2, life: R(.8, 1.5), alpha: .5, tin: .01, fall: 1.4, layer: smoke(), r: .26, g: .235, b: .205, soft: .15 }); };
  return { flash, gas, muzzleSparks, impact, explosion, footDust, brass, port, smoke, sunAt, floorAt, cone, basis, tmp: { n, d } };
}
