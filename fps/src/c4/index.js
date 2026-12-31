import * as THREE from 'three';
import { worldGeometry, worldMaterial, glowMap } from '../weapons/models/world.js';
import { c4Body } from '../weapons/models/props.js';
// Sticky charges: brick in the left hand, short arc, snaps to a vehicle or a wall, blinks and beeps faster and faster, goes off on the detonator.
// Seconds and metres. beep: [first interval, last interval, seconds to get there]. hold: how long the key must stay down for a sequence.
export const C4 = { carry: 4, cap: 6, speed: 18, lift: 3.2, gravity: 11.5, snap: 1, glide: .07, reach: 130, radius: 6.5, inner: 2, damage: 340, sequence: .12, hold: .28, beep: [1.05, .28, 7], blink: .07, draw: .34, throwTime: .40, release: .16, clacker: 2.4, ready: .30, press: .12, settle: .45, shake: .25 };
const PROBE = []; for (let i = 0; i < 18; i++) { const y = 1 - (i + .5) / 9, r = Math.sqrt(1 - y * y), a = i * 2.39996; PROBE.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); }

// host: what the weapon system lends. free(): the hands may start this now; enter(seconds); leave(): back to the gun; view: the first-person animation.
export function createC4(ctx, host) {
  const { events, scene, camera, player, physics, input } = ctx, view = host.view, geo = worldGeometry(c4Body()), glow = new THREE.SpriteMaterial({ map: glowMap(), color: new THREE.Color(12, .5, .3), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false });
  const d = new THREE.Vector3(), o = new THREE.Vector3(), n = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3(), m = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), still = new THREE.Vector3(), pool = [], air = [], charges = [], queue = [];
  for (let i = 0; i < C4.cap; i++) { const object = new THREE.Group(), body = new THREE.Mesh(geo, worldMaterial()), led = new THREE.Sprite(glow); led.position.set(.018, .012, .040); body.castShadow = true; object.add(body, led); object.visible = false; object.name = 'c4'; scene.add(object); pool.push({ id: i, object, led, position: object.position, quaternion: object.quaternion, rel: new THREE.Quaternion(), from: new THREE.Vector3(), normal: new THREE.Vector3(), velocity: new THREE.Vector3(), anchor: null, vehicle: null, distance: 0, age: 0, next: 0, lit: 0, alive: false }); }
  let phase = null, t = 0, auto = false, thrown = false, mode = null, keyAt = -1;
  const api = {
    get max() { return ctx.settings?.tactical === 'frag' && !ctx.chase?.active ? 0 : C4.carry; }, count: C4.carry, charges, get phase() { return phase; }, get inHand() { return !!phase; }, get blink() { return view.led; },
    arm() { if (phase === 'clacker' && !mode) { if (!api.count) return false; } else if (phase || !host.free()) return false; if (!api.count) return false; start('draw', C4.draw); auto = false; thrown = false; view.play('c4', C4.draw + C4.throwTime); return true; },
    throw() { if (phase === 'draw' || phase === 'hold') { auto = true; return true; } if (!api.arm()) return false; auto = true; return true; },
    // Both hands on the machine gun: Sarcelle presses it. 'all' at once or 'sequence', nearest first. The thumb goes down a moment before the first one.
    detonate(how = 'all') { if (!charges.length || !player.alive || mode) return false; if (host.quick()) { fire(how); return true; } if (phase === 'clacker') { mode = how; if (t < C4.ready) return true; t = C4.ready; view.press(); return true; } if (phase !== 'draw' && phase !== 'hold' && (phase || !host.free())) return false; clacker(false); mode = how; return true; },
    cancel() { if (phase) { phase = null; mode = null; keyAt = -1; view.stop(); host.leave(); } },
    clear() { for (const c of pool) drop(c); air.length = charges.length = queue.length = 0; mode = null; },
    resupply() { api.count = api.max; },
    step, update,
  };
  const start = (p, time) => { phase = p; t = 0; host.enter(time); };
  function clacker(on) { start('clacker', C4.clacker); mode = null; view.play(on ? 'detOn' : 'det', .9); }
  function drop(c) { c.alive = false; c.object.visible = false; c.anchor = null; c.vehicle = null; }
  const remove = (list, c) => { const i = list.indexOf(c); if (i >= 0) list.splice(i, 1); drop(c); };

  // The hands: runs while the weapon system is in its 'c4' state, and reads the keys at any time.
  function step(dt) {
    if (player.alive) {
      if (input.pressed('tactical')) api.arm(); if (input.pressed('detonate')) keyAt = ctx.time;
      if (keyAt >= 0) { if (!charges.length) keyAt = -1; else if (ctx.time - keyAt >= C4.hold) { api.detonate('sequence'); keyAt = -1; } else if (!input.held('detonate')) { api.detonate('all'); keyAt = -1; } }
      if (phase && input.pressed('ads') && !input.useTouch) api.detonate('all');
    } else keyAt = -1;
    if (!phase) return; t += dt; if (!player.alive) { api.cancel(); return; }
    if (phase === 'draw' && t >= C4.draw) { phase = 'hold'; t = 0; }
    if (phase === 'hold') { if (auto || !input.held('tactical')) { start('throw', C4.throwTime); view.release(); } }
    else if (phase === 'throw') { if (!thrown && t >= C4.release) { thrown = true; toss(); } if (t >= C4.throwTime) clacker(true); }
    else if (phase === 'clacker') {
      if (mode && t >= C4.ready && !view.pressing) view.press(); if (mode && t >= C4.ready + C4.press) { fire(mode); mode = null; t = C4.clacker - C4.settle; }
      else if (!mode && t > C4.ready && (input.pressed('fire') || input.pressed('reload') || input.pressed('sprint') || (input.useTouch && input.pressed('ads')))) t = C4.clacker;
      if (t >= C4.clacker) { phase = null; view.lower(); host.leave(); }
    }
  }
  function toss() {
    api.count--; if (air.length + charges.length >= C4.cap) { const old = charges[0] || air[0]; remove(charges.includes(old) ? charges : air, old); }
    const c = pool.find((q) => !q.alive); c.alive = true; c.object.visible = true; c.age = c.lit = 0; c.vehicle = c.anchor = null; player.aimDirection(d); o.copy(camera.position); y.set(Math.cos(player.yaw), 0, -Math.sin(player.yaw)); x.copy(d).multiplyScalar(.45).addScaledVector(y, -.12); const l = x.length(), hit = physics.rayDistance(o, x.divideScalar(l), l + .08); c.position.copy(o).addScaledVector(x, Math.max(0, Math.min(l, hit - .08)));
    c.velocity.copy(d).multiplyScalar(C4.speed).addScaledVector(UP, C4.lift).add(player.mount?.velocity || player.velocity); c.quaternion.copy(camera.quaternion); air.push(c); events.emit('c4:throw', { charge: c, position: c.position.clone(), velocity: c.velocity.clone() });
  }
  function fire(how) { const list = charges.slice().sort((a, b) => a.distance - b.distance); list.forEach((c, i) => queue.push({ c, at: ctx.time + (how === 'sequence' ? i * C4.sequence : 0), i })); }
  function stick(c, point, normal, vehicle) {
    n.copy(normal).normalize(); c.normal.copy(n); y.copy(Math.abs(n.y) > .8 ? d.copy(c.velocity).setY(0) : UP); if (y.lengthSq() < .01) y.set(0, 0, -1); x.crossVectors(y, n).normalize(); y.crossVectors(n, x); m.makeBasis(x, y, n); c.from.copy(c.position); c.quaternion.setFromRotationMatrix(m);
    c.vehicle = vehicle || null; c.anchor = (vehicle && ctx.vehicles?.attach?.(vehicle, point.clone(), n.clone())) || { vehicle: null, alive: true, position: point.clone(), quaternion: new THREE.Quaternion(), velocity: still }; c.rel.copy(c.anchor.quaternion).invert().multiply(c.quaternion); c.age = 0; c.next = .12; air.splice(air.indexOf(c), 1); charges.push(c); c.distance = camera.position.distanceTo(c.position);
    events.emit('c4:stick', { charge: c, vehicle: c.vehicle, point: point.clone(), normal: n.clone() });
  }
  function fly(c, dt) {
    c.age += dt; c.velocity.y -= C4.gravity * dt; d.copy(c.velocity).multiplyScalar(dt); const len = d.length(); if (len < 1e-6) return; d.divideScalar(len); const V = ctx.vehicles;
    let near = null; if (V) {   // swept in the van's own frame: the pursuers move with it, and have already moved this frame
      const u = player.mount?.velocity || still; x.copy(c.velocity).sub(u).multiplyScalar(dt); const l = x.length() || 1e-6; x.divideScalar(l); o.copy(c.position).addScaledVector(u, dt).addScaledVector(x, -.5); near = V.raycast(o, x, l + .5); if (near) { stick(c, near.point, near.normal, near.vehicle); return; } }
    const w = physics.rayDistance(c.position, d, len + .03); if (w <= len + .03) { const h = physics.raycast(c.position, d, len + .05); if (h) { stick(c, h.point, h.normal, null); return; } }
    c.position.addScaledVector(d, len); c.object.rotateX(dt * 9); c.object.rotateZ(dt * 5);
    if (V && c.age > .05) { let best = C4.snap; for (const p of PROBE) { const h = V.raycast(c.position, p, best); if (h && h.distance < best) { best = h.distance; near = h; } } if (near) { stick(c, near.point, near.normal, near.vehicle); return; } }
    if (c.age > 6 || c.position.y < -40) remove(air, c);
  }
  // The world: charges in the air and on their targets, blink, beep and blasts. Every frame, whatever the hands do.
  function update(dt) {
    for (let i = air.length - 1; i >= 0; i--) { const c = air[i]; fly(c, dt); if (c.alive && !c.anchor) c.led.visible = false; }
    for (let i = charges.length - 1; i >= 0; i--) {
      const c = charges[i], a = c.anchor; c.age += dt; if (!a.alive) { remove(charges, c); continue; } c.quaternion.copy(a.quaternion).multiply(c.rel); if (c.age < C4.glide && c.from.distanceToSquared(a.position) < 4) c.position.lerpVectors(c.from, a.position, c.age / C4.glide); else c.position.copy(a.position);
      c.distance = camera.position.distanceTo(c.position); if (c.distance > C4.reach) { remove(charges, c); continue; }
      c.lit -= dt; if ((c.next -= dt) <= 0) { const k = Math.min(1, c.age / C4.beep[2]), gap = C4.beep[0] + (C4.beep[1] - C4.beep[0]) * k * (2 - k); c.next += gap; c.lit = C4.blink + gap * .12; events.emit('c4:beep', { charge: c, position: c.position, rate: 1 / gap }); }
      c.led.visible = c.lit > 0; c.led.scale.setScalar(Math.max(.13, c.distance * .021));
    }
    for (let i = 0; i < queue.length;) { const q = queue[i]; if (ctx.time < q.at) { i++; continue; } queue.splice(i, 1); const c = q.c; if (!c.alive) continue; const p = c.position.clone().addScaledVector(n.set(0, 0, 1).applyQuaternion(c.quaternion), .12), direct = c.vehicle; remove(charges, c); events.emit('c4:detonate', { charge: c, position: p, index: q.i }); host.explode(p, { radius: C4.radius, inner: C4.inner, damage: C4.damage, source: 'player', kind: 'c4', direct }); }
  }
  for (const e of ['player:spawn', 'match:quit', 'chase:start', 'chase:done']) events.on(e, () => { api.cancel(); api.clear(); });
  events.on('player:spawn', api.resupply); return api;
}
