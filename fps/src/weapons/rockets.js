import * as THREE from 'three';
import { ROCKET as R } from './defs.js';
import { Builder, worldGeometry, worldMaterial, glowMap } from './models/world.js';
import { M } from './models/materials.js';
import { BOOK } from '../fx/atlas.js';
// Rounds in flight. A fixed pool; each round is swept as a segment every frame against the level, soldiers and pursuing vehicles. The player's own van is not a target.
const BACK = .7;   // metres the sweep starts behind the round, so a car closing at speed cannot slip through between two frames
export function createRockets(ctx, explode) {
  const { physics, events, scene, camera } = ctx, Z = new THREE.Vector3(0, 0, -1), o = new THREE.Vector3(), d = new THREE.Vector3(), aim = new THREE.Vector3(), step = new THREE.Vector3(), pool = [], live = [];
  const hit = { distance: 0, point: new THREE.Vector3(), normal: new THREE.Vector3(), vehicle: null, enemy: null };
  const geo = model(), glow = new THREE.SpriteMaterial({ map: glowMap(), color: new THREE.Color(9, 4.2, 1.4), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false });
  for (let i = 0; i < R.pool; i++) {
    const object = new THREE.Group(), m = new THREE.Mesh(geo, worldMaterial()), f = new THREE.Sprite(glow); m.frustumCulled = false; f.position.z = .26; f.scale.setScalar(.62); object.add(m, f); object.visible = false; object.name = 'rocket'; scene.add(object);
    pool.push({ id: i, object, position: object.position, quaternion: object.quaternion, velocity: new THREE.Vector3(), direction: new THREE.Vector3(), inherit: new THREE.Vector3(), speed: 0, age: 0, alive: false, source: 'player' });
  }
  // Nearest thing along a segment, or null. `skip` keeps the first metres of a launch from meeting anything behind the player.
  function sweep(from, dir, len, back = BACK) {
    hit.distance = Infinity; hit.vehicle = hit.enemy = null; const w = physics.rayDistance(from, dir, len);
    if (w < Infinity) { const h = physics.raycast(from, dir, len + .01); if (h) { hit.distance = h.distance; hit.point.copy(h.point); hit.normal.copy(h.normal); } }
    o.copy(from).addScaledVector(dir, -back); const lim = Math.min(len, hit.distance) + back;
    const e = ctx.enemies?.raycast(o, dir, lim); if (e) { hit.distance = e.distance - back; hit.point.copy(e.point); hit.normal.copy(e.normal); hit.enemy = e.enemy; }
    const v = ctx.vehicles?.raycast(o, dir, Math.min(lim, hit.distance + back)); if (v) { hit.distance = v.distance - back; hit.point.copy(v.point); hit.normal.copy(v.normal); hit.vehicle = v.vehicle; hit.enemy = null; }
    return hit.distance < Infinity ? hit : null;
  }
  // What still curls out of the empty tube after a shot. mouth(v) gives the muzzle in the world. Sprites move once more this frame, hence the step back.
  let ventT = 0, ventN = 0; const VENT = 1.7, rnd = (a, b) => a + Math.random() * (b - a);
  function vent(dt, mouth) {
    if (ventT <= 0) return; ventT -= dt; const W = ctx.fx?.sys?.W; if (!W) return; for (ventN += dt * 24; ventN > 1; ventN--) { const k = Math.max(0, ventT / VENT), v = ctx.player.mount?.velocity || ctx.player.velocity, c = rnd(.50, .62); mouth(o); W.emit({ x: o.x - v.x * dt, y: o.y, z: o.z - v.z * dt, vx: v.x + rnd(-.05, .05), vy: v.y + rnd(.30, .55), vz: v.z + rnd(-.05, .05), drag: ctx.player.mount ? .05 : .8, buoy: .2, turb: .8, wind: ctx.player.mount ? 0 : .3, size0: .020, size1: rnd(.06, .10), grow: 1.4, life: rnd(.40, .75), alpha: .42 * Math.min(1, k * 3), tin: .05, fall: 1.4, layer: BOOK.smoke + Math.floor(Math.random() * BOOK.smokeV) * BOOK.smokeN, roll: rnd(0, 6.28), spin: rnd(-.8, .8), near: .9, r: c, g: c * .985, b: c * .96, soft: .05 }); }
  }
  const api = {
    vent,
    live, pool, sweep,
    // muzzle: where the round appears; direction: the line of sight it must meet at the range of whatever is under the crosshair.
    fire(muzzle, direction, source = 'player') {
      let r = pool.find((q) => !q.alive); if (!r) { burst(live[0], null); r = pool.find((q) => !q.alive); }
      const h = sweep(camera.position, direction, R.converge, 0), far = h ? Math.max(6, h.distance) : R.converge; aim.copy(camera.position).addScaledVector(direction, far);
      const reach = d.subVectors(muzzle, camera.position).length(), wall = physics.rayDistance(camera.position, d.divideScalar(reach || 1), reach);
      r.position.copy(muzzle); if (wall < reach) r.position.copy(camera.position).addScaledVector(d, Math.max(0, wall - .12)); r.direction.subVectors(aim, r.position).normalize(); r.inherit.copy(ctx.player.velocity); if (ctx.player.mount?.velocity) r.inherit.copy(ctx.player.mount.velocity);
      r.speed = R.launch; r.age = 0; r.alive = true; r.source = source; r.velocity.copy(r.direction).multiplyScalar(r.speed).add(r.inherit); r.quaternion.setFromUnitVectors(Z, r.direction); r.object.visible = true; live.push(r);
      ventT = VENT; events.emit('rocket:fire', { origin: camera.position.clone(), direction: r.direction.clone(), muzzle: r.position.clone(), rocket: r }); return r;
    },
    update(dt) {
      for (let i = live.length - 1; i >= 0; i--) {
        const r = live[i]; r.age += dt; r.speed = Math.min(R.speed, r.speed + R.boost * dt); r.direction.y -= R.drop * dt / r.speed; r.direction.normalize(); r.velocity.copy(r.direction).multiplyScalar(r.speed).add(r.inherit);
        const len = step.copy(r.velocity).multiplyScalar(dt).length(); if (len < 1e-5) continue; const h = sweep(r.position, d.copy(step).divideScalar(len), len, r.age > .05 ? BACK : 0);
        if (h) { burst(r, h); continue; } r.position.add(step); r.quaternion.setFromUnitVectors(Z, r.direction); r.object.children[1].material.rotation = r.age * 40;
        if (r.age > R.life) burst(r, null);
      }
    },
    clear() { for (const r of live) { r.alive = false; r.object.visible = false; } live.length = 0; },
  };
  function burst(r, h) {
    const i = live.indexOf(r); if (i >= 0) live.splice(i, 1); r.alive = false; r.object.visible = false; const n = h ? h.normal.clone() : r.direction.clone().negate(), p = h ? h.point.clone().addScaledVector(n, .12) : r.position.clone(), vehicle = h?.vehicle || null; r.position.copy(p);
    events.emit('rocket:hit', { point: p, normal: n, vehicle, enemy: h?.enemy || null, rocket: r }); explode(p, { radius: R.radius, inner: R.inner, damage: R.damage, source: r.source, kind: 'rocket', direct: vehicle });
  }
  return api;
}
// The round with its fins open, nose towards -Z, centred on its own balance point.
function model() {
  const b = new Builder(); b.at(0, 0, 260, () => {
    b.set(M.graphite).lathe([[40, .1], [40, 16], [58, 22], [66, 27], [262, 27], [270, 31], [306, 34.2], [310, 33]], { seg: 20, b: .8 }); b.set(M.red).lathe([[310, 32.4], [310, 34], [320, 34], [320, 32.4]], { seg: 20, b: .3 }); b.set(M.olive).lathe([[320, 34], [324, 35], [376, 35], [398, 33.6], [424, 28.4], [446, 21], [452, 18.6]], { seg: 20, b: .8 }); b.set(M.steel).lathe([[450, 18], [462, 16], [476, 9], [490, 5], [490, .1]], { seg: 14, b: .6 });
    for (let i = 0; i < 6; i++) b.at(0, 0, 0, () => b.set(M.steel).prism([[56, 26], [92, 26], [70, 72], [46, 74]], { d: 2, b: .5 }), 0, 0, i * 60); });
  return worldGeometry(b);
}
