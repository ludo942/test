import * as THREE from 'three';
import { BOOK } from './atlas.js';
import { DROP, EMBER } from './streaks.js';

// What the launcher, the charges and shot-up cars leave in the air. Everything goes through the shared pools; this file owns no mesh.
const ROCKETS = 4, STEP = .9, TRAIL = { life: 1.7, lifeLow: 1.1, alpha: .58 };          // metres of flight per smoke puff
const GLASS = { shards: 9, dust: 26, broken: 2.2 }, HIT = { sparks: 11, critical: 1.8, smoke: .5 }, LED = { width: .032, glow: .17, life: .18 };

export function createArsenalFx(ctx, sys, fxs) {
  const { W, K, D, rng, lights, scale, shake } = sys, { events } = ctx, R = rng.range, A = new THREE.Vector3(), N = new THREE.Vector3(), V = new THREE.Vector3(), d = fxs.tmp.d;
  const cnt = (x) => Math.max(1, Math.round(x * Math.max(scale, .62))), ok = (p) => p && Number.isFinite(p.x + p.y + p.z), low = scale < .5, stamp = { glass: -9, hit: -9 };
  const speed = (v) => (ok(v) ? V.copy(v) : V.set(0, 0, 0)), near = (p, m) => p.distanceToSquared(ctx.camera.position) < m * m;
  const rockets = Array.from({ length: ROCKETS }, () => ({ o: null, t: 0, x: 0, y: 0, z: 0, left: 0 })), where = (r) => r?.position ?? r?.object?.position ?? r?.mesh?.position ?? null;

  events.on('rocket:fire', (e) => {
    const m = e?.muzzle ?? e?.origin; if (!ok(m) || !ok(e.direction)) return; const dir = N.copy(e.direction).normalize(), o = ok(e.origin) ? e.origin : m; speed(ctx.chase?.active ? ctx.chase.van?.vel : null); const vx = V.x, vy = V.y, vz = V.z;
    fxs.flash(W, m.x, m.y, m.z, dir.x, dir.y, dir.z, 2.4, 1); lights.flash(0, m.x + dir.x * .5, m.y + .1, m.z + dir.z * .5, 1, .66, .34, 26, 12, .11, vx, vz); fxs.muzzleSparks(m.x, m.y, m.z, dir.x, dir.y, dir.z, cnt(14), 1.2);
    const puff = (x, y, z, sx, sy, sz, s1, al, life) => { const g = R(.55, .72); W.emit({ x, y, z, vx: vx + sx, vy: vy + sy, vz: vz + sz, drag: 2.6, buoy: .15, wind: .4, turb: .9, size0: .10, size1: s1, grow: 2.6, life, tin: .03, fall: 1.5, alpha: al, layer: fxs.smoke(), roll: R(0, 6.28), spin: R(-1, 1), r: g, g: g * .99, b: g * .97, soft: .25, near: .42 }); };
    N.copy(dir); fxs.basis(N); for (let i = 0; i < (low ? 4 : 7); i++) { fxs.cone(N, .5); const k = -R(5, 11); puff(o.x - dir.x * .9, o.y - dir.y * .9, o.z - dir.z * .9, d.x * k, d.y * k + .3, d.z * k, R(.7, 1.3), .5, R(.8, 1.5)); }      // out of the back of the tube
    for (let i = 0; i < (low ? 3 : 5); i++) { fxs.cone(N, 1); const k = R(1, 3.5); puff(m.x, m.y, m.z, d.x * k, d.y * k, d.z * k, R(.35, .6), .3, R(.5, .9)); }                                         // and a collar round the muzzle
    for (let i = 0, n = cnt(18); i < n; i++) { fxs.cone(N, .45); const k = -R(6, 18); K.spark(o.x - dir.x * .9, o.y - dir.y * .9, o.z - dir.z * .9, vx + d.x * k, d.y * k, vz + d.z * k, { life: R(.1, .35), width: .003, gain: R(.4, .9), drag: 4 }, rng()); }
    shake.kick = Math.max(shake.kick, .55); shake.add(.22);
    const p = where(e.rocket); if (!p) return; let q = rockets[0]; for (const r of rockets) if (!r.o) { q = r; break; } else if (r.t > q.t) q = r; q.o = e.rocket; q.t = 0; q.left = 0; q.x = p.x; q.y = p.y; q.z = p.z;
  });
  events.on('rocket:hit', (e) => { let best = null, bd = 1e9; for (const r of rockets) if (r.o) { if (e?.rocket && r.o === e.rocket) { best = r; break; } const k = ok(e?.point) ? (r.x - e.point.x) ** 2 + (r.y - e.point.y) ** 2 + (r.z - e.point.z) ** 2 : 0; if (k < bd) { bd = k; best = r; } } if (best) best.o = null; });

  function fly(dt) {
    for (const r of rockets) { const q = r.o; if (!q) continue; const p = where(q); r.t += dt; if (!ok(p) || r.t > 6 || q.alive === false || q.dead || q.done || (q.object?.isObject3D && !q.object.parent) || (q.isObject3D && !q.parent)) { r.o = null; continue; }
      const dx = p.x - r.x, dy = p.y - r.y, dz = p.z - r.z, l = Math.hypot(dx, dy, dz); if (l < 1e-3) continue; const ux = dx / l, uy = dy / l, uz = dz / l;
      if (l < 40) for (let s = STEP - r.left, n = 0; s <= l && n < 5; s += STEP, n++) { r.left = l - s; const g = R(.52, .7), x = r.x + ux * s, y = r.y + uy * s, z = r.z + uz * s; W.emit({ x, y, z, ax: ux, ay: uy, az: uz, len: STEP * .8, len1: STEP * 1.1, vx: R(-.3, .3), vy: R(-.05, .3), vz: R(-.3, .3), drag: 1.2, wind: .6, turb: .8, size0: .07, size1: R(.42, .7), grow: 2.2, life: (low ? TRAIL.lifeLow : TRAIL.life) * R(.8, 1.2), tin: .015, fall: 1.5, alpha: TRAIL.alpha, layer: fxs.smoke(), f0: R(1, 6), flip: rng() < .5 ? 1 : 0, r: g, g, b: g * .98, soft: .15, near: .5 }); }
      else r.left = 0; if (r.left > STEP) r.left = 0; r.x = p.x; r.y = p.y; r.z = p.z;
      W.emit({ x: p.x, y: p.y, z: p.z, ax: -ux, ay: -uy, az: -uz, len: .45, len1: .5, size0: .11, size1: .12, life: .034, tin: 0, fall: .3, alpha: 0, layer: BOOK.jet + rng.int(0, BOOK.jetV - 1) * BOOK.jetN, frames: BOOK.jetN, f0: 2, f1: 3, em: 2, heat: 1.3, flip: rng() < .5 ? 1 : 0, soft: .05 });
      W.emit({ x: p.x - ux * .15, y: p.y - uy * .15, z: p.z - uz * .15, size0: .34, size1: .36, life: .034, tin: 0, fall: .3, alpha: 0, layer: BOOK.glow, frames: 1, dens: 2, em: .9, heat: 1.6, soft: .2 }); lights.flash(0, p.x - ux * .4, p.y, p.z - uz * .4, 1, .62, .30, 9, 9, .06); }
  }

  // The charge's lamp: a hot red point and its spill, travelling with whatever it is stuck to.
  const led = (at, v, k = 1) => { speed(v); if (!near(at, 70)) return; const p = A.subVectors(ctx.camera.position, at).setLength(.14).add(at); // stands off the paint, or the curved bonnet cuts it
    K.spark(p.x, p.y + .03, p.z, V.x, V.y, V.z, { life: LED.life, width: LED.width, gain: 1, r: 2.2 * k, g: .05, b: .03, grav: 0, drag: 0, shutter: 1e-4, mode: EMBER }, 0); K.spark(p.x, p.y + .03, p.z, V.x, V.y, V.z, { life: LED.life * 1.3, width: LED.glow, r: .30 * k, g: .004, b: .003, grav: 0, drag: 0, shutter: 1e-4, mode: EMBER }, 0); };
  events.on('c4:beep', (e) => { const p = e?.position ?? e?.charge?.position; if (ok(p)) led(p, e.charge?.anchor?.velocity); });
  events.on('c4:stick', (e) => { const p = e?.point ?? e?.charge?.position; if (!ok(p)) return; led(p, e.vehicle?.vel ?? e.charge?.anchor?.velocity, 1.5); speed(e.vehicle?.vel); for (let i = 0; i < 5; i++) K.spark(p.x, p.y, p.z, V.x + R(-2, 2), V.y + R(0, 2.5), V.z + R(-2, 2), { life: R(.1, .3), width: .002, gain: .5 }, rng()); });

  events.on('vehicle:glass', (e) => {
    const p = e?.point; if (!ok(p) || !near(p, 60)) return; const n = ok(e.normal) ? N.copy(e.normal) : N.set(0, .3, 1); n.normalize(); fxs.basis(n); speed(e.velocity ?? e.vehicle?.vel); const vx = V.x, vy = V.y, vz = V.z, again = sys.time - stamp.glass < .05 ? .4 : 1; stamp.glass = sys.time; const k = (e.broken ? GLASS.broken : 1) * again, gy = (e.vehicle?.y || 0);
    W.emit({ x: p.x + n.x * .04, y: p.y + n.y * .04, z: p.z + n.z * .04, vx, vy, vz, drag: 0, size0: .22, size1: .32, life: .07, tin: 0, fall: .6, alpha: 0, layer: BOOK.star + rng.int(0, BOOK.starN - 1), frames: 1, roll: R(0, 6.28), em: 1.6, heat: 3, soft: .03 });
    for (let i = 0, c = cnt(GLASS.dust * k); i < c; i++) { fxs.cone(n, 1.1); const s = R(1, 7), g = R(1.5, 6); K.spark(p.x, p.y, p.z, vx + d.x * s, vy + d.y * s + .5, vz + d.z * s, { life: R(.25, .8), width: R(.0024, .0062), drag: .8, rest: .25, floor: gy + .01, shutter: 1 / 240, mode: DROP, r: g, g: g * 1.12, b: g * 1.15 }, rng()); }
    for (let i = 0, c = cnt(GLASS.shards * k); i < c; i++) { fxs.cone(n, 1); const s = R(1, 5); D.emit('glass', p.x + R(-.05, .05), p.y + R(-.05, .05), p.z, vx + d.x * s, vy + d.y * s + .8, vz + d.z * s, { size: R(.012, .034), floor: gy, bounce: .25, life: R(1.5, 3), spin: 40, r: .8, g: .95, b: .92 }); }
    W.emit({ x: p.x, y: p.y, z: p.z, vx: vx + n.x * 1.2, vy: vy + .3, vz: vz + n.z * 1.2, drag: 2.5, size0: .05, size1: .3 * Math.sqrt(k), life: .4, alpha: .22, tin: .01, fall: 1.4, layer: fxs.smoke(), roll: R(0, 6.28), r: .66, g: .70, b: .72, soft: .12 });
  });

  // Extra to the generic metal impact: sparks thrown along the normal at the car's own speed, and a breath of paint smoke.
  events.on('vehicle:hit', (e) => {
    const p = e?.point; if (!ok(p) || e.zone === 'glass' || !near(p, 60)) return; const n = ok(e.normal) ? N.copy(e.normal) : N.set(0, 1, 0); n.normalize(); fxs.basis(n); speed(e.vehicle?.vel); const vx = V.x, vy = V.y, vz = V.z, crit = e.critical ? HIT.critical : 1, again = sys.time - stamp.hit < .05 ? .35 : 1; stamp.hit = sys.time;
    for (let i = 0, c = cnt(HIT.sparks * crit * again); i < c; i++) { fxs.cone(n, .7); const s = R(3, 12); K.spark(p.x + n.x * .02, p.y + n.y * .02, p.z + n.z * .02, vx + d.x * s, vy + d.y * s, vz + d.z * s, { life: R(.1, .42), width: R(.0024, .0052), gain: R(.9, 1.8) * crit, drag: 2.2, floor: .01, rest: .4, shutter: 1 / 70 }, rng()); }
    W.emit({ x: p.x + n.x * .05, y: p.y + n.y * .05, z: p.z + n.z * .05, vx, vy, vz, drag: 0, size0: .10 * crit, size1: .14 * crit, life: .06, tin: 0, fall: .6, alpha: 0, layer: BOOK.star + rng.int(0, BOOK.starN - 1), frames: 1, roll: R(0, 6.28), em: 1.4, heat: 2.6, soft: .03 });
    if (rng() < HIT.smoke || e.critical) W.emit({ x: p.x + n.x * .05, y: p.y + n.y * .05, z: p.z + n.z * .05, vx: vx * .9 + n.x, vy: vy + .5, vz: vz * .9 + n.z, drag: 1.6, buoy: .3, size0: .05, size1: R(.25, .45), grow: 1.8, life: R(.5, .9), alpha: e.critical ? .32 : .18, tin: .03, fall: 1.4, layer: fxs.smoke(), roll: R(0, 6.28), spin: R(-1, 1), r: .4, g: .4, b: .41, soft: .15, turb: .6 });
  });

  return { update(dt) { if (dt > 0) fly(dt); }, clear() { for (const r of rockets) r.o = null; }, get live() { return rockets.filter((r) => r.o).length; } };
}
