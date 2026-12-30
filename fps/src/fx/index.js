import * as THREE from 'three';
import { makeRng } from '../core/rng.js';
import { bakeAtlas } from './atlas.js';
import { createFrame } from './env.js';
import { createSprites } from './sprites.js';
import { createStreaks } from './streaks.js';
import { createDebris } from './debris.js';
import { createRings } from './ring.js';
import { createDecals } from './decals.js';
import { createEffects } from './effects.js';
import { createArsenalFx } from './arsenal.js';
import { createMotes, createEmitters, createFixtures } from './ambient.js';

import { screen } from '../render/fullscreen.js';
const Q = {
  low: { atlas: 96, blast: 160, half: true, marks: 128, sprites: 160, streaks: 360, motes: 60, scale: .4, decals: 40, budget: 2.2 },
  medium: { atlas: 128, blast: 256, sprites: 520, streaks: 1100, motes: 220, scale: .7, decals: 96, budget: 7 },
  high: { atlas: 192, blast: 320, sprites: 900, streaks: 2600, motes: 420, scale: 1, decals: 160, budget: 11 },
  ultra: { atlas: 256, blast: 384, sprites: 1400, streaks: 4000, motes: 700, scale: 1.3, decals: 256, budget: 16 },
};

export async function createFx(ctx) {
  const cfg = Q[ctx.settings.quality] || Q.high, { events, camera } = ctx; let rng0 = makeRng(4711); const rng = () => rng0(); rng.range = (a, b) => a + rng0() * (b - a); rng.int = (a, b) => Math.floor(a + rng0() * (b - a + 1));
  const frame = createFrame(ctx), atlas = await bakeAtlas(ctx.renderer, { size: cfg.atlas, blast: cfg.blast, half: cfg.half });
  const W = createSprites(frame, atlas, cfg.sprites, { thinnest: cfg.half ? .045 : .012 }), V = createSprites(frame, atlas, 64, { view: true }), K = createStreaks(frame, cfg.streaks), D = createDebris(ctx, frame, rng, cfg.scale), C = createDecals(ctx, frame, atlas.noise, cfg.decals, cfg.marks), motes = createMotes(ctx, frame, rng, cfg.motes), rings = createRings(frame);

  // Transparent layer. Drawn over the finished world (after its occlusion and fog) and under the weapon, by riding on the
  // backdrop, the first thing drawn in the view-model pass: earlier than that it would be painted over. Depth against the world is tested in the shaders with the copy taken in the main pass.
  const layer = new THREE.Scene(); layer.add(motes.mesh, rings.mesh, W.mesh, K.mesh);
  screen.onAfterRender = (r, s, c) => { if (c !== ctx.viewCamera || !frame.u.uHasDepth.value) return; const a = r.autoClear; r.autoClear = false; r.render(layer, camera); r.autoClear = a; };
  const vroot = new THREE.Group(); ctx.viewScene.add(vroot); vroot.add(V.mesh);

  // Local lights: 0 muzzle, 1 blast, 2 persistent fire or arc. The count never changes, so materials never recompile.
  const L = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffa050, 0, 10, 2); l.position.set(0, -50, 0); ctx.scene.add(l); return l; }), vl = new THREE.PointLight(0xffa860, 0, 2.5, 2); ctx.viewScene.add(vl); const LS = L.map(() => ({ t: 0, life: 0, peak: 0, vx: 0, vz: 0 })); let vt = 0, vpeak = 0, keep = 1e9;
  const lights = {
    flash(i, x, y, z, r, g, b, power, dist, life, vx = 0, vz = 0) { const s = LS[i], l = L[i]; s.vx = vx; s.vz = vz; l.position.set(x, y, z); l.color.setRGB(r, g, b); l.distance = dist; s.t = s.life = life; s.peak = power * lumK(); l.intensity = s.peak; },
    persist(x, y, z, r, g, b, power, dist) { const d = camera.position.distanceToSquared(tmp.set(x, y, z)); if (LS[2].t > 0 || d > keep || d > 2500) return; keep = d; L[2].position.set(x, y, z); L[2].color.setRGB(r, g, b); L[2].distance = dist; L[2].intensity = power * lumK(); held = true; } }; let held = false;
  const lumK = () => frame.u.uLum.value / 1.4, tmp = new THREE.Vector3(), m = new THREE.Vector3(), dir = new THREE.Vector3(), right = new THREE.Vector3(), upv = new THREE.Vector3();

  // Additive camera offset for the player module: add position to the eye and rotation (pitch, yaw, roll) to the view.
  const shake = { position: new THREE.Vector3(), rotation: new THREE.Vector3(), trauma: 0, kick: 0,
    add(t) { shake.trauma = Math.min(1, shake.trauma + t); },
    explosion(x, y, z, r) { const d = tmp.set(x, y, z).distanceTo(camera.position), k = THREE.MathUtils.clamp(1 - d / (r * 4.5), 0, 1); shake.add(k * k * 1.1); shake.kick = Math.max(shake.kick, k * k); },
    update(dt) { const t = sys.time; shake.trauma = Math.max(0, shake.trauma - dt * 1.15); shake.kick *= Math.exp(-7 * dt); const a = shake.trauma * shake.trauma, N = (f, p) => Math.sin(t * f + p) * .6 + Math.sin(t * f * 1.73 + p * 2.1) * .4; shake.position.set(N(31, 1) * .035 * a, N(37, 4) * .045 * a - shake.kick * .04, N(29, 7) * .02 * a); shake.rotation.set(N(33, 2) * .022 * a + shake.kick * .035, N(27, 5) * .018 * a, N(24, 9) * .035 * a); } };

  const sys = { W, V, K, D, C, rng, lights, shake, rings, scale: cfg.scale, time: 0 }, fxs = createEffects(ctx, sys), emitters = createEmitters(ctx, sys, fxs), arsenal = createArsenalFx(ctx, sys, fxs), trails = []; let heat = 0, wisp = 0, vent = 1, last = -9;

  // A blast is announced twice, by a direct call that does not know its kind and by the event that does. Whatever has no event by the next step plays as a grenade.
  const said = Array.from({ length: 6 }, () => ({ t: -9, x: 0, y: 0, z: 0, kind: '' })), mute = { t: -9, x: 0, y: 0, z: 0, r: 6, on: false }; let saidAt = 0;
  const same = (q, p) => Math.abs(sys.time - q.t) < .08 && Math.abs(p.x - q.x) + Math.abs(p.y - q.y) + Math.abs(p.z - q.z) < 1;
  const carAt = (p) => { let best = null, bd = 3.6; if (ctx.chase?.active) for (const c of ctx.chase.cars.list) { const d = c.pos.distanceTo(p) - (c.spec?.L || 4) * .3; if (d < bd) { bd = d; best = c; } } return best; };
  const boom = (p, r = 6, kind) => {
    if (!p || !Number.isFinite(p.x + p.y + p.z) || !(r > 0)) return; if (!kind) { for (const q of said) if (same(q, p)) return; if (mute.on && !same(mute, p)) flush(); mute.on = true; mute.t = sys.time; mute.x = p.x; mute.y = p.y; mute.z = p.z; mute.r = r; return; }
    if (mute.on && same(mute, p)) mute.on = false; for (const q of said) if (q.kind === kind && same(q, p)) return; const q = said[saidAt = (saidAt + 1) % said.length]; q.t = sys.time; q.x = p.x; q.y = p.y; q.z = p.z; q.kind = kind; fxs.explosion(p, r, kind, carAt(p)); ctx.physics.impulseSphere(p, r, 8);
  };
  const flush = () => { if (mute.on) { mute.on = false; boom(m2.set(mute.x, mute.y, mute.z), mute.r, 'frag'); } }, m2 = new THREE.Vector3();
  const muzzleView = () => { const vm = ctx.weapons?.viewmodel; if (vm?.muzzleView) return vm.muzzleView(m); if (!vm) return null; vm.muzzleWorld(m); return camera.worldToLocal(m); };
  const fire = (e) => {
    const c = e.weapon?.class === 'Sidearm', s = (c ? .72 : 1) * rng.range(.86, 1.16), ads = e.ads || 0; camera.updateMatrixWorld(); camera.matrixWorld.extractBasis(right, upv, dir); dir.negate(); const p = muzzleView();
    if (p) { vroot.position.copy(p); fxs.flash(V, 0, 0, 0, 0, 0, -1, s * (1 - .4 * ads), 1, undefined, ads); vl.position.copy(p); vl.position.z += .30 * ads - .05; vl.position.y += .03 + .11 * ads; vl.position.x -= .07 * ads; vpeak = (1.5 - .9 * ads) * lumK(); vt = .045; }
    const w = e.muzzle; const veil = 1 - ads * (/marksman|sniper/i.test(e.weapon?.class) ? .9 : .5); vent = veil; if (ads < .5) fxs.muzzleSparks(w.x, w.y, w.z, dir.x, dir.y, dir.z, Math.round(5 * cfg.scale)); // aimed, they would cross the sight brighter than its mark
    tmp.copy(e.end).sub(w); const d = tmp.length();
    // Against a wall the light backs off toward the shooter and dims, or the inverse square burns every raised edge white.
    const gap = THREE.MathUtils.clamp(Math.pow(d / 4.5, 1.4), .05, 1), off = Math.min(.25, d - .9); lights.flash(0, w.x + dir.x * off, w.y + dir.y * off + .05, w.z + dir.z * off, 1, .62, .30, (9 + 2 * ads) * s * gap, 11, .06); fxs.gas(w.x, w.y, w.z, dir.x, dir.y, dir.z, .9 * s * (.5 + .5 * gap), 1, (1 - .45 * ads) * veil * (.3 + .7 * gap) / (1 + heat * 2.5)); if (d > 4) K.tracer(w, tmp.divideScalar(d), d, { speed: 380, length: Math.min(9, d * .35), width: .022, delay: .004 });
    // while aiming the case sits right in front of the eye: smaller, and thrown clear of the view
    const ej = ctx.weapons.viewmodel.eject, v = ctx.player?.velocity; if (ej) { const q = ej.position, u = ej.velocity; const k = 1 - .5 * ads, side = 2.6 * ads; fxs.brass(q.x + right.x * .05 * ads, q.y + right.y * .05 * ads, q.z + right.z * .05 * ads, u.x + right.x * side + (v?.x || 0), u.y + 1.1 - .7 * ads, u.z + right.z * side + (v?.z || 0), k * ej.length / .045, k * ej.radius / .0048); fxs.port(q.x, q.y, q.z, u.x, u.y, u.z, veil); }
    heat = Math.min(1, heat + .11); last = sys.time;
  };
  const enemyFire = (e) => { const o = e.muzzle || e.origin; tmp.copy(e.end).sub(o); const d = tmp.length(); if (d < .5) return; tmp.divideScalar(d); const k = e.muzzle ? 0 : .55, x = o.x + tmp.x * k, y = o.y + tmp.y * k - (e.muzzle ? 0 : .12), z = o.z + tmp.z * k; dir.copy(tmp); fxs.flash(W, x, y, z, dir.x, dir.y, dir.z, rng.range(1.5, 2.1), 1.1); if (e.muzzle) fxs.brass(x - dir.x * .45 - dir.z * .05, y + .03, z - dir.z * .45 + dir.x * .05, -dir.z * 2.6, 1.6, dir.x * 2.6, 1, 1); fxs.gas(x, y, z, dir.x, dir.y, dir.z, 1.3, 1, .6); fxs.muzzleSparks(x, y, z, dir.x, dir.y, dir.z, 4); lights.flash(0, x + dir.x * .3, y + .1, z + dir.z * .3, 1, .62, .30, 14, 10, .05); m.set(x, y, z); K.tracer(m, dir, d + 12, { speed: 300, length: 8, width: .026, r: 1, g: .42, b: .16 }); };

  events.on('weapon:fire', fire); events.on('enemy:fire', enemyFire); events.on('bullet:impact', (e) => fxs.impact(e.point, e.normal, e.direction, skin(e.point, e.normal, e.surface), e.body)); events.on('explosion', (e) => boom(e.point, e.radius || 6, e.kind || 'frag'));
  events.on('enemy:hit', (e) => { if (!e.point) return; dir.copy(e.direction || upv.set(0, 0, -1)).negate(); m.copy(dir).negate(); fxs.impact(e.point, dir, m, e.armor ? 'metal' : 'flesh', null, { decal: false }); });
  events.on('player:footstep', (e) => { if (e.sprinting || e.surface === 'water' || e.surface === 'dirt') fxs.footDust(e.point || ctx.player.position, e.surface, e.sprinting ? 1 : .5); }); events.on('player:land', (e) => { const s = Math.abs(e.speed || 0); if (s > 3) { const h = ctx.physics.raycast(tmp.copy(ctx.player.position).setY(ctx.player.position.y + .2), new THREE.Vector3(0, -1, 0), 1); fxs.footDust(ctx.player.position, h?.surface || 'concrete', Math.min(4, s / 2.6)); shake.kick = Math.max(shake.kick, Math.min(.25, s * .018)); } });
  events.on('grenade:throw', (e) => { const o = e.object || e.body; if (o) api.trail(o); });
  events.on('enemy:grenade', (e) => { if (e.object) api.trail(e.object, (e.fuse || 3) + .1); }); events.on('enemy:footstep', (e) => { const q = e.point || e.position || e.enemy?.position; if (q && q.distanceToSquared(camera.position) < 500) fxs.footDust(q, e.surface || 'concrete', .55); });
  // The world's hit surfaces do not tell brick from concrete, so brick faces are remembered by the half-metre cell they pass through.
  const bricks = new Set(), cell = (x, y, z) => (Math.floor(x * 2) + 512) * 1048576 + (Math.floor(y * 2) + 64) * 1024 + Math.floor(z * 2) + 512;
  const learn = () => { bricks.clear(); const p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], q = new THREE.Vector3(); ctx.scene.updateMatrixWorld(); ctx.scene.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || !/brick/.test(`${o.name} ${o.material?.name}`)) return; const g = o.geometry, a = g.attributes.position, I = g.index, n = I ? I.count : a.count;
    for (let i = 0; i < n; i += 3) { for (let k = 0; k < 3; k++) p[k].fromBufferAttribute(a, I ? I.getX(i + k) : i + k).applyMatrix4(o.matrixWorld); if (Math.abs(p[0].x) > 62 || Math.abs(p[0].z) > 62) continue; const m = Math.min(80, Math.ceil(Math.max(p[0].distanceTo(p[1]), p[0].distanceTo(p[2])) * 4)); for (let u = 0; u <= m; u++) for (let w = 0; w <= m - u; w++) { q.copy(p[0]).multiplyScalar(1 - (u + w) / m).addScaledVector(p[1], u / m).addScaledVector(p[2], w / m); bricks.add(cell(q.x, q.y, q.z)); } } }); };
  const skin = (p, n, s) => { if (s !== 'concrete') return s; for (let k = -1; k < 2; k++) if (bricks.has(cell(p.x + n.x * .03 * k, p.y, p.z + n.z * .03 * k))) return 'brick'; return s; };
  let slideT = 0;

  const api = {
    explosion: boom, skin, shake, lights: L, emitters, stats: () => ({ sprites: W.live + V.live, streaks: K.live, debris: D.live, decals: C.live, rings: rings.live, motes: motes.cap, layers: +W.layers.toFixed(2) }), sys, atlas,
    impact: (point, normal, direction, surface = 'concrete', body = null) => fxs.impact(point, normal, direction, skin(point, normal, surface), body), tracer: (from, to, o) => { tmp.copy(to).sub(from); const d = tmp.length(); K.tracer(from, tmp.divideScalar(d), d, o); }, enemyMuzzle: enemyFire, footDust: fxs.footDust,
    decal: (kind, point, normal, size, o) => C.add(point, normal, kind, size, o), addEmitter: (type, position, o) => emitters.add(type, position, o),
    trail(o, seconds = 6) { trails.push({ o, t: seconds, a: 0 }); },
    clear() { W.clear(); V.clear(); K.clear(); D.clear(); C.clear(); trails.length = 0; heat = 0; shake.trauma = shake.kick = 0; rings.clear(); fxs.columns.clear(); fxs.glare.clear(); arsenal.clear(); mute.on = false; for (const q of said) q.t = -9; for (const s of LS) s.t = 0; for (const l of L) l.intensity = 0; vt = 0; vl.intensity = 0; rng0 = makeRng(4711); emitters.reset(); },
    // Holds the whole game still for a freeze-frame; released by the next named shot.
    freeze() { ctx.timeScale = 0; api.frozen = true; }, frozen: false,
    step(dt) { api.update(dt); },
    update(dt) {
      flush(); sys.time += dt; keep = 1e9; held = false; frame.probe();
      for (let i = 0; i < 3; i++) { const s = LS[i]; if (s.t > 0) { const u = s.t / s.life; L[i].position.x += s.vx * dt; L[i].position.z += s.vz * dt; L[i].intensity = s.peak * (i === 1 ? Math.min(1, u * 1.7) ** 2 : u * u); s.t -= dt; } else if (dt > 0) L[i].intensity = 0; } if (vt > 0) { vl.intensity = vpeak * Math.min(1, vt / .03); vt -= dt; } else if (dt > 0) vl.intensity = 0;
      frame.u.uTime.value = sys.time; emitters.update(dt); fxs.columns.update(dt); fxs.glare.update(dt); arsenal.update(dt); rings.update(dt);
      if (heat > 0 && ctx.weapons) { heat = Math.max(0, heat - dt * .28); wisp += dt * (sys.time - last > .12 ? 16 : 0) * Math.min(1, heat * 2.4); if (wisp > 1) { wisp = 0; ctx.weapons.viewmodel.muzzleWorld(m); W.emit({ x: m.x, y: m.y, z: m.z, vx: rng.range(-.04, .04), vy: rng.range(.18, .34), vz: rng.range(-.04, .04), drag: 1, buoy: .22, turb: 1.1, wind: .35, size0: .009, near: .2, size1: rng.range(.05, .10), grow: 1.4, life: rng.range(.8, 1.5), alpha: .16 * vent * Math.min(1, heat * 2), tin: .1, fall: 1.4, layer: fxs.smoke(), roll: rng.range(0, 6.28), spin: rng.range(-.8, .8), r: .72, g: .71, b: .70, soft: .05 }); } }
      for (let i = trails.length - 1; i >= 0; i--) { const r = trails[i], o = r.o; r.t -= dt; if (r.t <= 0 || (o.isObject3D && !o.parent) || (o.isValid && !o.isValid())) { trails.splice(i, 1); continue; } const p = o.position || o.translation(); if ((r.a += dt) > .02) { r.a = 0; W.emit({ x: p.x, y: p.y, z: p.z, vy: .15, drag: 1.4, wind: .7, turb: .7, size0: .022, size1: rng.range(.13, .22), grow: 1.8, life: rng.range(.7, 1.3), alpha: .34, tin: .02, fall: 1.5, layer: fxs.smoke(), roll: rng.range(0, 6.28), spin: rng.range(-1, 1), r: .66, g: .65, b: .63, soft: .1 }); } }
      if (ctx.player?.sliding && dt > 0 && (slideT -= dt) < 0) { slideT = .045; fxs.footDust(ctx.player.position, 'concrete', 1.5); }
      if (dt > 0) D.update(dt); shake.update(dt); if (vt > 0) { const p = muzzleView(); if (p) vroot.position.copy(p); }
      layer.fog = ctx.scene.fog; frame.update(sys.time, L); const tan = Math.tan(camera.fov * Math.PI / 360); W.update(dt, camera.position, tan, cfg.budget); V.update(dt, vroot.position, tan, 6); K.update(); C.update(sys.time); motes.update(dt);
    } };

  // The world module may publish level.fxPoints = [{ type, position, direction?, scale? }].
  for (const p of ctx.level?.fxPoints || []) emitters.add(p.type, p.position, p);
  const fixtures = createFixtures(ctx, emitters), types = new Set((ctx.level?.fxPoints || []).map((p) => p.type)); if (!types.has('fire')) { fixtures.drum(-3.1, 24.9); fixtures.drum(-46.4, 15.2); } if (!types.has('cable')) { fixtures.cable(new THREE.Vector3(-32, 3.1, 8.6), new THREE.Vector3(-1, 0, 0)); }
  events.on('load:done', () => { learn(); const orig = ctx.shot; if (!orig) return; ctx.shot = (...a) => { if (api.frozen) { api.frozen = false; ctx.timeScale = 1; ctx.player.ads = 0; } api.clear(); motes.refresh(motes.cap); return orig(...a); }; });
  return api;
}
