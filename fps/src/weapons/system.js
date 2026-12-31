import * as THREE from 'three';
import { WEAPONS as OWN, MOUNTED, FOUND, MELEE, FRAG, ROCKET } from './defs.js';
import { createViewmodel } from './viewmodel.js';
import { createBallistics } from '../player/ballistics.js';
import { createGrenades } from '../player/grenades.js';
import { createRockets } from './rockets.js';
import { createC4 } from '../c4/index.js';
import { baseFov } from '../player/controller.js';
import { makeRng } from '../core/rng.js';
const DEG = Math.PI / 180, { clamp, lerp } = THREE.MathUtils, ease = (x) => x * x * (3 - 2 * x), QUEUE = .14, BLADE = { id: 'melee', name: 'Knife', class: 'melee' };

export async function createWeapons(ctx) {
  const { input, player, events, camera, physics, settings } = ctx, vm = await createViewmodel(ctx), rng = makeRng(77), trace = createBallistics(ctx), frags = createGrenades(ctx), rockets = createRockets(ctx, (p, o) => frags.explode(p, o));
  const WEAPONS = { ...OWN, ...MOUNTED, ...FOUND }, slot = (id) => ({ def: WEAPONS[id], ammo: WEAPONS[id].mag, reserve: WEAPONS[id].reserve, mode: WEAPONS[id].modes[0], heat: 0, jam: false }), slots = Object.keys(OWN).map(slot);
  const hits = [], fwd = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), dir = new THREE.Vector3(), tmp = new THREE.Vector3();
  let stash = null, next = 0, queued = -9, burst = 0, last = 1, pending = -1, shotIndex = 0, lastShot = -9, bloom = 0, sprintPose = 0, sprintReady = 0, adsLatch = false, struck = false, bufferedReload = false, wallTick = 0, wallWant = 0;
  // state: ready | lower | raise | reload | melee | grenade. t and duration describe progress through it.
  const w = {
    viewmodel: vm, defs: WEAPONS, slots, index: 0, get current() { return slots[w.index]; }, state: 'raise', t: 0, duration: .01, grenades: FRAG.carry, frags, rockets,
    spread: 0, bloom: 0, reloading: false, reloadStage: null, reloadProgress: 0, reloadEmpty: false, reloadCommitted: false, switching: false,
    cooking: false, cookTime: 0, cookFuse: FRAG.fuse, get cook() { return w.cooking ? Math.min(1, w.cookTime / FRAG.fuse) : 0; }, grenadePhase: null, sprintBlend: 0, wallNear: 0, shotsFired: 0, heat: 0, get fireMode() { return w.current.mode; },
    // Every blast in the game goes through here: soldiers, the player, vehicles (once), effects and sound.
    explode: (point, o) => frags.explode(point, o),
    equip(i) {
      if (!slots[i] || (i === w.index && pending < 0)) return; if (w.state === 'grenade') return; if (w.state === 'reload') cancelReload(); if (w.state === 'c4') { if (c4.phase !== 'clacker') return; c4.cancel(); enter('ready', 0); }
      vm.setWeapon(slots[i].def); if (w.state === 'lower') { pending = i; return; }
      pending = i; w.switching = true; enter('lower', w.current.def.lower); events.emit('weapon:lower', { weapon: w.current.def });
    },
    reload() {
      const s = w.current, d = s.def; if (w.state === 'melee' || w.state === 'raise') { bufferedReload = true; return; } if (w.state !== 'ready' || s.ammo >= d.mag || !s.reserve || !player.alive) return;
      const empty = s.ammo === 0, time = empty ? d.reloadEmpty : d.reload; w.reloading = true; w.reloadEmpty = empty; w.reloadCommitted = false; w.reloadStage = null; w.reloadProgress = 0; burst = 0; enter('reload', time); vm.reload(time, empty); events.emit('weapon:reload', { weapon: d, duration: time, empty });
    },
    cancelReload,
    // One round, right now, if the weapon can fire.
    fire() { const g = gate(); if (g > ctx.time) return false; return shoot(ctx.time); },
    melee() { if (player.mount || !['ready', 'reload', 'raise'].includes(w.state) || !player.alive || player.mantling) return false; if (w.state === 'reload') cancelReload(); struck = false; burst = 0; enter('melee', MELEE.duration); vm.melee?.(); events.emit('weapon:melee', { duration: MELEE.duration }); return true; },
    // A gun that belongs to a place takes the hands over: the player's own weapons wait until drop(). Refused while a grenade is out.
    get mounted() { return !!stash; },
    take(id) { if (stash || !WEAPONS[id] || w.state === 'grenade') return false; cancelReload(); c4.cancel(); stash = { slots: slots.slice(), index: w.index, last }; hand([slot(id)], 0, 0); return true; },
    drop() { if (!stash) return; const q = stash; stash = null; hand(q.slots, q.index, q.last); },
    // Picks a gun up from the ground in exchange for the one in hand, which is returned as { id, ammo, reserve }. The weapon it replaced comes back at the next spawn.
    get canSwap() { return !stash && player.alive && !player.mount && !player.mantling && HANDS.includes(w.state) && pending < 0; },
    swap(id, ammo, reserve) {
      if (!w.canSwap || !WEAPONS[id] || slots.some((s) => s.def.id === id)) return null; cancelReload(); const i = slots[w.index].def.launcher ? gunAt(last) : w.index, old = slots[i], s = slot(id), home = old.home || old; s.ammo = Math.min(s.def.mag, ammo); s.reserve = Math.min(s.def.reserve, reserve); if (home.def.id !== id) s.home = home; const list = slots.slice(); list[i] = s; hand(list, i, last === i ? gunAt((i + 1) % list.length) : last); return { id: old.def.id, ammo: old.ammo, reserve: old.reserve };
    },
    // The launcher has a place of its own: this brings it up, or goes back to the last gun.
    launcher() { const k = slots.findIndex((s) => s.def.launcher); if (k >= 0) w.equip((pending >= 0 ? pending : w.index) === k ? gunAt(last) : k); },
    // Rounds for a gun already carried; returns how many fitted.
    feed(id, n) { const s = slots.find((q) => q.def.id === id); if (!s) return 0; const k = Math.min(n, s.def.reserve - s.reserve); if (k > 0) s.reserve += k; return Math.max(0, k); },
    resupplyOnSpawn: true,
    resupply() { for (const s of [...slots, ...(stash?.slots || [])]) { s.heat = 0; s.jam = false; s.ammo = s.def.mag; s.reserve = s.def.reserve; } c4.resupply(); w.grenades = c4.max ? FRAG.carry : FRAG.carry * 2; },
    setLoadout(ids) { stash = null; slots.length = 0; for (const id of ids) if (WEAPONS[id]) slots.push(slot(id)); w.index = 0; last = Math.min(1, slots.length - 1); reset(); vm.setWeapon(slots[0].def); },
    update,
  };
  const HANDS = ['ready', 'reload', 'raise'], c4 = ctx.c4 = createC4(ctx, { view: vm.hold, explode: (p, o) => w.explode(p, o), quick: () => player.alive && !!w.current.def.belt, free: () => player.alive && !w.current.def.belt && HANDS.includes(w.state) && !player.mantling, enter: (s) => { if (w.state === 'reload') cancelReload(); burst = 0; enter('c4', s); }, leave: () => { if (w.state === 'c4') enter('raise', .3); } });
  function enter(state, duration) { w.state = state; w.t = 0; w.duration = duration; if (state !== 'reload') { w.reloading = false; w.reloadStage = null; } }
  function hand(list, index, was) { slots.length = 0; slots.push(...list); w.index = index; last = was; reset(); vm.setWeapon(slots[index].def); events.emit('weapon:equip', { weapon: slots[index].def, duration: slots[index].def.raise }); }
  // Nearest slot from i that holds a gun, not the launcher.
  function gunAt(i) { for (let k = 0; k < slots.length; k++) { const q = (i + k) % slots.length; if (!slots[q].def.launcher) return q; } return 0; }
  function cancelReload() { if (w.state !== 'reload') return; const done = w.reloadCommitted; enter('ready', 0); vm.cancel?.(); events.emit('weapon:reloadCancel', { weapon: w.current.def, committed: done }); }

  // Earliest moment the next round may leave.
  function gate() {
    if (!player.alive || player.mantling || w.state === 'lower' || w.state === 'grenade' || w.state === 'c4' || w.state === 'melee' || w.current.jam || (w.state === 'reload' && !(w.reloadCommitted && w.current.ammo)) || player.sprinting) return Infinity;
    return Math.max(next, sprintReady, w.state === 'raise' ? ctx.time - w.t + w.duration : -Infinity);
  }
  function currentSpread() {
    const d = w.current.def, p = player, ads = ease(p.ads), still = Math.min(1, p.speed / 4.7), air = p.grounded ? 0 : 1;
    const stance = p.sliding ? 1.25 : p.prone ? .6 : p.crouching ? .78 : 1, hip = d.spreadHip * stance * (1 + .45 * still + .9 * air) + bloom * stance, aim = d.spreadAds * (1 + .8 * still + 5 * air) * stance + bloom * .035;
    return lerp(hip, aim, ads);
  }
  function shoot(at) {
    const s = w.current, d = s.def, p = player;
    if (!s.ammo) { events.emit('weapon:dry', { weapon: d }); next = at + .25; burst = 0; w.reload(); return false; }
    if (w.state === 'reload') cancelReload(); if (d.belt) { s.heat += d.belt.heat; if (s.heat >= 1) { s.heat = 1; s.jam = true; events.emit('weapon:overheat', { weapon: d }); } } else s.ammo--; w.shotsFired++; next = at + 60 / d.rpm; w.spread = currentSpread(); if (d.launcher) return launch(at, s, d);
    if (d.pellets) return scatter(at, s, d); const o = camera.position.clone(), a = rng() * Math.PI * 2, q = Math.sqrt(rng()) * w.spread; p.aimDirection(fwd); right.set(Math.cos(p.yaw), 0, -Math.sin(p.yaw)); up.crossVectors(right, fwd);
    dir.copy(fwd).addScaledVector(right, Math.cos(a) * q).addScaledVector(up, Math.sin(a) * q).normalize(); const direction = dir.clone(), end = trace(o, direction, d, hits), first = hits[0];
    vm.fire(); events.emit('weapon:fire', { weapon: d, origin: o, direction, muzzle: vm.muzzleWorld(), end, distance: end.distanceTo(o), ads: p.ads, ammo: s.ammo, late: ctx.time - at, spread: w.spread, hit: first?.type === 'enemy', index: shotIndex });
    for (const h of hits) {
      if (h.type === 'enemy') { const k = clamp((h.distance - d.range[0]) / (d.range[1] - d.range[0]), 0, 1), part = h.part === 'head' ? d.headshot : d.parts[h.part] ?? 1; h.enemy.damage(lerp(d.damage[0], d.damage[1], k) * part * h.scale, { ...h, direction, weapon: d, penetrated: h !== first }); }
      else { events.emit('bullet:impact', { point: h.point, normal: h.normal, surface: h.surface, direction, object: h.object, body: h.body, exit: h.type === 'exit', energy: h.scale, weapon: d }); if (h.type === 'wall') h.body?.applyImpulseAtPoint(tmp.copy(direction).multiplyScalar(d.impulse * h.scale), h.point, true); }
    }
    settle(at, d); return true;
  }
  function settle(at, d) {
    const p = player, pat = d.pattern, i = shotIndex < pat.length ? shotIndex : d.loop + (shotIndex - pat.length) % (pat.length - d.loop), hold = (p.prone ? .65 : p.crouching ? .88 : 1) * lerp(.9, 1, p.ads), vary = () => .94 + rng() * .12;
    p.addRecoil(pat[i][0] * DEG * hold * vary(), pat[i][1] * DEG * hold * vary(), d.recover, Math.max(.08, 60 / d.rpm * 1.35), at); const k = 1 - .55 * p.ads, side = rng() < .5 ? -1 : 1; p.visualKick(d.kick[0] * k * .5, d.kick[1] * side * k, d.kick[2] * (1 - .4 * p.ads));
    shotIndex++; lastShot = at; bloom = Math.min(d.bloomMax, bloom + d.bloom); w.heat = Math.min(1, w.heat + .035);
  }
  // Buckshot: every pellet is traced, but a soldier takes them as one blow, so one shot is one hit marker.
  function scatter(at, s, d) {
    const p = player, o = camera.position.clone(), sum = new Map(), turn = rng() * 6.283; p.aimDirection(fwd); right.set(Math.cos(p.yaw), 0, -Math.sin(p.yaw)); up.crossVectors(right, fwd); const muzzle = vm.muzzleWorld(), a0 = rng() * 6.283, q0 = Math.sqrt(rng()) * w.spread; let lead = null, any = false; vm.fire();
    for (let n = 0; n < d.pellets; n++) {
      const a = turn + n * 2.4, q = d.cone * Math.sqrt((n + .3 + rng() * .4) / d.pellets); dir.copy(fwd).addScaledVector(right, Math.cos(a) * q + Math.cos(a0) * q0).addScaledVector(up, Math.sin(a) * q + Math.sin(a0) * q0).normalize(); const direction = dir.clone(), end = trace(o, direction, d, hits); if (!n) lead = { direction, end, distance: end.distanceTo(o) };
      for (const h of hits) {
        if (h.type === 'enemy') { any = true; const k = clamp((h.distance - d.range[0]) / (d.range[1] - d.range[0]), 0, 1), part = h.part === 'head' ? d.headshot : d.parts[h.part] ?? 1, v = lerp(d.damage[0], d.damage[1], k) * part * h.scale, t = sum.get(h.enemy); if (!t) sum.set(h.enemy, { total: v, best: v, hit: { ...h, direction, weapon: d, penetrated: h !== hits[0] } }); else { t.total += v; if (v > t.best) { t.best = v; t.hit = { ...h, direction, weapon: d, penetrated: h !== hits[0] }; } } }
        else { events.emit('bullet:impact', { point: h.point, normal: h.normal, surface: h.surface, direction, object: h.object, body: h.body, exit: h.type === 'exit', energy: h.scale * .5, weapon: d, pellet: n }); if (h.type === 'wall') h.body?.applyImpulseAtPoint(tmp.copy(direction).multiplyScalar(d.impulse * h.scale), h.point, true); }
      }
    }
    events.emit('weapon:fire', { weapon: d, origin: o, ...lead, muzzle, ads: p.ads, ammo: s.ammo, late: ctx.time - at, spread: w.spread, hit: any, index: shotIndex }); for (const [e, t] of sum) e.damage(t.total, t.hit); settle(at, d); return true;
  }

  // The launcher: a flying round instead of a trace, one long shove instead of a pattern.
  function launch(at, s, d) {
    const p = player, a = rng() * Math.PI * 2, q = Math.sqrt(rng()) * w.spread; p.aimDirection(fwd); right.set(Math.cos(p.yaw), 0, -Math.sin(p.yaw)); up.crossVectors(right, fwd); dir.copy(fwd).addScaledVector(right, Math.cos(a) * q).addScaledVector(up, Math.sin(a) * q).normalize();
    rockets.fire(vm.muzzleWorld(), dir); vm.fire(); const hold = p.prone ? .6 : p.crouching ? .82 : 1, i = shotIndex++ % d.pattern.length; p.addRecoil(d.pattern[i][0] * DEG * hold, d.pattern[i][1] * DEG * hold, d.recover, .5, at); p.visualKick(d.kick[0], d.kick[1], d.kick[2]); p.addShake(ROCKET.shake * hold);
    if (!p.mount) { p.velocity.x -= fwd.x * ROCKET.push; p.velocity.z -= fwd.z * ROCKET.push; } ctx.cinematics?.kick?.(ROCKET.kick, ROCKET.kickTime); lastShot = at; bloom = d.bloomMax; w.heat = 1; return true;
  }

  function trigger(now, start) {
    const s = w.current, d = s.def, pressed = input.pressed('fire'); if (pressed) queued = now; const held = input.held('fire') || pressed;
    if (next < start) next = start;                                   // idle time is never banked; an unbroken hold keeps sub-frame timing
    for (let guard = 0; guard < 8; guard++) {
      const want = burst > 0 || (s.mode === 'auto' ? held : now - queued < QUEUE); if (!want) return; const g = gate(); if (g > now) return;
      if (s.mode === 'burst' && burst <= 0) burst = d.burst; queued = -9;
      if (!shoot(Math.max(g, start))) { burst = 0; return; }
      if (s.mode === 'burst' && --burst === 0) next += d.burstDelay;
    }
  }

  function strike() {
    struck = true; const o = camera.position, reach = MELEE.range; let best = null; player.aimDirection(fwd); right.set(Math.cos(player.yaw), 0, -Math.sin(player.yaw)); up.crossVectors(right, fwd);
    for (let i = 0; i < 9; i++) { dir.copy(fwd).addScaledVector(right, (i % 3 - 1) * .2).addScaledVector(up, (Math.floor(i / 3) - 1) * .2).normalize(); const e = ctx.enemies.raycast(o, dir, reach); if (e && (!best || e.distance < best.distance) && physics.rayDistance(o, dir, e.distance) === Infinity) best = { ...e, direction: dir.clone() }; }
    if (best) { const e = best.enemy, facing = -Math.sin(e.yaw) * fwd.x - Math.cos(e.yaw) * fwd.z; e.damage(facing > .5 ? MELEE.back : MELEE.damage, { ...best, kind: 'melee', weapon: BLADE }); player.addShake(.28); events.emit('melee:hit', { point: best.point, enemy: e }); return; }
    const wall = physics.raycast(o, fwd, 1.5); if (wall) { player.addShake(.2); wall.body?.applyImpulseAtPoint(tmp.copy(fwd).multiplyScalar(12), wall.point, true); events.emit('melee:impact', { point: wall.point, normal: wall.normal, surface: wall.surface, object: wall.object }); }
  }
  function lunge() { let best = null; player.aimDirection(fwd); const e = ctx.enemies.raycast(camera.position, fwd, MELEE.lunge); if (e) best = e; if (best && best.distance > 1.2) { const v = Math.min(9, (best.distance - 1) / MELEE.hitAt), l = Math.hypot(fwd.x, fwd.z); player.velocity.x = fwd.x / l * v; player.velocity.z = fwd.z / l * v; } }

  function grenadeStep(dt) {
    if (w.grenadePhase === 'pull' && w.t >= FRAG.pull) { w.grenadePhase = 'cook'; w.cooking = true; w.cookTime = w.t - FRAG.pull; events.emit('grenade:pin', { fuse: FRAG.fuse, point: camera.position.clone() }); }
    else if (w.grenadePhase === 'cook') w.cookTime += dt;
    if (w.grenadePhase === 'cook') {
      if (w.cookTime >= FRAG.fuse) { w.grenades--; endGrenade(); frags.explode(camera.position.clone().addScaledVector(player.aimDirection(fwd), .4), { source: 'player' }); return; }
      if (!input.held('grenade')) { w.grenadePhase = 'throw'; w.t = 0; w.duration = FRAG.throwTime; struck = false; }
    } else if (w.grenadePhase === 'throw') {
      w.cookTime += dt; if (!struck && w.t >= FRAG.release) { struck = true; w.cooking = false; release(FRAG.speed, FRAG.lift); }
      if (w.t >= FRAG.throwTime) endGrenade();
    }
  }
  function release(speed, lift) {
    w.grenades--; const o = camera.position.clone(); player.aimDirection(fwd); right.set(Math.cos(player.yaw), 0, -Math.sin(player.yaw)); dir.copy(fwd).multiplyScalar(.45).addScaledVector(right, .12); const l = dir.length(), hit = physics.rayDistance(o, tmp.copy(dir).divideScalar(l), l + .06); o.addScaledVector(tmp, Math.max(0, Math.min(l, hit - .06)));
    frags.throw(o, fwd.multiplyScalar(speed).addScaledVector(player.velocity, player.mount ? 1 : .6).add(tmp.set(0, lift, 0)), Math.max(.05, FRAG.fuse - w.cookTime));
  }
  function endGrenade() { w.cooking = false; w.cookTime = 0; w.grenadePhase = null; enter('raise', w.current.def.raise * .6); }

  function update(dt) {
    const now = ctx.time, start = now - dt; let s = w.current, d = s.def; const alive = player.alive;
    if (alive) {
      for (let i = 0; i < slots.length; i++) if (input.pressed('weapon' + (i + 1))) w.equip(i);
      const from = pending >= 0 ? pending : w.index; if (input.pressed('launcher')) w.launcher(); if (input.pressed('swap')) { const o = slots[from].def.launcher || (last !== from && slots[last] && !slots[last].def.launcher) ? gunAt(last) : gunAt((from + 1) % slots.length); if (o !== from) w.equip(o); else w.launcher(); } if (input.pressed('next')) w.equip((from + 1) % slots.length); if (input.pressed('prev')) w.equip((from + slots.length - 1) % slots.length);
      if (input.pressed('reload')) w.reload(); if (input.pressed('melee')) { if (w.melee()) lunge(); }
      if (input.pressed('firemode') && d.modes.length > 1 && w.state === 'ready') { s.mode = d.modes[(d.modes.indexOf(s.mode) + 1) % d.modes.length]; burst = 0; events.emit('weapon:firemode', { weapon: d, mode: s.mode }); }
      if (input.pressed('inspect') && w.state === 'ready' && !player.ads) vm.inspect?.();
      if (input.pressed('grenade') && !d.belt && w.grenades > 0 && ['ready', 'reload', 'raise'].includes(w.state) && !player.mantling) { if (w.state === 'reload') cancelReload(); enter('grenade', FRAG.pull); w.grenadePhase = 'pull'; w.cookTime = 0; vm.throwGrenade?.(); }
      if (w.state === 'reload' && w.reloadCommitted && (input.pressed('ads') || (input.pressed('sprint') && s.ammo))) cancelReload();
    } else if (w.state === 'reload') cancelReload();
    c4.step(dt);

    w.t += dt;
    if (w.state === 'reload') {
      const k = Math.min(1, w.t / w.duration), st = w.reloadEmpty ? d.stages.empty : d.stages.tactical; w.reloadProgress = k; let name = null; for (const x of st) if (k >= x.at) name = x.name;
      if (name !== w.reloadStage) { w.reloadStage = name; events.emit('weapon:reloadStage', { weapon: d, stage: name, empty: w.reloadEmpty }); }
      if (!w.reloadCommitted && k >= (w.reloadEmpty ? d.stages.commitEmpty : d.stages.commit)) { const n = Math.min(d.mag - s.ammo, s.reserve); s.ammo += n; s.reserve -= n; w.reloadCommitted = true; }
      if (k >= 1) { enter('ready', 0); events.emit('weapon:reloadEnd', { weapon: d }); }
    } else if (w.state === 'lower' && w.t >= w.duration) {
      const over = w.t - w.duration; if (pending !== w.index) last = w.index; w.index = pending; pending = -1; s = w.current; d = s.def; shotIndex = 0; bloom = 0; burst = 0; next = 0; queued = -9; enter('raise', d.raise); w.t = over; events.emit('weapon:equip', { weapon: d, duration: d.raise });
    } else if (w.state === 'raise' && w.t >= w.duration) { w.switching = false; enter('ready', 0); if (bufferedReload) { bufferedReload = false; w.reload(); } }
    else if (w.state === 'melee') { if (!struck && w.t >= MELEE.hitAt) strike(); if (w.t >= w.duration) { enter('ready', 0); if (bufferedReload) { bufferedReload = false; w.reload(); } } }
    else if (w.state === 'grenade') { if (alive) grenadeStep(dt); else { if (w.cooking) release(1, 0); endGrenade(); } }

    // sprint-to-fire: the gun must come back up before it can shoot
    if (player.sprinting) { sprintPose = Math.min(1, sprintPose + dt / .24); sprintReady = now + sprintPose * d.sprintToFire * (player.tacSprinting ? 1.35 : 1); } else sprintPose = Math.max(0, sprintPose - dt / d.sprintToFire); w.sprintBlend = sprintPose;
    if (settings.adsToggle) { if (input.pressed('ads')) adsLatch = !adsLatch; if (player.sprinting || !alive) adsLatch = false; }
    const aim = (settings.adsToggle ? adsLatch : input.held('ads')) && alive && !player.sprinting && !player.mantling && (w.state === 'ready' || (w.state === 'raise' && w.t > w.duration * .5)) && sprintPose < .55;
    player.ads = clamp(player.ads + (aim ? dt / d.adsTime : -dt / (d.adsTime * .8)), 0, 1);
    player.mobility.move = d.move; player.mobility.ads = d.adsMove; player.mobility.sway = d.sway; player.gunBusy = w.state === 'grenade' || w.state === 'c4' || w.state === 'melee' || (settings.adsToggle && adsLatch);

    if (now - lastShot > 60 / d.rpm + .06) { shotIndex = Math.max(0, shotIndex - Math.floor(dt / .018 + rng() * .999)); if (now - lastShot > .45) shotIndex = 0; }
    if (now - lastShot > 72 / d.rpm) bloom = Math.max(0, bloom - d.bloomDecay * dt); w.heat = Math.max(0, w.heat - dt * .12); if (alive) { trigger(now, start); if (d.launcher && !s.ammo && s.reserve && w.state === 'ready' && now - lastShot > ROCKET.autoload && !player.sprinting) w.reload(); }
    if (d.belt) { if (now - lastShot > d.belt.wait) s.heat = Math.max(0, s.heat - d.belt.cool * dt); if (s.jam && s.heat <= d.belt.ready) { s.jam = false; events.emit('weapon:cooled', { weapon: d }); } } view.barrel = d.belt ? s.heat : 0;
    w.bloom = bloom; w.spread = currentSpread(); frags.update(dt); rockets.update(dt); c4.update(dt);

    const e = ease(player.ads), base = baseFov(ctx), fov = lerp(base + player.fovKick, d.adsFov * base / 65, e); if (Math.abs(camera.fov - fov) > .005) { camera.fov = fov; camera.updateProjectionMatrix(); }
    if (++wallTick >= 4) { wallTick = 0; const t = physics.rayDistance(camera.position, player.aimDirection(fwd), .95); wallWant = t === Infinity ? 0 : clamp((.95 - t) / .55, 0, 1); } w.wallNear += (wallWant - w.wallNear) * (1 - Math.exp(-12 * dt));
    view.strafe = clamp(player.localVelocity.x / 4.7, -1, 1); view.firing = now - lastShot < .16; view.ads = e; view.def = d; view.ammo = s.ammo; vm.update(dt, view); if (d.launcher) rockets.vent(dt, vm.muzzleWorld);
  }
  // What the viewmodel is given each frame. Built once: getters avoid per-frame garbage.
  const view = { ads: 0, strafe: 0, firing: false, def: null, ammo: 0, barrel: 0, dx: 0, dy: 0 }, from = (o, keys) => { for (const [k, f] of Object.entries(keys)) Object.defineProperty(view, k, { get: () => o[f], enumerable: true }); };
  from(player, { speed: 'speed', sprinting: 'sprinting', tacSprint: 'tacSprinting', tacSprinting: 'tacSprinting', landSpeed: 'landSpeed', grounded: 'grounded', crouching: 'crouching', prone: 'prone', sliding: 'sliding', slideTime: 'slideTime', mantling: 'mantling', mantle: 'mantle', stance: 'stance', bob: 'bob', landing: 'landing', localVelocity: 'localVelocity', velocity: 'velocity', lookDelta: 'lookDelta', sway: 'sway', recoil: 'recoil', stamina: 'stamina', breath: 'breath', holdingBreath: 'holdingBreath', alive: 'alive' });
  from(w, { state: 'state', stateTime: 't', stateDuration: 'duration', reloading: 'reloading', reloadStage: 'reloadStage', reloadProgress: 'reloadProgress', reloadEmpty: 'reloadEmpty', switching: 'switching', grenadePhase: 'grenadePhase', cooking: 'cooking', cookTime: 'cookTime', sprintBlend: 'sprintBlend', wallNear: 'wallNear', spread: 'spread', fireMode: 'fireMode', heat: 'heat', shotsFired: 'shotsFired' });
  Object.defineProperty(view, 'dx', { get: () => input.dx }); Object.defineProperty(view, 'dy', { get: () => input.dy });

  function reset() { w.cooking = false; w.cookTime = 0; w.grenadePhase = null; w.switching = false; pending = -1; bufferedReload = false; adsLatch = false; bloom = shotIndex = burst = 0; next = sprintReady = 0; queued = -9; enter('raise', w.current.def.raise); }
  events.on('player:mantle', (e) => { if (w.state === 'reload' && !w.reloadCommitted) return; vm.mantle?.(Math.max(.5, e.duration)); });
  events.on('player:spawn', () => { if (slots.some((s) => s.home)) { const list = slots.map((s) => s.home || s), i = w.index; hand(list, i, last); } w.resupply(); frags.clear(); rockets.clear(); reset(); });
  // The ring road is always fought with a launcher, whatever the loadout says. Rockets and charges are topped up at every checkpoint.
  for (const e of ['chase:start', 'chase:beat']) events.on(e, () => { const own = stash?.slots || slots; if (!own.some((s) => s.def.launcher)) own.push(slot('pelican')); for (const s of own) if (s.def.launcher) { s.ammo = s.def.mag; s.reserve = s.def.reserve; } c4.resupply(); });
  vm.setWeapon(slots[0].def); return w;
}
