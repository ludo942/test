import * as THREE from 'three';
// Named, reproducible situations used by tools/shot.mjs. Each returns after posing the game; the tool then steps `settle` frames and renders.
// pose(x, y, z, yawDeg, pitchDeg): y is the FOOT height. Yaw 0 looks along -Z, positive turns left.
export function installShots(ctx) {
  const rad = THREE.MathUtils.degToRad;
  const pose = (x, y, z, yaw, pitch = 0) => { ctx.player.teleport(new THREE.Vector3(x, y, z), rad(yaw), rad(pitch)); ctx.player.invulnerable = true; };
  const steps = (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) ctx.update(dt); };
  const ahead = (dist, side = 0) => { const y = ctx.player.yaw; const p = ctx.player.position; const v = new THREE.Vector3(p.x - Math.sin(y) * dist + Math.cos(y) * side, p.y, p.z - Math.cos(y) * dist - Math.sin(y) * side); return ctx.nav.closest(v) || v; };
  const foe = (dist, side = 0) => ctx.enemies.spawn(ahead(dist, side), { frozen: true, yaw: ctx.player.yaw + Math.PI });
  const k5 = () => { ctx.input.set('reload', false); for (let i = 0; i < 20 && ctx.weapons.state === 'reload'; i++) steps(12); for (let i = 0; i < 40 && ctx.weapons.viewmodel.busy; i++) steps(12); const i = ctx.weapons.slots.findIndex((q) => q.def.id === 'kestrel'); if (ctx.weapons.index !== i) { ctx.weapons.equip(i); steps(60); } ctx.weapons.current.ammo = ctx.weapons.current.def.mag; ctx.weapons.viewmodel.setWeapon(ctx.weapons.current.def); steps(40); };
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
    ui_title: () => { pose(0, 0, 32, 0); ctx.ui.demo('title', { foe, steps }); },
    ui_play: () => { pose(0, 0, 32, 0); ctx.ui.demo('play', { foe, steps }); },
    ui_loadout: () => { pose(0, 0, 32, 0); ctx.ui.demo('loadout', { foe, steps }); },
    ui_settings: () => { pose(0, 0, 32, 0); ctx.ui.demo('settings', { foe, steps }); },
    ui_controls: () => { pose(0, 0, 32, 0); ctx.ui.demo('controls', { foe, steps }); },
    ui_pause: () => { pose(0, 0, 32, 0); ctx.ui.demo('pause', { foe, steps }); },
    ui_hud: () => { pose(0, 0, 32, 0); ctx.ui.demo('hud', { foe, steps }); },
    ui_hud_busy: () => { pose(0, 0, 32, 0); ctx.ui.demo('busy', { foe, steps }); },
    ui_arsenal: () => { pose(0, 0, 32, 0); ctx.ui.demo('arsenal', { foe, steps }); },
    ui_damage: () => { pose(0, 0, 32, 0); ctx.ui.demo('damage', { foe, steps }); },
    ui_dead: () => { pose(0, 0, 32, 0); ctx.ui.demo('dead', { foe, steps }); },
    ui_summary: () => { pose(0, 0, 32, 0); ctx.ui.demo('summary', { foe, steps }); },
    slide: () => { pose(0, 0, 32, 0); ctx.weapons.equip(0); ctx.input.set('forward', true); ctx.input.set('sprint', true); steps(45); ctx.input.set('crouch', true); steps(18); },
    sprint: () => { pose(0, 0, 32, 0); ctx.weapons.equip(0); ctx.input.set('forward', true); ctx.input.set('sprint', true); steps(50); },
    grenade: () => { pose(0, 0, 32, 0, -8); ctx.weapons.equip(0); steps(50); ctx.weapons.grenades = 2; ctx.input.set('grenade', true); steps(24); ctx.input.set('grenade', false); steps(12); },
    yard: () => pose(-3.4, 0, 21.5, -14, 5),
    warehouse: () => pose(-28.6, 1, 14.6, 38, 4),
    warehouse_mezz: () => pose(-39.6, 4.7, 15, -38, -5),
    dock: () => pose(12.2, -5.5, -19.6, -68, 10),
    dock_bow: () => pose(3.6, 0, -14.2, -58, 9),
    quay: () => pose(43.4, 0, 27.6, 10, 6),
    alley: () => pose(-46.6, 0, 12.2, 9, 3),
    lane_shed: () => pose(-17.8, 0, 24.6, 2, 3),
    overlook: () => pose(15.2, 3.3, 17.3, 38, -5),
    north: () => pose(-20.6, 0, -36, -148, 3),
    // paris
    bastille: () => pose(3, 0, -5.4, 6, 12), column: () => pose(-13.6, 0, -11.4, -43, 24), rivoli: () => pose(-39, 0, 28.6, -84, 5), arcade: () => pose(-12.2, 0, 33.4, -84, 2), cafe: () => pose(8.6, 0, 6.2, -36, 1), balcony: () => pose(-12.8, 4.2, 14.5, 196, -8),
    metro: () => pose(-20.6, 0, -36.6, -64, -2), metro_hall: () => pose(-9, -3.8, -39.6, -90, 0), courtyard: () => pose(-24, 0, 7.4, 8, 10), crossing: () => pose(-1.6, 0, 28.6, 2, 6), paris_alley: () => pose(-44.4, -.14, 12, 4, 3), arrival: () => pose(31, 0, -25.2, 90, 9), arrival_van: () => pose(26.4, 0, -23.6, -122, -2), arrival_rear: () => pose(38.4, 0, -25.8, 62, -2),
    // viewmodel: held poses use the weapon ids directly so weapons without a loadout slot can be framed too
    ...Object.fromEntries(['kestrel', 'marten', 'swift', 'heron', 'tern', 'bollard', 'longline'].flatMap((id) => { const hold = (ads, f) => () => { pose(0, 0, -20, 160); const vm = ctx.weapons.viewmodel, u = vm.update; vm.setWeapon({ id }); steps(50); if (ads) { vm.update = (dt, s) => u(dt, { ...s, ads: 1 }); steps(50); } f?.(vm, u); setTimeout(() => { vm.update = u; }); }; return [[`vm_${id}`, hold(false)], [`vm_${id}_ads`, () => { pose(0, 0, -20, id === 'heron' ? 178 : 160); if (!ctx.weapons.slots.some((q) => q.def.id === id)) ctx.weapons.setLoadout([id]); else ctx.weapons.equip(ctx.weapons.slots.findIndex((q) => q.def.id === id)); steps(60); ctx.input.set('ads', true); steps(60); }]]; })),
    vm_hip: () => { pose(0, 0, -20, 160); k5(); steps(50); },
    vm_ads: () => { pose(0, 0, -20, 160); k5(); ctx.input.set('ads', true); steps(60); },
    ...Object.fromEntries([.33, .67, .84, .785].map((k, i) => [`vm_reload${i + 1}`, () => { pose(0, 0, -20, 160); k5(); steps(30); ctx.weapons.current.ammo = i === 3 ? 0 : 5; ctx.input.set('reload', true); const d = ctx.weapons.current.def; steps(Math.max(1, Math.round((i === 3 ? d.reloadEmpty : d.reload) * k * 60) - 8)); }])),
    vm_sprint: () => { pose(0, 0, -20, 160); k5(); ctx.input.set('forward', true); ctx.input.set('sprint', true); steps(50); },
    vm_fire: () => { pose(0, 0, -20, 160); k5(); ctx.input.set('fire', true); steps(12); },
    vm_grenade: () => { pose(0, 0, -20, 160); k5(); steps(20); ctx.input.set('grenade', true); steps(60); },
    ...Object.fromEntries([['hip'], ['ads'], ['fire'], ['reload1', .40], ['reload2', .52], ['reload3', .66], ['reload4', .78]].map(([n, k]) => [`rl_${n}`, () => { pose(0, 0, -20, 160); const w = ctx.weapons; w.equip(w.slots.findIndex((q) => q.def.launcher)); steps(90); if (k) { w.current.ammo = 0; w.current.reserve = 5; w.reload(); steps(Math.round(w.current.def.reload * k * 60)); return; } if (n === 'hip') return; ctx.input.set('ads', true); steps(60); if (n === 'fire') { ctx.input.set('fire', true); steps(4); ctx.input.set('fire', false); } }])),
    ...Object.fromEntries(['hand', 'throw', 'stuck', 'det'].map((n) => [`c4_${n}`, () => { pose(0, 0, -20, 160, n === 'stuck' ? -14 : -4); k5(); const c = ctx.c4; c.clear(); c.resupply(); ctx.input.set('tactical', true); steps(40); if (n === 'hand') return; ctx.input.set('tactical', false); if (n === 'throw') return steps(12); steps(n === 'stuck' ? 170 : 55); if (n === 'det') { c.detonate('all'); steps(3); } }])),
    vm_inspect: () => { pose(0, 0, -20, 160); k5(); steps(30); ctx.weapons.viewmodel.inspect(); steps(80); },
    // enemies
    foe_variants: () => { pose(0, 0, 32, 0, -1); [['breach', -1.35, .42, {}], ['rifle', 0, .1, {}], ['marks', 1.35, -.35, {}]].forEach(([k, s, y, p]) => foeAt(k, 4.1, s, y, p)); steps(30); },
    foe_laser: () => { pose(0, 0, 32, 0, -1); const l = [[14, -2.4, .3], [20, 3.4, .95]].map(([d, s, c]) => [foeAt('marks', d, s, 0, { aim: 1 }), c]); steps(30); for (const [e, c] of l) e.brain.charge = c; steps(2); },
    foe_heavy: () => { pose(0, 0, 32, 0, -1); foeAt('heavy', 3.0, -.55, .45, { aim: 0 }); foeAt('heavy', 3.3, .75, 3.0, { aim: 1 }); foeAt('runner', 5.5, -2, .2, { carry: 1, velocity: 4.6 }, .3); steps(30); },
    foe_close: () => { pose(0, 0, 32, 0, -1); foeAt('rifle', 2.5, .1, .55, { aim: 0 }); steps(30); },
    foe_aim: () => { pose(0, 0, 32, 0, -1); foeAt('rifle', 3.4, -.75, -.75, { aim: 1 }); foeAt('breach', 4.6, 1.1, .15, { aim: 1 }); steps(30); },
    foe_group: () => { pose(0, 0, 32, 0, -1); foeAt('rifle', 6, -1.7, -.2, { aim: 1 }); foeAt('breach', 7.4, .6, .2, { aim: 1 }); foeAt('marks', 10, 2.6, .1, { aim: 1, crouch: 1 }); foeAt('rifle', 12, -3.6, .3, { carry: 1, velocity: 4.6 }, 1.2); steps(24); },
    foe_run: () => { pose(0, 0, 32, 0, -1); foeAt('rifle', 5.2, -1.4, 1.1, { carry: 1, velocity: 4.6 }, 1.1); foeAt('breach', 7, 1.2, -.5, { aim: 1, velocity: 2.1 }, -1.4); foeAt('marks', 8.5, -3.2, .5, { velocity: 1.7 }, .5); steps(27); },
    foe_cover: () => { pose(0, 0, 32, 0, -2); foeAt('marks', 3.9, -1.1, -.9, { crouch: 1, aim: 1 }); foeAt('rifle', 4.6, .9, .9, { crouch: 1, aim: .15 }); foeAt('breach', 6, 2.4, .3, { crouch: .2, aim: .3, reload: .36 }); steps(30); },
    // guns of the dead: the offer beside a body, the gun left in exchange, one of each on the ground, a reload
    loot_offer: () => { pose(0, 0, 32, 0, -34); const e = foeAt('rifle', 2.1, .1, .4, { aim: 1 }); steps(10); e.damage(999, { part: 'torso', point: e.position.clone().setY(e.position.y + 1.3), direction: new THREE.Vector3(.1, 0, -.4) }); steps(150); },
    loot_left: () => { pose(0, 0, 32, 0, -34); const e = foeAt('breach', 2.1, .1, .4, { aim: 1 }); steps(10); e.damage(999, { part: 'torso', point: e.position.clone().setY(e.position.y + 1.3), direction: new THREE.Vector3(.1, 0, -.4) }); steps(150); const q = ctx.pickups.list[0]; if (q) ctx.pickups.take(q); steps(70); },
    loot_laid: () => { pose(0, 0, 32, 0, -38); ['tern', 'bollard', 'longline', 'kestrel'].forEach((id, i) => ctx.pickups.lay(id, new THREE.Vector3(ctx.player.position.x + (i % 2 ? .55 : -.45), ctx.player.position.y, ctx.player.position.z - 1.5 - Math.floor(i / 2) * .8), 1.2 + i * .3, 10, 20)); steps(4); },
    ...Object.fromEntries(['tern', 'bollard', 'longline'].flatMap((id) => [.40, .66].map((k, i) => [`${id}_reload${i + 1}`, () => { pose(0, 0, -20, 160); ctx.weapons.setLoadout([id]); steps(60); ctx.weapons.current.ammo = 2; ctx.weapons.reload(); steps(Math.round(ctx.weapons.current.def.reload * k * 60)); }]))),
    foe_dead: () => { pose(0, 0, 32, 0, -10); const l = [foeAt('rifle', 4.2, -1.2, .4, { aim: 1 }), foeAt('breach', 5.4, 1.3, -.3, { aim: 1 }), foeAt('marks', 3.6, .4, 1.4, { carry: 1, velocity: 4.6 }, 1.4)]; steps(10); l.forEach((e, i) => e.damage(999, { part: ['head', 'torso', 'legs'][i], point: e.position.clone().setY(e.position.y + [1.7, 1.3, .7][i]), direction: new THREE.Vector3([.1, -.5, .3][i], 0, -1).normalize() })); steps(170); },
    ...Object.fromEntries(Object.entries({ materials: 'wide', materials_close: 'close:concrete_wall', materials_graze: 'graze:container_red', materials_mid: 'mid:container_red', materials_ground: 'ground:asphalt_wet', materials_floors: 'floors', materials_puddle: 'puddle', materials_decals: 'decals', materials_signs: 'signs', materials_glass: 'glass' }).map(([k, v]) => [k, () => ctx.materials.gallery(v)])),
    // gunplay through the real systems
    ...Object.fromEntries(['kestrel', 'marten', 'swift', 'heron'].map((id) => [`gun_${id}`, () => { pose(0, 0, -20, 160); ctx.weapons.equip(ctx.weapons.slots.findIndex((q) => q.def.id === id)); steps(60); ctx.input.set('ads', true); steps(40); ctx.input.set('fire', true); steps(3); }])),
    mantle: () => { const c = ctx.level.coverPoints.filter((q) => q.height > .8 && q.height < 1.3).sort((a, b) => a.position.distanceTo(ctx.player.position) - b.position.distanceTo(ctx.player.position))[0]; ctx.player.teleport(c.position.clone().addScaledVector(c.normal, .5), Math.atan2(c.normal.x, c.normal.z)); steps(4); ctx.input.set('forward', true); steps(8); ctx.input.set('jump', true); steps(16); },
  };
  // Effects freeze-frames: spawn, advance to the wanted age, then hold time still.
  const fxDir = new THREE.Vector3(), fxAt = (age) => { ctx.dt = 0; for (let t = age; t > 1e-5; t -= 1 / 120) ctx.fx.update(Math.min(t, 1 / 120)); ctx.fx.freeze(); };
  const fxImpact = (surface, age, p, n) => { ctx.fx.impact(p, n, fxDir.subVectors(p, ctx.camera.position).normalize(), surface); fxAt(age); };
  // Surface point under the view at a small screen offset (x right, y up, in tangent units).
  const fxHit = (x = 0, y = 0) => ctx.physics.raycast(ctx.camera.position.clone(), new THREE.Vector3(x, y, -1).normalize().transformDirection(ctx.camera.matrixWorld), 60);
  const fxShoot = (surface, age, x, y) => { const h = fxHit(x, y); if (h) fxImpact(surface, age, h.point, h.normal); };
  const fxBoom = (age) => () => { pose(0, 0, 32, 0, 2); steps(2); ctx.fx.explosion(new THREE.Vector3(.6, .1, 22.5), 6); fxAt(age); };
  Object.assign(S, {
    fx_muzzle: () => { pose(0, 0, 32, 0); steps(20); ctx.weapons.fire(); fxAt(.012); },
    fx_muzzle_ads: () => { pose(0, 0, 32, 0); ctx.input.set('ads', true); steps(40); ctx.weapons.fire(); fxAt(.012); },
    fx_impact_concrete: () => { pose(-43, .1, 19.5, 0, 0); steps(2); fxShoot('concrete', .075, -.12, .1); },
    fx_impact_metal: () => { pose(-28, .1, 24, 180, 0); steps(2); fxShoot('metal', .05, -.12, .1); },
    fx_impacts: () => { pose(2.4, 0, 30.4, 0, -40); steps(2); const l = [['concrete', -.85, .28], ['wood', -.32, .28], ['dirt', .22, .28], ['water', .78, .28], ['glass', -.72, -.12], ['flesh', -.25, -.12]].map(([k, x, y]) => [k, fxHit(x, y)]); for (const [k, h] of l) if (h) ctx.fx.impact(h.point, h.normal, fxDir.set(.2, -.8, -.5).normalize(), k); fxAt(.1); },
    fx_explosion1: fxBoom(.035), fx_explosion2: fxBoom(.16), fx_explosion3: fxBoom(.55), fx_explosion4: fxBoom(1.9),
    fx_decals: () => { pose(-28, .1, 24, 180, -4); steps(2); ['concrete', 'metal', 'wood', 'dirt', 'glass'].forEach((k, i) => { for (let j = 0; j < 3; j++) { const h = fxHit(-.62 + i * .17, .2 - j * .17); if (h) ctx.fx.decal(k, h.point, h.normal, { concrete: .2, metal: .1, wood: .15, dirt: .28, glass: .32 }[k], { variant: j, depth: .2, roll: k === 'wood' ? 0 : i + j }); } }); fxAt(.02); },
    fx_tracers: () => { pose(0, 0, 32, 0, 1); foe(16, -3); foe(22, 4); steps(4); ctx.enemies.list.forEach((e, i) => { const o = e.position.clone(); o.y += 1.45; ctx.fx.enemyMuzzle({ origin: o, end: new THREE.Vector3(1.4 - i * 2.6, 1.9 - i * .5, 33) }); }); ctx.fx.tracer(new THREE.Vector3(.2, 1.45, 31), new THREE.Vector3(5, 2.4, -20), { speed: 380 }); fxAt(.022); },
    fx_ambient: () => { pose(-6, 0, 30, -20, 3); for (let i = 0; i < 260; i++) ctx.fx.update(1 / 60); ctx.fx.freeze(); },
    fx_ambient_indoor: () => { const e = ctx.fx.emitters.list.find((q) => q.type === 'cable'); if (!e) return; pose(e.x + e.dx * 2.6 + .5, 1, e.z + e.dz * 2.6, Math.atan2(-(e.x - e.x - e.dx * 2.6), e.dz * 2.6) * 180 / Math.PI + 8, -2); for (let i = 0; i < 200; i++) ctx.fx.update(1 / 60); e.a = 0; e.b = 3; for (let i = 0; i < 9; i++) ctx.fx.update(1 / 120); ctx.fx.freeze(); },
    // Ten rounds of automatic fire into a wall at 1, 2 and 5 m, frozen on the tenth.
    fx_wall_graze: () => { S.fx_wall_brick_1(); ctx.fx.clear(); ctx.fx.frozen = false; ctx.timeScale = 1; const p = ctx.player.position; pose(p.x, p.y, p.z, -52); k5(); ctx.input.set('fire', true); steps(62); ctx.input.down.clear(); ctx.fxPeak = ctx.fx.stats(); ctx.fx.freeze(); },
    ...Object.fromEntries(['brick', 'metal', 'concrete'].flatMap((k) => [1, 2, 5].map((d) => [`fx_wall_${k}_${d}`, () => {
      pose(...{ brick: [-43, .1, 19.5, 0], metal: [-28, .1, 24, 180], concrete: [0, 0, 32, 0] }[k]); steps(2); let h = fxHit();
      if (k === 'concrete') { h = null; for (let r = 4; r < 46 && !h; r += 3) for (let a = 0; a < 6.28 && !h; a += .5) { const o = ctx.nav.closest(new THREE.Vector3(Math.sin(a) * r, 0, Math.cos(a) * r)); if (!o) continue; const e = o.clone(); e.y += 1.6; for (let b = 0; b < 4 && !h; b++) { const q = new THREE.Vector3(Math.sin(b * Math.PI / 2), 0, Math.cos(b * Math.PI / 2)), c = ctx.physics.raycast(e, q, 12); if (c?.surface === 'concrete' && ctx.fx.skin(c.point, c.normal, 'concrete') === 'concrete' && c.normal.dot(q) < -.98 && c.distance > 5.2) h = c; } } }
      if (!h) return; const n = h.normal, f = h.point.clone().addScaledVector(n, d); f.y = ctx.nav.closest(f)?.y ?? ctx.player.position.y; pose(f.x, f.y, f.z, Math.atan2(n.x, n.z) * 180 / Math.PI + 12); k5(); ctx.input.set('fire', true); for (let i = 0; i < 90 && ctx.weapons.current.def.mag - ctx.weapons.current.ammo < 10; i++) steps(1); ctx.fxPeak = ctx.fx.stats(); ctx.input.down.clear(); ctx.fx.freeze(); }]))),
    fx_fire: () => { const l = ctx.fx.emitters.list.filter((q) => q.type === 'fire'), up = new THREE.Vector3(); for (const e of l) for (let a = 0; a < 6.28; a += .4) { const p = ctx.nav.closest(up.set(e.x + Math.sin(a) * 3, e.y, e.z + Math.cos(a) * 3)); if (!p) continue; const o = p.clone(), t = new THREE.Vector3(e.x, e.y + .6, e.z); o.y += 1.6; const d = o.distanceTo(t); if (d < 2.4 || d > 4 || ctx.physics.raycast(o, t.clone().sub(o).normalize(), d - .7)) continue; pose(p.x, p.y, p.z, Math.atan2(p.x - e.x, p.z - e.z) * 180 / Math.PI, -4); for (let i = 0; i < 240; i++) ctx.fx.update(1 / 60); ctx.fx.freeze(); return; } },
  });
  // The chase at a given point of the road, with a given set of pursuers: [kind, gap, lane]. after(cars) may then break something.
  const chase = (beat, s, foes, yaw = 0, pitch = 0, n = 70, after, m = 0) => () => { ctx.match.mode = 'mission'; ctx.match.phase = 'chase'; ctx.enemies.clear(); const c = ctx.chase; c.start(beat); c.cars.clear(); ctx.enemies.clear(); c.marks.length = 0; c.hold = true; c.van.s = s; ctx.player.invulnerable = true; ctx.weapons.equip(0); steps(1); const l = foes.map((f) => c.arrive(f[0], f[1], f[2])); steps(n); after?.(l); if (after) steps(m); if (yaw != null) { ctx.player.yaw = c.mount.yaw + yaw * Math.PI / 180; ctx.player.pitch = pitch * Math.PI / 180; } };
  const crack = (l, n) => { const c = l[0], q = [[.02, .06], [-.34, -.1], [.36, .12], [-.12, .18], [.2, -.16], [-.5, .14], [.52, -.08]]; for (let i = 0; i < n; i++) ctx.chase.cars.glass.hit(c, 0, q[i][0], q[i][1], .9); };
  Object.assign(S, {
    chase_cracks1: chase(1, 520, [['sedan', 10, 1.6]], 0, -2, 40, (l) => crack(l, 1), 2), chase_cracks3: chase(1, 520, [['sedan', 10, 1.6]], 0, -2, 40, (l) => crack(l, 3), 2), chase_cracks6: chase(1, 520, [['sedan', 10, 1.6]], 0, -2, 40, (l) => crack(l, 6), 2),
    chase_cracks: chase(1, 520, [['sedan', 11, 1.6], ['hatch', 11, 4.2], ['suv', 12, -1.4]], 0, -2, 40, (l) => { crack([l[0]], 3); crack([l[1]], 6); ctx.chase.cars.glass.smash(l[2], 0); }, 2),
    chase_states: chase(1, 900, [['sedan', 9, -.6], ['hatch', 11, 2.6], ['suv', 12, -4.4]], 0, -3, 40, (l) => { const V = ctx.THREE.Vector3, eye = ctx.camera.position.clone(), aim = (c, n) => { for (let i = 0; i < n; i++) { const d = new V((i * .37 % 1 - .5) * 1.3, .5 + (i * .61 % 1) * .4, -c.spec.L / 2).applyMatrix4(c.mat).sub(eye).normalize(), h = ctx.vehicles.raycast(eye, d, 60); if (h) ctx.chase.cars.damage(c, c.zones[0], .1, { ...h, direction: d }); } }; for (const c of l) aim(c, 7); l[0].engine *= .7; ctx.chase.cars.damage(l[0], l[0].zones[2], 1, null); l[1].engine *= .3; ctx.chase.cars.damage(l[1], l[1].zones[2], 1, null); ctx.chase.cars.panels.open(l[1], 0); ctx.chase.cars.panels.open(l[1], 1); }, 26),
    chase_wreck: chase(1, 900, [['sedan', 11, -1.2], ['hatch', 12, 2.6]], 0, -3, 40, (l) => { l[0].engine = -1; ctx.chase.cars.explode(l[0]); }, 34),
    chase_c4_bend: chase(0, 640, [['sedan', 11, 1.4], ['hatch', 15, -3]], null, 0, 60, (l) => { if (ctx.c4) { for (const [x, y, z] of [[.3, .85, -1.6], [-.3, .5, -2.3]]) { const o = ctx.camera.position.clone(), d = new THREE.Vector3(x, y, z).applyMatrix4(l[0].mat).sub(o).normalize(), p = ctx.player; p.yaw = Math.atan2(-d.x, -d.z); p.pitch = Math.asin(d.y) + .06; steps(2); ctx.c4.throw(); steps(75); } } }, 40),
    chase_rocket_tunnel: chase(1, 2200, [['sedan', 17, 1.2], ['moto', 12, -3]], null, 0, 60, (l) => { const w = ctx.weapons, k = w.slots.findIndex((s) => s.def.launcher), d = l[0].pos.clone().setY(.8).sub(ctx.camera.position), p = ctx.player; p.yaw = Math.atan2(-d.x, -d.z); p.pitch = Math.asin(d.y / d.length()); if (k >= 0) { w.equip(k); steps(75); const e = l[0].pos.clone().setY(.8).sub(ctx.camera.position); p.yaw = Math.atan2(-e.x, -e.z); p.pitch = Math.asin(e.y / e.length()); w.fire(); } }, 15),
    chase_first: chase(0, 361, [['sedan', 12, 1.2]], 0, 0, 27), chase_open: chase(0, 420, [['sedan', 12, 1.2], ['hatch', 24, -3.4]], 0, 0, 100), chase_tunnel: chase(1, 2160, [['sedan', 15, 3.4], ['moto', 9, -1.5], ['moto', 13, .4]]), chase_moto: chase(1, 1780, [['moto', 9, 3], ['moto', 11, -1], ['hatch', 22, 1]]),
    chase_suv: chase(2, 3200, [['suv', 13, 1.8], ['moto', 17, -3]]), chase_crash: chase(0, 900, [['sedan', 13, 1.5], ['hatch', 22, -2.5]], 0, -1, 100, (l) => { l[0].zones.find((z) => z.id === 'tyre0').damage(200, null); l[1].engine = -1; l[1].zones[0].damage(5, null); }, 105),
    ...Object.fromEntries([['a', 2], ['b', 7], ['c', 20], ['d', 60], ['e', 150]].flatMap(([k, f]) => [[`fx_car_${k}`, chase(2, 3200, [['suv', 15, .6], ['sedan', 22, -3.4]], 0, 0, 70, (l) => { ctx.weapons.explode(l[0].pos.clone().setY(l[0].pos.y + .8), { radius: 5, inner: 1.4, damage: 0, source: 'player', kind: 'rocket' }); ctx.chase.cars.explode(l[0]); }, f)], [`fx_cartunnel_${k}`, chase(1, 2160, [['sedan', 13, 1.4], ['hatch', 21, -3]], 0, 0, 70, (l) => ctx.chase.cars.explode(l[0]), f)]])),
    fx_c4_near: chase(0, 900, [['hatch', 11, 2.4], ['sedan', 16, -1.5]], 0, 0, 70, (l) => ctx.weapons.explode(l[1].pos.clone().setY(1), { radius: 5.5, inner: 1.4, damage: 0, source: 'player', kind: 'c4' }), 9), fx_moto_boom: chase(1, 1780, [['moto', 11, .5], ['moto', 14, -2.6]], 0, 0, 70, (l) => ctx.chase.cars.explode(l[0]), 12),
    ...(() => { // synthetic events, so the pictures do not depend on the launcher or the charges being there
      const V = (x, y, z) => new THREE.Vector3(x, y, z), front = (c, x, y, z = 0) => V(x, y, -c.spec.L / 2 + z).applyMatrix4(c.mat), nose = (c) => V(0, 0, -1).transformDirection(c.mat), E = ctx.events, sh = (yaw, act, m) => chase(2, 3200, [['sedan', 10, 2.6], ['suv', 19, -1]], yaw, 0, 70, act, m), still = (o) => Object.fromEntries(Object.entries(o).map(([k, f]) => [k, () => { f(); steps(1, 1e-4); ctx.fx.freeze(); }]));
      const fly = (l, n) => { const o = V(.2, -.15, -.6).applyMatrix4(ctx.camera.matrixWorld), t = l[1].pos.clone().setY(1.1), d = t.sub(o).normalize(), r = { position: o.clone(), alive: true }; E.emit('rocket:fire', { origin: ctx.camera.position.clone(), direction: d, muzzle: o, rocket: r }); for (let i = 0; i < n; i++) { r.position.addScaledVector(d, 55 / 60).addScaledVector(ctx.chase.van.vel, 1 / 60); steps(1); } };
      return still({ fx_rocket_1: sh(0, (l) => fly(l, 3), 0), fx_rocket_2: sh(0, (l) => fly(l, 15), 0), fx_car_glass: sh(-6, (l) => { const c = l[0]; for (const [x, y] of [[-.3, 1.15], [.35, 1.2]]) E.emit('vehicle:glass', { vehicle: c, point: front(c, x, y, 1.35), normal: nose(c), velocity: c.vel, broken: x > 0 }); }, 3), fx_car_hit: sh(-6, (l) => { const c = l[0]; for (const [x, k] of [[-.5, false], [.2, true]]) E.emit('vehicle:hit', { vehicle: c, zone: 'engine', point: front(c, x, .72), normal: nose(c), critical: k, surface: 'metal' }); }, 3),
        fx_c4_led: sh(-6, (l) => { const c = l[0], q = { position: front(c, 0, .8), anchor: { velocity: c.vel } }; E.emit('c4:beep', { charge: q, position: q.position, rate: 4 }); }, 2) }); })(),
    ...Object.fromEntries([['', 60, false], ['_fire', 95, true], ['_trade', 24, false]].map(([k, n, f]) => [`chase_gun${k}`, chase(0, 760, [['sedan', 12, 1.2], ['hatch', 17, -2.6], ['sedan', 26, 3.4]], 0, 0, 105, () => { ctx.chase.trade(); ctx.player.yaw = ctx.chase.mount.yaw; ctx.player.pitch = -.05; steps(n); if (f) { ctx.input.set('fire', true); steps(75); ctx.input.set('fire', false); } }, 0)])),
    chase_gun_ads: chase(1, 900, [['sedan', 13, 1.2], ['moto', 10, -2]], null, 0, 50, () => { ctx.chase.trade(); steps(70); ctx.player.yaw = ctx.chase.mount.yaw; ctx.player.pitch = -.05; ctx.input.set('ads', true); steps(40); }, 0),
    chase_exit: chase(2, 4450, [], 0, 1, 40), chase_side: chase(0, 1200, [['hatch', 11, 4]], 38, -2, 100),
  });
  ctx.shots = S;
  // Leaves menus, applies a named shot (or "x,y,z,yaw,pitch"), steps and renders. Options: { settle, hud, viewmodel }
  ctx.shot = (name, o = {}) => { ctx.chase?.stop(); ctx.match.mode = 'holdout'; ctx.match.phase = 'live'; ctx.ui.hideMenu(); ctx.enemies.clear(); ctx.match.state = 'shot'; ctx.input.down.clear(); if (S[name]) S[name](); else { const at = name.split(',').map(Number); if (at.length < 3 || at.some((v) => !Number.isFinite(v))) throw new Error(`unknown shot ${name}`); pose(...at); } if (o.hud === false) ctx.ui.setHudVisible(false); if (o.viewmodel === false) ctx.weapons.viewmodel.root.visible = false; steps(o.settle ?? 8); ctx.render(); };
  ctx.steps = steps;
}
