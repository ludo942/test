import * as THREE from 'three';
import { Builder } from '../world/builder.js';
import { CARS, carBody, carGlass, carLights, carWheel } from '../world/kit/cars.js';
import { HALF } from './road.js';
import { BOOK } from '../fx/atlas.js';

// Pursuers. Driving is simulated along the road (distance s, lateral x) with a spring body on top, then thrown into free spin, roll or wreck when it goes wrong.
const puff = () => BOOK.smoke + Math.floor(Math.random() * BOOK.smokeV) * BOOK.smokeN;
const V3 = THREE.Vector3, clamp = THREE.MathUtils.clamp, rnd = (a, b) => a + Math.random() * (b - a), CAP = 14, WALL = HALF - .15;
export const KINDS = {
  hatch: { ...CARS.hatch, mass: 1, tyre: 42, engine: 240, driver: 80, grip: 1.1, crew: [{ x: .78, y: .12, z: .1, lean: -.35, kind: 'breach' }] },
  sedan: { ...CARS.sedan, mass: 1.3, tyre: 48, engine: 300, driver: 90, grip: 1, crew: [{ x: .84, y: .1, z: .05, lean: -.35, kind: 'rifle' }, { x: -.84, y: .1, z: .75, lean: .35, kind: 'rifle' }] },
  suv: { ...CARS.suv, mass: 2.4, tyre: 230, engine: 1500, driver: 460, grip: .9, boss: true, crew: [{ x: 0, y: .92, z: .35, lean: 0, kind: 'rifle', stand: true }, { x: .92, y: .24, z: .1, lean: -.35, kind: 'rifle' }, { x: -.92, y: .24, z: .8, lean: .35, kind: 'breach' }] },
  moto: { L: 2.1, W: .8, r: .32, tw: .16, axle: [-.74, .72], belt: .8, roof: 1.2, mass: .35, tyre: 30, engine: 110, driver: 1e9, grip: 1.7, crew: [{ x: 0, y: .3, z: .26, lean: 0, kind: 'breach', rider: true }] },
};
const COLORS = [0x1c2127, 0x5b1318, 0x3a4048, 0x14304a, 0x6a6c6a, 0x23282a, 0x3f3a30], BURNT = 0x0d0c0b;

function motoBody(b) {
  b.box('car_white', [.24, .24, .5], [0, .72, -.16], { c: .08, rx: .1 }); b.box('car_white', [.34, .42, .3], [0, .62, -.6], { c: .07, rx: -.35 }); b.box('car_white', [.2, .14, .42], [0, .8, .62], { c: .05, rx: -.25 });
  b.box('plastic_black', [.26, .09, .56], [0, .77, .28], { c: .03 }); b.box('plastic_black', [.3, .34, .44], [0, .3, -.02], { c: .05 }); b.box('plastic_black', [.26, .22, .02], [0, 1, -.62], { c: 0, rx: -.5 });
  for (const q of [-1, 1]) { b.beam('metal', [q * .1, .32, -.76], [q * .13, .86, -.52], .04, .05); b.beam('metal', [q * .1, .32, .72], [q * .1, .42, .1], .035, .07); b.beam('plastic_black', [q * .1, .95, -.5], [q * .36, .97, -.4], .035, .035); } b.cyl('metal', .055, .62, [.18, .36, .5], { axis: 'z', seg: 8 });
}

export function createCars(ctx, K, road) {
  const root = new THREE.Group(), { path } = road, list = []; root.name = 'chase-cars'; const kinds = {}; let ids = 0;
  const M = new THREE.Matrix4(), W = new THREE.Matrix4(), T = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new V3(), S1 = new V3(1, 1, 1), A = new V3(), B = new V3(), C = new V3(), col = new THREE.Color(), hitBest = { enemy: null, part: 'torso', distance: 0, point: new V3(), normal: new V3(), surface: 'metal', stop: true };
  const inst = (geo, mat, cap, name) => { const m = new THREE.InstancedMesh(geo, mat, cap); m.name = name; m.count = 0; m.frustumCulled = false; m.castShadow = !K.low; m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData.moving = true; root.add(m); return m; };
  const proto = (f, cap, name, paint) => { const b = new Builder(5, { chunk: 1e5, alias: K.alias }); f(b); return b.bake((n) => K.resolve(n), { split: 1e9, cell: 0 }).children.map((c) => { const m = inst(c.geometry, c.material, cap, `${name}_${c.name}`); if (paint && /^(car_white|paint_v)/.test(c.name)) { m.setColorAt(0, col.setHex(0xffffff)); m.userData.tint = true; } return m; }); };
  for (const k in KINDS) { const s = KINDS[k]; kinds[k] = { spec: s, n: 0, lit: 0, body: proto((b) => k === 'moto' ? motoBody(b) : (carBody(b, s, 'car_white'), carGlass(b, s), k === 'suv' && armour(b, s)), CAP, k, true), lamps: proto((b) => k === 'moto' ? (b.box('lamp_cool', [.2, .12, .06], [0, .74, -.77], { c: 0 }), b.box('lamp_red', [.14, .06, .05], [0, .84, .85], { c: 0 })) : carLights(b, s, { head: true, tail: true }), CAP, `${k}_l`) }; }
  function armour(b, s) { b.box('metal_dark', [1.7, .16, .16], [0, .5, -s.L / 2 - .12], { c: .03 }); for (const x of [-.62, 0, .62]) b.box('metal_dark', [.09, .62, .12], [x, .42, -s.L / 2 - .1], { c: .02 }); b.box('metal_dark', [1.75, .1, .12], [0, .96, -s.L / 2 - .08], { c: .02 }); for (const q of [-1, 1]) { b.box('metal_dark', [.05, .5, 1.5], [q * .99, 1.0, .1], { c: .01 }); b.box('metal_dark', [.05, .16, 2.6], [q * .8, 1.82, .3], { c: .01 }); } for (const x of [-.45, -.15, .15, .45]) b.box('lamp_cool', [.18, .1, .08], [x, 1.86, -.36], { c: 0 }); }
  const wheel = proto((b) => carWheel(b, { r: .35, tw: .24 }, 1), 60, 'wheel'); let wn = 0;
  const blob = inst(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec2 q; void main(){ q=uv*2.-1.; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 q; void main(){ vec2 d=max(abs(q)-vec2(.55),0.)/.45; float a=1.-clamp(length(d),0.,1.); gl_FragColor=vec4(0.,0.,0.,a*a*.78); }' }), CAP * 2, 'chase_contact'); blob.castShadow = false; let bn = 0;
  const bk = ctx.lighting.lamps;

  function emitImpact(point, normal, surface, dir) { ctx.fx.impact(point, normal, dir, surface); ctx.events.emit('chase:hit', { point, normal, surface, direction: dir }); }
  const api = {
    root, list, contacts: { car: 0, wall: 0, worst: 0 }, stats: { spawned: 0, wrecked: 0 },
    spawn(kind, s, x, van, o = {}) {
      const spec = KINDS[kind], c = { id: ++ids, kind, spec, s, x, v: o.v ?? van.v, vx: 0, y: 0, vy: 0, yaw: 0, wy: 0, pitch: 0, wp: 0, roll: 0, wr: 0, bob: Math.random() * 9, spin: 0, steer: 0, state: 'drive', t: 0, gap: o.gap ?? 14, lane: x, laneAt: 0, mode: 'chase', modeT: 0, engine: spec.engine, driver: spec.driver, tyres: spec.axle.flatMap(() => [spec.tyre, spec.tyre]), flat: 0, fire: 0, smokeT: 0, crew: [], color: o.color ?? COLORS[ids % COLORS.length], burnt: false, done: false, blown: false, pos: new V3(), quat: new THREE.Quaternion(), mat: new THREE.Matrix4(), inv: new THREE.Matrix4(), vel: new V3(), lamps: [], zones: [], ramAt: 0, pull: 0, sparks: 0, hits: 0, wet: 0 };
      const zone = (id, x0, y0, z0, x1, y1, z1) => { const z = { id, car: c, isVehicle: true, min: [x0, y0, z0], max: [x1, y1, z1], alive: true, position: c.pos, damage: (n, h) => api.damage(c, z, n, h) }; c.zones.push(z); }, w = spec.W / 2, l = spec.L / 2, e = .06;
      if (kind === 'moto') { zone('body', -.24, .2, -l, .24, 1, l); spec.axle.forEach((z, i) => { const t = `tyre${i * 2}`; zone(t, -.16, 0, z - .36, .16, .66, z + .36); }); }
      else { zone('body', -w, .2, -l, w, spec.belt, l); zone('body', -spec.rw, spec.belt, spec.cab[1], spec.rw, spec.roof, spec.cab[3]); zone('engine', -w * .9, .32, -l - e, w * .9, spec.belt + .05, spec.cab[0]); zone('driver', -spec.rw - .06, spec.belt - .04, spec.cab[0] + .1, 0, spec.roof, spec.cab[1] + .7); zone('glass', 0, spec.belt, spec.cab[0] + .12, spec.rw + .06, spec.roof, spec.cab[1] + .6); spec.axle.forEach((z, i) => [-1, 1].forEach((q, j) => zone(`tyre${i * 2 + j}`, q * w - .3 - (q > 0 ? 0 : e * 2), 0, z - spec.r - .1, q * w + .3 - (q > 0 ? .0 : .0) + (q > 0 ? e * 2 : 0) - (q < 0 ? 0 : .0), spec.r * 2 + .1, z + spec.r + .1))); }
      for (const q of kind === 'moto' ? [0] : [-1, 1]) { const m = bk.add({ position: new V3(), color: 0xdfe8ff, intensity: 0, range: kind === 'moto' ? 30 : 34, angle: .5, size: .8 }); m.side = q; c.lamps.push(m); }
      pose(c, 0); list.push(c); api.stats.spawned++; return c;
    },
    damage(c, z, n, h) {
      const dir = h?.direction, blast = h?.kind === 'explosion'; if (h?.point && dir && !blast) { const m = dirNormal(c, h); emitImpact(h.point, m, z.id === 'driver' || z.id === 'glass' ? 'glass' : 'metal', dir); }
      if (c.state === 'wreck') return; c.hits++; c.bobV = (c.bobV || 0) - .12; ctx.events.emit('chase:damage', { car: c, zone: z.id });
      if (z.id.startsWith('tyre')) { const i = +z.id.slice(4); if (c.tyres[i] > 0 && (c.tyres[i] -= n) <= 0) blow(c, i); } else if (z.id === 'driver') { if (c.driver > 0 && (c.driver -= n) <= 0) lose(c, 'driver'); } else c.engine -= n * (z.id === 'engine' ? 1 : blast ? 1 : .3);
      if (c.engine <= 0 && !c.fire && !c.blown) { c.fire = 1e-3; c.fuse = c.kind === 'moto' ? .3 : rnd(1.6, 3); ctx.events.emit('chase:fire', { car: c }); }
    },
    explode(c, launch = 1) {
      if (c.blown) return; c.blown = true; c.burnt = true; c.engine = 0; A.copy(c.pos); A.y += .5; ctx.weapons.explode(A, { radius: 6.5, inner: 1.6, damage: 70, source: 'chase', kind: 'vehicle' }); for (const m of c.lamps) m.remove(); c.lamps.length = 0; for (const z of c.zones) z.alive = z.id === 'body';
      c.state = 'roll'; c.t = 0; c.vy = (c.kind === 'moto' ? 6 : 6.4) * launch; c.wr = rnd(2.2, 4.6) * (Math.random() < .5 ? -1 : 1); c.wp = rnd(-1.6, .4); c.wy = rnd(-1.5, 1.5); wrecked(c, 'explosion');
    },
    // Nearest vehicle zone along a ray.
    raycast(o, d, max) {
      let best = null, bt = max;
      for (const c of list) {
        A.subVectors(c.pos, o); const t0 = A.dot(d), R = c.spec.L * .62; if (t0 < -R || t0 > bt + R || A.lengthSq() - t0 * t0 > R * R) continue; A.copy(o).applyMatrix4(c.inv); B.copy(d).transformDirection(c.inv);
        for (const z of c.zones) { let a = 0, b = bt, ax = -1; for (let i = 0; i < 3; i++) { const p = A.getComponent(i), v = B.getComponent(i); if (Math.abs(v) < 1e-7) { if (p < z.min[i] || p > z.max[i]) { b = -1; break; } continue; } let u = (z.min[i] - p) / v, w = (z.max[i] - p) / v; if (u > w) { const k = u; u = w; w = k; } if (u > a) { a = u; ax = i; } if (w < b) b = w; if (a > b) break; } if (a > b || ax < 0) continue; if (a < bt - (z.id === 'body' ? 0 : -.12)) { bt = Math.min(a, bt); best = z; C.set(0, 0, 0).setComponent(ax, -Math.sign(B.getComponent(ax))).transformDirection(c.mat); hitBest.normal.copy(C); hitBest.distance = a; } }
      }
      if (!best) return null; hitBest.enemy = best; hitBest.part = best.id === 'driver' ? 'torso' : 'torso'; hitBest.surface = best.id === 'driver' || best.id === 'glass' ? 'glass' : 'metal'; hitBest.point.copy(o).addScaledVector(d, hitBest.distance); return { ...hitBest, point: hitBest.point.clone(), normal: hitBest.normal.clone() };
    },
    remove(c) { for (const m of c.lamps) m.remove(); c.lamps.length = 0; const i = list.indexOf(c); if (i >= 0) list.splice(i, 1); },
    clear() { while (list.length) api.remove(list[0]); for (const k in kinds) for (const m of [...kinds[k].body, ...kinds[k].lamps]) m.count = 0; },
    update(dt, van) {
      if (!(dt > 0)) { for (const c of list) pose(c, 0); return; }
      const n = Math.max(1, Math.ceil(dt / (1 / 60) - .01)), h = dt / n; for (let i = 0; i < n; i++) { for (const c of list) step(c, h, van); collide(h, van); }
      for (const c of list) { pose(c, dt); effects(c, dt, van); }
    },
    // Writes every instance: pursuers first, then the parked ones of the road.
    draw() {
      for (const k in kinds) kinds[k].n = kinds[k].lit = 0; wn = bn = 0; for (const c of list) emit(c.kind, c.mat, c.burnt ? BURNT : c.color, c.spin, c.steer, !c.blown && c.state !== 'wreck', c.flat, c.tyres, c.y > .3 ? 0 : 1);
      for (const d of road.dress) { path.point(d.s, d.x, 0, P); M.compose(P, Q.setFromEuler(E.set(0, path.heading(d.s) + d.ry, 0)), S1); emit(d.kind, M, COLORS[d.seed % COLORS.length], 0, .1, false, 0, null, 1); }
      for (const k in kinds) { const q = kinds[k]; for (const m of q.body) { m.count = q.n; m.visible = q.n > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } for (const m of q.lamps) { m.count = q.lit; m.visible = q.lit > 0; m.instanceMatrix.needsUpdate = true; } } for (const m of wheel) { m.count = wn; m.visible = wn > 0; m.instanceMatrix.needsUpdate = true; } blob.count = bn; blob.visible = bn > 0; blob.instanceMatrix.needsUpdate = true;
    },
    dispose() { api.clear(); root.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.dispose?.(); } }); blob.material.dispose(); root.removeFromParent(); },
  };
  function emit(kind, mat, color, spin, steer, lit, flat, tyres, ground) {
    const k = kinds[kind], s = k.spec; if (k.n >= CAP) return; const i = k.n++; for (const m of k.body) { m.setMatrixAt(i, mat); if (m.userData.tint) m.setColorAt(i, col.setHex(color)); } if (lit) { for (const m of k.lamps) m.setMatrixAt(k.lit, mat); k.lit++; }
    const sc = s.r / .35; let w = 0; for (const [a, z] of s.axle.entries()) for (const q of kind === 'moto' ? [1] : [-1, 1]) { const dead = tyres && tyres[kind === 'moto' ? a * 2 : w] <= 0; w++; if (wn >= 60) continue; const x = kind === 'moto' ? 0 : q * (s.W / 2 - s.tw / 2 + .005); E.set(spin * -q, (q < 0 ? Math.PI : 0) + (a ? 0 : steer), 0); P.set(x, s.r - (dead ? s.r * .22 : 0), z); T.compose(P, Q.setFromEuler(E), A.set(s.tw / .24, sc * (dead ? .86 : 1), sc * (dead ? .86 : 1))); W.multiplyMatrices(mat, T); for (const m of wheel) m.setMatrixAt(wn, W); wn++; }
    if (ground && bn < CAP * 2) { T.makeScale(s.W * 1.28, 1, s.L * 1.12); W.multiplyMatrices(mat, T); W.elements[13] = .012; blob.setMatrixAt(bn++, W); }
  }
  const dirNormal = (c, h) => h.normal ? h.normal.clone() : A.copy(h.direction).negate().clone();
  function crewOut(c, dir) { for (const m of c.crew) if (m.e.alive) m.kill(dir); }
  function wrecked(c, why) { if (c.done) return; c.done = true; api.stats.wrecked++; crewOut(c, why); ctx.events.emit('chase:wreck', { car: c, why, point: c.pos.clone() }); }
  function blow(c, i) { c.flat++; ctx.events.emit('chase:tyre', { car: c, point: c.pos.clone() }); P.set((i % 2 ? 1 : -1) * c.spec.W / 2, .2, c.spec.axle[i >> 1] || 0).applyMatrix4(c.mat); ctx.fx.impact(P.clone(), new V3(0, 1, 0), C.set(0, -1, 0), 'dirt'); c.pull = i % 2 ? 1 : -1; if (!c.spec.boss || c.flat >= 2) lose(c, 'tyre'); else c.wy += c.pull * -.5; }
  function lose(c, why) { if (c.state !== 'drive') return; c.state = 'loose'; c.t = 0; c.why = why; c.pull ||= Math.random() < .5 ? -1 : 1; if (why === 'driver') c.pull = c.x > 0 ? 1 : -1; ctx.events.emit('chase:skid', { car: c, point: c.pos }); }
  api.lose = lose; api.crewOut = crewOut;

  function step(c, h, van) {
    const s = c.spec; c.t += h; c.modeT += h; const v0 = c.v, vx0 = c.vx;
    if (c.state === 'drive') {
      // speed: hold the wanted gap behind the van; brake hard for anything in the way
      const lim = c.mode === 'flee' ? 12 : 60; let want = van.v + clamp((van.s - c.gap - c.s) * .55, -8, c.mode === 'ram' ? 7 : 8.5), tx = c.lane + Math.sin(c.bob * .7) * .35, urgent = 1; if (c.mode === 'flee') want = Math.min(want, lim);
      for (const o of list) { if (o === c) continue; const ds = o.s - c.s, close = c.v - o.v, need = (s.W + o.spec.W) / 2 + .45, dx = c.x - o.x; if (ds > 0 && ds < 7 + Math.max(0, close) * 1.7 && Math.abs(tx - o.x) < need) { const side = Math.abs(dx) > .2 ? Math.sign(dx) : c.id % 2 ? 1 : -1; let to = o.x + side * (need + .3); if (Math.abs(to) > WALL - s.W / 2) to = o.x - side * (need + .3); tx = to; urgent = close > 8 ? 3 : 1.3; if (Math.abs(dx) < need && ds < 4.5 + (s.L + o.spec.L) / 2 && o.v > 5) want = Math.min(want, o.v - 1.5); } }
      const a = clamp((want - c.v) * 2.4, -10, 6.5 * s.grip); c.v = Math.max(0, c.v + a * h); const lim2 = WALL - s.W / 2 - .1; tx = clamp(tx, -lim2, lim2);
      c.vx += clamp((tx - c.x) * 1.9 * urgent - c.vx * 2.3, -5.5 * s.grip * urgent, 5.5 * s.grip * urgent) * h; c.vx = clamp(c.vx, -3.4 * urgent, 3.4 * urgent); c.yaw += (-Math.atan2(c.vx, Math.max(c.v, 9)) * 1.5 - c.yaw) * (1 - Math.exp(-9 * h)); c.steer += (clamp(-(c.vx - vx0) / h * .045, -.4, .4) - c.steer) * (1 - Math.exp(-8 * h)); c.brake = a < -3.5;
    } else if (c.state === 'loose') {
      // fighting it: growing fishtail towards one side
      const k = Math.min(1, c.t / .9); c.v = Math.max(0, c.v - (3 + 5 * k) * h); c.vx += c.pull * (3 + 7 * k) * h; c.yaw += (-c.pull * .35 * k + Math.sin(c.t * 13) * .16 * k - c.yaw) * (1 - Math.exp(-10 * h)); c.steer = c.pull * .35; if (c.t > (c.why === 'tyre' ? .75 : 1.5)) { c.state = 'spin'; c.t = 0; c.wy = -c.pull * rnd(1.6, 3.4); }
    } else if (c.state === 'spin') {
      const mu = c.kind === 'moto' ? 6.5 : 7.5, sp = Math.hypot(c.v, c.vx); if (sp > .01) { const f = Math.max(0, 1 - mu * h / sp); c.v *= f; c.vx *= f; } c.yaw += c.wy * h; c.wy *= Math.exp(-.35 * h); if (sp < 9) c.wy *= Math.exp(-2.5 * h); if (c.kind === 'moto') { c.roll += (Math.sign(c.pull || 1) * -1.42 - c.roll) * (1 - Math.exp(-9 * h)); }
      if (!c.done && c.t > .5) wrecked(c, 'crash'); if (sp < .4) { c.state = 'wreck'; c.v = c.vx = c.wy = 0; if (!c.done) wrecked(c, 'crash'); }
    } else if (c.state === 'roll') {
      c.vy -= 15 * h; c.y += c.vy * h; c.roll += c.wr * h; c.pitch += c.wp * h; c.yaw += c.wy * h; const hw = s.W / 2, hh = s.roof / 2, lift = Math.abs(Math.sin(c.roll)) * hw + Math.abs(Math.cos(c.roll)) * hh + Math.abs(Math.sin(c.pitch)) * s.L * .42 - hh;       // body centre height that keeps every corner above the road
      if (c.y < lift) { c.y = lift; const hit = -c.vy; if (hit > 1.5) { c.vy = hit * .28; ctx.events.emit('chase:crash', { car: c, point: c.pos, speed: hit + c.v * .15 }); sparks(c, 5, c.pos.y + .1); } else c.vy = 0; const f = Math.exp(-(hit > 1.5 ? .25 : 1.3 * h)); c.v *= Math.max(0, 1 - (hit > 1.5 ? .12 : 0)); c.wr *= f; c.wp *= Math.exp(-(hit > 1.5 ? .7 : 5 * h)); c.wy *= f; c.pitch *= Math.exp(-5 * h); const sp = Math.hypot(c.v, c.vx), fr = Math.max(0, 1 - 7 * h / Math.max(sp, .01)); c.v *= fr; c.vx *= fr; if (Math.abs(c.wr) < 2.2) { const to = Math.round(c.roll / Math.PI) * Math.PI; c.roll += (to - c.roll) * (1 - Math.exp(-5 * h)); c.wr *= Math.exp(-4 * h); } if (sp < .5 && Math.abs(c.wr) < .3) { c.state = 'wreck'; c.v = c.vx = c.wr = c.wy = c.wp = 0; c.roll = Math.round(c.roll / Math.PI) * Math.PI; c.pitch = 0; c.y = 0; } }
    }
    c.s += c.v * h; c.x += c.vx * h;
    // side walls
    const ext = Math.abs(Math.cos(c.yaw)) * s.W / 2 + Math.abs(Math.sin(c.yaw)) * s.L / 2, over = Math.abs(c.x) + ext - WALL - .3;
    if (over > 0) { const q = Math.sign(c.x), imp = c.vx * q; c.x -= q * over; if (imp > 0) { c.vx = -c.vx * .32; api.contacts.wall++; sparks(c, Math.min(10, 2 + imp * 2), .5, q); if (imp > 1.2) ctx.events.emit('chase:crash', { car: c, point: c.pos, speed: imp * 1.6 }); if (c.state !== 'drive') { c.v *= .86; c.wy += q * rnd(.8, 2.2); if (c.state === 'loose') { c.state = 'spin'; c.t = 0; } if (c.state === 'spin' && c.v > 15 && c.kind !== 'moto' && imp > 2 && Math.random() < .6 && !c.flipped) { c.flipped = true; c.state = 'roll'; c.t = 0; c.vy = rnd(2.6, 4.2); c.wr = q * rnd(3.4, 5.8); wrecked(c, 'crash'); } } } else if (c.v > 4) c.sparks += h * 30; }
    // body on springs: squat, dive, lean out of the turn, road texture
    c.bob += h * (1 + c.v * .02); if (c.state === 'drive' || c.state === 'loose') { const ax = (c.vx - vx0) / h, al = (c.v - v0) / h, bike = c.kind === 'moto'; const wr = bike ? clamp(-ax * .085, -.55, .55) : clamp(ax * .016, -.11, .11) + (c.flat ? c.pull * -.05 : 0), wp = clamp(al * .0065, -.07, .05); c.wr += ((wr - c.roll) * 90 - c.wr * 11) * h; c.roll += c.wr * h; c.wp += ((wp - c.pitch) * 80 - c.wp * 8) * h; c.pitch += c.wp * h; c.bobV = (c.bobV || 0) + (-(c.heave || 0) * 140 - (c.bobV || 0) * 9 + (Math.random() - .5) * c.v * .55) * h; c.heave = clamp((c.heave || 0) + c.bobV * h, -.05, .05); } else if (c.state === 'spin') { c.roll *= c.kind === 'moto' ? 1 : Math.exp(-3 * h); c.pitch *= Math.exp(-4 * h); }
    c.spin += c.v / s.r * h * (c.state === 'drive' ? 1 : .3); if (c.fire) { c.fire += h; if (c.fire > c.fuse) api.explode(c); }
  }
  function collide(h, van) {
    api.contacts.worst = 0;
    for (let i = 0; i < list.length; i++) { const a = list[i];
      for (let j = i + 1; j < list.length; j++) { const b = list[j], ds = b.s - a.s, dx = b.x - a.x, el = (rad(a, 1) + rad(b, 1)) - Math.abs(ds), ew = (rad(a, 0) + rad(b, 0)) - Math.abs(dx); if (el <= 0 || ew <= 0 || a.y > 1.2 || b.y > 1.2) continue;
        const ma = a.spec.mass, mb = b.spec.mass, ka = mb / (ma + mb), kb = 1 - ka, rel = Math.hypot(a.v - b.v, a.vx - b.vx); api.contacts.car++;
        if (ew < el) { const q = Math.sign(dx) || 1; a.x -= q * ew * ka; b.x += q * ew * kb; const va = a.vx, vb = b.vx; a.vx = va * kb + vb * ka - q * .5; b.vx = va * kb + vb * ka + q * .5; } else { const q = Math.sign(ds) || 1; a.s -= q * el * ka; b.s += q * el * kb; const va = a.v, vb = b.v, m = va * kb + vb * ka; a.v = m + (va - m) * -.15; b.v = m + (vb - m) * -.15; }
        if (rel > 2) { sparks(a, 6, .5); ctx.events.emit('chase:crash', { car: a, point: a.pos, speed: rel }); for (const c of [a, b]) { const k = rel * (c === a ? ka : kb); if (k > 5) { c.engine -= k * 9; c.wy += rnd(-1, 1) * k * .25; if (c.state === 'drive') { lose(c, 'crash'); c.t = .5; } if (k > 9 && c.kind !== 'moto' && !c.flipped && Math.random() < .55) { c.flipped = true; c.state = 'roll'; c.t = 0; c.vy = rnd(3, 5); c.wr = rnd(3, 6) * (Math.random() < .5 ? -1 : 1); c.wp = rnd(-1.4, 0); wrecked(c, 'crash'); } else if (c.kind === 'moto' && k > 3) lose(c, 'crash'); } } } }
      // nobody drives through the van
      const ds = van.s - a.s, el = van.L / 2 + rad(a, 1) - Math.abs(ds), ew = van.W / 2 + rad(a, 0) - Math.abs(van.x - a.x); if (el > 0 && ew > 0 && a.y < 1.6) { const rel = a.v - van.v; if (ew < el * .5) { const q = Math.sign(a.x - van.x) || 1; a.x += q * ew; a.vx = q * Math.abs(a.vx) * .4 + q; if (Math.abs(a.vx) > 1) van.hit(a, 0, q); } else { a.s -= Math.sign(ds) * el; if (rel > .4) { a.v = van.v - 2.5 - rel * .4; van.hit(a, rel, Math.sign(van.x - a.x)); } } }
    }
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j]; if (a.y > 1.2 || b.y > 1.2) continue; const d = Math.min(rad(a, 1) + rad(b, 1) - Math.abs(b.s - a.s), rad(a, 0) + rad(b, 0) - Math.abs(b.x - a.x)); if (d > api.contacts.worst) api.contacts.worst = d; }
  }
  const rad = (c, along) => { const s = Math.abs(Math.sin(c.yaw)), k = Math.abs(Math.cos(c.yaw)); return along ? k * c.spec.L / 2 + s * c.spec.W / 2 : k * c.spec.W / 2 + s * c.spec.L / 2; };
  function sparks(c, n, y, side = 0) { P.set(side * c.spec.W / 2, y, 0); path.point(c.s, c.x + P.x, y, P); if (P.distanceToSquared(ctx.camera.position) > 14400) return; ctx.fx.impact(P.clone(), C.set(-side * .8, .6, 0).normalize().clone(), B.copy(c.vel).normalize().clone(), 'metal'); }
  function pose(c, dt) {
    const hd = path.heading(c.s), hh = c.spec.roof / 2; path.point(c.s, c.x, 0, c.pos); c.pos.y = c.y; E.set(c.pitch, hd + c.yaw, c.roll); c.quat.setFromEuler(E);
    // turn about the body centre so a rolling car stays on the road
    A.set(0, -hh, 0).applyQuaternion(c.quat); P.set(c.pos.x + A.x, c.y + hh + A.y + (c.heave || 0), c.pos.z + A.z); if (c.kind === 'moto' && Math.abs(c.roll) > .7 && c.state !== 'roll') P.y = Math.max(P.y, .22); c.mat.compose(P, c.quat, S1); c.inv.copy(c.mat).invert();
    const sn = Math.sin(hd), cs = Math.cos(hd); c.vel.set(-sn * c.v + cs * c.vx, c.vy, -cs * c.v - sn * c.vx); if (c.state !== 'roll') c.vel.y = 0;
    for (const m of c.lamps) { m.position.set(m.side * (c.spec.W / 2 - .25), .68, -c.spec.L / 2 - .08).applyMatrix4(c.mat); m.direction.set(0, -.06, -1).transformDirection(c.mat); m.intensity = c.state === 'wreck' ? 0 : c.state === 'drive' ? 46 : 46 * (Math.random() < .8 ? 1 : .1); }
  }
  function effects(c, dt, van) {
    const near = van.s - c.s < 110; if (c.sparks > 1) { sparks(c, 2, .5, Math.sign(c.x)); c.sparks = 0; } if (!near) return; const E = ctx.fx.sys.W;
    // tyre spray off the wet road
    if (c.v > 8 && c.state !== 'roll' && (c.wet += dt * (K.low ? 14 : 34)) > 1) { c.wet = 0; for (const q of [-1, 1]) { P.set(q * c.spec.W * .42, .12, c.spec.L * .42).applyMatrix4(c.mat); E.emit({ x: P.x, y: P.y, z: P.z, vx: c.vel.x * .72 + rnd(-.5, .5), vy: rnd(.7, 1.6), vz: c.vel.z * .72 + rnd(-.5, .5), drag: .9, wind: .2, size0: .12, size1: rnd(.7, 1.2), grow: 1.4, life: rnd(.4, .75), alpha: c.state === 'drive' ? .13 : .3, tin: .05, fall: 1.4, layer: puff(), roll: rnd(0, 6), spin: rnd(-1, 1), r: .62, g: .66, b: .72, soft: .3 }); } }
    const hurt = 1 - c.engine / c.spec.engine; if (hurt > .45 || c.burnt) { if ((c.smokeT += dt * (c.fire || c.burnt ? 26 : 12) * (K.low ? .6 : 1)) > 1) { c.smokeT = 0; const f = c.fire || (c.burnt && c.t < 14); P.set(rnd(-.4, .4), c.spec.belt + .05, c.burnt ? rnd(-1, 1) : -c.spec.L * .3).applyMatrix4(c.mat); const k = c.burnt ? .5 : .8; E.emit({ x: P.x, y: P.y, z: P.z, vx: c.vel.x * k, vy: rnd(1.4, 2.6), vz: c.vel.z * k, drag: .8, buoy: .5, wind: .5, size0: .3, size1: rnd(1.3, 2.4), grow: 1.4, life: rnd(1, 2), alpha: f ? .6 : .32, tin: .08, fall: 1.4, layer: puff(), roll: rnd(0, 6), spin: rnd(-.8, .8), r: f ? .05 : .3, g: f ? .05 : .3, b: f ? .05 : .31, soft: .4, turb: .8 });
      if (f) E.emit({ x: P.x, y: P.y, z: P.z, vx: c.vel.x * .96, vy: rnd(.5, 1.2), vz: c.vel.z * .96, size0: rnd(.4, .6), size1: rnd(.7, 1.1), life: rnd(.35, .7), tin: .08, fall: .8, alpha: .85, layer: BOOK.flame, frames: BOOK.flameN, loop: 26, f0: Math.random() * 23 | 0, em: 1.2, heat: 1.1, r: .05, g: .045, b: .04, soft: .15, drag: 0 }); } }
  }
  return api;
}
