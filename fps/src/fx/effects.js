import * as THREE from 'three';
import { BOOK } from './atlas.js';
import { SPARK, DROP, EMBER } from './streaks.js';
import { MARK } from './decals.js';

const DUST = { concrete: [.52, .49, .44], dirt: [.30, .225, .155], wood: [.48, .37, .25], metal: [.30, .29, .28], glass: [.62, .66, .66], flesh: [.24, .19, .17], water: [.6, .65, .68] };
const CHIP = { concrete: [.44, .42, .385], dirt: [.13, .095, .065], metal: [.20, .19, .18] };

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
    const life = R(.036, .05), roll = seed * 6.283, side = Math.abs(az) > .9 ? 0 : 1;
    P.emit({ x, y, z, size0: .10 * s, size1: .135 * s, grow: 1, life, fall: .35, tin: 0, alpha: 0, layer: BOOK.star + rng.int(0, BOOK.starN - 1), frames: 1, em: 1.15 * em, emFall: 20, heat: 2.5, roll, flip: rng() < .5 ? 1 : 0, soft: .05 });
    P.emit({ x: x + ax * .015 * s, y: y + ay * .015 * s, z: z + az * .015 * s, size0: .034 * s, size1: .040 * s, life: life * .8, fall: .2, tin: 0, alpha: 0, layer: BOOK.glow, frames: 1, em: 1.1 * em, heat: 4.2, soft: .05 });
    P.emit({ x, y, z, size0: .30 * s, size1: .34 * s, life, fall: .5, tin: 0, alpha: 0, layer: BOOK.glow, frames: 1, em: .26 * em, heat: 1.4, soft: .4 });
    P.emit({ x, y, z, ax, ay, az, len: .13 * s * R(.8, 1.2), len1: .17 * s, size0: .060 * s, size1: .075 * s, life, fall: .35, tin: 0, alpha: 0, layer: BOOK.jet + rng.int(0, BOOK.jetN - 1), frames: 1, em: 1.0 * em, emFall: 14, heat: 2.4, flip: 0, soft: .05 });
    n.set(ax, ay, az); basis(n); const k = 2 + (rng() < .45 ? 1 : 0);
    for (let i = 0; i < k; i++) { const h = roll + i / k * 6.283 + R(-.35, .35), c = Math.cos(h), q = Math.sin(h); d.copy(a).multiplyScalar(c).addScaledVector(b, q).addScaledVector(n, R(.15, .55)).normalize(); P.emit({ x, y, z, ax: d.x, ay: d.y, az: d.z, len: R(.045, .085) * s, len1: R(.06, .10) * s, size0: .026 * s, size1: .034 * s, life: life * R(.7, 1), fall: .4, tin: 0, alpha: 0, layer: BOOK.jet + rng.int(0, BOOK.jetN - 1), frames: 1, em: .9 * em, emFall: 16, heat: 2.1, soft: .05 }); }
    return side;
  }
  // Propellant gas: bright for an instant, then grey and drifting.
  function gas(x, y, z, ax, ay, az, s, sun, extra) {
    for (let i = 0; i < 3; i++) { const v = R(1.5, 5) * s; W.emit({ x, y, z, vx: ax * v + R(-.4, .4), vy: ay * v + R(-.1, .5), vz: az * v + R(-.4, .4), drag: 7, size0: .025 * s, size1: R(.13, .24) * s, grow: 3, life: R(.3, .65), alpha: .20, fall: 1.5, layer: smoke(), roll: R(0, 6.28), spin: R(-1, 1), r: .62, g: .60, b: .57, sun, soft: .1, turb: 1, wind: .4 }); }
    if (extra) W.emit({ x, y, z, vx: ax * .4, vy: .25, vz: az * .4, drag: 2.4, buoy: .55, size0: .012, size1: R(.09, .15), grow: 1.6, life: R(1, 1.7), alpha: .13, tin: .12, fall: 1.3, layer: smoke(), roll: R(0, 6.28), spin: R(-.5, .5), r: .68, g: .67, b: .65, sun, soft: .1, turb: 1.6, wind: .5 });
  }
  function muzzleSparks(x, y, z, ax, ay, az, k, s = 1) { n.set(ax, ay, az); basis(n); for (let i = 0; i < k; i++) { cone(n, .55); const v = R(4, 22) * s; K.spark(x, y, z, d.x * v, d.y * v, d.z * v, { life: R(.05, .2), width: .0011 * s, gain: R(.4, 1), drag: 7, floor: -1e3, shutter: 1 / 130 }, rng()); } }

  function impact(p, nn, dir, surface, body = null, opts = {}) {
    const N = n.copy(nn).normalize(), nx = N.x, ny = N.y, nz = N.z, x = p.x + nx * .012, y = p.y + ny * .012, z = p.z + nz * .012, cam = ctx.camera.position, far = Math.hypot(x - cam.x, y - cam.y, z - cam.z), q = far > 45 ? .3 : far > 22 ? .6 : 1, c = DUST[surface] || DUST.concrete;
    const refl = t.copy(dir).addScaledVector(N, -2 * dir.dot(N)).lerp(N, .45).normalize(); const rx = refl.x, ry = refl.y, rz = refl.z, sun = sunAt(x + nx * .1, y + ny * .1, z + nz * .1), floor = floorAt(x + nx * .06, y + ny * .06, z + nz * .06); N.set(nx, ny, nz); basis(N);
    const puff = (num, sp, s0, s1, al, life, col = c, dens = 1, buoy = -.25) => { for (let i = 0; i < num; i++) { cone(N, .75); const v = sp * R(.35, 1.1), dx = d.x * .65 + rx * .35, dy = d.y * .65 + ry * .35, dz = d.z * .65 + rz * .35, k = R(.75, 1.2); W.emit({ x: x + dx * .02, y: y + dy * .02, z: z + dz * .02, vx: dx * v, vy: dy * v, vz: dz * v, drag: R(5, 8), size0: s0, size1: s1 * R(.7, 1.25), grow: 3.2, life: life * R(.7, 1.25), alpha: al * R(.7, 1), tin: .012, fall: 1.7, layer: smoke(), roll: R(0, 6.28), spin: R(-1.6, 1.6), r: col[0] * k, g: col[1] * k, b: col[2] * k, sun, soft: .16, dens, buoy, turb: .7, wind: .5, floor: floor + .02 }); } };
    // Narrow plume of ejecta standing off the surface: the shape that reads as a bullet strike in a still.
    const plume = (num, len, w, al, life, col = c) => { for (let i = 0; i < num; i++) { cone(N, .5); d.multiplyScalar(.75).addScaledVector(refl, .25).normalize(); const l = len * R(.6, 1.15), k = R(.8, 1.15); W.emit({ x, y, z, ax: d.x, ay: d.y, az: d.z, len: l * .25, len1: l, size0: w * .35, size1: w * R(.8, 1.3), grow: 4, life: life * R(.8, 1.2), alpha: al, tin: .006, fall: 1.9, layer: smoke(), r: col[0] * k, g: col[1] * k, b: col[2] * k, sun, soft: .08, dens: 1.35, vx: d.x * .5, vy: d.y * .5 - .1, vz: d.z * .5, drag: 3 }); } };
    const grit = (num, s1, life, col, al = 1) => { for (let i = 0; i < num; i++) W.emit({ x: x + nx * .03, y: y + ny * .03, z: z + nz * .03, vx: nx * 1.3 + rx * .6, vy: ny * 1.3 + ry * .6 + .4, vz: nz * 1.3 + rz * .6, buoy: -5, drag: 2.5, size0: .03, size1: s1 * R(.8, 1.2), grow: 3, life: life * R(.8, 1.2), alpha: al, tin: 0, fall: .8, layer: BOOK.chips, frames: 1, roll: R(0, 6.28), flip: rng() < .5 ? 1 : 0, r: col[0], g: col[1], b: col[2], sun, soft: .03 }); };
    const specks = (num, col, v0, v1, w, mode = DROP, grav = 9.8) => { for (let i = 0; i < num; i++) { cone(N, 1.15); d.multiplyScalar(.7).addScaledVector(refl, .3).normalize(); const v = R(v0, v1), k = R(.6, 1.2); K.spark(x, y, z, d.x * v, d.y * v, d.z * v, { life: R(.35, .9), width: w * R(.5, 1.5), drag: 1.4, grav, rest: .25, floor, shutter: 1 / 110, mode, r: col[0] * k, g: col[1] * k, b: col[2] * k }, rng()); } };
    const chips = (type, num, col, size, v0, v1, shape, life = 5) => { for (let i = 0; i < num; i++) { cone(N, 1.1); d.multiplyScalar(.65).addScaledVector(refl, .35).normalize(); const v = R(v0, v1), k = R(.7, 1.25), s = size * R(.45, 1.6); D.emit(type, x + d.x * .02, y + d.y * .02, z + d.z * .02, d.x * v, d.y * v + .6, d.z * v, { size: s, sx: shape[0] * R(.7, 1.3), sy: shape[1] * R(.7, 1.3), sz: shape[2] * R(.7, 1.3), r: col[0] * k, g: col[1] * k, b: col[2] * k, floor, life: life * R(.7, 1.3), bounce: .3, spin: 60 }); } };
    const mark = (kind, size) => { if (opts.decal !== false) C.add(p, nn, kind, size * R(.85, 1.2), { roll: kind === 'wood' ? 0 : R(0, 6.28), variant: rng.int(0, 5), body, depth: .16, tint: R(.9, 1.08), up: kind === 'wood' ? up : null }); };
    N.set(nx, ny, nz);
    switch (surface) {
      case 'metal': {
        const S = cnt(26 * q); for (let i = 0; i < S; i++) { cone(N, 1.25); d.multiplyScalar(.45).addScaledVector(refl, .55).normalize(); const v = R(2.5, 17) * (rng() < .2 ? 1.5 : 1); K.spark(x, y, z, d.x * v, d.y * v, d.z * v, { life: R(.12, .75), width: R(.0012, .0030), gain: R(.5, 1.3), drag: R(1.5, 4), rest: .5, floor, shutter: 1 / 60 }, rng()); }
        W.emit({ x, y, z, size0: .05, size1: .07, life: .05, tin: 0, fall: .5, alpha: 0, layer: BOOK.star + rng.int(0, BOOK.starN - 1), frames: 1, roll: R(0, 6.28), em: 1.0, heat: 3, soft: .03 }); W.emit({ x: x + nx * .05, y: y + ny * .05, z: z + nz * .05, size0: .22, size1: .25, life: .06, tin: 0, fall: .8, alpha: 0, layer: BOOK.glow, frames: 1, em: .22, heat: 1.4, soft: .25 });
        puff(2, 1.8, .015, .13, .32, .5, [.42, .40, .38]); chips('chunk', cnt(3 * q), CHIP.metal, .0035, 2, 6, [1, .35, 1], 2); mark('metal', .085); break; }
      case 'wood': plume(cnt(2 * q), .16, .05, .55, .4); puff(cnt(3 * q), 1.8, .025, .18, .42, .8); chips('splinter', cnt(9 * q), [.60, .45, .28], .015, 1.6, 6, [.28, 1.5, .35], 6); specks(cnt(12 * q), [.60, .46, .30], 1.5, 6, .0016); mark('wood', .13); break;
      case 'dirt': { const cc = c; plume(cnt(5 * q), .55, .11, .92, .6, [.17, .125, .085]); puff(cnt(5 * q), 2.6, .06, .38, .55, 1.3, cc); grit(2, .30, .45, CHIP.dirt); chips('chunk', cnt(9 * q), CHIP.dirt, .008, 1.5, 5.5, [1, .8, 1], 4); specks(cnt(26 * q), [.16, .12, .08], 2, 7.5, .003); mark('dirt', .26); break; }
      case 'water': { for (let i = 0; i < 3; i++) { cone(N, .22); const l = R(.24, .55); W.emit({ x, y: y - .02, z, ax: d.x, ay: d.y, az: d.z, len: l * .3, len1: l, size0: .05, size1: R(.09, .17), grow: 2.6, life: R(.4, .6), alpha: .85, tin: 0, fall: 1.1, layer: BOOK.splash, frames: 1, water: .75, r: .10, g: .12, b: .12, sun, soft: .05, flip: i & 1 }); }
        W.emit({ x, y: y + .18, z, vy: 1.5, buoy: -6, size0: .08, size1: .38, grow: 2.5, life: .55, alpha: .8, tin: 0, fall: 1, layer: BOOK.drops, frames: 1, roll: R(0, 6.28), water: .8, r: .1, g: .12, b: .12, sun, soft: .05 });
        puff(2, 1, .05, .32, .13, .7, [.8, .85, .88]); specks(cnt(26 * q), [.75, .82, .85], 1.6, 5.5, .0024); break; }
      case 'glass': puff(cnt(3 * q), 1.6, .02, .17, .38, .55); chips('glass', cnt(12 * q), [.8, .95, .9], .009, 1, 5, [1, 1.2, 1], 6); specks(cnt(22 * q), [.9, 1, 1], 1.5, 7, .0013); mark('glass', .30); break;
      case 'flesh': puff(3, 1.5, .03, .17, .36, .5, [.36, .32, .28], 1); puff(1, 1.1, .02, .10, .42, .30, [.085, .025, .02], 1.1); specks(cnt(4 * q), [.055, .016, .013], 1, 3.4, .0017); specks(cnt(5 * q), [.35, .31, .26], 1, 3.5, .0013); break;
      default: plume(cnt(4 * q), .34, .072, .85, .5); puff(cnt(5 * q), 2.3, .04, .30, .5, 1.25); grit(2, .20, .42, CHIP.concrete); chips('chunk', cnt(9 * q), CHIP.concrete, .0062, 1.5, 6.5, [1, .65, .9], 5); specks(cnt(20 * q), [.5, .475, .43], 2, 8, .0021); if (rng() < .5) for (let i = 0; i < 3; i++) { cone(N, 1); const v = R(3, 9); K.spark(x, y, z, d.x * v, d.y * v, d.z * v, { life: R(.08, .2), width: .0014, gain: .5, drag: 3, floor }, rng()); } mark('concrete', .20);
    }
  }

  function explosion(p, radius = 6) {
    const s = THREE.MathUtils.clamp(radius / 6, .5, 2.2), x = p.x, z = p.z, gy = Math.max(floorAt(x, p.y + .4, z, 6), p.y - 6), high = p.y - gy > 1.5, y = Math.max(p.y, gy + .1), sun = sunAt(x, y + 2 * s, z); o.set(x, p.y + .4, z); const g = physics.raycast(o, down, 6), sf = g?.surface || 'concrete', dust = sf === 'dirt' ? DUST.dirt : sf === 'water' ? DUST.water : [.40, .37, .325], dark = [.115, .105, .095];
    lights.flash(1, x, y + 1.1 * s, z, 1, .60, .28, 900 * s * s, 30 * s, .42);
    W.emit({ x, y: y + .7 * s, z, size0: 2.6 * s, size1: 3.6 * s, life: .09, tin: 0, fall: .8, alpha: 0, layer: BOOK.glow, frames: 1, em: .72, heat: 2.2, soft: 2 }); W.emit({ x, y: y + .7 * s, z, size0: 7 * s, size1: 8 * s, life: .22, tin: 0, fall: 1.2, alpha: 0, layer: BOOK.glow, frames: 1, em: .20, heat: 1.2, soft: 4 });
    // Fireball: one body and several offset lobes at different phases, so no single sprite outline survives.
    for (let i = 0; i < 9; i++) { const h = i / 8 * 6.283 + R(-.3, .3), m = i === 0, r = m ? 0 : R(.45, 1.0) * s, e = m ? .75 * s : R(.35, 1.75) * s, l = m ? 1.25 : R(.75, 1.35), v = m ? 0 : R(2.5, 6) * s; W.emit({ x: x + Math.cos(h) * r * .5, y: y + e * .7, z: z + Math.sin(h) * r * .5, vx: Math.cos(h) * v, vy: (m ? 2.6 : R(1.4, 6.5)) * s, vz: Math.sin(h) * v, drag: 3.6, buoy: 1.6, size0: (m ? .95 : R(.4, .7)) * s, size1: (m ? 2.35 : R(1.0, 1.75)) * s, grow: 5, life: l, tin: 0, alpha: 1, fall: .55, layer: BOOK.expl, frames: BOOK.explN, em: 1.25, heat: R(1.3, 1.7), roll: R(0, 6.28), spin: R(-.4, .4), flip: rng() < .5 ? 1 : 0, r: dark[0], g: dark[1], b: dark[2], sun, soft: .9 * s, dens: 1.25, turb: 1 }); }
    // Ejecta fingers thrown radially, dark at the root and dusty at the tip.
    for (let i = 0, k = cnt(17); i < k; i++) { const h = rng() * 6.283, el = Math.pow(rng(), .7) * 1.25 + .16, l = R(2.0, 4.4) * s, ca = Math.cos(el), dx = Math.cos(h) * ca, dy = Math.sin(el), dz = Math.sin(h) * ca, m = R(.5, 1); W.emit({ x: x + dx * .3 * s, y: y + .05, z: z + dz * .3 * s, ax: dx, ay: dy, az: dz, len: l * .10, len1: l * .55, size0: .12 * s, size1: R(.32, .62) * s, grow: 7, life: R(.7, 1.25), alpha: .95, tin: .008, fall: 1.5, layer: smoke(), r: dust[0] * .55 * m, g: dust[1] * .52 * m, b: dust[2] * .5 * m, sun, soft: .35, dens: 1.5, vx: dx * 2.2 * s, vy: dy * 2.6 * s, vz: dz * 2.2 * s, drag: 2.2, buoy: -1.5 }); }
    // Dust skirt hugging the ground.
    if (!high) for (let i = 0, k = cnt(26); i < k; i++) { const h = i / k * 6.283 + R(-.16, .16), v = R(6, 14.5) * s, m = R(.8, 1.12); W.emit({ x: x + Math.cos(h) * .5 * s, y: gy + R(.12, .35) * s, z: z + Math.sin(h) * .5 * s, vx: Math.cos(h) * v, vy: R(.1, 1.1), vz: Math.sin(h) * v, drag: 3.1, buoy: .10, wind: .6, size0: .28 * s, size1: R(.95, 1.7) * s, grow: 2.8, life: R(2.2, 4.8), alpha: .62, tin: .03, fall: 1.8, layer: smoke(), roll: R(0, 6.28), spin: R(-.5, .5), r: dust[0] * m, g: dust[1] * m, b: dust[2] * m, sun, soft: .7 * s, turb: .5, floor: gy + .15 }); }
    // Smoke body that takes over from the fire and leans with the wind.
    for (let i = 0, k = cnt(15); i < k; i++) { const h = rng() * 6.283, r = R(0, .9) * s, e = R(.3, 1.9) * s, m = R(.75, 1.35), up1 = R(1.2, 3.6) * s; W.emit({ delay: R(.12, .34), x: x + Math.cos(h) * r, y: y + e, z: z + Math.sin(h) * r, vx: Math.cos(h) * R(.4, 2.2), vy: up1, vz: Math.sin(h) * R(.4, 2.2), drag: 1.0, buoy: R(.45, 1.1), wind: 1, size0: R(.6, 1.0) * s, size1: R(1.7, 3.0) * s, grow: 1.8, life: R(3.4, 7.5), alpha: .74, tin: .24, fall: 1.7, layer: smoke(), roll: R(0, 6.28), spin: R(-.25, .25), r: .165 * m, g: .15 * m, b: .135 * m, sun, soft: 1.0 * s, turb: .8 }); }
    n.copy(up); basis(n);
    for (let i = 0, k = cnt(90); i < k; i++) { cone(n, 1.45); const v = R(5, 30) * s; K.spark(x, y + .25, z, d.x * v, d.y * v, d.z * v, { life: R(.25, 1.25), width: R(.004, .011), gain: R(.4, 1.1), drag: R(1.2, 3.2), rest: .4, floor: gy + .01, shutter: 1 / 48 }, rng()); }
    for (let i = 0, k = cnt(44); i < k; i++) { cone(n, 1.1); const v = R(1.5, 8) * s; K.spark(x, y + .6 * s, z, d.x * v, d.y * v, d.z * v, { life: R(1.0, 2.8), width: R(.004, .008), gain: R(.4, .9), drag: 1.9, grav: -.35, floor: gy, shutter: 1 / 40, mode: EMBER, delay: R(0, .12) }, rng()); }
    const cc = sf === 'dirt' ? CHIP.dirt : CHIP.concrete; for (let i = 0, k = cnt(46); i < k; i++) { cone(n, 1.2); const v = R(4, 17) * s, m = R(.35, 1), big = i < 9; D.emit('chunk', x + d.x * .2, gy + .12, z + d.z * .2, d.x * v, d.y * v, d.z * v, { size: (big ? R(.045, .11) : R(.010, .038)) * s, sx: R(.7, 1.3), sy: R(.5, 1), sz: R(.7, 1.3), r: cc[0] * m, g: cc[1] * m, b: cc[2] * m, floor: gy, trace: big, bounce: .3, life: R(5, 9), spin: 22, trail: big && i < 6 ? R(.5, .9) : 0 }); }
    for (let i = 0, k = cnt(80); i < k; i++) { cone(n, 1.35); const v = R(4, 20) * s, m = R(.4, 1); K.spark(x, gy + .15, z, d.x * v, d.y * v, d.z * v, { life: R(.6, 1.7), width: R(.005, .014), drag: 1, rest: .2, floor: gy, mode: DROP, shutter: 1 / 70, r: cc[0] * m, g: cc[1] * m, b: cc[2] * m }, rng()); }
    if (!high && g) { C.add(g.point, g.normal, 'scorch', 3.6 * s, { depth: .5, roll: R(0, 6.28), variant: rng.int(0, 1), life: 90, alpha: .92, body: g.body }); }
    shake.explosion(x, y, z, radius);
  }

  function footDust(p, surface, k = 1) {
    if (surface === 'metal' || surface === 'glass') return; if (surface === 'water') { for (let i = 0; i < 6 * k; i++) { n.copy(up); basis(n); cone(n, .9); const v = R(1, 2.6); K.spark(p.x, p.y + .02, p.z, d.x * v, d.y * v, d.z * v, { life: .45, width: .003, mode: DROP, r: .7, g: .78, b: .8, floor: p.y, rest: 0 }, rng()); } return; }
    const c = DUST[surface] || DUST.concrete, sun = sunAt(p.x, p.y + .3, p.z), m = Math.max(1, Math.round(3 * k)); for (let i = 0; i < m; i++) { const h = i / m * 6.283 + rng(), v = R(.4, 1.1) * Math.sqrt(k); W.emit({ x: p.x + Math.cos(h) * .08, y: p.y + .05, z: p.z + Math.sin(h) * .08, vx: Math.cos(h) * v, vy: R(.1, .35), vz: Math.sin(h) * v, drag: 3.5, size0: .05, size1: R(.2, .38) * Math.sqrt(k), grow: 2.4, life: R(.6, 1.2), alpha: .16 * Math.min(1.8, k), tin: .04, fall: 1.6, layer: smoke(), roll: R(0, 6.28), spin: R(-1, 1), r: c[0], g: c[1], b: c[2], sun, soft: .16, wind: .5, floor: p.y + .03 }); }
  }
  function brass(x, y, z, vx, vy, vz, len = 1, rad = 1) { D.emit('brass', x, y, z, vx + R(-.35, .35), vy + R(-.2, .45), vz + R(-.35, .35), { sx: rad, sy: len, sz: rad, size: 1, trace: true, bounce: .42, life: 10, spin: 70 }); }
  // Gas blown out of the ejection port with the case.
  function port(x, y, z, vx, vy, vz) { for (let i = 0; i < 2; i++) W.emit({ x, y, z, vx: vx * R(.3, .8), vy: vy * .5 + .3, vz: vz * R(.3, .8), drag: 5, size0: .01, size1: R(.05, .10), grow: 3, life: R(.25, .5), alpha: .20, fall: 1.4, layer: smoke(), roll: R(0, 6.28), spin: R(-2, 2), r: .62, g: .6, b: .57, soft: .05, turb: 1, wind: .3 }); }
  D.onTrail = (p) => { W.emit({ x: p.x, y: p.y, z: p.z, vx: p.vx * .06, vy: p.vy * .06 + .15, vz: p.vz * .06, drag: 2, size0: p.radius * 1.3, size1: p.radius * R(3.5, 5.5) + .1, grow: 2, life: R(.7, 1.3), alpha: .45, tin: .02, fall: 1.6, layer: smoke(), roll: R(0, 6.28), spin: R(-1, 1), r: .26, g: .235, b: .205, soft: .15, wind: .6 }); };
  return { flash, gas, muzzleSparks, impact, explosion, footDust, brass, port, smoke, sunAt, floorAt, cone, basis, tmp: { n, d } };
}
