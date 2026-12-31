import * as THREE from 'three';
import { G } from '../core/physics.js';
import { wrap, clamp, lerp, ss } from './rig.js';
// Squad combat. One Squad shares what its members know and hands out attack tokens; each Brain perceives, picks cover and fights by role.
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), rnd = (a, b) => a + Math.random() * (b - a);
export const KINDS = {
  rifle: { hp: 100, dmg: 9, rpm: 640, burst: [3, 6], pause: [.7, 1.5], mag: 30, range: [9, 24], spread: 1, speed: 1, near: 0, nade: 1, reload: 2.5, weapon: { id: 'tern', name: 'TERN-7', class: 'Assault rifle' } },
  breach: { hp: 160, dmg: 7, pellets: 7, rpm: 150, burst: [1, 2], pause: [.9, 1.5], mag: 8, range: [4, 11], spread: 1.7, speed: .92, near: 1, nade: .5, reload: 3.0, weapon: { id: 'bollard', name: 'BOLLARD 12', class: 'Shotgun' } },
  marks: { hp: 90, dmg: 38, rpm: 95, charge: 1.05, burst: [1, 1], pause: [2.6, 3.8], mag: 10, range: [22, 48], spread: .5, speed: .95, near: 0, nade: 0, reload: 2.8, weapon: { id: 'longline', name: 'LONGLINE', class: 'Marksman rifle' } },
  // light and quick: goes round the side, one at a time, and shoots from close by
  runner: { body: 'rifle', dye: 3, hp: 65, dmg: 7, rpm: 760, burst: [3, 5], pause: [.5, 1], mag: 24, range: [5, 13], spread: 1.2, speed: 1.2, near: 1, nade: 0, reload: 2, weapon: { id: 'tern', name: 'TERN-7', class: 'Assault rifle' } },
  // armoured from the front: walks at the player behind long bursts and never looks for cover. The pack on his back is what gives.
  heavy: { body: 'rifle', dye: 5, hp: 230, dmg: 6, rpm: 540, burst: [9, 15], pause: [1.5, 2.3], mag: 60, range: [6, 14], spread: 1.35, speed: .72, near: 1, nade: 0, bold: true, plate: { front: .38, back: 2.4, limb: .75, blast: .6 }, reload: 4, weapon: { id: 'tern', name: 'TERN-7', class: 'Assault rifle' } },
};
export class Squad {
  constructor(ctx, cover) { this.ctx = ctx; this.cover = cover; this.members = []; this.known = new THREE.Vector3(); this.knownAt = -99; this.seenAt = -99; this.tokens = new Map(); this.nadeAt = 0; this.still = new THREE.Vector3(); this.stillAt = 0; this.nextRole = 0; this.warned = 0; }
  get max() { return 2 + (this.diff?.aim > 1.2 ? 1 : 0); }
  report(p, seen, spread = 0) { this.known.set(p.x + rnd(-spread, spread), p.y, p.z + rnd(-spread, spread)); this.knownAt = this.ctx.time; if (seen) this.seenAt = this.ctx.time; }
  token(b, hold = 2.4) { if (b.k.bold) return true; const now = this.ctx.time; for (const [k, t] of this.tokens) if (t < now || !k.e.alive) this.tokens.delete(k); if (this.tokens.has(b)) return true; if (this.tokens.size >= this.max) return false; this.tokens.set(b, now + hold); return true; }
  release(b) { this.tokens.delete(b); }
  update() {
    const { player, time } = this.ctx; if (player.position.distanceToSquared(this.still) > 9) { this.still.copy(player.position); this.stillAt = time; }
    this.zone = this.ctx.match?.zone || null;
    if (time < this.nextRole) return; this.nextRole = time + 2.5; const live = this.members.filter((b) => b.e.alive && !b.e.frozen); let flank = 0; const fast = live.some((b) => b.e.type === 'runner'), going = live.find((b) => b.role === 'flank' && (b.e.type === 'runner' || !fast)); live.sort((a, b) => a.e.position.distanceToSquared(this.known) - b.e.position.distanceToSquared(this.known));
    for (const [i, b] of live.entries()) { if (b.e.kind === 'marks') b.role = 'overwatch'; else if (b.e.kind === 'breach' || b.k.bold) b.role = 'push'; else if (going ? b === going : !flank && (fast ? b.e.type === 'runner' : i > 0)) { flank++; if (b.role !== 'flank') { b.side = Math.random() < .5 ? 1 : -1; b.role = 'flank'; } } else b.role = 'suppress'; }
    // a contested area: the closest two thirds take it and stay, the others cover them; marksmen only when nobody else is left
    const z = this.zone; for (const b of live) b.hold = false; if (z) { const far = (b) => b.e.position.distanceToSquared(z.position) + (b.e.kind === 'marks' ? 1e4 : 0) - (b.held ? 60 : 0); live.sort((a, b) => far(a) - far(b)); const n = Math.max(1, Math.ceil(live.length * .67)); live.forEach((b, i) => { b.hold = i < n; }); } for (const b of live) b.held = b.hold;
  }
}
export class Brain {
  constructor(ctx, squad, e, diff) { this.ctx = ctx; this.squad = squad; this.e = e; this.k = KINDS[e.type]; this.charge = 0; this.diff = diff; this.state = 'advance'; this.role = 'suppress'; this.side = 1; this.path = []; this.goal = new THREE.Vector3(); this.cov = null; this.until = 0; this.sense = Math.random() * .2; this.see = false; this.aware = .35; this.seen = 0; this.burst = 0; this.nextShot = 0; this.ammo = this.k.mag; this.stuck = 0; this.last = e.position.clone(); this.repath = 0; this.want = new THREE.Vector3(); this.pain = 0; this.reloadAt = -1; this.lane = rnd(-1, 1); this.avoid = new THREE.Vector3(); this.lookAt = new THREE.Vector3(); this.lostAt = 0; squad.members.push(this); }
  get now() { return this.ctx.time; }
  hear(p, radius) { const d = this.e.position.distanceTo(p); if (d < radius) { this.aware = Math.min(1, this.aware + 1 - d / radius); this.squad.report(p, false, Math.min(4, d * .12)); } }
  hurt(dir) { if (this.k.bold) { this.aware = 1; if (dir) this.squad.report(this.ctx.player.position, false, 3); return; } this.charge = 0; this.pain = this.now; this.aware = 1; if (dir) { A.copy(this.e.position).addScaledVector(dir, -12); if (this.now - this.squad.seenAt > 1) this.squad.report(this.ctx.player.position, false, 3); } if (this.state === 'peek' && Math.random() < .55) this.hide(rnd(.8, 1.6)); else if (this.state === 'open') this.next = 0; }
  perceive() {
    const { player, physics } = this.ctx, e = this.e; e.eye(A); player.eyePosition(B); const d = A.distanceTo(B); let see = false;
    if (player.alive && d < 70) { const f = Math.abs(wrap(Math.atan2(A.x - B.x, A.z - B.z) - e.rig.aimYaw)); if (f < (this.aware > .7 ? 1.75 : .98) || d < 3) { see = physics.lineOfSight(A, B); if (!see) { B.y -= .55; see = physics.lineOfSight(A, B); } } }
    const gain = see ? (1.1 + 14 / (d + 2)) * .16 / this.diff.react : -.012; this.aware = clamp(this.aware + gain, 0, 1); this.dist = d; if (see && !this.see) this.seen = Math.max(0, this.seen - Math.max(0, this.now - this.lostAt) * .5); if (!see && this.see) this.lostAt = this.now; this.see = see; if (see && this.aware > .6) this.squad.report(player.position, true);
  }
  // ---- movement ----------------------------------------------------------------------------------------------------------------------
  go(p) { this.goal.copy(p); this.path = this.ctx.nav.path(this.e.position, p); this.path.shift(); this.repath = this.now + 1.6; return this.path.length > 0; }
  steer(speed, dt) {
    const e = this.e, w = this.want.set(0, 0, 0); if (this.path.length) { let n = this.path[0]; B.subVectors(n, e.position).setY(0); while (B.lengthSq() < (this.path.length > 1 ? .2 : .03) && this.path.length) { this.path.shift(); n = this.path[0]; if (!n) break; B.subVectors(n, e.position).setY(0); } if (this.path.length) { const l = B.length(); w.copy(B).multiplyScalar(1 / l); if (this.path.length === 1) speed = Math.min(speed, .5 + l * 3.2); } }
    this.avoid.multiplyScalar(Math.exp(-6 * dt)); const near = (p, r) => { C.subVectors(e.position, p).setY(0); const l = C.length(); if (l < r && l > .01) { C.multiplyScalar((1 - l / r) / l); this.avoid.addScaledVector(C, 9 * dt); if (w.lengthSq() > 0) { const s = Math.sign(-w.z * C.x + w.x * C.z) || 1; this.avoid.x += -w.z * s * (1 - l / r) * 5 * dt; this.avoid.z += w.x * s * (1 - l / r) * 5 * dt; } } };
    for (const o of this.squad.members) if (o !== this && o.e.alive) near(o.e.position, 1.25); near(this.ctx.player.position, 1.3); w.multiplyScalar(speed); if (w.lengthSq() || this.avoid.lengthSq() > .04) w.addScaledVector(this.avoid, 1.6); return w;
  }
  arrived() { return !this.path.length || this.e.position.distanceToSquared(this.goal) < .12; }
  // ---- area --------------------------------------------------------------------------------------------------------------------------
  outside(k = 1) { const z = this.squad.zone; return z ? Math.hypot(this.e.position.x - z.position.x, this.e.position.z - z.position.z) > z.radius * k || Math.abs(this.e.position.y - z.position.y) > 2.2 : false; }
  spot(o) { const z = this.squad.zone; for (let i = 0; i < 6; i++) { const a = Math.random() * 6.283, r = z.radius * rnd(.15, .75); o.set(z.position.x + Math.sin(a) * r, z.position.y, z.position.z + Math.cos(a) * r); const g = this.ctx.nav.closest(o); if (g && Math.hypot(g.x - z.position.x, g.z - z.position.z) < z.radius * .85 && Math.abs(g.y - z.position.y) < 1.8) return o.copy(g); } return o.copy(z.position); }
  // ---- cover -------------------------------------------------------------------------------------------------------------------------
  findCover() {
    const { known } = this.squad, e = this.e, [lo, hi] = this.k.range, ideal = this.role === 'push' ? 5 : (lo + hi) / 2, top = this.top ||= []; top.length = 0; const tx = known.x - e.position.x, tz = known.z - e.position.z, tl = Math.hypot(tx, tz) || 1;
    for (const c of this.squad.cover) {
      if ((c.owner && c.owner !== this && c.owner.e.alive) || c.bad > this.now) continue; const dx = known.x - c.p.x, dz = known.z - c.p.z, dt = Math.hypot(dx, dz); if (dt < 3.5 || dt > 60) continue; const face = -(dx * c.n.x + dz * c.n.z) / dt; if (face < .45) continue; const de = Math.hypot(c.p.x - e.position.x, c.p.z - e.position.z); if (de > 34) continue; const zn = this.squad.zone, dz_ = zn ? Math.hypot(c.p.x - zn.position.x, c.p.z - zn.position.z) - zn.radius * .92 : 0; if (this.hold && (dz_ > 0 || Math.abs(c.p.y - zn.position.y) > 2)) continue;
      let s = face * 3 - Math.abs(dt - ideal) * .22 - de * .14 + (c.tall ? 0 : .2) + Math.random() * .8 + (c === this.cov ? -2.2 : 0) - (zn && !this.hold && c.p.distanceTo(zn.position) > 30 ? 2 : 0); if (this.role === 'flank') { const cr = (tx * -dz - tz * -dx) / (tl * dt); s += clamp(cr * this.side, -1, 1) * 4; } if (this.role === 'overwatch') s += c.p.y * .8; s -= this.squad.members.reduce((a, o) => a + (o !== this && o.e.alive && o.goal.distanceToSquared(c.p) < 9 ? 1.6 : 0), 0); if (top.length < 5 || s > top[4].s) { top.push({ c, s }); top.sort((x, y) => y.s - x.s); if (top.length > 5) top.length = 5; }
    }
    for (const { c } of top) if (this.fits(c)) return c; return null;
  }
  // worth taking only if it hides the crouched or standing body and still offers a firing position on the last known spot
  fits(c) {
    const { physics } = this.ctx, k = this.squad.known; B.copy(k); B.y += 1.5; A.copy(c.p); A.y += c.tall ? 1.5 : .95; if (physics.lineOfSight(A, B)) return false; if (!c.tall) { A.y = c.p.y + 1.55; return physics.lineOfSight(A, B); }
    for (let i = 0; i < 2; i++) { if (!c.sides[i]) continue; const o = c.sides[i] * (i ? 1 : -1); A.set(c.p.x - c.n.z * o, c.p.y + 1.45, c.p.z + c.n.x * o); if (physics.lineOfSight(A, B)) return true; } return false;
  }
  take(c) { if (this.cov) this.cov.owner = null; this.cov = c; if (c) c.owner = this; }
  toCover() { const c = this.k.bold ? null : this.findCover(); if (c && this.go(c.p)) { this.take(c); this.state = 'move'; this.until = this.now + 9; return true; } this.take(null); return false; }
  hide(t) { this.state = 'hide'; this.until = this.now + t; this.squad.release(this); this.burst = 0; }
  // ---- fire --------------------------------------------------------------------------------------------------------------------------
  aimPoint(o) { const { player } = this.ctx; if (this.see) { player.eyePosition(o); o.y -= .32; o.addScaledVector(player.velocity, .03); } else { o.copy(this.squad.known); o.y += 1.15; } return o; }
  shoot(cover) {
    const e = this.e, { physics, player, events } = this.ctx, k = this.k, r = e.rig; if (this.reloadAt >= 0 || r.aim < .85 || this.now < this.nextShot) return false; if (!this.ammo) { this.reload(); return false; } if (k.charge) { if (cover || this.charge < 1) return false; }
    r.point('muzzle', A); e.eye(C); if (!physics.lineOfSight(C, A)) { this.nextShot = this.now + .2; return false; } r.forward(C); this.aimPoint(B); D.subVectors(B, A); const dist = D.length(); D.divideScalar(dist); if (C.dot(D) < .965) return false; for (const o of this.squad.members) if (o !== this && o.e.alive) { C.copy(o.e.position); C.y += 1.1; C.sub(A); const t = C.dot(D); if (t > 0 && t < dist && C.lengthSq() - t * t < .2) { this.nextShot = this.now + .3; return false; } }
    this.nextShot = this.now + 60 / k.rpm * rnd(.94, 1.12); this.ammo--; this.burst--; this.charge = 0; this.fired = true; r.recoil(e.kind === 'rifle' ? 1 : 2.1);
    // readable ramp: the first rounds after acquiring go wide and close in the longer the player stays exposed
    const ramp = ss(.15, 2.3 * this.diff.react, this.seen), dodge = player.sprinting ? .5 : player.speed > 3 ? .7 : 1, p = this.see && !cover ? clamp((k.charge ? .52 : .1 + .42 * ramp) * this.diff.aim * dodge * (player.crouching ? .85 : 1) * lerp(1.15, .5, ss(8, 45, dist)) / (e.kind === 'marks' ? .8 : 1), 0, .85) : 0, n = k.pellets || 1; let landed = 0; const origin = A.clone(); let end = null;
    for (let i = 0; i < n; i++) {
      const hit = Math.random() < p; C.copy(B); if (hit) { C.x += rnd(-.14, .14); C.y += rnd(-.3, .2); C.z += rnd(-.14, .14); } else { const miss = lerp(1.25, .5, ramp) * k.spread * rnd(.6, 1.2), an = Math.random() * 6.283; C.x += Math.cos(an) * miss * -D.z; C.z += Math.cos(an) * miss * D.x; C.y += Math.sin(an) * miss * .7 + .1; }
      C.sub(origin).normalize(); const w = physics.raycast(origin, C, 140, G.STATIC | G.PROP), far = w ? w.distance : 140, blocked = far < dist - .1; if (hit && !blocked) { landed++; end ||= B.clone(); } else { const q = w ? w.point : origin.clone().addScaledVector(C, 140); if (!i || !end) end = q; if (w) { events.emit('bullet:impact', { point: w.point, normal: w.normal, surface: w.surface, direction: C.clone(), object: w.object, body: w.body, shooter: e, enemy: e }); w.body?.applyImpulseAtPoint(C.clone().multiplyScalar(3), w.point, true); } }
    }
    events.emit('enemy:fire', { enemy: e, origin, muzzle: origin, end, hit: landed > 0, weapon: k.weapon, direction: D.clone() }); if (landed) player.damage(k.dmg * landed * (k.pellets ? lerp(1, .35, ss(5, 18, dist)) : 1), origin); return true;
  }
  reload() { if (this.reloadAt >= 0) return; this.reloadAt = this.now; this.squad.release(this); this.ctx.events.emit('enemy:reload', { enemy: this.e, duration: this.k.reload }); if (this.state === 'peek') this.hide(this.k.reload + .2); }
  tryGrenade() {
    const s = this.squad, now = this.now, { player, physics } = this.ctx, e = this.e; if (!this.k.nade || now < s.nadeAt || this.reloadAt >= 0 || e.rig.toss >= 0 || now - s.knownAt > 8 || now - s.stillAt < 6 / this.k.nade || this.diff.id === 'recruit' && Math.random() < .7) return false; const d = e.position.distanceTo(s.known); if (d < 9 || d > 27) return false;
    A.copy(e.position).setY(e.position.y + 1.8); B.copy(s.known).setY(s.known.y + 4.2); if (!physics.lineOfSight(A, B)) return false; s.nadeAt = now + rnd(14, 22); e.throwAt = s.known.clone(); e.rig.toss = 0; this.state = 'throw'; return true;
  }
  // ---- decision ----------------------------------------------------------------------------------------------------------------------
  update(dt) {
    const e = this.e, r = e.rig, now = this.now, s = this.squad, { player } = this.ctx; if ((this.sense -= dt) < 0) { this.sense = .14 + Math.random() * .08; this.perceive(); } this.seen = clamp(this.seen + (this.see ? dt : -dt * .35), 0, 4);
    if (this.reloadAt >= 0) { r.reload = (now - this.reloadAt) / this.k.reload; if (r.reload >= 1) { r.reload = -1; this.reloadAt = -1; this.ammo = this.k.mag; } }
    const knows = now - s.knownAt < 14 && player.alive, hot = this.see && this.aware > .75; let aim = 0, crouch = 0, speed = 0, face = null, lean = 0, tuck = 0;
    if (this.k.charge) { if (this.burst < 1) this.burst = 1; const on = hot && r.aim > .8 && this.reloadAt < 0 && this.ammo > 0 && (this.state === 'peek' || this.state === 'open') && now > this.nextShot; this.charge = clamp(this.charge + (on ? dt / (this.k.charge * this.diff.react) : -dt * 2.5), 0, 1); }
    if (now - this.pain < .18) dt *= .3;
    switch (this.state) {
      case 'advance': {                                    // hunt towards the last known position until there is contact
        if (this.hold) {                                   // go in fast, fight on the way, then find cover inside
          const out = this.outside(.85); speed = hot && this.dist < 14 ? 2.4 : 4.4; aim = speed < 3 ? 1 : 0; if (hot && s.token(this)) this.fireOpen(); if (!out && knows) { if (!this.toCover()) { this.state = 'open'; this.next = 0; } break; }
          if (this.arrived() || now > this.repath) { if (out || now > (this.patrol || 0)) { this.go(this.spot(A)); this.patrol = now + rnd(5, 9); } this.repath = now + rnd(2.5, 4); } if (!out) { speed = Math.min(speed, 1.6); aim = Math.max(aim, .6); } break;
        }
        speed = this.dist < 32 || knows ? 2.3 : 4.5; if (hot) { if (!this.toCover()) this.state = 'open'; break; } if (this.arrived() || now > this.repath) { A.copy(now - s.knownAt < 60 ? s.known : player.position); if (now - s.knownAt > 20) { A.x += rnd(-9, 9); A.z += rnd(-9, 9); } A.x += this.lane * 4; const g = this.ctx.nav.closest(A) || A; this.go(g); this.repath = now + rnd(2, 3.5); } aim = speed < 3 ? .6 : 0; if (knows && this.dist < 26 && Math.random() < dt * 1.5) this.toCover(); break; }
      case 'move': {                                       // sprint between cover; fight on the move when caught close
        const left = e.position.distanceTo(this.goal); if (now > this.repath) this.go(this.goal); const close = hot && this.dist < 13; speed = close ? 2.5 : left < 2.2 ? 3 : 4.8; aim = close || left < 2 ? 1 : 0; if (close && s.token(this)) this.fireOpen(); if (this.arrived()) { this.path.length = 0; this.hide(rnd(.3, .9)); } else if (now > this.until) this.state = 'open'; break; }
      case 'hide': {
        const c = this.cov; if (!c) { this.state = 'open'; break; } if (this.hold && this.outside(1.05) && this.reloadAt < 0) { this.take(null); this.state = 'advance'; this.repath = 0; this.path.length = 0; break; } crouch = c.tall ? 0 : 1; tuck = c.tall ? 0 : 1; aim = .15; this.bare = this.see ? (this.bare || 0) + dt : 0; if (this.bare > .45 && this.reloadAt < 0) { this.bare = 0; c.bad = now + 5; if (!this.toCover()) { this.state = 'open'; this.next = 0; } break; } face = A.copy(e.position).sub(c.n).setY(0); const flanked = -((s.known.x - e.position.x) * c.n.x + (s.known.z - e.position.z) * c.n.z) < .15 * this.dist; if (hot && flanked && this.dist < 40) { c.bad = now + 6; this.squad.token(this); if (this.reloadAt < 0) { this.state = 'open'; this.next = 0; } else this.toCover(); break; }
        if (this.ammo < this.k.mag * .3 && this.reloadAt < 0) this.reload(); if (now < this.until || this.reloadAt >= 0) break; if (this.tryGrenade()) break;
        if (now - s.knownAt > 10) { this.take(null); this.state = 'advance'; break; } if ((this.peeks = (this.peeks || 0) + 1) > (this.role === 'overwatch' ? 6 : 3) + Math.random() * 2 || (this.role === 'push' && this.peeks > 1)) { this.peeks = 0; if (this.toCover()) break; }
        if (!s.token(this, 3.2) && Math.random() < .8) { this.until = now + rnd(.4, .9); if ((this.idle = (this.idle || 0) + 1) > 4) { this.idle = 0; c.bad = now + 8; this.toCover(); } break; } this.idle = 0; this.state = 'peek'; this.until = now + rnd(2.2, 3.4); this.burst = Math.round(rnd(...this.k.burst)); this.nextShot = now + rnd(.35, .6) * this.diff.react; this.peekSide = 0;
        if (c.tall) { const tx = s.known.x - c.p.x, tz = s.known.z - c.p.z, sgn = (-c.n.z * tx + c.n.x * tz) > 0 ? 1 : 0, i = c.sides[sgn] ? sgn : c.sides[1 - sgn] ? 1 - sgn : -1; if (i >= 0) { const o = c.sides[i] - .1, q = i ? 1 : -1; A.set(c.p.x - c.n.z * q * o, c.p.y, c.p.z + c.n.x * q * o); const g = this.ctx.nav.closest(A); if (g && g.distanceTo(A) < .7) { this.peekAt = g.clone(); this.go(g); } this.peekSide = -q; } } break; }
      case 'peek': {                                       // rise or step out, fire short bursts, drop back
        const c = this.cov; aim = 1; speed = 2; lean = c?.tall ? this.peekSide * .25 : 0; crouch = c && !c.tall ? .0 : .15; if (this.burst > 0) { if (hot || now - s.knownAt < 6) this.shoot(!hot); } else if (now > this.nextShot) { this.burst = Math.round(rnd(...this.k.burst)); this.nextShot = now + rnd(...this.k.pause) * .55; }
        if (now > this.until && !(this.charge > .25) || (this.now - this.pain < .1 && Math.random() < .3)) { this.hide(rnd(...this.k.pause) * (this.role === 'suppress' ? .8 : 1.2)); if (c?.tall) this.go(c.p); } break; }
      case 'open': {                                       // no cover: advance or hold at the preferred range, firing in bursts
        aim = knows ? 1 : .4; const [lo, hi] = this.k.range; if (now > (this.next || 0) && !(this.k.charge && hot && this.dist > 11 && !this.fired)) { this.fired = false; this.next = now + rnd(1.4, 2.6); if (this.reloadAt < 0 && Math.random() < .75 && this.toCover()) break; const an = Math.atan2(e.position.x - s.known.x, e.position.z - s.known.z) + rnd(.25, .7) * this.side * (Math.random() < .3 ? -1 : 1), rr = clamp((this.dist || hi) * (this.k.bold ? .7 : 1), lo, hi); A.set(s.known.x + Math.sin(an) * rr, s.known.y, s.known.z + Math.cos(an) * rr); if (this.hold) this.spot(A); const g = this.ctx.nav.closest(A); if (g) this.go(g); }
        if (this.hold && this.outside(1.1)) { this.state = 'advance'; this.repath = 0; break; } speed = this.k.charge && hot && this.dist > 11 && !this.fired ? 0 : this.dist > hi + 4 && !hot ? 4.4 : 1.9; if (speed > 3) aim = 0; if (hot && s.token(this)) this.fireOpen(); if (!knows) this.state = 'advance'; break; }
      case 'throw': { aim = .2; crouch = 0; face = A.copy(e.throwAt); if (e.rig.toss < 0) this.hide(.6); break; }
    }
    if (this.reloadAt >= 0) { aim = .25; if (this.state === 'open' || this.state === 'move') speed = Math.max(speed, 3.2); }
    // ---- drive the body ----
    const v = this.steer(speed * this.k.speed, dt), mv = Math.hypot(v.x, v.z), run = mv > 3.6; if (!face) face = run && !hot ? null : knows || this.see ? this.aimPoint(A) : null; let yaw = r.aimYaw, pitch = 0;
    if (face) { r.sh && B.copy(r.W); if (!r.W.lengthSq()) e.eye(B); if (this.state === 'hide') B.copy(e.position); yaw = Math.atan2(B.x - face.x, B.z - face.z); pitch = this.state === 'hide' || this.state === 'throw' ? 0 : Math.atan2(face.y - B.y, Math.hypot(face.x - B.x, face.z - B.z)); } else if (mv > .3) yaw = Math.atan2(-v.x, -v.z); else yaw = e.homeYaw ?? yaw;
    const turn = run ? 8 : 9 / this.diff.react; r.aimYaw = wrap(r.aimYaw + clamp(wrap(yaw - r.aimYaw) * (1 - Math.exp(-turn * dt)), -7 * dt, 7 * dt)); r.aimPitch += (clamp(pitch, -.9, .9) - r.aimPitch) * (1 - Math.exp(-10 * dt)); const by = mv > .3 && run ? Math.atan2(-v.x, -v.z) : r.aimYaw, dy = wrap(by - r.yaw); if (mv > .3 || Math.abs(dy) > .5 || this.turning) { this.turning = Math.abs(dy) > .06; r.yaw = wrap(r.yaw + dy * (1 - Math.exp(-7 * dt))); }
    const ea = (k, to, sp) => { r[k] += (to - r[k]) * (1 - Math.exp(-sp * dt)); }; ea('aim', run ? 0 : aim, aim > r.aim ? 9 : 6); ea('carry', run && mv > 0 ? 1 : 0, 7); ea('crouch', mv > 3 ? 0 : crouch, 7); ea('lean', lean, 8); ea('tuck', tuck, 7); const ac = 1 - Math.exp(-(mv > r.speed ? 6 : 9) * dt); r.vel.x += (v.x - r.vel.x) * ac; r.vel.z += (v.z - r.vel.z) * ac;
    if (mv > .8) { this.stuck += dt; if (this.stuck > 1) { if (this.last.distanceToSquared(e.position) < .09) { this.path.length = 0; if (this.cov) this.cov.bad = now + 5; this.state = 'open'; const g = this.ctx.nav.randomAround(e.position, 2.5); if (g) this.go(g); this.next = now + .8; } this.last.copy(e.position); this.stuck = 0; } }
  }
  fireOpen() { if (this.burst <= 0 && this.now > this.nextShot) { this.burst = Math.round(rnd(...this.k.burst)); this.nextShot = this.now + rnd(...this.k.pause) * .6; } if (this.burst > 0) { this.shoot(false); if (this.burst <= 0) { this.nextShot = this.now + rnd(...this.k.pause) * .7; } } }
}
