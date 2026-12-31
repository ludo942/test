import * as THREE from 'three';
import { createKit } from '../world/common.js';
import { createRoad, inTunnel, kindAt, BEATS, START, STOP, SEG, RAMP } from './road.js';
import { createCars, KINDS } from './cars.js';
import { buildVan, VAN } from './van.js';
import { createMate, loadMate } from './mate.js';
import { createDress } from './dress.js';
import { loadHold } from './cabin.js';
import { loadVehicles } from '../vehicles/models.js';
import { setNight } from '../vehicles/sheen.js';
import { createChaseSound } from './sound.js';
const NIGHT = 1;                                                       // strength of the lamps and house fronts mirrored in paint and glass
const READY = [.95, .62], OUT = [[.09, .03, 1.12], [.12, .04, 1.05]];   // where a gunman points between bursts, sideways and up, for each metre of distance. OUT: how much further than seated he hangs out of a car and of the armoured one [m, m, times the lean]

// The opening chase. The van drives a real road well away from the level while the player fires out of its back doors.
const V3 = THREE.Vector3, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, rnd = (a, b) => a + Math.random() * (b - a), smooth = THREE.MathUtils.smoothstep;
const SEE = { glass: 27, open: 48, body: 45 };                          // metres: driver behind glass, driver behind a hole, body on the road
const CUSHION = .01;                                                   // hip point of a seat above its cushion
const GUN = new THREE.Vector3(.40, 0, 1.95), TRADE = .85;                // where the player kneels behind the machine gun (height as on his own seat), s to change places
export const SPEED = 27.5, BURST = { rifle: [4, 6, .095, 6], breach: [2, 3, .3, 9], marks: [1, 2, .5, 13] };
// Each beat: who comes, how many at once (against the share of the beat already driven), least time between arrivals.
const WARN = 1.1, SCHOOL = 2;                                              // seconds of flashing headlamps before a car rams; arrivals that open each beat in the written order, the rest are drawn
const PLAN = [
  { list: ['sedan', 'hatch', 'sedan', 'hatch', 'sedan', 'hatch'], want: (k) => k < .2 ? 1 : k < .55 ? 2 : 3, every: 3.6 },
  { list: ['moto', 'moto', 'hatch', 'moto', 'moto', 'sedan', 'moto', 'moto'], want: (k) => k < .12 ? 2 : k < .6 ? 3 : 4, every: 2.6 },
  { list: ['suv', 'moto', 'hatch', 'moto', 'sedan', 'moto'], want: (k) => k < .16 ? 1 : k < .6 ? 2 : 3, every: 4.6 },
];

export async function loadChaseModels(ctx) { const [cars, mate, hold] = await Promise.all([loadVehicles(ctx, [...Object.keys(KINDS), 'street']), loadMate(ctx), loadHold(ctx)]); return Object.assign(cars, { mate, hold }); }
export function createChase(ctx) {
  const { events, player, lighting } = ctx, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), A = new V3(), B = new V3(), C = new V3(), D = new V3(), ONE = new V3(1, 1, 1); let K = null, road = null, cars = null, body = null, rhythm = null, sound = null, fade = 0, beat = 0, nextAt = 0, cursor = 0, laneT = 0, stopT = 0, marks = [], fresh = [], hidden = new Set(), tokens = 0, bossDone = false, tick = 0, flankN = 0, lastKinds = [];
  const own = {}, mate = createMate(ctx); let intro = 9, lastSay = -9, cue = 0, safe = 0, freeAt = 0, bump = null, crashed = false, limp = 0, post = 0;
  const van = { s: START, x: 1.8, v: SPEED, vx: 0, L: VAN.L, W: VAN.W, yaw: 0, roll: 0, wr: 0, pitch: 0, wp: 0, heave: 0, wh: 0, lane: 1.8, jolt: 0, pos: new V3(), quat: new THREE.Quaternion(), vel: new V3(), mat: new THREE.Matrix4(),
    // a pursuer hit us: rel is the closing speed, q the side it came from
    hit(c, rel, q) { van.wr += q * (.35 + rel * .12); van.wp -= .18 + rel * .06; van.vx += q * .5; van.wh += .5; van.jolt = 1; player.addShake(Math.min(.55, .22 + rel * .06)); events.emit('chase:ram', { car: c, speed: Math.max(1.5, rel) }); if (rel > 1.2) player.damage(Math.min(9, 3 + rel), c.pos.clone().setY(1), 'ram'); c.ramAt = ctx.time; if (c.mode === 'ram') { c.mode = 'chase'; c.modeT = 0; c.gap = c.home; } } };
  const mount = { position: new V3(), velocity: van.vel, yaw: 0, roll: 0, pitch: 0, limit: 1.3, peek: .34, floor: VAN.floor };
  const api = {
    active: false, loaded: false, mate, gunner: false, offer: 0, get trading() { return post > 0 && post < 1; }, get body() { return body; }, hold: false, mount, arrive, state: 'idle', van, beat: 0, progress: 0, tunnel: 0, marks, stats: { kills: 0, wrecks: 0, damage: 0, rams: 0 }, get cars() { return cars; }, get road() { return road; }, get checkpoint() { return beat; }, get left() { return Math.max(0, STOP - van.s); },
    load() {
      if (api.loaded) return; K = createKit(ctx, { skip: /./, own }); K.own.tile_orange = ctx.materials.get('tile', { color: 0xc8601c }); K.own.kerb = ctx.materials.get('paving');
      road = createRoad(ctx, K); cars = createCars(ctx, K, road); body = buildVan(K, ctx); sound ||= createChaseSound(ctx, api); ctx.scene.add(road.root, cars.root, body.root); api.loaded = true; road.root.visible = cars.root.visible = body.root.visible = false;
    },
    // Puts the chase in front of the camera for the first frames so its shaders compile with everything else.
    preview(on) { if (!api.loaded) return; road.root.visible = cars.root.visible = body.root.visible = on; if (on) { road.update(START); cars.draw(); } else road.park(); },
    // The player and Sarcelle change places: he takes the machine gun, she covers the other side with her rifle.
    trade() {
      if (!api.active || api.state !== 'drive' || api.trading || crashed || !player.alive || (intro < 1.5 && !beat)) return false; const w = ctx.weapons; if (api.gunner) w.drop(); else if (!w.take('bittern')) return false;
      api.gunner = !api.gunner; api.offer = 0; mate.arm(!api.gunner); player.addShake(.12); ctx.audio.play(api.gunner ? 'foley.lmg.equip' : 'foley.rifle.equip'); say(api.gunner ? 'gun' : 'mine', .5); events.emit('chase:trade', { gunner: api.gunner }); return true;
    },
    start(checkpoint = 0) {
      ctx.weapons.drop(); api.gunner = false; api.offer = 0; post = 0; mate.side(0);
      freeAt = 0; api.load(); ctx.enemies.cover; ctx.enemies.clear(); cars.clear(); ctx.fx.clear(); marks.length = fresh.length = 0; beat = api.beat = clamp(checkpoint, 0, 2); cursor = 0; nextAt = beat === 2 ? 1.2 : .1; laneT = 5; stopT = 0; fade = 0; tokens = 0; crashed = false; limp = 0; bump = null; lastSay = -9; cue = CUES.findIndex((q) => q[0] >= BEATS[beat]); if (cue < 0) cue = CUES.length; intro = beat ? 9 : 0; body.glass(!beat); body.open(beat ? 1 : 0); body.cabin.start(beat); mate.show(); bossDone = false; api.stats.started ??= ctx.time;
      Object.assign(van, { s: BEATS[beat], x: 1.8, lane: 1.8, v: SPEED, vx: 0, roll: 0, wr: 0, pitch: 0, wp: 0, heave: 0, wh: 0, yaw: 0, jolt: 0 }); parked(false); api.active = true; api.hold = false; api.state = 'drive'; ctx.level.root.visible = false; road.root.visible = cars.root.visible = body.root.visible = true; body.root.matrixAutoUpdate = true;
      rhythm = lighting.lamps.setRhythm({ origin: [0, 0, 0], axis: [0, 0, -1], spacing: SEG, rows: [{ x: 0, y: 8.7, color: 0xffa350, intensity: 210, range: 30, size: 1.1 }, { x: 0, y: 8.7, color: 0xffa350, intensity: 210, range: 30, size: 1.1 }] });
      drive(0); road.update(van.s); player.mountOn(mount, mount.yaw); if (beat === 0) { arrive('sedan', 12.5, 1.8); nextAt = 7; } else { arrive(beat === 1 ? 'moto' : 'hatch', 26, -1); } cars.update(0, van); crews(0); cars.draw(); ctx.pipeline.snapExposure?.(); events.emit('chase:start', { checkpoint: beat });
    },
    update(dt) {
      if (api.active && ctx.input.pressed('seat')) api.trade(); if (!api.active) { if (freeAt && ctx.time > freeAt) api.dispose(); return; } if (!dt) return; drive(dt); script(dt); director(dt); cars.update(dt, van); ctx.vehicles?.update(dt); for (const c of cars.list) c.man?.e.steer?.(clamp(c.steer * 2.5, -1, 1)); crews(dt); sight(); if (road.update(van.s)) tidy(); cars.draw(); mate.update(dt, van, marks, body.cabin.flash); body.cabin.feet.set(mate.seat.x, mate.seat.z); lights(dt); finish(dt);
      const w = ctx.weapons.current; if (w && !w.def.launcher) w.reserve = Math.max(w.reserve, w.def.reserve);
    },
    // What a round meets first: a man or a machine. Shape of the answer is that of enemies.raycast.
    raycast(o, d, max) { const e = ctx.enemies.raycast(o, d, max); return cars.raycast(o, d, e ? e.distance : max) || e; },
    sound(dt, eng) { sound?.update(dt, eng); },
    stop() { if (!api.active) return; api.active = false; ctx.weapons.drop(); api.gunner = false; post = 0; show(); body.cabin.stop(); api.state = 'idle'; sound.stop(); cars.clear(); road.park(); road.root.visible = cars.root.visible = false; body.root.visible = false; mate.hide(); ctx.enemies.clear(); marks.length = 0; ctx.level.root.visible = true; lighting.lamps.setRhythm(null); rhythm = null; setNight(0); Object.assign(lighting.chase, { speed: 0, spray: 0, tunnel: 0 }); lighting.chase.velocity.set(0, 0, 0); ctx.ui.cover?.(0); player.mount = null; parked(true); ctx.pipeline.snapExposure?.(); },
    skip() { if (api.active && api.state === 'drive') arriveInCity(); },
    // Frees everything the ride put on the GPU and in the physics world. start() builds it again.
    dispose() { api.stop(); if (!api.loaded) return; freeAt = 0; road.dispose(); cars.dispose(); body.dispose(); K.A.material.map?.dispose(); dress.dispose(); for (const k in ctx.carModels) { const m = ctx.carModels[k], q = m.material || m; if (m.shared) continue; for (const n of ['map', 'normalMap', 'aoMap', 'orm']) q[n]?.dispose?.(); } api.loaded = false; road = cars = body = null; },
  };

  function drive(dt) {
    const p = road.path, want = van.s > BEATS[3] ? crashed ? 0 : lerp(SPEED, 17, smooth(van.s, BEATS[3], BEATS[3] + 130)) : SPEED - limp, v0 = van.v, vx0 = van.vx; van.v += clamp(want - van.v, -8.5 * dt, 4 * dt);
    if ((laneT -= dt) < 0 && dt) { laneT = rnd(6, 10); const opts = [-5.3, -1.8, 1.8, 5.3].filter((x) => Math.abs(x - van.lane) > 1 && Math.abs(x - van.lane) < 4); van.lane = van.s > BEATS[3] - 160 ? 3.4 : opts[Math.floor(Math.random() * opts.length)]; }
    if (van.s > BEATS[3] - 100) van.lane = 3.4; van.vx += clamp((van.lane - van.x) * 1.1 - van.vx * 1.9, -2.6, 2.6) * dt; van.x += van.vx * dt; van.s += van.v * dt; const h = p.heading(van.s), dh = dt ? (p.heading(van.s + 4) - h) / 4 * van.v : 0, ax = dt ? (van.vx - vx0) / dt : 0, al = dt ? (van.v - v0) / dt : 0;
    if (dt) { const n = Math.ceil(dt / (1 / 90)), g = dt / n; for (let i = 0; i < n; i++) { van.wr += ((clamp(ax * .012 + dh * van.v * .006, -.07, .07) - van.roll) * 60 - van.wr * 6.5) * g; van.roll += van.wr * g; van.wp += ((clamp(al * .006, -.05, .03) - van.pitch) * 70 - van.wp * 7) * g; van.pitch += van.wp * g; van.wh += (-van.heave * 190 - van.wh * 10 + (Math.random() - .5) * van.v * .42) * g; van.heave += van.wh * g; } } van.jolt = Math.max(0, van.jolt - dt * 2.5);
    van.yaw = -Math.atan2(van.vx, Math.max(van.v, 6)) * 1.1; p.point(van.s, van.x, van.heave, van.pos); E.set(van.pitch, h + van.yaw, van.roll); van.quat.setFromEuler(E); van.mat.compose(van.pos, van.quat, ONE); van.vel.set(-Math.sin(h) * van.v + Math.cos(h) * van.vx, 0, -Math.cos(h) * van.v - Math.sin(h) * van.vx);
    body.root.position.copy(van.pos); body.root.quaternion.copy(van.quat); body.swing(Math.sin(ctx.time * 2.3) * .03 - van.wr * .12); mount.yaw = h + van.yaw + Math.PI; const rel = Math.atan2(Math.sin(player.yaw - mount.yaw), Math.cos(player.yaw - mount.yaw)); post = clamp(post + (api.gunner ? dt : -dt) / TRADE, 0, 1); api.offer = Math.max(0, api.offer - dt); const q = smooth(post, 0, 1), over = Math.sin(Math.PI * q); mate.side(q); A.copy(VAN.seat); A.x += (GUN.x - A.x) * q; A.z += (GUN.z - A.z) * q - over * .35; A.y -= over * .10; A.x += clamp(Math.sin(rel) * mount.peek * 1.4, -.42, .42) * (1 - .45 * q); mount.position.copy(A).applyMatrix4(van.mat); mount.roll = -van.roll * .75; mount.pitch = -van.pitch * .8; mount.shiver = van.wh * .0016;
    api.tunnel = inTunnel(van.s); api.progress = clamp((van.s - START) / (STOP - START), 0, 1);
  }

  function arrive(kind, gap, lane) {
    const spec = KINDS[kind], c = cars.spawn(kind, van.s - gap, lane ?? rnd(-5.6, 5.6), van, { v: van.v + (gap > 40 ? 9 : 0) }); c.home = c.gap = kind === 'moto' ? rnd(9, 15) : spec.boss ? 15 : rnd(12, 19); c.laneAt = rnd(1.5, 4); if (lane == null) c.lane = c.x; if (kind !== 'moto') driver(c);
    const set = [spec.crew, ...(spec.crews || [])]; c.side = ++flankN & 1 ? 1 : -1; if (kind === 'moto' && lane == null) c.lane = clamp(van.x + c.side * rnd(2.2, 4.6), -6, 6);
    for (const [pose, at, type] of cars.stats.spawned < 3 ? spec.crew : set[Math.floor(Math.random() * set.length)]) {
      const [x, y, z] = spec.seats[at], e = ctx.enemies.createSoldier({ kind: type, seat: pose, anchor: c.anchor, position: [x, y - CUSHION, z] }), hurt = e.damage, rider = pose === 'rider'; e.health = e.maxHealth = rider ? 70 : spec.boss ? 130 : 80; e.callsign ||= CALL[(e.id * 5) % CALL.length]; e.vehicle = c; e.garb = kind === 'moto' ? 'rider' : 'crew'; if (e.rig.seat.roll) { const q = e.rig.seat, o = OUT[spec.boss ? 1 : 0]; e.rig.seat = { ...q, hip: [q.hip[0] + Math.sign(q.hip[0]) * o[0], q.hip[1] + o[1], q.hip[2]], roll: q.roll * o[2] }; }
      const m = { e, c, rider, tall: kind === 'moto' ? .72 : .78, aim: new V3(), position: e.position, alive: true, cool: rnd(.6, 1.6) + (cars.stats.spawned === 1 ? 0 : .8), left: 0, next: 0, wind: 0, kill() { if (e.alive) { if (c.v > 6 || c.blown) e.eject(B.copy(c.vel).add(C.set(rnd(-2, 2), rnd(2, 4), 0))); else hurt(1e4, { part: 'torso', point: e.position, direction: A.copy(c.vel).normalize().clone(), kind: 'crash', weapon: ctx.weapons.current.def }); } after(); } };
      const after = () => { if (e.alive) return; m.alive = false; if (m.held) { m.held = false; tokens--; } if (rider) cars.lose(c, 'rider'); };
      e.damage = (n, hit) => { if (hit?.kind === 'explosion' && hit.source === 'chase' && n < 999) n *= .5; hurt(n, hit); m.wind = Math.max(m.wind, .35); after(); }; c.crew.push(m); marks.push(m);
    }
    return c;
  }
  const dress = createDress(), lit = new Map(), wear = (e, who) => { if (lit.has(e.mesh)) return; lit.set(e.mesh, e.mesh.material); e.mesh.material = dress.get(e.mesh.material, who); };
  // One draw call each: drivers behind far glass and bodies left on the road are not worth theirs.
  // Soldiers are pooled: whatever is hidden here is shown again on the next frame and when the chase ends, or it would come back invisible on foot.
  const show = () => { for (const m of hidden) m.visible = true; hidden.clear(); for (const [m, was] of lit) m.material = was; lit.clear(); }, hide = (m) => { m.visible = false; hidden.add(m); };
  function sight() {
    const p = ctx.camera.position; show(); for (const e of ctx.enemies.list) if (e.mesh && !e.alive && e.position.distanceToSquared(p) > SEE.body * SEE.body) hide(e.mesh);
    for (const c of cars.list) { const e = c.man?.e; if (!e?.mesh || c.kind === 'moto') continue; const d = c.gone ? SEE.open : SEE.glass; if (c.pos.distanceToSquared(p) > d * d) hide(e.mesh); else if (e.alive) wear(e, 'driver'); }
    for (const e of ctx.enemies.list) if (e.garb && e.mesh && !hidden.has(e.mesh)) wear(e, e.garb);
  }
  // The man at the wheel. He shares the health of the driver's zone and can be hit directly once the glass is gone.
  function driver(c) {
    const [x, y, z] = c.spec.seats[0], e = ctx.enemies.createSoldier({ kind: 'breach', seat: 'driver', anchor: c.anchor, position: [x, y - CUSHION, z] }), hurt = e.damage, zone = c.zones.find((q) => q.id === 'driver'); let out = false;
    e.vehicle = c; e.health = e.maxHealth = 1e6; c.man = { e, kill(h) { if (out) return; out = true; hurt(1e7, { part: 'torso', point: e.position, direction: h?.direction || c.vel, kind: h?.kind || 'crash', weapon: h?.weapon }); }, gone() { out = true; e.remove(); c.man = null; } };
    e.damage = (n, h) => { if (h?.kind === 'explosion') return; if (out || c.driver <= 0) return; c.by = 'bullet'; c.byAt = ctx.time; cars.damage(c, zone, n, { ...h, pane: -1, surface: 'flesh', kind: 'flesh' }); };
  }

  // After its first arrivals a beat draws from its own list, never the same sort three times running; motorbikes come in pairs, one for each flank.
  const halfPair = () => lastKinds.at(-1) === 'moto' && lastKinds.at(-2) !== 'moto';
  function draw(plan) { let k = plan.list[cursor % plan.list.length]; if (cursor >= SCHOOL) { if (halfPair()) k = 'moto'; else { const l = plan.list.filter((q) => q !== 'suv' && !(lastKinds.length > 1 && lastKinds.at(-1) === q && lastKinds.at(-2) === q)); k = l[Math.floor(Math.random() * l.length)] || k; } } lastKinds.push(k); if (lastKinds.length > 2) lastKinds.shift(); return k; }
  function director(dt) {
    if (api.hold) return;
    while (beat < 2 && van.s >= BEATS[beat + 1]) { beat++; api.beat = beat; cursor = 0; nextAt = Math.min(nextAt, .5); ctx.weapons.grenades = Math.max(ctx.weapons.grenades, 2); player.health = Math.min(player.maxHealth, player.health + 40); events.emit('chase:beat', { beat }); }
    const heat = clamp((fresh.filter((q) => ctx.time - q < 9).length - 1) / 2, 0, 1) * (beat ? 1 : .5), plan = PLAN[beat], k = (van.s - BEATS[beat]) / (BEATS[beat + 1] - BEATS[beat]); let live = 0, boss = 0; for (const c of cars.list) if (c.motion === 'drive' && c.mode !== 'flee') { if (c.spec.boss) boss++; else live++; } nextAt -= dt;
    if (nextAt <= 0 && k < (beat === 2 ? .92 : .98) && live < plan.want(k) + Math.floor(heat) && cars.list.length < 12) { const kind = draw(plan), again = beat === 2 && kind === 'suv' && cursor > 0; cursor++; if (!again) { arrive(kind, live > 1 || boss && live ? rnd(62, 80) : rnd(44, 52)); nextAt = halfPair() ? .7 : plan.every * (1 - .5 * heat); } }
    if (van.s > BEATS[3] - 70 && van.s < STOP - 110 && live < 2 && nextAt <= 0) { arrive('moto', rnd(40, 52), rnd(2, 5)); nextAt = 1.1; }
    if (live === 0 && !boss) nextAt = Math.min(nextAt, .35);
    for (const c of cars.list) {
      if (c.motion !== 'drive') continue; const alive = c.crew.some((m) => m.alive); c.laneAt -= dt;
      if (c.kind === 'moto' && van.s > BEATS[3] - 200) { if (van.s > STOP - 42) { cars.lose(c, 'gore'); continue; } c.lane = clamp(c.lane, 1.6, 5.2); }
      else if (van.s > BEATS[3] - 40) { if (c.mode !== 'gore') { c.mode = 'gore'; c.lane = -6.5; } if (c.s > BEATS[3] - 30 || c.modeT > 3.5) cars.lose(c, 'gore'); continue; }
      if (c.mode === 'chase') {
        if (c.laneAt < 0) { c.laneAt = rnd(2.6, 5.2) * (c.kind === 'moto' ? .7 : 1); c.lane = c.kind === 'moto' ? clamp(van.x + c.side * rnd(1.8, 4.8), -6, 6) : clamp(c.lane + rnd(-3.4, 3.4), -6, 6); if (Math.abs(c.lane - van.x) > 6.4) c.lane = van.x + rnd(-4, 4); c.gap = clamp(c.home + rnd(-3, 4), 8.5, 24); }
        if (!alive && !c.spec.boss) { c.mode = c.modeT > 3 && Math.random() < .55 ? 'warn' : 'flee'; c.modeT = 0; } else if (c.spec.boss && c.modeT > 6.5 || c.kind === 'sedan' && c.modeT > 11 && Math.random() < dt * .12) { c.mode = 'warn'; c.modeT = 0; }
        if (c.mode === 'warn') say('ram', 5);
      } else if (c.mode === 'warn') { c.lane = clamp(van.x, -6, 6); c.gap = 9.5; if (c.modeT > WARN) { c.mode = 'ram'; c.modeT = 0; } }
       else if (c.mode === 'ram') { c.lane = clamp(van.x, -6, 6); c.gap = van.L / 2 + c.spec.L / 2 - .3; if (c.modeT > 6) { c.mode = alive || c.spec.boss ? 'chase' : 'flee'; c.modeT = 0; c.gap = c.home; } }
    }
  }

  // Seats every gunman on his car, points him at the player and lets at most two of them shoot at once.
  function crews(dt) {
    player.eyePosition(C); const cap = beat === 0 && van.s < BEATS[0] + 260 ? 1 : 2; for (const m of marks) if (m.held && !m.alive) { m.held = false; tokens--; }
    for (let i = marks.length - 1; i >= 0; i--) {
      const m = marks[i], { e, c } = m; if (!e.alive || !cars.list.includes(c)) { if (m.held) tokens--; m.held = false; m.alive = false; marks.splice(i, 1); continue; }
      const r = e.rig; if (r.chest?.x && r.sh.ix.Spine2 != null) m.aim.copy(r.P[r.sh.ix.Spine2]); else m.aim.copy(r.bp).add(A.set(0, m.tall - .25, 0)); if (m.rider) { e.steer(clamp(-c.roll * 2, -1, 1)); continue; }
      D.subVectors(C, m.aim); const flatD = Math.hypot(D.x, D.z), fit = dt && player.alive && c.motion === 'drive' && flatD < 46 && van.s < STOP - 60; const sd = Math.sign(A.setFromMatrixColumn(c.mat, 0).dot(D.subVectors(m.aim, c.pos))) || 1; D.subVectors(C, m.aim);
      m.up = (m.up ?? 1) + ((m.left || m.cool < .35 && tokens < cap ? 0 : 1) - (m.up ?? 1)) * (1 - Math.exp(-7 * dt)); e.aimAt(c.motion === 'drive' && flatD < 60 ? A.multiplyScalar(sd * flatD * READY[0] * m.up).add(C).setY(C.y + flatD * READY[1] * m.up) : null);      // between bursts the muzzle goes up and out beside the car: the whole gun shows, and it comes down before he fires
      if (!fit) { m.left = 0; if (m.held) { m.held = false; tokens--; } continue; }
      m.cool -= dt; m.wind = Math.max(0, m.wind - dt); const [lo, hi, every, dmg] = BURST[e.kind] || BURST.rifle;
      if (!m.left && m.cool < 0 && tokens < cap) { m.held = true; tokens++; m.left = lo + Math.floor(Math.random() * (hi - lo + 1)); m.shot = 0; m.next = .28; }
      if (m.left && m.wind <= 0 && (m.next -= dt) <= 0) {
        r.point('muzzle', B); const diff = ctx.match.difficulty?.id, hard = { recruit: .7, regular: 1, hardened: 1.25, blacktide: 1.5 }[diff] || 1, hit = Math.random() < clamp(lerp(.34, .12, smooth(flatD, 8, 40)) * hard * (m.shot < 1 ? .4 : 1) * [.6, .75, .9][beat], 0, .7) && ctx.time > safe;
        const end = C.clone(); if (hit) end.y -= rnd(.1, .4); else { const a = Math.random() * 6.283, q = rnd(.5, 1.5); end.x += Math.cos(a) * q; end.y += Math.sin(a) * q * .8 + .1; end.z += Math.cos(a) * q * .4; if (Math.abs(end.y - 1.7) > .3) end.addScaledVector(D.subVectors(end, B).normalize(), 3); }
        if (!e.fire(end, hit, dmg)) { m.next = .06; continue; } m.next += every; r.recoil?.(1.3); m.left--; m.shot++; if (hit) { safe = ctx.time + .22; api.stats.damage += dmg; } else if (Math.random() < .3) { D.subVectors(end, B).normalize(); events.emit('bullet:impact', { point: end, normal: D.clone().negate(), surface: 'metal', direction: D.clone(), enemy: e, shooter: e }); }
        if (!m.left) { m.held = false; tokens--; m.cool = rnd(1.1, 2.4) * [1.25, 1.1, .95][beat]; if (Math.random() < .35) { e.reload(); m.cool += 1.6; } }
      }
    }
  }
  function tidy() { for (let i = cars.list.length - 1; i >= 0; i--) { const c = cars.list[i]; if (van.s - c.s > (cars.list.length > 6 ? 140 : 230) || (c.mode === 'flee' && van.s - c.s > 130)) { for (const m of c.crew) if (m.e.alive) { m.alive = false; m.e.alive = false; m.e.remove(); } cars.remove(c); } } }

  function lights(dt) {
    const ch = lighting.chase; ch.speed = clamp(van.v / SPEED, 0, 1) * .8; ch.spray = .7 * (1 - api.tunnel) * clamp(van.v / SPEED, 0, 1); ch.ground = 0; ch.tunnel = api.tunnel; ch.velocity.copy(van.vel).negate(); B.set(0, .5, 60).applyMatrix4(van.mat).project(ctx.camera); if (B.z < 1) { ctx.pipeline.rush.x = clamp(B.x * .5 + .5, 0, 1); ctx.pipeline.rush.y = clamp(B.y * .5 + .5, 0, 1); }
    // the lamp row follows the chord of the road behind the van
    const R = rhythm, t = api.tunnel, inside = t > .5, k = kindAt(Math.floor(van.s / SEG)), sp = inside ? SEG / 2 : SEG, s0 = (Math.floor(van.s / sp) + .5) * sp; road.path.point(s0, 0, 0, A); road.path.point(s0 - 96, 0, 0, B); R.origin.copy(A); R.axis.subVectors(A, B).setY(0).normalize(); R.offset = 0; R.spacing = sp; R.gain = Math.abs(2 * t - 1);
    const street = k === 'street', xs = inside ? [-5.2, 5.2] : street ? [-8.6, 8.6] : k === 'ramp' ? [-6.8, -6.8] : [-6.8, -11.3]; R.rows.forEach((w, i) => { w.x = -xs[i]; w.y = inside ? 5.2 : street ? 6.1 : 8.6; w.intensity = inside ? 95 : street ? 90 : k === 'ramp' && i ? 0 : 230; w.range = inside ? 17 : street ? 20 : 34; }); const px = R.axis.z, pz = -R.axis.x; if (px * Math.cos(road.path.heading(s0)) + pz * -Math.sin(road.path.heading(s0)) > 0) for (const w of R.rows) w.x = -w.x;
    R.rows.forEach((w, i) => { w.at = xs[i]; }); setNight(NIGHT, t, R); body.cabin.update(dt, van, R.rows, van.s - s0 + (van.s < s0 ? sp : 0), sp, R.gain);
  }

  // Things that happen to the van by distance, so the pace changes even when the player is winning.
  const say = (key, gap = 3.2) => { if (ctx.time - lastSay < gap) return; lastSay = ctx.time; events.emit('chase:say', { who: 'Sarcelle', key }); };
  const spill = (type, n, x, y, z, back, o) => { const d = ctx.fx.sys.D; for (let i = 0; i < n; i++) { A.set(x + rnd(-.25, .25), y + rnd(-.3, .3), z).applyMatrix4(van.mat); B.set(rnd(-1.6, 1.6), rnd(.2, 3), back * rnd(.4, 1)).applyQuaternion(van.quat).add(van.vel); d.emit(type, A.x, A.y, A.z, B.x, B.y, B.z, { size: rnd(o.lo, o.hi), life: 2.5, floor: .02, ...o }); } };
  function shatter() { body.glass(false); for (const q of [-.55, .55]) spill('glass', K.low ? 14 : 40, q, 1.9, VAN.back - .08, -3.2, { lo: .015, hi: .05 }); van.jolt = 1; player.addShake(.35); ctx.audio.play('impact.glass', { volume: 1.2 }); ctx.audio.play('chase.crash', { volume: .5, rate: 1.4 }); }
  function script(dt) {
    if (intro < 2) { const t0 = intro; intro += dt; if (t0 < .4 && intro >= .4) { shatter(); say('open', 0); } if (t0 < .95 && intro >= .95) { van.jolt = 1; ctx.audio.play('chase.crash', { volume: .7, rate: .75 }); player.addShake(.2); } body.open(1 - (1 - clamp((intro - .95) / .38, 0, 1)) ** 3); }
    while (cue < CUES.length && van.s >= CUES[cue][0]) { const [, kind, arg] = CUES[cue++]; if (kind === 'say') say(arg); else if (kind === 'offer') { if (!api.gunner) { say('swap'); api.offer = 9; } } else if (kind === 'limp') limp = arg; else bump = { kind, q: arg, t: 0, hit: false }; }
    if (bump) {
      bump.t += dt; const q = bump.q; if (bump.kind === 'scrape') { van.lane = q * 7.05; laneT = 3; if (Math.abs(van.x) > 6.8) { if (!bump.hit) { bump.hit = true; van.wr -= q * .7; van.jolt = 1; player.addShake(.42); events.emit('chase:ram', { car: null, speed: 3 }); } van.wr += rnd(-.12, .12); van.wh += rnd(-.12, .12); tick += dt * (K.low ? 14 : 30); while (tick > 1) { tick--; A.set(q * 1.12, rnd(.4, 1.3), 2.6).applyMatrix4(van.mat); B.set(-q * .7, .5, .5).normalize().applyQuaternion(van.quat); ctx.fx.impact(A.clone(), B.clone(), C.copy(van.vel).normalize().clone(), 'metal'); } if (Math.random() < .4) spill('chunk', 1, q * 1.25, 1, 2.9, 5, { lo: .015, hi: .05, r: .3, g: .29, b: .27 }); } if (bump.t > 4.2) { van.lane = q * 2.2; bump = null; } }
      else { van.wr += q * .9; van.wh += 1.1; van.jolt = 1; player.addShake(.5); events.emit('chase:ram', { car: null, speed: 4 }); spill('chunk', K.low ? 10 : 24, q * .8, 1, 3.1, 9, { lo: .02, hi: .085, r: .2, g: .19, b: .18 }); spill('splinter', K.low ? 6 : 16, q * .8, 1.3, 3.1, 8, { lo: .05, hi: .16, r: .3, g: .24, b: .17 }); bump = null; }
    }
    if (!crashed && van.s >= STOP - 3) { crashed = true; van.v = 1.5; van.wp -= 1.6; van.wr += .8; van.wh += 1.4; player.addShake(1); ctx.audio.play('chase.crash', { volume: 1.5, rate: .7 }); ctx.audio.play('impact.glass', { volume: 1 }); spill('glass', K.low ? 16 : 40, 0, 1.6, 0, 6, { lo: .015, hi: .05 }); }
  }

  // The wrecked van at the arrival belongs to the level: it only shows once ours has stopped there.
  const parked = (on) => { const o = ctx.level.arrival?.vehicle?.object; if (o) o.visible = on; };
  function finish(dt) { if (!crashed) return; stopT += dt; fade = clamp((stopT - .3) / .12, 0, 1); ctx.ui.cover?.(fade); if (fade >= 1) arriveInCity(); }
  function arriveInCity() {
    const L = ctx.level.arrival, a = L?.exit || L || { position: ctx.level.playerSpawns[0].position, yaw: ctx.level.playerSpawns[0].yaw ?? 0 }; try { localStorage.setItem('blacktide.chase', '1'); } catch { /* private mode */ }
    api.stop(); api.state = 'done'; freeAt = ctx.time + 2.5; player.teleport(a.position, a.yaw, -.22); player.addShake(.5); ctx.fx.clear(); ctx.ui.lift?.(.3);
    parked(true); events.emit('chase:done', {});
  }
  events.on('chase:wreck', (e) => { api.stats.wrecks++; if (api.active) fresh.push(ctx.time) > 6 && fresh.shift(), say(e.car?.spec.boss ? 'boss' : `nice${api.stats.wrecks % 3}`, 6); }); events.on('weapon:reload', () => { if (api.active) say('cover', 9); }); events.on('chase:ram', () => { api.stats.rams++; }); events.on('enemy:death', () => { if (api.active) api.stats.kills++; });
  events.on('match:quit', () => { api.stop(); }); events.on('match:start', (e) => { if (e.mode !== 'mission') { api.stop(); parked(true); } });
  return api;
}
// [distance, what, argument]: q is the side, + is the van's right.
const CUES = [[470, 'say', 'aim'], [580, 'offer'], [690, 'scrape', 1], [1010, 'clip', -1], [1240, 'say', 'sides'], [1290, 'scrape', -1], [1640, 'clip', 1], [1745, 'say', 'motos'], [1880, 'say', 'tunnel'], [2090, 'scrape', 1], [2480, 'clip', -1], [2620, 'say', 'exit'], [2965, 'say', 'suv'], [3230, 'clip', 1], [3420, 'limp', 7], [3430, 'say', 'limp'], [3640, 'limp', 0], [3650, 'say', 'back'], [3820, 'scrape', -1], [4080, 'clip', 1], [4300, 'say', 'ramp'], [4500, 'say', 'hold']];
const CALL = ['Gannet', 'Skua', 'Fulmar', 'Petrel', 'Shrike', 'Marlin', 'Kelp', 'Conger', 'Pilot', 'Stoker', 'Rigger', 'Tern', 'Drogue', 'Osprey'];
