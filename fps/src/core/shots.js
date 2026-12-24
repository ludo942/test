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
    ui_title: () => { pose(0, 0, 32, 0); ctx.ui.demo('title', { foe, steps }); },
    ui_play: () => { pose(0, 0, 32, 0); ctx.ui.demo('play', { foe, steps }); },
    ui_loadout: () => { pose(0, 0, 32, 0); ctx.ui.demo('loadout', { foe, steps }); },
    ui_settings: () => { pose(0, 0, 32, 0); ctx.ui.demo('settings', { foe, steps }); },
    ui_controls: () => { pose(0, 0, 32, 0); ctx.ui.demo('controls', { foe, steps }); },
    ui_pause: () => { pose(0, 0, 32, 0); ctx.ui.demo('pause', { foe, steps }); },
    ui_hud: () => { pose(0, 0, 32, 0); ctx.ui.demo('hud', { foe, steps }); },
    ui_hud_busy: () => { pose(0, 0, 32, 0); ctx.ui.demo('busy', { foe, steps }); },
    ui_damage: () => { pose(0, 0, 32, 0); ctx.ui.demo('damage', { foe, steps }); },
    ui_dead: () => { pose(0, 0, 32, 0); ctx.ui.demo('dead', { foe, steps }); },
    ui_summary: () => { pose(0, 0, 32, 0); ctx.ui.demo('summary', { foe, steps }); },
  };
  ctx.shots = S;
  // Leaves menus, applies a named shot (or "x,y,z,yaw,pitch"), steps and renders. Options: { settle, hud, viewmodel }
  ctx.shot = (name, o = {}) => { ctx.ui.hideMenu(); ctx.enemies.clear(); ctx.match.state = 'shot'; ctx.input.down.clear(); if (S[name]) S[name](); else pose(...name.split(',').map(Number)); if (o.hud === false) ctx.ui.setHudVisible(false); if (o.viewmodel === false) ctx.weapons.viewmodel.root.visible = false; steps(o.settle ?? 8); ctx.render(); };
  ctx.steps = steps;
}
