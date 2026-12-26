import * as THREE from 'three';
import { G, groups } from '../core/physics.js';
import { T } from './tuning.js';
import { createMover } from './mover.js';
import { createMantle } from './mantle.js';
import { createCameraFeel, shakeScale, C } from './camera.js';
import { createAimAssist } from './aimassist.js';

const clamp = THREE.MathUtils.clamp, toward = (a, b, d) => a < b ? Math.min(b, a + d) : Math.max(b, a - d);
const JUMP = Math.sqrt(2 * T.gravity * T.jumpHeight);

export async function createPlayer(ctx) {
  const { physics, input, events, camera, settings } = ctx, { RAPIER, world } = physics, R = T.radius, H = T.step;
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
  const col = physics.tag(world.createCollider(RAPIER.ColliderDesc.capsule(T.stance.stand.half, R).setCollisionGroups(groups(G.PLAYER, G.ALL)), body), { kind: 'player', surface: 'flesh' });
  const mover = createMover(physics); mover.setHalf(T.stance.stand.half);

  const mantler = createMantle(physics), assist = createAimAssist(ctx), look = { yaw: 0, pitch: 0 }, wish = { x: 0, y: 0 }, q = new THREE.Vector3(), start = new THREE.Vector3();
  const pos = new THREE.Vector3(), prevPos = new THREE.Vector3(), slideDir = new THREE.Vector3(), safe = new THREE.Vector3(), contact = new THREE.Vector3(), gn = mover.result.normal, tr = { x: 0, y: 0, z: 0 };
  let acc = 0, half = T.stance.stand.half, now = 0, mantle = null, peak = 0, stride = 0, foot = 0, phase = 0, proneOn = false, crouchOn = false, tacOn = false, lastTap = -9, tacIdle = 0, tired = 0, slow = 0, lateral = 0, sinceSafe = 0, unstick = 0, contactAge = 0, probe = 0, mantleHint = null;
  const t = { jump: -9, ground: 0, slide: 0, slideEnd: -9, slideWish: -9, kick: -9, air: 0 };
  const rec = { p: 0, y: 0, delay: .1, rate: 9 };

  const p = {
    mount: null,                           // riding: { position, velocity, yaw, roll, pitch, limit } refreshed by the vehicle every frame
    position: new THREE.Vector3(), velocity: new THREE.Vector3(), yaw: 0, pitch: 0, health: 100, maxHealth: 100, alive: true, invulnerable: false, handlesInvertY: true, lastHurt: -99, collider: col, body,
    grounded: true, crouching: false, prone: false, sprinting: false, tacSprinting: false, sliding: false, mantling: false, stance: 'stand', ads: 0, eye: T.stance.stand.eye, speed: 0,
    stamina: 1, surface: 'concrete', airTime: 0, slideTime: 0, landSpeed: 0, canMantle: false, mantle: null, breath: 1, holdingBreath: false,
    recoil: { pitch: 0, yaw: 0 },          // smoothed aim offset, part of where bullets go
    sway: { x: 0, y: 0 },                  // breathing, radians, part of where bullets go
    move: { x: 0, y: 0 }, localVelocity: { x: 0, y: 0 }, lookDelta: { x: 0, y: 0 }, bob: { phase: 0, amp: 0 }, landing: 0, fovKick: 0,
    mobility: { move: 1, ads: .6, sway: 0 }, gunBusy: false,   // written by weapons
    eyePosition(o = new THREE.Vector3()) { return o.copy(p.position).setY(p.position.y + p.eye); },
    aimDirection(o = new THREE.Vector3()) { const a = aimPitch(), b = p.yaw + p.recoil.yaw + p.sway.x, c = Math.cos(a); return o.set(-Math.sin(b) * c, Math.sin(a), -Math.cos(b) * c); },
    // Rides m until teleport() or p.mount = null. The view keeps its bearing relative to the vehicle, within m.limit radians of m.yaw.
    mountOn(m, yaw = m.yaw, pitch = 0) { p.teleport(m.position, yaw, pitch); p.mount = m; mountYaw = m.yaw; p.stance = 'crouch'; p.crouching = true; setHalf(T.stance.crouch.half); feel.reset(); p.syncCamera(); },
    teleport(v, yaw = p.yaw, pitch = 0) {
      p.mount = null;
      pos.copy(v); prevPos.copy(v); p.position.copy(v); safe.copy(v); p.velocity.set(0, 0, 0); p.yaw = yaw; p.pitch = pitch; peak = v.y; acc = 0; if (p.sliding) endSlide(); t.slideEnd = -9; contact.set(0, 0, 0);
      mantle = p.mantle = null; p.mantling = p.sprinting = p.tacSprinting = tacOn = proneOn = crouchOn = false; p.stance = 'stand'; p.crouching = p.prone = false; p.grounded = true; p.ads = 0; p.stamina = 1; p.speed = lateral = slow = tired = p.landing = 0;
      p.recoil.pitch = p.recoil.yaw = rec.p = rec.y = 0; setHalf(T.stance.stand.half); mover.result.normal.set(0, 1, 0); place(); feel.reset(); p.syncCamera();
    },
    // Aim recoil in radians, up and right. recover: rate (1/s) at which the view returns once firing stops for `delay` seconds.
    addRecoil(up, right, recover = 9, delay = .1, at = ctx.time) { rec.p += up; rec.y -= right; rec.rate = recover; rec.delay = delay; t.kick = at; },
    visualKick(pitch, roll, z) { feel.kick(pitch, roll, z); },
    addShake(a) { const s = ctx.fx?.shake; if (s?.add) s.add(a); else feel.shake(a); },
    syncCamera(k = 1) {
      const a = feel.prev, b = feel.cur, f = (i) => a[i] + (b[i] - a[i]) * k, sn = Math.sin(p.yaw), cs = Math.cos(p.yaw), bx = f(C.BX), z = f(C.KICKZ);
      p.eye = f(C.EYE); p.sway.x = f(C.SWX); p.sway.y = f(C.SWY); p.fovKick = f(C.FOV); p.landing = f(C.DIP);
      camera.position.set(p.position.x + cs * bx + sn * z, p.position.y + p.eye + f(C.STEP) + f(C.DIP) + f(C.BY), p.position.z - sn * bx + cs * z);
      camera.rotation.set(clamp(aimPitch() + (f(C.PITCH) * (1 - .8 * p.ads) + f(C.KICKP)) + f(C.SHY), -1.56, 1.56), p.yaw + p.recoil.yaw + p.sway.x + f(C.SHX), f(C.ROLL) + f(C.KICKR) + f(C.SHR), 'YXZ'); if (p.mount) { camera.rotation.x += p.mount.pitch; camera.rotation.z += p.mount.roll; camera.position.y += (p.mount.shiver || 0) * (1 - .7 * p.ads); }
      const s = ctx.fx?.shake; if (s?.rotation) { const g = shakeScale(settings); camera.position.addScaledVector(s.position, g); camera.rotation.x += s.rotation.x * g; camera.rotation.y += s.rotation.y * g; camera.rotation.z += s.rotation.z * g; }
      camera.updateMatrixWorld(true);
    },
    damage(n, from, kind = 'bullet') {
      if (!p.alive || p.invulnerable) return; p.health = Math.max(0, p.health - n); p.lastHurt = ctx.time;
      if (from && kind !== 'fall') { const side = Math.sign((from.x - p.position.x) * Math.cos(p.yaw) - (from.z - p.position.z) * Math.sin(p.yaw)) || 1; feel.flinch(Math.min(.5, .12 + n * .006) * (1 - .55 * p.ads), side); }
      events.emit('player:damage', { amount: n, from: from ?? p.position.clone(), kind, health: p.health });
      if (!p.health) { p.alive = false; p.sprinting = p.tacSprinting = false; if (p.sliding) endSlide(); mantle = p.mantle = null; p.mantling = false; events.emit('player:death', { from: from ?? p.position.clone(), kind }); }
    },
    respawn() { p.health = p.maxHealth; p.alive = true; const l = ctx.level.playerSpawns, s = l[Math.floor(Math.random() * l.length)]; p.teleport(s.position, s.yaw); events.emit('player:spawn', {}); },
    update(dt) {
      now = ctx.time; input.poll(dt); if (p.mount) return ride(dt); readActions(); aim(dt);
      acc = Math.min(acc + dt, H * 14);
      while (acc >= H - 1e-9) { acc -= H; step(); }
      const k = clamp(acc / H, 0, 1); p.position.lerpVectors(prevPos, pos, k);
      recoil(dt); p.syncCamera(k); p.bob.phase = phase; p.bob.amp = feel.cur[C.AMP]; p.breath = feel.breath; p.holdingBreath = feel.holding;
      if (p.alive && ctx.time - p.lastHurt > T.regenDelay) p.health = Math.min(p.maxHealth, p.health + T.regenRate * dt);
      if (pos.y < ctx.level.bounds.min.y - 15 && p.alive) { p.teleport(safe.clone(), p.yaw, p.pitch); }
    },
  };
  const feel = createCameraFeel(p, settings), aimPitch = () => clamp(p.pitch + p.recoil.pitch + p.sway.y, -1.54, 1.54);

  // Seated in a vehicle: no legs, the same view springs, recoil and health.
  let mountYaw = 0; const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function ride(dt) {
    const m = p.mount; p.yaw += wrapA(m.yaw - mountYaw); mountYaw = m.yaw; aim(dt); const rel = wrapA(p.yaw - m.yaw); p.yaw = m.yaw + clamp(rel, -m.limit, m.limit); p.pitch = clamp(p.pitch, -.75, .7);
    acc = Math.min(acc + dt, H * 14); cam.moveAmp = cam.lateral = 0; cam.mantle = null; cam.sway = p.mobility.sway * p.ads * .5; cam.hold = false; while (acc >= H - 1e-9) { acc -= H; feel.begin(); feel.step(H, cam); }
    p.position.copy(m.position); pos.copy(m.position); prevPos.copy(pos); safe.copy(pos); p.velocity.copy(m.velocity); p.speed = p.airTime = 0; p.grounded = true; p.sprinting = p.tacSprinting = p.sliding = p.canMantle = false; p.localVelocity.x = p.localVelocity.y = p.move.x = p.move.y = 0; place();
    recoil(dt); p.syncCamera(clamp(acc / H, 0, 1)); p.bob.amp = 0; p.breath = feel.breath; if (p.alive && ctx.time - p.lastHurt > T.regenDelay * .8) p.health = Math.min(p.maxHealth, p.health + T.regenRate * dt);
  }
  function setHalf(h) { if (h === half) return; half = h; col.setHalfHeight(h); mover.setHalf(h); }
  function place() { tr.x = pos.x; tr.y = pos.y + half + R + T.skin; tr.z = pos.z; body.setTranslation(tr, true); body.setNextKinematicTranslation(tr); world.propagateModifiedBodyPositionsToColliders(); }
  const fits = (h) => physics.capsuleFree(q.set(pos.x, pos.y + h + R + T.skin + .01, pos.z), h, R - .01);

  function readActions() {
    if (!p.alive) return;
    if (input.pressed('jump')) t.jump = now;
    if (input.pressed('sprint') && !p.ads) { if (now - lastTap < T.doubleTap && p.stamina > T.tacMin) tacOn = true; lastTap = now; proneOn = crouchOn = false; }
    if (input.pressed('prone')) { proneOn = !proneOn; crouchOn = false; }
    if (input.pressed('crouch')) {
      if (p.sliding && now - t.slide > T.slide.cancel) { endSlide(); crouchOn = false; }
      else if (canSlide() || (!p.grounded && fast() && input.held('sprint'))) t.slideWish = now;
      else if (proneOn) { proneOn = false; crouchOn = !!settings.crouchToggle; }
      else if (settings.crouchToggle) crouchOn = !crouchOn;
    }
  }
  // Mouse, stick and recoil compensation. Pulling against recoil spends the recoil first, so the view settles where the player left it.
  function aim(dt) {
    if (!p.alive) { p.lookDelta.x = p.lookDelta.y = 0; return; }
    const zoom = Math.tan(camera.fov * Math.PI / 360) / Math.tan(baseFov(ctx) * Math.PI / 360), scale = 1 + (zoom - 1) * p.ads, s = .0021 * input.sensitivity * (settings.sensitivity ?? 1) * scale;
    let y = -input.dx * s, x = -input.dy * s * (settings.invertY ? -1 : 1);
    const g = input.pad, a = assist(dt, input.device === 'gamepad' || input.device === 'touch'); if (input.device === 'touch') { y *= a.slow; x *= a.slow; }
    if (g.connected) { const r = (2.7 + 1.9 * g.ramp * (1 - p.ads)) * (settings.padSensitivity ?? 1) * scale * a.slow * dt; y -= g.lookX * r; x -= g.lookY * r * .72 * (settings.invertY ? -1 : 1); }
    y += a.yaw; x += a.pitch; look.yaw = y; look.pitch = x; p.lookDelta.x = y; p.lookDelta.y = x;
    if (x * rec.p < 0) { const c = Math.sign(x) * Math.min(Math.abs(x), Math.abs(rec.p)); rec.p += c; p.recoil.pitch += c; x -= c; }
    if (y * rec.y < 0) { const c = Math.sign(y) * Math.min(Math.abs(y), Math.abs(rec.y)); rec.y += c; p.recoil.yaw += c; y -= c; }
    p.yaw += y; p.pitch = clamp(p.pitch + x, -1.5, 1.5);
  }
  function recoil(dt) {
    const over = Math.min(dt, now - t.kick - rec.delay); if (over > 0) { const k = Math.exp(-rec.rate * over); rec.p *= k; rec.y *= k; }
    const f = 1 - Math.exp(-30 * dt); p.recoil.pitch += (rec.p - p.recoil.pitch) * f; p.recoil.yaw += (rec.y - p.recoil.yaw) * f;
  }

  const fast = () => Math.hypot(p.velocity.x, p.velocity.z) > T.slide.minSpeed;
  const canSlide = () => p.grounded && !p.sliding && p.stance === 'stand' && p.sprinting && fast();
  function startSlide() {
    const s = T.slide, v = Math.hypot(p.velocity.x, p.velocity.z), fresh = now - t.slideEnd > s.cooldown; slideDir.set(p.velocity.x / v, 0, p.velocity.z / v);
    const v0 = fresh ? clamp(v * s.boost, s.min, s.max) : v; p.velocity.x = slideDir.x * v0; p.velocity.z = slideDir.z * v0;
    p.sliding = true; p.slideTime = 0; t.slide = now; t.slideWish = -9; p.sprinting = p.tacSprinting = false; setHalf(T.stance.slide.half); place(); events.emit('player:slide', { active: true, speed: v0, surface: p.surface, point: pos.clone() });
  }
  function endSlide() { p.sliding = false; t.slideEnd = now; p.stance = 'crouch'; events.emit('player:slide', { active: false, speed: p.speed, surface: p.surface, point: pos.clone() }); }

  function stance() {
    if (p.sliding) return;
    const crouch = settings.crouchToggle ? crouchOn : input.held('crouch'), want = proneOn ? 'prone' : crouch && !(now - t.slideWish < .4) ? 'crouch' : 'stand'; let next = want;
    if (next === 'stand' && half < T.stance.stand.half && !fits(T.stance.stand.half)) next = p.stance === 'prone' && !fits(T.stance.crouch.half) ? 'prone' : 'crouch';
    if (next === 'crouch' && half < T.stance.crouch.half && !fits(T.stance.crouch.half)) next = 'prone';
    if (next === 'prone' && !p.grounded) next = 'crouch';
    if (next !== p.stance) { p.stance = next; events.emit('player:stance', { stance: next }); }
    if (half !== T.stance[next].half) { setHalf(T.stance[next].half); place(); }
    p.crouching = next === 'crouch'; p.prone = next === 'prone';
  }
  function sprint() {
    const gun = input.held('ads') || input.held('fire') || p.gunBusy, ok = p.alive && (input.held('sprint') || settings.autoSprint) && wish.y > .35 && Math.abs(wish.x) <= wish.y * 1.25 && !gun && p.stance === 'stand' && !p.sliding;
    p.sprinting = ok && (p.grounded || p.sprinting); if (!p.sprinting && p.grounded) tacOn &&= ok || now - lastTap < .3;
    p.tacSprinting = p.sprinting && tacOn;
    if (p.tacSprinting) { p.stamina = Math.max(0, p.stamina - H / T.tacTime); tacIdle = 0; if (!p.stamina) tacOn = p.tacSprinting = false; }
    else if ((tacIdle += H) > T.tacDelay) p.stamina = Math.min(1, p.stamina + H / T.tacRecover);
  }

  function step() {
    prevPos.copy(pos); feel.begin(); now = ctx.time - acc; if (p.alive) input.move(wish); else wish.x = wish.y = 0; p.move.x = wish.x; p.move.y = wish.y;
    if (mantle) { mantleStep(); camStep(0); return; }
    sprint(); stance();
    const v = p.velocity, sn = Math.sin(p.yaw), cs = Math.cos(p.yaw), len = Math.hypot(wish.x, wish.y); let wx = -sn * wish.y + cs * wish.x, wz = -cs * wish.y - sn * wish.x; if (len > 1e-3) { wx /= len; wz /= len; }
    if (p.grounded && now - t.slideWish < .4 && p.stance === 'stand' && !p.sliding && fast() && p.alive) startSlide();
    if (p.sliding) slideStep(wx, wz, len);
    else {
      const st = T.stance[p.stance], base = p.tacSprinting ? T.tac : p.sprinting ? T.sprint : st.speed, ny = len ? wish.y / len : 0, nx = len ? wish.x / len : 0;
      let target = base * p.mobility.move * (1 - (1 - p.mobility.ads) * p.ads) * Math.hypot(ny * (ny < 0 ? T.back : 1), nx * T.strafe) * (1 - slow) * (1 - .12 * tired) * len;
      // against a wall, steer along it rather than into it
      if (len > 1e-3 && p.grounded) { const into = wx * contact.x + wz * contact.z; if (into < 0) { const x = wx - contact.x * into, z = wz - contact.z * into, l = Math.hypot(x, z); target *= l; if (l > 1e-3) { wx = x / l; wz = z / l; } } }
      if (len > 1e-3) {
        const a = v.x * wx + v.z * wz, lx = v.x - wx * a, lz = v.z - wz * a, l = Math.hypot(lx, lz); let na, nl;
        if (p.grounded) { na = toward(a, target, (a > target ? T.brake * .75 : a > T.stance.stand.speed * .97 ? T.accelSprint : T.accel * (.5 + .5 * Math.min(1, Math.abs(a) / 1.6))) * H); nl = toward(l, 0, T.lateral * H); }
        else { na = a < target ? toward(a, Math.min(target, T.stance.stand.speed), a < T.stance.stand.speed ? T.airAccel * H : 0) : a; nl = toward(l, 0, T.airLateral * H); }
        const f = l > 1e-6 ? nl / l : 0; v.x = wx * na + lx * f; v.z = wz * na + lz * f;
      } else if (p.grounded) { const s = Math.hypot(v.x, v.z), n = toward(s, 0, T.brake * H); v.x *= s ? n / s : 0; v.z *= s ? n / s : 0; }
    }
    slow = Math.max(0, slow - H / .45); tired = Math.max(0, tired - H / .55);
    jump(sn, cs);
    if (mantle) { mantleStep(); camStep(0); return; }
    moveBody(); camStep(len);
  }

  function slideStep(wx, wz, len) {
    const s = T.slide, v = p.velocity; p.slideTime += H; let sp = Math.hypot(v.x, v.z);
    if (len > .1 && p.grounded) { const cr = slideDir.x * wz - slideDir.z * wx, a = clamp(Math.atan2(cr, slideDir.x * wx + slideDir.z * wz), -s.steer * H, s.steer * H), c = Math.cos(a), n = Math.sin(a), x = slideDir.x * c - slideDir.z * n; slideDir.z = slideDir.x * n + slideDir.z * c; slideDir.x = x; }
    if (p.grounded) { const hill = (gn.x * slideDir.x + gn.z * slideDir.z) * gn.y * T.gravity; sp = Math.min(11, sp + (hill - (p.slideTime > s.hold ? s.drag : 0)) * H); }
    v.x = slideDir.x * sp; v.z = slideDir.z * sp;
    if (sp < s.end || p.slideTime > s.maxTime || !p.alive || (!p.grounded && p.airTime > .35)) endSlide();
  }

  function jump(sn, cs) {
    if (!p.alive) return; const v = p.velocity, buffered = now - t.jump < T.jumpBuffer, sp = Math.hypot(v.x, v.z), fwd = wish.y > .3;
    // probing for a ledge costs a few rays: always when it could trigger, otherwise ten times a second for the prompt
    const airGrab = !p.grounded && fwd && (input.held('jump') || now - t.jump < .5) && v.y < 4.2; if (++probe >= 12 || (buffered && fwd) || (airGrab && probe >= 3)) {
      probe = 0; mantleHint = fwd && !p.prone && !p.sliding ? mantler.find(pos, -sn, -cs, !p.grounded, sp) : null; p.canMantle = !!mantleHint && p.grounded;
      if (mantleHint && ((buffered && p.grounded) || airGrab)) { t.jump = -9; beginMantle(mantleHint, sp); return; }
    }
    if (!buffered) return;
    if (p.prone && p.grounded) { proneOn = false; t.jump = -9; return; }
    if (!(p.grounded || (p.airTime < T.coyote && v.y <= 0)) || (half < T.stance.stand.half && !fits(T.stance.stand.half))) return;
    if (p.sliding) endSlide(); crouchOn = false; t.jump = -9; v.y = JUMP * Math.sqrt(1 - T.jumpTired * tired); p.grounded = false; p.airTime = T.coyote; peak = pos.y; tired = 0; events.emit('player:jump', { surface: p.surface, point: pos.clone() });
  }

  function beginMantle(m, sp) {
    mantle = m; if (p.sliding) endSlide(); start.copy(pos); m.t = 0; m.speed = sp; p.mantle = m; p.mantling = true; p.canMantle = false; p.grounded = false; p.sprinting = p.tacSprinting = false; proneOn = false; setHalf(T.stance.crouch.half);
    events.emit('player:mantle', { vault: m.vault, height: m.height, duration: m.duration, surface: m.surface, point: pos.clone() });
  }
  function mantleStep() {
    const m = mantle; m.t = Math.min(1, m.t + H / m.duration); mantler.sample(m, start, m.t, pos); place(); p.speed = 2;
    if (m.t < 1) return;
    const out = m.vault ? clamp(m.speed * .9, 3.4, 6.6) : 2.2; p.velocity.set(m.dx * out, 0, m.dz * out); mantle = p.mantle = null; p.mantling = false; peak = pos.y; p.airTime = 0; p.grounded = !m.vault; p.stance = 'crouch'; if (m.low && settings.crouchToggle) crouchOn = true;
  }

  function moveBody() {
    const v = p.velocity, was = p.grounded, vy0 = v.y, x0 = pos.x, y0 = pos.y, z0 = pos.z, wantHz = Math.hypot(v.x, v.z) * H;
    if ((unstick += 1) >= 6) { unstick = 0; mover.depenetrate(pos); }
    let ox = 0, oz = 0; const foes = ctx.enemies?.list; if (foes) for (let i = 0; i < foes.length; i++) { const e = foes[i].position; if (!foes[i].alive || Math.abs(e.y - pos.y) > 1.5) continue; const dx = pos.x - e.x, dz = pos.z - e.z, d2 = dx * dx + dz * dz; if (d2 < .4 && d2 > 1e-6) { const d = Math.sqrt(d2), k = Math.min(.632 - d, 6 * H) / d; ox += dx * k; oz += dz * k; } }   // soldiers are solid but soft
    const m = mover.move(pos, v.x * H + ox, v.z * H + oz, was ? 0 : v.y * H - .5 * T.gravity * H * H, was, p.speed), g = m.grounded, hz = Math.hypot(pos.x - x0, pos.z - z0); if (!was) v.y = Math.max(-45, v.y - T.gravity * H);
    if (++contactAge > 4) contact.set(0, 0, 0); for (let i = 0; i < m.count; i++) { const n = m.normals[i]; if (was && n.y > .64) continue; if (n.y < .3) { contact.copy(n).setY(0).normalize(); contactAge = 0; } const d = v.x * n.x + v.z * n.z + (was ? 0 : v.y * n.y); if (d < 0) { v.x -= n.x * d; v.z -= n.z * d; if (!was) v.y -= n.y * d; } }
    if (m.ceiling) v.y = Math.min(v.y, 0);
    p.speed = hz / H; p.grounded = g; const dy = pos.y - y0, slope = -(gn.x * (pos.x - x0) + gn.z * (pos.z - z0)) / Math.max(gn.y, .5); if (was && g && Math.abs(dy - slope) > .002) feel.stepUp(dy - slope);
    if (!g) { if (was) { peak = y0; p.airTime = 0; v.y = 0; } peak = Math.max(peak, pos.y); p.airTime += H; }
    else {
      if (!was) land(peak - pos.y, -vy0); p.airTime = 0; v.y = 0; peak = pos.y;
      p.surface = m.surface;
      if (hz < wantHz * .3) p.sliding && p.slideTime > .1 && endSlide();
      stride += hz; const kind = p.tacSprinting ? 'tac' : p.sprinting ? 'sprint' : p.stance === 'stand' ? 'walk' : p.stance, L = T.stride[kind]; if (!p.sliding) phase += hz / L * Math.PI;
      if (stride >= L && !p.sliding) { stride -= L; foot ^= 1; events.emit('player:footstep', { surface: p.surface, foot, gait: kind, sprinting: p.sprinting, speed: p.speed, loudness: kind === 'tac' ? 1 : kind === 'sprint' ? .85 : kind === 'walk' ? .5 * (1 - .3 * p.ads) : .2, point: pos.clone() }); }
      if (hz < 1e-4 && stride > 0) stride = Math.min(stride, L * .45);
      if ((sinceSafe += H) > .5) { sinceSafe = 0; safe.copy(pos); }
    }
    place();
  }
  function land(height, speed) {
    if (height < .05) return; const hurt = height > T.fall.safe ? Math.round((height - T.fall.safe) / (T.fall.lethal - T.fall.safe) * 100) : 0;
    p.landSpeed = speed; feel.land(speed); if (height > .5) tired = 1; if (height > 1.3) slow = Math.min(.55, (height - 1.3) * .16 + .08); stride = 0; phase = Math.round(phase / Math.PI) * Math.PI;
    events.emit('player:land', { speed, height, surface: p.surface, damage: hurt, point: pos.clone() }); if (hurt) p.damage(hurt, p.position.clone(), 'fall');
  }
  const cam = { bobPhase: 0, moveAmp: 0, lateral: 0, mantle: null, sway: 0, hold: false };
  function camStep(len) {
    const v = p.velocity, sn = Math.sin(p.yaw), cs = Math.cos(p.yaw); lateral = v.x * cs - v.z * sn; p.localVelocity.x = lateral; p.localVelocity.y = -v.x * sn - v.z * cs;
    const moving = p.grounded && !p.sliding && !mantle ? Math.min(1, p.speed / 3) : 0; cam.bobPhase = phase; cam.moveAmp = moving * (p.tacSprinting ? .036 : p.sprinting ? .027 : p.stance === 'stand' ? .013 : .017); cam.lateral = lateral; cam.mantle = mantle;
    cam.sway = p.mobility.sway * p.ads * (p.stance === 'prone' ? .35 : p.stance === 'crouch' ? .7 : 1) * (1 + Math.min(1, p.speed / 3) * .8); cam.hold = p.ads > .8 && input.held('sprint') && p.mobility.sway > 0;
    if (!p.alive) cam.sway = 0; feel.step(H, cam);
  }
  const s0 = ctx.level.playerSpawns[0]; p.teleport(s0.position, s0.yaw);
  events.on('explosion', (e) => { if (ctx.fx?.shake) return; const d = e.point.distanceTo(p.position), r = e.radius * 2.6; if (d < r) feel.shake((1 - d / r) * .95); });
  return p;
}

// Vertical field of view at the hip, in degrees. The settings screen writes ctx.baseFov.
export const baseFov = (ctx) => ctx.baseFov ?? 65;
