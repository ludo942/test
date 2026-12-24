import * as THREE from 'three';
import { WEAPONS } from './defs.js';
import { createViewmodel } from './viewmodel.js';
export async function createWeapons(ctx) {
  const { input, player, events, camera, physics } = ctx, vm = await createViewmodel(ctx), slots = ['kestrel', 'marten'].map((id) => ({ def: WEAPONS[id], ammo: WEAPONS[id].mag, reserve: WEAPONS[id].reserve }));
  const _d = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(); let next = 0, reloadEnd = 0;
  const w = { viewmodel: vm, slots, index: 0, get current() { return slots[w.index]; }, reloading: false, grenades: 2, spread: 0,
    equip(i) { if (i === w.index || !slots[i]) return; w.index = i; w.reloading = false; vm.setWeapon(slots[i].def); next = ctx.time + .4; events.emit('weapon:equip', { weapon: slots[i].def }); },
    reload() { const s = w.current; if (w.reloading || s.ammo >= s.def.mag || !s.reserve) return; const e = s.ammo === 0, t = e ? s.def.reloadEmpty : s.def.reload; w.reloading = true; reloadEnd = ctx.time + t; vm.reload(t, e); events.emit('weapon:reload', { weapon: s.def, duration: t, empty: e }); },
    fire() {
      const s = w.current, d = s.def; if (ctx.time < next || w.reloading || !player.alive) return false; if (!s.ammo) { events.emit('weapon:dry', { weapon: d }); next = ctx.time + .25; w.reload(); return false; }
      s.ammo--; next = ctx.time + 60 / d.rpm; const sp = THREE.MathUtils.lerp(d.spreadHip, d.spreadAds, player.ads), a = Math.random() * 6.283, q = Math.sqrt(Math.random()) * sp;
      camera.matrixWorld.extractBasis(_r, _u, _d); _d.negate().addScaledVector(_r, Math.cos(a) * q).addScaledVector(_u, Math.sin(a) * q).normalize();
      const o = camera.getWorldPosition(new THREE.Vector3()), dir = _d.clone(), wall = physics.raycast(o, dir, 400), en = ctx.enemies.raycast(o, dir, wall ? wall.distance : 400), end = en?.point || wall?.point || o.clone().addScaledVector(dir, 200);
      vm.fire(); const muzzle = vm.muzzleWorld(); events.emit('weapon:fire', { weapon: d, origin: o, direction: dir, muzzle, end, ads: player.ads, ammo: s.ammo });
      if (en) { const k = THREE.MathUtils.clamp((en.distance - d.range[0]) / (d.range[1] - d.range[0]), 0, 1), dmg = THREE.MathUtils.lerp(d.damage[0], d.damage[1], k) * (en.part === 'head' ? d.headshot : 1); en.enemy.damage(dmg, { ...en, direction: dir, weapon: d }); }
      else if (wall) { events.emit('bullet:impact', { point: wall.point, normal: wall.normal, surface: wall.surface, direction: dir, object: wall.object, body: wall.body }); wall.body?.applyImpulseAtPoint(dir.clone().multiplyScalar(4), wall.point, true); }
      player.recoil.pitch += d.recoil.pitch * (1 - .3 * player.ads); player.recoil.yaw += (Math.random() - .5) * 2 * d.recoil.yaw; return true;
    },
    update(dt) {
      const s = w.current, d = s.def; if (input.pressed('weapon1')) w.equip(0); if (input.pressed('weapon2')) w.equip(1); if (input.pressed('swap')) w.equip((w.index + 1) % slots.length); if (input.pressed('reload')) w.reload();
      if (w.reloading && ctx.time >= reloadEnd) { const n = Math.min(d.mag - s.ammo, s.reserve); s.ammo += n; s.reserve -= n; w.reloading = false; }
      const want = input.held('ads') && !player.sprinting && !w.reloading ? 1 : 0; player.ads = THREE.MathUtils.clamp(player.ads + Math.sign(want - player.ads) * dt / d.adsTime, 0, 1); if (Math.abs(player.ads - want) < .01) player.ads = want;
      const e = player.ads * player.ads * (3 - 2 * player.ads), fov = THREE.MathUtils.lerp(ctx.baseFov ?? 65, d.adsFov, e); if (Math.abs(camera.fov - fov) > .01) { camera.fov = fov; camera.updateProjectionMatrix(); }
      if (d.auto ? input.held('fire') : input.pressed('fire')) w.fire(); vm.update(dt, { ads: e, speed: player.speed, sprinting: player.sprinting, grounded: player.grounded, crouching: player.crouching, dx: input.dx, dy: input.dy, def: d, ammo: s.ammo });
    } };
  vm.setWeapon(slots[0].def); return w;
}
