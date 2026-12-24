import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
export async function createEnemies(ctx) {
  const { scene, events, player, physics, nav } = ctx, gltf = await new GLTFLoader().loadAsync('./assets/models/Soldier.glb'), list = []; let id = 0;
  const A = new THREE.Vector3(), B = new THREE.Vector3();
  const m = { list, get alive() { return list.filter((e) => e.alive); },
    spawn(pos, opts = {}) {
      const root = clone(gltf.scene); root.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } }); root.position.copy(pos); scene.add(root); const mixer = new THREE.AnimationMixer(root), act = Object.fromEntries(gltf.animations.map((a) => [a.name, mixer.clipAction(a)])); act.Idle.play();
      const e = { id: ++id, root, mixer, act, cur: 'Idle', health: 100, alive: true, position: root.position, yaw: 0, path: [], repath: 0, nextShot: ctx.time + 1.5, frozen: !!opts.frozen, deadAt: 0,
        damage(n, hit) { if (!e.alive) return; e.health -= n; events.emit('enemy:hit', { enemy: e, amount: n, part: hit?.part, point: hit?.point, direction: hit?.direction }); if (e.health <= 0) { e.alive = false; e.deadAt = ctx.time; mixer.stopAllAction(); events.emit('enemy:death', { enemy: e, part: hit?.part, point: hit?.point, direction: hit?.direction, weapon: hit?.weapon }); } } };
      if (opts.yaw != null) root.rotation.y = e.yaw = opts.yaw; list.push(e); return e; },
    clear() { for (const e of list) scene.remove(e.root); list.length = 0; },
    raycast(o, d, max) { let best = null; for (const e of list) { if (!e.alive) continue; for (const [part, y, r] of [['head', 1.62, .16], ['torso', 1.2, .3], ['torso', .9, .28], ['legs', .45, .25]]) { A.copy(e.position); A.y += y; B.subVectors(A, o); const t = B.dot(d); if (t < 0 || t > max) continue; const q = B.lengthSq() - t * t; if (q < r * r) { const dist = t - Math.sqrt(r * r - q); if (!best || dist < best.distance) best = { enemy: e, part, distance: dist, point: o.clone().addScaledVector(d, dist), normal: d.clone().negate() }; } } } return best; },
    update(dt) {
      for (let i = list.length - 1; i >= 0; i--) { const e = list[i];
        if (!e.alive) { e.root.rotation.x = -Math.min(1.5, (ctx.time - e.deadAt) * 4); if (ctx.time - e.deadAt > 8) { scene.remove(e.root); list.splice(i, 1); } continue; }
        let want = 'Idle'; if (!e.frozen) { const eye = A.copy(e.position).setY(e.position.y + 1.55).clone(), pe = player.eyePosition(), see = player.alive && physics.lineOfSight(eye, pe), dist = eye.distanceTo(pe);
          if (!see || dist > 25) { if ((e.repath -= dt) < 0) { e.repath = .8; e.path = nav.path(e.position, player.position).slice(1); } const n = e.path[0]; if (n) { B.subVectors(n, e.position).setY(0); if (B.length() < .3) e.path.shift(); else { e.yaw = Math.atan2(B.x, B.z) + Math.PI; e.position.addScaledVector(B.normalize(), 3.6 * dt); e.position.y += (n.y - e.position.y) * Math.min(1, dt * 6); want = 'Run'; } } }
          else { e.yaw = Math.atan2(pe.x - eye.x, pe.z - eye.z) + Math.PI; if (ctx.time > e.nextShot) { e.nextShot = ctx.time + .14 + (Math.random() < .25 ? 1.2 : 0); const hit = Math.random() < .3; events.emit('enemy:fire', { enemy: e, origin: eye, end: pe.clone().add(new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5)), hit }); if (hit) player.damage(8, eye); } } }
        e.root.rotation.y += Math.atan2(Math.sin(e.yaw - e.root.rotation.y), Math.cos(e.yaw - e.root.rotation.y)) * Math.min(1, dt * 10); if (want !== e.cur) { e.act[want].reset().fadeIn(.2).play(); e.act[e.cur].fadeOut(.2); e.cur = want; } e.mixer.update(dt); } } };
  return m;
}
