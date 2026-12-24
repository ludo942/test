import * as THREE from 'three';
// Named, reproducible situations used by tools/shot.mjs. Each returns after posing the game; the tool then steps `settle` frames and renders.
// pose(x, y, z, yawDeg, pitchDeg): y is the FOOT height. Yaw 0 looks along -Z, positive turns left.
export function installShots(ctx) {
  const rad = THREE.MathUtils.degToRad;
  const pose = (x, y, z, yaw, pitch = 0) => { ctx.player.teleport(new THREE.Vector3(x, y, z), rad(yaw), rad(pitch)); ctx.player.invulnerable = true; };
  const steps = (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) ctx.update(dt); };
  const ahead = (dist, side = 0) => { const y = ctx.player.yaw; const p = ctx.player.position; const v = new THREE.Vector3(p.x - Math.sin(y) * dist + Math.cos(y) * side, p.y, p.z - Math.cos(y) * dist - Math.sin(y) * side); return ctx.nav.closest(v) || v; };
  const foe = (dist, side = 0) => ctx.enemies.spawn(ahead(dist, side), { frozen: true, yaw: ctx.player.yaw + Math.PI });
  const S = {
    spawn: () => pose(0, 0, 32, 0),
    lane: () => pose(-20, 0, 20, 30),
    ads: () => { pose(0, 0, 32, 0); ctx.input.set('ads', true); steps(40); },
    fire: () => { pose(0, 0, 32, 0); steps(20); ctx.input.set('fire', true); steps(14); },
    enemies: () => { pose(0, 0, 32, 0); foe(6, -1.2); foe(9, 1.5); foe(14, 0); steps(20); },
    reload: () => { pose(0, 0, 32, 0); ctx.weapons.current.ammo = 5; ctx.input.set('reload', true); steps(50); },
    combat: () => { pose(0, 0, 32, 0); foe(8, 1); foe(13, -2); ctx.input.set('ads', true); steps(30); ctx.input.set('fire', true); steps(12); },
  };
  // Effects freeze-frames: spawn, advance to the wanted age, then hold time still.
  const fxDir = new THREE.Vector3(), fxAt = (age) => { ctx.dt = 0; for (let t = age; t > 1e-5; t -= 1 / 120) ctx.fx.update(Math.min(t, 1 / 120)); ctx.fx.freeze(); };
  const fxImpact = (surface, age, p, n) => { ctx.fx.impact(p, n, fxDir.subVectors(p, ctx.camera.position).normalize(), surface); fxAt(age); };
  const fxBoom = (age) => () => { pose(0, 0, 32, 0, 2); steps(2); ctx.fx.explosion(new THREE.Vector3(.6, .1, 22.5), 6); fxAt(age); };
  Object.assign(S, {
    fx_muzzle: () => { pose(0, 0, 32, 0); steps(20); ctx.weapons.fire(); fxAt(.012); },
    fx_muzzle_ads: () => { pose(0, 0, 32, 0); ctx.input.set('ads', true); steps(40); ctx.weapons.fire(); fxAt(.012); },
    fx_impact_concrete: () => { pose(-20, 0, -37.6, 0, 0); steps(2); fxImpact('concrete', .075, new THREE.Vector3(-19.8, 1.6, -39.5), new THREE.Vector3(0, 0, 1)); },
    fx_impact_metal: () => { pose(-20, 0, -37.6, 0, 0); steps(2); fxImpact('metal', .05, new THREE.Vector3(-19.8, 1.6, -39.5), new THREE.Vector3(0, 0, 1)); },
    fx_explosion1: fxBoom(.035), fx_explosion2: fxBoom(.16), fx_explosion3: fxBoom(.55), fx_explosion4: fxBoom(1.9),
    fx_decals: () => { pose(-20, 0, -38.2, 0, -4); steps(2); ['concrete', 'metal', 'wood', 'dirt', 'glass'].forEach((k, i) => { for (let j = 0; j < 3; j++) ctx.fx.decal(k, new THREE.Vector3(-20.72 + i * .36, 1.85 - j * .27, -39.5), new THREE.Vector3(0, 0, 1), { concrete: .2, metal: .1, wood: .15, dirt: .28, glass: .32 }[k], { variant: j, roll: k === 'wood' ? 0 : i + j }); }); fxAt(.02); },
    fx_tracers: () => { pose(0, 0, 32, 0, 1); foe(16, -3); foe(22, 4); steps(4); ctx.enemies.list.forEach((e, i) => { const o = e.position.clone(); o.y += 1.45; ctx.fx.enemyMuzzle({ origin: o, end: new THREE.Vector3(1.4 - i * 2.6, 1.9 - i * .5, 33) }); }); ctx.fx.tracer(new THREE.Vector3(.2, 1.45, 31), new THREE.Vector3(5, 2.4, -20), { speed: 380 }); fxAt(.022); },
    fx_ambient: () => { pose(-6, 0, 30, -20, 3); const p = ahead(5, 1.4); ctx.fx.addEmitter('fire', p.setY(.88)); ctx.fx.addEmitter('steam', ahead(6, -2.4).setY(.1)); ctx.fx.addEmitter('cable', ahead(6, -.6).setY(2.6)); ctx.fx.addEmitter('mist', ahead(12, 0)); for (let i = 0; i < 260; i++) ctx.fx.update(1 / 60); ctx.fx.freeze(); },
  });
  ctx.shots = S;
  // Leaves menus, applies a named shot (or "x,y,z,yaw,pitch"), steps and renders. Options: { settle, hud, viewmodel }
  ctx.shot = (name, o = {}) => { ctx.ui.hideMenu(); ctx.enemies.clear(); ctx.match.state = 'shot'; ctx.input.down.clear(); if (S[name]) S[name](); else pose(...name.split(',').map(Number)); if (o.hud === false) ctx.ui.setHudVisible(false); if (o.viewmodel === false) ctx.weapons.viewmodel.root.visible = false; steps(o.settle ?? 8); ctx.render(); };
  ctx.steps = steps;
}
