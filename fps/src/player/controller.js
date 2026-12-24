import * as THREE from 'three';
import { G, groups } from '../core/physics.js';
export async function createPlayer(ctx) {
  const { physics, input, events, camera } = ctx, { RAPIER, world } = physics, R = .35;
  const spawn = ctx.level.playerSpawns[0];
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
  const col = physics.tag(world.createCollider(RAPIER.ColliderDesc.capsule(.55, R).setCollisionGroups(groups(G.PLAYER, G.ALL)), body), { kind: 'player', surface: 'flesh' });
  const kcc = world.createCharacterController(.02); kcc.enableAutostep(.4, .2, false); kcc.enableSnapToGround(.3); kcc.setMaxSlopeClimbAngle(.9); kcc.setApplyImpulsesToDynamicBodies(true);
  const p = { position: new THREE.Vector3(), velocity: new THREE.Vector3(), yaw: 0, pitch: 0, health: 100, maxHealth: 100, alive: true, grounded: true, crouching: false, sprinting: false, sliding: false, ads: 0, eye: 1.62, speed: 0, lastHurt: -99, recoil: { pitch: 0, yaw: 0 }, collider: col,
    eyePosition(o = new THREE.Vector3()) { return o.copy(p.position).setY(p.position.y + p.eye); },
    teleport(v, yaw = p.yaw, pitch = 0) { p.position.copy(v); p.velocity.set(0, 0, 0); p.yaw = yaw; p.pitch = pitch; body.setTranslation({ x: v.x, y: v.y + .92, z: v.z }, true); body.setNextKinematicTranslation({ x: v.x, y: v.y + .92, z: v.z }); p.syncCamera(); },
    syncCamera() { p.eyePosition(camera.position); camera.rotation.set(p.pitch + p.recoil.pitch, p.yaw + p.recoil.yaw, 0, 'YXZ'); camera.updateMatrixWorld(true); },
    damage(n, from) { if (!p.alive || p.invulnerable) return; p.health = Math.max(0, p.health - n); p.lastHurt = ctx.time; events.emit('player:damage', { amount: n, from, health: p.health }); if (!p.health) { p.alive = false; events.emit('player:death', { from }); } },
    respawn() { p.health = p.maxHealth; p.alive = true; const s = ctx.level.playerSpawns[Math.floor(Math.random() * ctx.level.playerSpawns.length)]; p.teleport(s.position, s.yaw); events.emit('player:spawn', {}); },
    update(dt) {
      if (p.alive) {
        const s = .0021 * input.sensitivity * (ctx.settings.sensitivity ?? 1) * (1 - .45 * p.ads); p.yaw -= input.dx * s; p.pitch = THREE.MathUtils.clamp(p.pitch - input.dy * s, -1.5, 1.5);
        const f = input.axis('back', 'forward'), r = input.axis('left', 'right'), l = Math.hypot(f, r) || 1; p.sprinting = input.held('sprint') && f > 0 && p.ads < .1; p.crouching = input.held('crouch');
        const sp = (p.sprinting ? 6.8 : p.crouching ? 2.4 : 4.6) * (1 - .4 * p.ads), sn = Math.sin(p.yaw), cs = Math.cos(p.yaw), tx = (-sn * f + cs * r) / l * sp, tz = (-cs * f - sn * r) / l * sp, k = 1 - Math.exp(-(p.grounded ? 14 : 3) * dt);
        p.velocity.x += (tx - p.velocity.x) * k; p.velocity.z += (tz - p.velocity.z) * k; if (p.grounded && input.pressed('jump')) { p.velocity.y = 6; p.grounded = false; events.emit('player:jump', {}); } p.velocity.y -= 18 * dt;
        kcc.computeColliderMovement(col, { x: p.velocity.x * dt, y: p.velocity.y * dt, z: p.velocity.z * dt }, undefined, groups(G.PLAYER, G.STATIC | G.PROP));
        const m = kcc.computedMovement(), t = body.translation(), was = p.grounded; p.grounded = kcc.computedGrounded(); if (p.grounded && !was) events.emit('player:land', { speed: -p.velocity.y }); if (p.grounded) p.velocity.y = Math.max(p.velocity.y, -1);
        body.setNextKinematicTranslation({ x: t.x + m.x, y: t.y + m.y, z: t.z + m.z }); body.setTranslation({ x: t.x + m.x, y: t.y + m.y, z: t.z + m.z }, true); p.position.set(t.x + m.x, t.y + m.y - .92, t.z + m.z); p.speed = Math.hypot(m.x, m.z) / Math.max(dt, 1e-4);
        if (ctx.time - p.lastHurt > 4.5) p.health = Math.min(p.maxHealth, p.health + 40 * dt);
      }
      p.eye += ((p.crouching ? 1.05 : 1.62) - p.eye) * (1 - Math.exp(-12 * dt)); p.recoil.pitch *= Math.exp(-9 * dt); p.recoil.yaw *= Math.exp(-9 * dt); p.syncCamera();
    } };
  p.teleport(spawn.position, spawn.yaw); return p;
}
