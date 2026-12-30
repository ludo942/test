import * as THREE from 'three';
import { Builder } from '../world/builder.js';
import { CARS, carBody, carGlass, carLights, carWheel, carDoors, wheelSpots } from '../world/kit/cars.js';
import { HALF } from './road.js';
import { BOOK } from '../fx/atlas.js';
import { CLOSE } from '../vehicles/index.js';
import { createGlass } from '../vehicles/glass.js';
import { createShell } from '../vehicles/shell.js';
import { createPanels } from '../vehicles/panels.js';
import { createPlates } from './trim.js';
import { createSkids } from './skids.js';

// Pursuers. Driving is simulated along the road (distance s, lateral x) with a spring body on top, then thrown into free spin, roll or wreck when it goes wrong.
const puff = () => BOOK.smoke + Math.floor(Math.random() * BOOK.smokeV) * BOOK.smokeN;
const V3 = THREE.Vector3, clamp = THREE.MathUtils.clamp, rnd = (a, b) => a + Math.random() * (b - a), CAP = 14, THROUGH = .22, BLEED = .03, LIMP = .82, WALL = HALF - .15, WIND = .87, DEAD = .012, AIM = .24, PAINT = 1.7, NEAR = 40, DETAILED = 3;   // WIND: share of the car's speed its flames keep. DEAD: what is left of a dead headlamp's light. AIM: how near the lens a round must land to put it out. PAINT: gain of a paint colour. NEAR, DETAILED: metres within which, and number of cars that, show their dense model
// crew: [pose, index of the seat, kind of soldier]
export const KINDS = {
  hatch: { ...CARS.hatch, mass: 1, tyre: 42, engine: 240, driver: 80, grip: 1.1, crew: [['leanR', 1, 'breach']], crews: [[['leanR', 1, 'rifle']]] },
  sedan: { ...CARS.sedan, mass: 1.3, tyre: 48, engine: 300, driver: 90, grip: 1, crew: [['leanR', 1, 'rifle'], ['leanL', 2, 'rifle']], crews: [[['leanR', 1, 'breach'], ['leanL', 2, 'rifle']], [['leanL', 2, 'marks']]] },
  suv: { ...CARS.armored, mass: 2.4, tyre: 230, engine: 1500, driver: 460, grip: .9, boss: true, crew: [['leanR', 1, 'rifle'], ['leanL', 2, 'breach'], ['leanR', 3, 'rifle']] },
  moto: { ...CARS.moto, belt: .8, roof: 1.2, mass: .35, tyre: 30, engine: 110, driver: 1e9, grip: 1.7, crew: [['rider', 0, 'breach'], ['pillion', 1, 'rifle']] },
};
const GONE = new THREE.Matrix4().makeScale(0, 0, 0), COLORS = [0x1c2127, 0x5b1318, 0x3a4048, 0x14304a, 0x6a6c6a, 0x23282a, 0x3f3a30], BURNT = 0x0d0c0b;

export function createCars(ctx, K, road) {
  const glows = [], root = new THREE.Group(), { path } = road, list = []; root.name = 'chase-cars'; const kinds = {}, glass = createGlass(ctx, K.resolve('car_glass'), CAP, K.low); let ids = 0;
  const M = new THREE.Matrix4(), W = new THREE.Matrix4(), T = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new V3(), S1 = new V3(1, 1, 1), A = new V3(), B = new V3(), C = new V3(), col = new THREE.Color(), hitBest = { enemy: null, part: 'torso', distance: 0, point: new V3(), normal: new V3(), surface: 'metal', stop: true };
  const inst = (geo, mat, cap, name) => { const m = new THREE.InstancedMesh(geo, mat, cap); m.name = name; m.count = 0; m.frustumCulled = false; m.castShadow = !K.low; m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData.moving = true; root.add(m); return m; };
  const proto = (f, cap, name, paint) => { const b = new Builder(5, { chunk: 1e5, alias: K.alias && { ...K.alias, ...K.alias.vehicle } }); f(b); return b.bake((n) => K.resolve(n), { split: 1e9, cell: 0 }).children.map((c) => { const m = inst(c.geometry, c.material, cap, `${name}_${c.name}`); if (paint && /^(car_white|car_v)/.test(c.name)) { m.setColorAt(0, col.setHex(0xffffff)); m.userData.tint = true; m.userData.raw = c.material; } return m; }); };
  const cast = ctx.carModels, own = [], from = (g, mat, name, tint) => { const m = inst(g.clone(), mat, CAP, name); if (tint) { m.setColorAt(0, col.setHex(0xffffff)); m.userData.tint = true; m.userData.raw = mat; } return m; };
  // body: dense level, then the light one.
  for (const k in KINDS) { const s = KINDS[k], c = cast[k];
    const q = kinds[k] = c ? { spec: s, body: [from(c.meshes.near, c.material, k, true), from(c.meshes.far, c.material, `${k}_far`, true)], glass: c.meshes.glass ? [from(c.meshes.glass, glass.material, `${k}_g`)] : [], lamps: [from(c.meshes.lamps, cast.lamp, `${k}_l`)], plate: c.plate } : { spec: s, body: proto((b) => { carBody(b, s, 'car_white'); carGlass(b, s); carDoors(b, s, 'car_white', 0); }, CAP, k, true), glass: [], lamps: proto((b) => carLights(b, s, { head: true, tail: true }), CAP, `${k}_l`) };
    q.n = q.lit = q.all = 0; q.count = [0, 0]; q.lod = !!c; q.panes = q.glass.map((m) => { m.castShadow = false; return glass.prepare(m.geometry); }); q.shell = createShell([...(c ? q.body.slice(0, 1) : q.body).map((m) => ({ geometry: m.geometry })), ...q.glass.map((m, i) => ({ geometry: m.geometry, tag: q.panes[i].tag }))]); q.solids = c ? 1 : q.body.length; }
  const rim = (g, cap, name) => [inst(g.clone(), cast.street.material, cap, name)], wheels = [rim(cast.street.meshes.wheel, 24, 'wheel'), proto((b) => carWheel(b, CARS.moto, 1), 24, 'mwheel'), rim(cast.street.meshes.wheel_far, 60, 'wheel_far')], CAPS = [24, 24, 60], wn = [0, 0, 0], spots = {}; for (const k in KINDS) spots[k] = wheelSpots(KINDS[k]);
  const blob = inst(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec2 q; void main(){ q=uv*2.-1.; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 q; void main(){ vec2 d=max(abs(q)-vec2(.55),0.)/.45; float a=1.-clamp(length(d),0.,1.); gl_FragColor=vec4(0.,0.,0.,a*a*.78); }' }), CAP * 2, 'chase_contact'); blob.castShadow = false; let bn = 0;
  // Middle of the front lens on the right-hand side, read from the lamp geometry itself.
  for (const k in kinds) { const q = kinds[k], lo = new V3(9, 9, 9), hi = new V3(-9, -9, -9), bike = k === 'moto'; for (const m of q.lamps) { const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) { P.fromBufferAttribute(a, i); if (P.z < -q.spec.L * .3 && (bike || P.x > .2)) { lo.min(P); hi.max(P); } } } q.lens = hi.x < lo.x ? new V3(bike ? 0 : q.spec.W / 2 - .3, .68, -q.spec.L / 2) : new V3(bike ? 0 : (lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z); }
  for (const k in kinds) kinds[k].glow = kinds[k].lamps.map((m) => dimmed(m));
  const plates = createPlates(kinds, CAP); root.add(plates.mesh);
  const skids = createSkids(root), panels = createPanels(ctx, K, kinds, root, glass, CAP), bk = ctx.lighting.lamps, white = new THREE.Color(), away = new V3();

  // Each headlamp of each car can flicker or go dark on its own: two shares of light per instance.
  function dimmed(mesh) {
    const m = mesh.material, keep = m.userData; m.userData = {}; const c = m.clone(), prev = m.onBeforeCompile, was = m.customProgramCacheKey.call(m); m.userData = keep; c.userData = Object.fromEntries(Object.entries(keep).filter(([, v]) => typeof v !== 'object')); const at = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 2).fill(1), 2).setUsage(THREE.DynamicDrawUsage); mesh.geometry.setAttribute('aGlow', at); mesh.material = c; glows.push(c);
    c.onBeforeCompile = function (s, r) { prev.call(this, s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aGlow; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = position.z > 0. || abs(position.x) < .1 ? 1. : position.x < 0. ? aGlow.x : aGlow.y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vGlow;'); };
    c.customProgramCacheKey = () => `${was}|glow`; return at;
  }
  function emitImpact(point, normal, surface, dir) { ctx.fx.impact(point, normal, dir, surface); ctx.events.emit('chase:hit', { point, normal, surface, direction: dir }); }
  const api = {
    root, list, glass, panels, kinds, contacts: { car: 0, wall: 0, worst: 0 }, stats: { spawned: 0, wrecked: 0 },
    spawn(kind, s, x, van, o = {}) {
      const spec = KINDS[kind], c = { id: ++ids, kind, spec, s, x, v: o.v ?? van.v, vx: 0, y: 0, vy: 0, yaw: 0, wy: 0, pitch: 0, wp: 0, roll: 0, wr: 0, bob: Math.random() * 9, spin: 0, steer: 0, motion: 'drive', state: 'intact', by: null, byAt: -99, t: 0, gap: o.gap ?? 14, lane: x, laneAt: 0, mode: 'chase', modeT: 0, engine: spec.engine, driver: spec.driver, tyres: spec.axle.flatMap(() => [spec.tyre, spec.tyre]), flat: 0, fire: 0, smokeT: 0, crew: [], color: o.color ?? (spec.boss ? 0x15181c : COLORS[ids % COLORS.length]), burnt: false, done: false, blown: false, pos: new V3(), quat: new THREE.Quaternion(), mat: new THREE.Matrix4(), inv: new THREE.Matrix4(), vel: new V3(), lamps: [], glow: [1, 1], out: 0, drag: 0, dim: ids % 2 ? 1 : -1, zones: [], ramAt: 0, pull: 0, sparks: 0, hits: 0, wet: 0 };
      const zone = (id, x0, y0, z0, x1, y1, z1) => { const z = { id, car: c, isVehicle: true, min: [x0, y0, z0], max: [x1, y1, z1], alive: true, position: c.pos, damage: (n, h) => api.damage(c, z, n, h) }; c.zones.push(z); }, w = spec.W / 2, l = spec.L / 2, e = .06;
      if (kind === 'moto') { zone('body', -.24, .2, -l, .24, 1, l); spec.axle.forEach((z, i) => { const t = `tyre${i * 2}`; zone(t, -.16, 0, z - .36, .16, .66, z + .36); }); }
      else { zone('body', -w, .2, -l, w, spec.belt, l); zone('body', -spec.rw, spec.belt, spec.cab[1], spec.rw, spec.roof, spec.cab[3]); zone('engine', -w * .9, .32, -l - e, w * .9, spec.belt + .05, spec.cab[0]); zone('driver', -spec.rw - .06, spec.belt - .04, spec.cab[0] + .1, 0, spec.roof, spec.cab[1] + .7); zone('glass', 0, spec.belt, spec.cab[0] + .12, spec.rw + .06, spec.roof, spec.cab[1] + .6); spec.axle.forEach((z, i) => [-1, 1].forEach((q, j) => zone(`tyre${i * 2 + j}`, q * w - .3 - (q > 0 ? 0 : e * 2), 0, z - spec.r - .1, q * w + .3 - (q > 0 ? .0 : .0) + (q > 0 ? e * 2 : 0) - (q < 0 ? 0 : .0), spec.r * 2 + .1, z + spec.r + .1))); }
      for (const q of kind === 'moto' ? [0] : [-1, 1]) { const m = bk.add({ position: new V3(), color: 0xdfe8ff, intensity: 0, range: kind === 'moto' ? 30 : 34, angle: .5, size: .55 }); m.side = q; c.lamps.push(m); }
      c.anchor = new THREE.Object3D(); c.anchor.matrixAutoUpdate = c.anchor.matrixWorldAutoUpdate = false; c.anchor.matrix = c.anchor.matrixWorld = c.mat; glass.take(c); panels.take(c); c.tint = new THREE.Color(c.color).multiplyScalar(PAINT); pose(c, 0); list.push(c); api.stats.spawned++; return c;
    },
    damage(c, z, n, h) {
      const dir = h?.direction, blast = h?.kind === 'explosion'; if (h?.point && dir && !blast) { const m = dirNormal(c, h); emitImpact(h.point, m, h.surface || 'metal', dir); }
      if (h?.pane >= 0) { const broken = glass.hit(c, h.pane, h.paneX, h.paneY, clamp(n / 28, .6, 2)); shattered(c, h.pane, h.point, h.normal, broken); if (z.id === 'driver') n *= THROUGH; } else if (h?.point && !blast && h.kind !== 'flesh' && c.kind !== 'moto') panels.mark(c, h.point, h.normal || dirNormal(c, h));
      if (blast && h.struck && h.point && !c.blown) panels.mark(c, h.spot || h.point, h.spotNormal || C.set(0, 1, 0), true); if (blast && n > 60) burst(c, n > 200 ? 1 : .6);
      const by = h?.by || (blast ? 'explosion' : h ? 'bullet' : null); if (h?.point) ctx.events.emit('vehicle:hit', { vehicle: c, zone: z.id, point: h.point, normal: h.normal || dirNormal(c, h), critical: !c.done && (z.id === 'engine' || z.id === 'driver' || !!h.struck), surface: blast ? 'metal' : h.surface || 'metal' });
      if (c.motion === 'wreck') return; if (h?.point && !blast && c.lamps.length) lampHit(c, h, dir); if (by && by !== 'mate' && !c.done) { c.by = by; c.byAt = ctx.time; } c.hits++; c.bobV = (c.bobV || 0) - .12; ctx.events.emit('chase:damage', { car: c, zone: z.id });
      if (z.id.startsWith('tyre')) { const i = +z.id.slice(4); if (c.tyres[i] > 0 && (c.tyres[i] -= n) <= 0) blow(c, i); } else if (z.id === 'driver') { if (c.driver > 0 && (c.driver -= n) <= 0) { c.man?.kill(h); lose(c, 'driver'); } } else c.engine -= n * (z.id === 'engine' ? 1 : blast ? 1 : .3);
      if (c.engine <= 0 && !c.fire && !c.blown) { c.fire = 1e-3; c.fuse = blast && h.struck ? .02 : blast && c.engine < -c.spec.engine * .5 ? rnd(.12, .35) : c.kind === 'moto' ? .3 : rnd(1.6, 3); ctx.events.emit('chase:fire', { car: c }); } else if (c.fire && blast && h.struck) c.fuse = Math.min(c.fuse, c.fire + .02);
      const was = c.state; ctx.vehicles?.grade(c); if (c.state !== was) worsen(c, z, h);
    },
    explode(c, launch = 1) {
      if (c.blown) return; c.blown = true; if (c.kind === 'moto') c.tint.setHex(BURNT).multiplyScalar(PAINT); c.burnt = true; c.engine = 0; burst(c, 1); c.man?.gone(); A.copy(c.pos); A.y += .5; ctx.weapons.explode(A, { radius: 6.5, inner: 1.6, damage: 70, source: 'chase', kind: 'vehicle' }); for (const m of c.lamps) m.remove(); c.lamps.length = 0; for (const z of c.zones) z.alive = z.id === 'body';
      c.motion = 'roll'; c.t = 0; c.vy = (c.kind === 'moto' ? 6 : 5) * launch; c.wr = (c.kind === 'moto' ? rnd(2.2, 4.6) : rnd(.9, 3)) * (Math.random() < .5 ? -1 : 1); c.wp = c.kind === 'moto' ? rnd(-1.6, .4) : rnd(-1.1, -.3); c.wy = rnd(-1.2, 1.2); strip(c); panels.drop(c); wrecked(c, 'explosion');
    },
    // Nearest vehicle zone along a ray.
    raycast(o, d, max) {
      let best = null, bt = max;
      for (const c of list) {
        A.subVectors(c.pos, o); const t0 = A.dot(d), R = c.spec.L * .62; if (t0 < -R || t0 > bt + R || A.lengthSq() - t0 * t0 > R * R) continue; A.copy(o).applyMatrix4(c.inv); B.copy(d).transformDirection(c.inv);
        let cand = null, ct = bt, cx = 0; for (const z of c.zones) { let a = 0, b = bt, ax = -1; for (let i = 0; i < 3; i++) { const p = A.getComponent(i), v = B.getComponent(i); if (Math.abs(v) < 1e-7) { if (p < z.min[i] || p > z.max[i]) { b = -1; break; } continue; } let u = (z.min[i] - p) / v, w = (z.max[i] - p) / v; if (u > w) { const k = u; u = w; w = k; } if (u > a) { a = u; ax = i; } if (w < b) b = w; if (a > b) break; } if (a > b || ax < 0) continue; if (a < ct - (z.id === 'body' ? 0 : -.12)) { ct = Math.min(a, ct); cand = z; cx = ax; } }
        if (!cand) continue; const tyre = cand.id.startsWith('tyre'), q = tyre ? null : kinds[c.kind].shell.trace(A, B, bt, c.gone, c.off ? (x, y, zz, ny) => { const p = panels.region(c.kind, x, y, zz, ny); return p < 0 || !(c.off >> p & 1); } : null); if (!tyre && !q) continue; const at = tyre ? ct : q.t; if (at >= bt) continue; bt = at; best = cand; hitBest.distance = at; hitBest.pane = -1; hitBest.surface = 'metal';
        if (tyre) C.set(0, 0, 0).setComponent(cx, -Math.sign(B.getComponent(cx))); else { C.copy(q.normal); if (q.tag) { const [px, py] = kinds[c.kind].panes[q.part - kinds[c.kind].solids].coord(q); hitBest.pane = q.tag - 1; hitBest.paneX = px; hitBest.paneY = py; hitBest.surface = 'glass'; if (best.id === 'body') best = c.zones.find((z) => z.id === 'glass') || best; } } hitBest.normal.copy(C).transformDirection(c.mat);
      }
      if (!best) return null; hitBest.enemy = best; hitBest.point.copy(o).addScaledVector(d, hitBest.distance); return { ...hitBest, point: hitBest.point.clone(), normal: hitBest.normal.clone() };
    },
    remove(c) { for (const m of c.lamps) m.remove(); c.lamps.length = 0; const i = list.indexOf(c); if (i >= 0) list.splice(i, 1); ctx.vehicles?.drop(c); c.man?.gone(); glass.give(c); panels.drop(c); },
    clear() { while (list.length) api.remove(list[0]); panels.clear(); skids.clear(); for (const k in kinds) for (const m of [...kinds[k].body, ...kinds[k].lamps, ...kinds[k].glass]) m.count = 0; },
    update(dt, van) {
      if (!(dt > 0)) { for (const c of list) pose(c, 0); return; }
      const n = Math.max(1, Math.ceil(dt / (1 / 60) - .01)), h = dt / n; for (let i = 0; i < n; i++) { for (const c of list) step(c, h, van); collide(h, van); }
      for (const c of list) { pose(c, dt); panels.update(c, dt); effects(c, dt, van); } panels.step(dt, (p) => away.subVectors(p, van.pos).lengthSq() > 2e4);
    },
    // Writes every instance: pursuers first, then the parked ones of the road.
    draw() {
      for (const k in kinds) { const q = kinds[k]; q.n = q.lit = q.count[0] = q.count[1] = 0; } rank(); wn[0] = wn[1] = wn[2] = bn = 0; plates.begin(); panels.begin(); for (const c of list) { panels.car(c); emit(c.kind, c.mat, c.burnt && c.kind === 'moto' ? BURNT : c.color, c.spin, c.steer, !c.blown && c.motion !== 'wreck', c.flat, c.tyres, c.y > .3 ? 0 : 1, c); }
      for (const d of road.dress) { path.point(d.s, d.x, 0, P); M.compose(P, Q.setFromEuler(E.set(0, path.heading(d.s) + d.ry, 0)), S1); emit(d.kind, M, COLORS[d.seed % COLORS.length], 0, .1, false, 0, null, 1); }
      plates.end(); panels.end((m, rr, w) => { if (wn[2] < CAPS[2]) { W.copy(m).scale(A.set(w / .24, rr / .35, rr / .35)); for (const x of wheels[2]) x.setMatrixAt(wn[2], W); wn[2]++; } });
      for (const k in kinds) { const q = kinds[k]; for (let i = 0; i < q.body.length; i++) { const m = q.body[i], n = q.lod ? q.count[i] : q.n; if (m.geometry.attributes.aPick) m.geometry.attributes.aPick.needsUpdate = true; m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } for (const m of q.glass) { m.count = q.n; m.visible = q.n > 0; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aSlot.needsUpdate = true; } for (const m of q.lamps) { m.count = q.lit; m.visible = q.lit > 0; m.instanceMatrix.needsUpdate = m.geometry.attributes.aGlow.needsUpdate = true; } } for (let i = 0; i < 3; i++) for (const m of wheels[i]) { m.count = wn[i]; m.visible = wn[i] > 0; m.instanceMatrix.needsUpdate = true; } blob.count = bn; blob.visible = bn > 0; blob.instanceMatrix.needsUpdate = true;
    },
    dispose() { api.clear(); glass.dispose(); panels.dispose(); skids.dispose(); plates.dispose(); for (const m of glows) m.dispose(); root.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.dispose?.(); } }); blob.material.dispose(); root.removeFromParent(); },
  };
  // Squared distance up to which cars are drawn dense: never more than a few at once.
  const near3 = new Float64Array(DETAILED); let cut = 0; const toEye = (m) => { const e = m.elements, p = ctx.camera.position; return (e[12] - p.x) ** 2 + (e[14] - p.z) ** 2; }, take = (d) => { for (let i = 0; i < DETAILED; i++) if (d < near3[i]) { near3.copyWithin(i + 1, i); near3[i] = d; return; } };
  function rank() { near3.fill(NEAR * NEAR); for (const c of list) if (c.kind !== 'moto') take(toEye(c.mat)); for (const d of road.dress) { path.point(d.s, d.x, 0, P); take((P.x - ctx.camera.position.x) ** 2 + (P.z - ctx.camera.position.z) ** 2); } cut = near3[DETAILED - 1] * 1.0001; }
  function emit(kind, mat, color, spin, steer, lit, flat, tyres, ground, c = null) {
    const k = kinds[kind], s = k.spec; if (k.n >= CAP) return; const i = k.n++, far = k.lod && toEye(mat) > cut ? 1 : 0; for (let b = k.lod ? far : 0; b < (k.lod ? far + 1 : k.body.length); b++) { const m = k.body[b]; const i = k.lod ? k.count[far]++ : k.n - 1; m.setMatrixAt(i, mat); if (m.geometry.attributes.aPick) m.geometry.attributes.aPick.array[i] = c ? c.off + (c.burnt ? 32 : 0) : 0; if (m.userData.tint) m.setColorAt(i, col.setHex(color).multiplyScalar(PAINT)); } for (const m of k.glass) { m.setMatrixAt(i, mat); m.geometry.attributes.aSlot.array[i] = c ? c.slot : glass.blank; } if (c && !c.burnt) plates.add(kind, mat, c.id, c.off >> 4 & 1 ? c.parts.find((p) => p.r === 4)?.m ?? GONE : null); if (lit) { for (const m of k.lamps) m.setMatrixAt(k.lit, mat); for (const a of k.glow) { a.array[k.lit * 2] = c ? c.glow[0] : DEAD; a.array[k.lit * 2 + 1] = c ? c.glow[1] : DEAD; } k.lit++; }
    const bike = kind === 'moto' ? 1 : 0, sc = bike ? 1 : s.r / .35, wk = bike || far * 2, cap = CAPS[wk], W0 = wheels[wk];
    for (let w = 0; w < spots[kind].length; w++) { if (wn[wk] >= cap) break; if (c && c.lost === w) continue; const [x, y, z, q, steers] = spots[kind][w], dead = tyres && tyres[bike ? w * 2 : w] <= 0, f = sc * (dead ? .86 : 1); E.set(-spin * q, (q < 0 ? Math.PI : 0) + (steers ? steer : 0), 0); P.set(x, y - (dead ? s.r * .22 : 0), z); T.compose(P, Q.setFromEuler(E), A.set(bike ? 1 : s.tw / .24, f, f)); W.multiplyMatrices(mat, T); for (const m of W0) m.setMatrixAt(wn[wk], W); wn[wk]++; }
    if (ground && bn < CAP * 2) { T.makeScale(s.W * 1.28, 1, s.L * 1.12); W.multiplyMatrices(mat, T); W.elements[13] = .012; blob.setMatrixAt(bn++, W); }
  }
  function lampHit(c, h, dir) { const e = kinds[c.kind].lens; A.copy(h.point).applyMatrix4(c.inv); if (A.z > e.z + .4 || Math.abs(A.y - e.y) > AIM * .7) return; for (const q of [-1, 1]) if (!(c.out >> (q > 0 ? 1 : 0) & 1) && Math.abs(A.x - q * e.x) < AIM) { c.out |= q > 0 ? 2 : 1; ctx.fx.impact(h.point, h.normal || dirNormal(c, h), dir, 'glass'); } }
  // A pane was struck or fell out: `shattered` tells the others, `burst` empties a car of its glass.
  function shattered(c, pane, point, normal, broken) { if (broken) c.bobV = (c.bobV || 0) - .1; ctx.events.emit('vehicle:glass', { vehicle: c, pane, point, normal, velocity: c.vel, broken }); }
  function burst(c, share) { for (const g of kinds[c.kind].panes) for (const p of g.panes) if (Math.random() <= share && glass.smash(c, p.id)) { P.set(p.x, (c.spec.belt + c.spec.roof) / 2, p.z).applyMatrix4(c.mat); C.set(p.side ? Math.sign(p.x) : 0, 0, p.side ? 0 : p.id ? 1 : -1).transformDirection(c.mat); shattered(c, p.id, P.clone(), C.clone(), true); } }
  // Each worse state shows: steam and a sprung bonnet, then flames, a loose door and no more power.
  function worsen(c, z, h) {
    if (c.kind === 'moto' || c.blown) return; const q = h?.point ? A.copy(h.point).applyMatrix4(c.inv).x < 0 ? 1 : 2 : 1 + (Math.random() < .5 ? 0 : 1);
    if (c.state === 'damaged' && z.id === 'engine' && Math.random() < .5) panels.open(c, 0); if (c.state === 'damaged' && Math.random() < .6) panels.open(c, 4); if (c.state === 'critical') { panels.open(c, 4); panels.open(c, 0); c.tearAt = c.t + rnd(1.5, 4); if (c.spec.boss || Math.random() < .5) panels.open(c, q); }
  }
  function strip(c) { if (c.kind === 'moto') return; const q = Math.random() < .5 ? 1 : 2; panels.open(c, 0, .95, 5); panels.fold(c); panels.open(c, q, 1.2, 6); if (Math.random() < .5) panels.open(c, 3, 1.1, 4); if (Math.random() < .5) panels.tear(c, 4); else panels.open(c, 4); panels.chips(c); if (Math.random() < .35) panels.wheel(c, Math.floor(Math.random() * 4), spots[c.kind]); }
  const dirNormal = (c, h) => h.normal ? h.normal.clone() : A.copy(h.direction).negate().clone();
  function crewOut(c, dir) { for (const m of c.crew) if (m.e.alive) m.kill(dir); }
  function wrecked(c, why) { if (c.done) return; c.done = true; api.stats.wrecked++; crewOut(c, why); const by = c.by && ctx.time - c.byAt < 8 ? c.by : why === 'explosion' ? 'explosion' : 'crash'; ctx.vehicles?.grade(c); ctx.events.emit('chase:wreck', { car: c, why, point: c.pos.clone(), by, close: c.pos.distanceTo(ctx.camera.position) < CLOSE }); }
  function blow(c, i) { c.flat++; ctx.events.emit('chase:tyre', { car: c, point: c.pos.clone() }); P.set((i % 2 ? 1 : -1) * c.spec.W / 2, .2, c.spec.axle[i >> 1] || 0).applyMatrix4(c.mat); ctx.fx.impact(P.clone(), new V3(0, 1, 0), C.set(0, -1, 0), 'dirt'); c.pull = i % 2 ? 1 : -1; if (!c.spec.boss || c.flat >= 2) lose(c, 'tyre'); else c.wy += c.pull * -.5; }
  function lose(c, why) { if (c.motion !== 'drive') return; c.motion = 'loose'; c.t = 0; c.why = why; c.pull ||= Math.random() < .5 ? -1 : 1; if (why === 'driver') c.pull = c.x > 0 ? 1 : -1; ctx.events.emit('chase:skid', { car: c, point: c.pos }); }
  api.lose = lose; api.crewOut = crewOut;

  function step(c, h, van) {
    const s = c.spec; c.t += h; c.modeT += h; const v0 = c.v, vx0 = c.vx;
    if (c.motion === 'drive') {
      // speed: hold the wanted gap behind the van; brake hard for anything in the way
      const lim = c.mode === 'flee' ? 12 : 60; let want = van.v + clamp((van.s - c.gap - c.s) * .55, -8, c.mode === 'ram' ? 7 : 8.5), tx = c.lane + Math.sin(c.bob * .7) * .35, urgent = 1; if (c.mode === 'flee') want = Math.min(want, lim); const hurt = c.state === 'critical' && c.kind !== 'moto'; if (hurt) { if (!s.boss) want = Math.min(want, van.v * LIMP + Math.sin(c.bob * 2.3) * 2); tx += Math.sin(c.bob * 1.9) * (s.boss ? .5 : 1.1); if (!c.fire && (c.engine -= s.engine * (s.boss ? BLEED * .15 : BLEED) * h) <= 0) api.damage(c, c.zones[0], 0, null); if (c.tearAt && c.t > c.tearAt) { c.tearAt = 0; panels.fold(c); } }
      for (const o of list) { if (o === c) continue; const ds = o.s - c.s, close = c.v - o.v, need = (s.W + o.spec.W) / 2 + .45, dx = c.x - o.x; if (ds > 0 && ds < 7 + Math.max(0, close) * 1.7 && Math.abs(tx - o.x) < need) { const side = Math.abs(dx) > .2 ? Math.sign(dx) : c.id % 2 ? 1 : -1; let to = o.x + side * (need + .3); if (Math.abs(to) > WALL - s.W / 2) to = o.x - side * (need + .3); tx = to; urgent = close > 8 ? 3 : 1.3; if (Math.abs(dx) < need && ds < 4.5 + (s.L + o.spec.L) / 2 && o.v > 5) want = Math.min(want, o.v - 1.5); } }
      const a = clamp((want - c.v) * 2.4, -10, 6.5 * s.grip); c.v = Math.max(0, c.v + a * h); const lim2 = WALL - s.W / 2 - .1; tx = clamp(tx, -lim2, lim2);
      c.vx += clamp((tx - c.x) * 1.9 * urgent - c.vx * 2.3, -5.5 * s.grip * urgent, 5.5 * s.grip * urgent) * h; c.vx = clamp(c.vx, -3.4 * urgent, 3.4 * urgent); c.yaw += (-Math.atan2(c.vx, Math.max(c.v, 9)) * 1.5 - c.yaw) * (1 - Math.exp(-9 * h)); c.steer += (clamp(-(c.vx - vx0) / h * .045, -.4, .4) - c.steer) * (1 - Math.exp(-8 * h)); c.brake = a < -3.5;
    } else if (c.motion === 'loose') {
      // fighting it: growing fishtail towards one side
      const k = Math.min(1, c.t / .9); c.v = Math.max(0, c.v - (3 + 5 * k) * h); c.vx += c.pull * (3 + 7 * k) * h; c.yaw += (-c.pull * .35 * k + Math.sin(c.t * 13) * .16 * k - c.yaw) * (1 - Math.exp(-10 * h)); c.steer = c.pull * .35; if (c.t > (c.why === 'tyre' ? .75 : 1.5)) { c.motion = 'spin'; c.t = 0; c.wy = -c.pull * rnd(1.6, 3.4); }
    } else if (c.motion === 'spin') {
      const mu = (c.kind === 'moto' ? 6.5 : 7.5) + Math.max(0, c.t - 5) * 4, sp = Math.hypot(c.v, c.vx); if (sp > .01) { const f = Math.max(0, 1 - mu * h / sp); c.v *= f; c.vx *= f; } c.yaw += c.wy * h; c.wy *= Math.exp(-.35 * h); if (sp < 9) c.wy *= Math.exp(-2.5 * h); if (c.kind === 'moto') { c.roll += (Math.sign(c.pull || 1) * -1.42 - c.roll) * (1 - Math.exp(-9 * h)); }
      if (!c.done && c.t > .5) wrecked(c, 'crash'); if (sp < .4) { c.motion = 'wreck'; c.v = c.vx = c.wy = 0; if (!c.done) wrecked(c, 'crash'); }
    } else if (c.motion === 'roll') {
      c.vy -= 15 * h; c.y += c.vy * h; c.roll += c.wr * h; c.pitch += c.wp * h; c.yaw += c.wy * h; const hw = s.W / 2, hh = s.roof / 2, lift = Math.abs(Math.sin(c.roll)) * hw + Math.abs(Math.cos(c.roll)) * hh + Math.abs(Math.sin(c.pitch)) * s.L * .42 - hh;       // body centre height that keeps every corner above the road
      if (c.y < lift) { c.y = lift; const hit = -c.vy; if (hit > 1.5) { c.vy = hit * .28; ctx.events.emit('chase:crash', { car: c, point: c.pos, speed: hit + c.v * .15 }); sparks(c, 5, c.pos.y + .1); } else c.vy = 0; const f = Math.exp(-(hit > 1.5 ? .25 : 1.3 * h)); c.v *= Math.max(0, 1 - (hit > 1.5 ? .12 : 0)); c.wr *= f; c.wp *= Math.exp(-(hit > 1.5 ? .7 : 5 * h)); c.wy *= f; c.pitch *= Math.exp(-5 * h); const sp = Math.hypot(c.v, c.vx), fr = Math.max(0, 1 - 7 * h / Math.max(sp, .01)); c.v *= fr; c.vx *= fr; if (Math.abs(c.wr) < 2.2) { const to = Math.round(c.roll / Math.PI) * Math.PI; c.roll += (to - c.roll) * (1 - Math.exp(-5 * h)); c.wr *= Math.exp(-4 * h); } if (sp < .5 && Math.abs(c.wr) < .3 || c.t > 6.5 && sp < 6) { c.motion = 'wreck'; c.v = c.vx = c.wr = c.wy = c.wp = 0; c.roll = Math.round(c.roll / Math.PI) * Math.PI; c.pitch = 0; c.y = 0; } }
    }
    c.s += c.v * h; c.x += c.vx * h;
    // side walls
    const ext = Math.abs(Math.cos(c.yaw)) * s.W / 2 + Math.abs(Math.sin(c.yaw)) * s.L / 2, over = Math.abs(c.x) + ext - WALL - .3;
    if (over > 0) { const q = Math.sign(c.x), imp = c.vx * q; c.x -= q * over; if (imp > 0) { c.vx = -c.vx * .32; api.contacts.wall++; sparks(c, Math.min(10, 2 + imp * 2), .5, q); if (imp > 1.2) ctx.events.emit('chase:crash', { car: c, point: c.pos, speed: imp * 1.6 }); if (c.motion !== 'drive') { c.v *= .86; c.wy += q * rnd(.8, 2.2); if (c.motion === 'loose') { c.motion = 'spin'; c.t = 0; } if (c.motion === 'spin' && c.v > 15 && c.kind !== 'moto' && imp > 2 && Math.random() < .6 && !c.flipped) { c.flipped = true; c.motion = 'roll'; c.t = 0; c.vy = rnd(2.6, 4.2); c.wr = q * rnd(3.4, 5.8); wrecked(c, 'crash'); } } } else if (c.v > 4) c.sparks += h * 30; }
    // body on springs: squat, dive, lean out of the turn, road texture
    c.bob += h * (1 + c.v * .02); if (c.motion === 'drive' || c.motion === 'loose') { const ax = (c.vx - vx0) / h, al = (c.v - v0) / h, bike = c.kind === 'moto'; const wr = bike ? clamp(-ax * .085, -.55, .55) : clamp(ax * .016, -.11, .11) + (c.flat ? c.pull * -.05 : 0), wp = clamp(al * .0065, -.07, .05); c.wr += ((wr - c.roll) * 90 - c.wr * 11) * h; c.roll += c.wr * h; c.wp += ((wp - c.pitch) * 80 - c.wp * 8) * h; c.pitch += c.wp * h; c.bobV = (c.bobV || 0) + (-(c.heave || 0) * 140 - (c.bobV || 0) * 9 + (Math.random() - .5) * c.v * .55) * h; c.heave = clamp((c.heave || 0) + c.bobV * h, -.05, .05); } else if (c.motion === 'spin') { c.roll *= c.kind === 'moto' ? 1 : Math.exp(-3 * h); c.pitch *= Math.exp(-4 * h); }
    c.spin += c.v / s.r * h * (c.motion === 'drive' ? 1 : .3); if (c.fire) { c.fire += h; if (c.fire > c.fuse) api.explode(c); }
  }
  function collide(h, van) {
    api.contacts.worst = 0;
    for (let i = 0; i < list.length; i++) { const a = list[i];
      for (let j = i + 1; j < list.length; j++) { const b = list[j], ds = b.s - a.s, dx = b.x - a.x, el = (rad(a, 1) + rad(b, 1)) - Math.abs(ds), ew = (rad(a, 0) + rad(b, 0)) - Math.abs(dx); if (el <= 0 || ew <= 0 || a.y > 1.2 || b.y > 1.2) continue; if (down(a) || down(b)) { const c = down(a) ? b : a; if (!down(c) && c.kind !== 'moto') c.bobV = (c.bobV || 0) + 9 * h; continue; }
        const av = Math.abs(a.v), bv = Math.abs(b.v), ax0 = Math.abs(a.vx), bx0 = Math.abs(b.vx), ma = a.spec.mass, mb = b.spec.mass, ka = mb / (ma + mb), kb = 1 - ka, rel = Math.hypot(a.v - b.v, a.vx - b.vx); api.contacts.car++;
        if (ew < el) { const q = Math.sign(dx) || 1; a.x -= q * ew * ka; b.x += q * ew * kb; const va = a.vx, vb = b.vx; a.vx = va * kb + vb * ka - q * .5; b.vx = va * kb + vb * ka + q * .5; } else { const q = Math.sign(ds) || 1; a.s -= q * el * ka; b.s += q * el * kb; const va = a.v, vb = b.v, m = va * kb + vb * ka; a.v = m + (va - m) * -.15; b.v = m + (vb - m) * -.15; }
        if (a.done) { a.v = clamp(a.v, -av, av); a.vx = clamp(a.vx, -ax0, ax0); } if (b.done) { b.v = clamp(b.v, -bv, bv); b.vx = clamp(b.vx, -bx0, bx0); }     // a wreck never gains speed from a contact
        if (rel > 2) { if (rel > 4) for (const c of [a, b]) { const o = c === a ? b : a, side = Math.abs(o.s - c.s) < c.spec.L * .5; if (Math.random() < .5) panels.open(c, side ? o.x < c.x ? 1 : 2 : o.s > c.s ? 0 : 3); } sparks(a, 6, .5); ctx.events.emit('chase:crash', { car: a, point: a.pos, speed: rel }); for (const c of [a, b]) { const k = rel * (c === a ? ka : kb); if (k > 5) { c.engine -= k * 9; c.wy += rnd(-1, 1) * k * .25; if (c.motion === 'drive') { lose(c, 'crash'); c.t = .5; } if (k > 9 && c.kind !== 'moto' && !c.flipped && Math.random() < .55) { c.flipped = true; c.motion = 'roll'; c.t = 0; c.vy = rnd(3, 5); c.wr = rnd(3, 6) * (Math.random() < .5 ? -1 : 1); c.wp = rnd(-1.4, 0); wrecked(c, 'crash'); } else if (c.kind === 'moto' && k > 3) lose(c, 'crash'); } } } }
      // nobody drives through the van
      const ds = van.s - a.s, el = van.L / 2 + rad(a, 1) - Math.abs(ds), ew = van.W / 2 + rad(a, 0) - Math.abs(van.x - a.x); if (el > 0 && ew > 0 && a.y < 1.6) { const rel = a.v - van.v; if (ew < el * .5) { const q = Math.sign(a.x - van.x) || 1; a.x += q * ew; a.vx = q * Math.abs(a.vx) * .4 + q; if (Math.abs(a.vx) > 1) van.hit(a, 0, q); } else { a.s -= Math.sign(ds) * el; if (rel > .4) { a.v = van.v - 2.5 - rel * .4; van.hit(a, rel, Math.sign(van.x - a.x)); } } }
    }
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j]; if (a.y > 1.2 || b.y > 1.2 || down(a) || down(b)) continue; const d = Math.min(rad(a, 1) + rad(b, 1) - Math.abs(b.s - a.s), rad(a, 0) + rad(b, 0) - Math.abs(b.x - a.x)); if (d > api.contacts.worst) api.contacts.worst = d; }
  }
  const down = (c) => c.kind === 'moto' && c.done;                         // a fallen motorcycle is driven over, never pushed
  const rad = (c, along) => { const s = Math.abs(Math.sin(c.yaw)), k = Math.abs(Math.cos(c.yaw)); return along ? k * c.spec.L / 2 + s * c.spec.W / 2 : k * c.spec.W / 2 + s * c.spec.L / 2; };
  function sparks(c, n, y, side = 0) { P.set(side * c.spec.W / 2, y, 0); path.point(c.s, c.x + P.x, y, P); if (P.distanceToSquared(ctx.camera.position) > 14400) return; ctx.fx.impact(P.clone(), C.set(-side * .8, .6, 0).normalize().clone(), B.copy(c.vel).normalize().clone(), 'metal'); }
  function pose(c, dt) {
    const hd = path.heading(c.s), hh = c.spec.roof / 2; path.point(c.s, c.x, 0, c.pos); c.pos.y = c.y; E.set(c.pitch, hd + c.yaw, c.roll); c.quat.setFromEuler(E);
    // turn about the body centre so a rolling car stays on the road
    A.set(0, -hh, 0).applyQuaternion(c.quat); P.set(c.pos.x + A.x, c.y + hh + A.y + (c.heave || 0), c.pos.z + A.z); if (c.kind === 'moto' && Math.abs(c.roll) > .7 && c.motion !== 'roll') P.y = Math.max(P.y, .22); c.mat.compose(P, c.quat, S1); c.inv.copy(c.mat).invert();
    const sn = Math.sin(hd), cs = Math.cos(hd); c.vel.set(-sn * c.v + cs * c.vx, c.vy, -cs * c.v - sn * c.vx); if (c.motion !== 'roll') c.vel.y = 0;
    for (const m of c.lamps) { const e = kinds[c.kind].lens, i = m.side > 0 ? 1 : 0; m.position.set(m.side * e.x, e.y, e.z - .02).applyMatrix4(c.mat); m.direction.set(0, -.06, -1).transformDirection(c.mat); const k = c.motion === 'wreck' || c.out >> i & 1 ? 0 : c.motion === 'drive' ? (c.state !== 'intact' && m.side === c.dim ? (Math.sin(c.bob * 37) + Math.sin(c.bob * 91) > .9 ? .65 : 0) : 1) * (c.mode === 'warn' ? Math.sin(c.modeT * 24) > 0 ? 1.6 : .05 : 1) : Math.random() < .8 ? 1 : .1; m.intensity = 46 * k; c.glow[i] = Math.max(DEAD, k); }
  }
  // Sliding wheels leave rubber: all four of a car, the two of a motorcycle; a rolling shell scrapes one wide line.
  function rubber(c) {
    const roll = c.motion === 'roll', on = c.v > 5 && c.y < .06 && (c.motion === 'loose' || c.motion === 'spin' || roll); if (!on) { if (c.rubber) for (const f of c.rubber) f.set = false; return; } const at = spots[c.kind]; c.rubber ||= at.map(() => ({ x: 0, z: 0, set: false }));
    if (roll) { skids.lay(c.rubber[0], c.pos.x, c.pos.z, 3.2); return; } for (let i = 0; i < at.length; i++) { P.set(at[i][0], 0, at[i][2]).applyMatrix4(c.mat); skids.lay(c.rubber[i], P.x, P.z); }
  }
  function effects(c, dt, van) {
    const near = van.s - c.s < 110; if (c.sparks > 1) { sparks(c, 2, .5, Math.sign(c.x)); c.sparks = 0; } if (!near) return; const E = ctx.fx.sys.W; rubber(c);
    // tyre spray off the wet road
    if (c.v > 8 && c.motion !== 'roll' && (c.wet += dt * (K.low ? 14 : 34)) > 1) { c.wet = 0; for (const q of [-1, 1]) { P.set(q * c.spec.W * .42, .12, c.spec.L * .42).applyMatrix4(c.mat); E.emit({ x: P.x, y: P.y, z: P.z, vx: c.vel.x * .72 + rnd(-.5, .5), vy: rnd(.7, 1.6), vz: c.vel.z * .72 + rnd(-.5, .5), drag: .9, wind: .2, size0: .12, size1: rnd(.7, 1.2), grow: 1.4, life: rnd(.4, .75), alpha: c.motion === 'drive' ? .13 : .3, tin: .05, fall: 1.4, layer: puff(), roll: rnd(0, 6), spin: rnd(-1, 1), r: .62, g: .66, b: .72, soft: .3 }); } }
    // a bumper hanging by one end strikes sparks off the road
    if (c.off >> 4 & 1 && c.v > 8 && c.motion === 'drive' && (c.drag += dt * (K.low ? 5 : 9)) > 1) { const p = c.parts.find((q) => q.r === 4); c.drag = 0; if (p) { P.set(-p.side * c.spec.hw * .8, .03, -c.spec.L / 2).applyMatrix4(c.mat); ctx.fx.impact(P.clone(), C.set(0, .8, 0).clone(), B.copy(c.vel).normalize().clone(), 'metal'); } }
    // engine: steam once damaged, black smoke and flames licking out from under the bonnet when critical, a pyre once burnt
    const crit = c.state === 'critical', fire = c.fire || crit || (c.burnt && c.t < 14); if (c.state === 'intact' || (c.done && !c.burnt && !crit && c.engine > c.spec.engine * .5)) return; if ((c.smokeT += dt * (fire ? 24 : 9) * (K.low ? .55 : 1)) < 1) return; c.smokeT = 0; const hood = c.spec.L * .5 + (c.spec.cab ? c.spec.cab[0] : 0), pyre = c.burnt ? c.spec.L * .3 : 0;
    P.set(rnd(-.45, .45) * c.spec.W * .5, c.spec.belt + .06, c.burnt ? rnd(-pyre, pyre) : -c.spec.L * .5 + rnd(.5, .95) * hood).applyMatrix4(c.mat); const k = c.burnt ? .5 : .8, dark = fire ? .045 : .34;
    E.emit({ x: P.x, y: P.y, z: P.z, vx: c.vel.x * k, vy: rnd(1.4, 2.6), vz: c.vel.z * k, drag: .8, buoy: .5, wind: .5, size0: fire ? .34 : .2, size1: fire ? rnd(1.4, 2.6) : rnd(.9, 1.5), grow: 1.4, life: rnd(1, 2), alpha: fire ? .6 : .2, tin: .08, fall: 1.4, layer: puff(), roll: rnd(0, 6), spin: rnd(-.8, .8), r: dark, g: dark, b: dark * 1.03, soft: .4, turb: .8 });
    if (fire) for (let i = 0; i < (c.fire || c.burnt ? 2 : 1); i++) { P.set(rnd(-.34, .34) * c.spec.W, c.spec.belt - .02, c.burnt ? rnd(-pyre, pyre) : -c.spec.L * .5 + rnd(.02, .7) * hood).applyMatrix4(c.mat); const lag = c.burnt ? .93 : WIND; E.emit({ x: P.x, y: P.y, z: P.z, vx: c.vel.x * lag, vy: c.burnt ? rnd(.5, 1.3) : rnd(.35, .9), vz: c.vel.z * lag, size0: rnd(.2, .34), size1: rnd(.45, .85), life: rnd(.3, .6), tin: .06, fall: .8, alpha: .85, layer: BOOK.flame, frames: BOOK.flameN, loop: 26, f0: Math.random() * 23 | 0, em: 1.2, heat: 1.1, r: .05, g: .045, b: .04, soft: .15, drag: 0 }); }
  }
  return api;
}
