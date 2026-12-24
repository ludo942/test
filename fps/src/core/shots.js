import * as THREE from 'three';
// Named, reproducible situations used by tools/shot.mjs. Each returns after posing the game; the tool then steps `settle` frames and renders.
// pose(x, y, z, yawDeg, pitchDeg): y is the FOOT height. Yaw 0 looks along -Z, positive turns left.
export function installShots(ctx) {
  const rad = THREE.MathUtils.degToRad;
  const pose = (x, y, z, yaw, pitch = 0) => { ctx.player.teleport(new THREE.Vector3(x, y, z), rad(yaw), rad(pitch)); ctx.player.invulnerable = true; };
  const steps = (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) ctx.update(dt); };
  const ahead = (dist, side = 0) => { const y = ctx.player.yaw; const p = ctx.player.position; const v = new THREE.Vector3(p.x - Math.sin(y) * dist + Math.cos(y) * side, p.y, p.z - Math.cos(y) * dist - Math.sin(y) * side); return ctx.nav.closest(v) || v; };
  const foe = (dist, side = 0) => ctx.enemies.spawn(ahead(dist, side), { frozen: true, yaw: ctx.player.yaw + Math.PI });
  // yaw is relative to facing the player; velocity moves along `dir` (relative to the same axis)
  const foeAt = (kind, dist, side, yaw, p = {}, dir = yaw) => { const y = ctx.player.yaw + Math.PI, d = y + dir, v = p.velocity || 0; return ctx.enemies.spawn(ahead(dist, side), { frozen: true, kind, yaw: y + yaw, pose: { ...p, velocity: new THREE.Vector3(-Math.sin(d) * v, 0, -Math.cos(d) * v) } }); };
  const S = {
    spawn: () => pose(0, 0, 32, 0),
    lane: () => pose(-20, 0, 20, 30),
    ads: () => { pose(0, 0, 32, 0); ctx.input.set('ads', true); steps(40); },
    fire: () => { pose(0, 0, 32, 0); steps(20); ctx.input.set('fire', true); steps(14); },
    enemies: () => { pose(0, 0, 32, 0); foe(6, -1.2); foe(9, 1.5); foe(14, 0); steps(20); },
    reload: () => { pose(0, 0, 32, 0); ctx.weapons.current.ammo = 5; ctx.input.set('reload', true); steps(50); },
    combat: () => { pose(0, 0, 32, 0); foe(8, 1); foe(13, -2); ctx.input.set('ads', true); steps(30); ctx.input.set('fire', true); steps(12); },
    // enemies
    foe_variants: () => { pose(0, 0, 32, 0, -1); [['breach', -1.35, .42, {}], ['rifle', 0, .1, {}], ['marks', 1.35, -.35, {}]].forEach(([k, s, y, p]) => foeAt(k, 4.1, s, y, p)); steps(30); },
    foe_close: () => { pose(0, 0, 32, 0, -1); foeAt('rifle', 2.5, .1, .55, { aim: 0 }); steps(30); },
    foe_aim: () => { pose(0, 0, 32, 0, -1); foeAt('rifle', 3.4, -.75, -.75, { aim: 1 }); foeAt('breach', 4.6, 1.1, .15, { aim: 1 }); steps(30); },
    foe_group: () => { pose(0, 0, 32, 0, -1); foeAt('rifle', 6, -1.7, -.2, { aim: 1 }); foeAt('breach', 7.4, .6, .2, { aim: 1 }); foeAt('marks', 10, 2.6, .1, { aim: 1, crouch: 1 }); foeAt('rifle', 12, -3.6, .3, { carry: 1, velocity: 4.6 }, 1.2); steps(24); },
    foe_run: () => { pose(0, 0, 32, 0, -1); foeAt('rifle', 5.2, -1.4, 1.1, { carry: 1, velocity: 4.6 }, 1.1); foeAt('breach', 7, 1.2, -.5, { aim: 1, velocity: 2.1 }, -1.4); foeAt('marks', 8.5, -3.2, .5, { velocity: 1.7 }, .5); steps(27); },
    foe_cover: () => { pose(0, 0, 32, 0, -2); foeAt('marks', 3.9, -1.1, -.9, { crouch: 1, aim: 1 }); foeAt('rifle', 4.6, .9, .9, { crouch: 1, aim: .15 }); foeAt('breach', 6, 2.4, .3, { crouch: .2, aim: .3, reload: .36 }); steps(30); },
    foe_dead: () => { pose(0, 0, 32, 0, -10); const l = [foeAt('rifle', 4.2, -1.2, .4, { aim: 1 }), foeAt('breach', 5.4, 1.3, -.3, { aim: 1 }), foeAt('marks', 3.6, .4, 1.4, { carry: 1, velocity: 4.6 }, 1.4)]; steps(10); l.forEach((e, i) => e.damage(999, { part: ['head', 'torso', 'legs'][i], point: e.position.clone().setY(e.position.y + [1.7, 1.3, .7][i]), direction: new THREE.Vector3([.1, -.5, .3][i], 0, -1).normalize() })); steps(170); },
  };
  ctx.shots = S;
  // Leaves menus, applies a named shot (or "x,y,z,yaw,pitch"), steps and renders. Options: { settle, hud, viewmodel }
  ctx.shot = (name, o = {}) => { ctx.ui.hideMenu(); ctx.enemies.clear(); ctx.match.state = 'shot'; ctx.input.down.clear(); if (S[name]) S[name](); else pose(...name.split(',').map(Number)); if (o.hud === false) ctx.ui.setHudVisible(false); if (o.viewmodel === false) ctx.weapons.viewmodel.root.visible = false; steps(o.settle ?? 8); ctx.render(); };
  ctx.steps = steps;
}
