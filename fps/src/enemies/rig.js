import * as THREE from 'three';
import { gait } from './gait.js';
// Procedural pose solver. Works on flat world-space position and quaternion arrays, so it costs no scene-graph traversal and hands over to the ragdoll without conversion.
const V = () => new THREE.Vector3(), Qn = () => new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), ONE = new THREE.Vector3(1, 1, 1), BIG = new THREE.Vector3(1, 1, 1), NONE = new THREE.Vector3(1e-5, 1e-5, 1e-5);
const a = V(), b = V(), c = V(), d = V(), e1 = V(), e2 = V(), e3 = V(), n = V(), pole = V(), t1 = V(), t2 = V(), q = Qn(), q2 = Qn(), q3 = Qn(), qh = Qn(), qc = Qn(), m = new THREE.Matrix4();
export const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x)), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, ss = (l, h, x) => { x = clamp((x - l) / (h - l), 0, 1); return x * x * (3 - 2 * x); };
const damp = (x, y, k, dt) => x + (y - x) * (1 - Math.exp(-k * dt));
const SIDES = ['Left', 'Right'], KEYS = 32;
const euler = (o, yaw, pitch = 0, roll = 0) => { o.setFromAxisAngle(Y, yaw); if (pitch) o.multiply(q3.setFromAxisAngle(X, pitch)); if (roll) o.multiply(q3.setFromAxisAngle(Z, roll)); return o; };
const basis = (o, dir, nrm) => { e1.copy(dir).normalize(); e2.copy(nrm).addScaledVector(e1, -nrm.dot(e1)).normalize(); e3.crossVectors(e1, e2); m.makeBasis(e1, e2, e3); return o.setFromRotationMatrix(m); };

// Shared, per-model constants: bone tables, locomotion tables re-targeted to these proportions, finger presets.
export function prepare(model) {
  const B = model.bones, ix = Object.fromEntries(B.map((x, i) => [x.n, i])), H = B.map((x) => new THREE.Vector3(...x.h)), off = B.map((x, i) => x.p < 0 ? H[i].clone() : H[i].clone().sub(H[x.p])), pts = Object.fromEntries(Object.entries(model.points).map(([k, v]) => [k, new THREE.Vector3(...v)]));
  const legs = SIDES.map((s) => ({ up: ix[s + 'UpLeg'], lo: ix[s + 'Leg'], ft: ix[s + 'Foot'], toe: ix[s + 'ToeBase'] })), arms = SIDES.map((s) => ({ cl: ix[s + 'Shoulder'], up: ix[s + 'Arm'], lo: ix[s + 'ForeArm'], hd: ix[s + 'Hand'] }));
  const limb = (i, j, k, pl) => { const u = H[j].clone().sub(H[i]), l = H[k].clone().sub(H[j]), N = V().crossVectors(pl, u).normalize(); return { l1: u.length(), l2: l.length(), r1: basis(Qn(), u, N).invert().clone(), r2: basis(Qn(), l, N).invert().clone(), d2: l.clone().normalize() }; };
  for (const L of legs) Object.assign(L, limb(L.up, L.lo, L.ft, new THREE.Vector3(0, 0, -1)), { ball: H[L.toe].clone().sub(H[L.ft]), rest: H[L.toe].clone(), ankleY: H[L.ft].y });
  arms.forEach((A, s) => {
    const mid = H[A.up].clone().lerp(H[A.hd], .52), S = SIDES[s]; Object.assign(A, limb(A.up, A.lo, A.hd, H[A.lo].clone().sub(mid).normalize()));
    const ax = H[ix[S + 'HandMiddle1']].clone().sub(H[A.hd]).normalize(), sd = H[ix[S + 'HandIndex1']].clone().sub(H[ix[S + 'HandPinky1']]); sd.addScaledVector(ax, -sd.dot(ax)).normalize(); const palm = V().crossVectors(ax, sd); if (palm.dot(new THREE.Vector3(s ? 1 : -1, .6, 0)) > 0) palm.negate();
    A.ax = ax; A.palm = palm; A.rb = basis(Qn(), ax, palm).invert().clone(); A.sd = V().crossVectors(palm, ax);
    // curl: positive angles close the fist round the palm side
    const curl = V().crossVectors(ax, palm).normalize();
    A.preset = (table, thumb) => { const out = []; for (const [f, ang] of Object.entries(table)) { const acc = Qn(), p = H[ix[`${S}Hand${f}1`]].clone().sub(H[A.hd]); for (let k = 1; k <= 3; k++) { const i = ix[`${S}Hand${f}${k}`]; if (k > 1) p.add(off[i].clone().applyQuaternion(acc)); acc.multiply(new THREE.Quaternion().setFromAxisAngle(curl, ang[k - 1])); out.push({ i, p: p.clone(), q: acc.clone() }); } }
      const acc = Qn(), p = H[ix[S + 'HandThumb1']].clone().sub(H[A.hd]), across = V().crossVectors(palm, H[ix[S + 'HandThumb3']].clone().sub(H[ix[S + 'HandThumb1']])).normalize(); for (let k = 1; k <= 3; k++) { const i = ix[`${S}HandThumb${k}`]; if (k > 1) p.add(off[i].clone().applyQuaternion(acc)); acc.multiply(new THREE.Quaternion().setFromAxisAngle(k === 1 ? palm : across, thumb[k - 1] * (k === 1 ? (s ? 1 : -1) : 1))); out.push({ i, p: p.clone(), q: acc.clone() }); } return out; };
  });
  arms[1].grip = arms[1].preset({ Index: [.25, .55, .35], Middle: [1.05, 1.25, .7], Ring: [1.15, 1.3, .75], Pinky: [1.2, 1.3, .8] }, [.1, .35, .45]); arms[0].grip = arms[0].preset({ Index: [.75, .8, .4], Middle: [.85, .85, .45], Ring: [.95, .9, .45], Pinky: [1.0, .95, .5] }, [-.1, .2, .2]);
  arms[0].open = arms[0].preset({ Index: [.25, .3, .2], Middle: [.3, .35, .2], Ring: [.35, .4, .25], Pinky: [.4, .45, .3] }, [0, .1, .1]);
  arms.forEach((A) => { A.fist = A.preset({ Index: [.95, 1.1, .6], Middle: [1.0, 1.15, .65], Ring: [1.05, 1.2, .65], Pinky: [1.1, 1.2, .7] }, [0, .3, .4]); });
  arms.forEach((A) => { A.limp = A.preset({ Index: [.3, .4, .25], Middle: [.4, .5, .3], Ring: [.5, .55, .35], Pinky: [.55, .6, .4] }, [0, .2, .2]); });
  const rests = legs.map((L) => L.rest);
  return { B, ix, H, off, pts, legs, arms, kind: model.kind, walk: gait('walk', rests, KEYS, legs[0].l1 + legs[0].l2), run: gait('run', rests, KEYS, legs[0].l1 + legs[0].l2), pocket: new THREE.Vector3(.098, 1.482, -.108).sub(H[ix.Spine2]), eye: new THREE.Vector3(.032, .09, -.09), handR: new THREE.Vector3(0, -.05, .012), order: ['Spine', 'Spine1', 'Spine2', 'Neck', 'Head'].map((x) => ix[x]) };
}
// How each kind carries itself when it is not firing: width and stagger of the feet, knee sink, lean, hip sway, and how the rifle hangs. port > 0 holds it across the chest.
const STANCE = {
  rifle: { width: 1.36, stag: .07, sink: .06, lean: .1, sway: .075, blade: -.2, low: [.6, -.52, .2], drop: .07, port: .85, head: [.22, -.03, .05] },
  breach: { width: 1.62, stag: .1, sink: .105, lean: .17, sway: .02, blade: -.2, low: [.55, -.4, .1], drop: .05, port: 0, head: [0, -.08, -.04] },
  marks: { width: 1.16, stag: -.06, sink: .03, lean: .01, sway: .1, blade: .12, low: [.5, -.5, .1], drop: .06, port: 1, head: [-.3, .02, -.07] },
};
// Vehicle seats, solved in the seat's frame: origin on the cushion under the pelvis, -Z towards the front of the vehicle, metres. hip: pelvis offset; turn, lean, roll: resting torso (roll > 0 tips towards -X);
// feet: ball of each foot; hands: what they hold when not on the rifle; falls: killed soldiers drop out instead of slumping.
export const SEATS = {
  driver: { hip: [0, .09, 0], hipLean: -.22, lean: -.1, feet: [[-.13, -.27, -.66], [.11, -.27, -.62]], hands: 'wheel', wheel: [0, .40, -.47], grip: .175, arc: .0 },
  passenger: { hip: [0, .09, 0], hipLean: -.2, lean: .02, feet: [[-.15, -.27, -.6], [.15, -.27, -.56]] },
  leanL: { hip: [-.27, .24, -.02], hipLean: -.05, hipRoll: .32, turn: .42, lean: .1, roll: .62, feet: [[-.05, -.24, -.42], [.16, -.24, -.36]], falls: true },
  leanR: { hip: [.27, .24, -.02], hipLean: -.05, hipRoll: -.32, turn: -.12, lean: .1, roll: -.62, feet: [[-.16, -.24, -.36], [.05, -.24, -.42]], falls: true },
  rider: { hip: [0, .09, .02], hipLean: .22, lean: .62, feet: [[-.17, -.36, .02], [.17, -.36, .02]], knees: .22, hands: 'bars', bars: [.33, .30, -.60], falls: true },
  pillion: { hip: [0, .1, .02], hipLean: .02, lean: .12, feet: [[-.2, -.30, -.06], [.2, -.30, -.06]], knees: .34, falls: true },
};
const Spring = () => ({ x: V(), v: V(), step(dt, k = 130, z = 15) { this.v.addScaledVector(this.x, -k * dt).multiplyScalar(Math.exp(-z * dt)); this.x.addScaledVector(this.v, dt); } });

export class Rig {
  constructor(sh) {
    this.sh = sh; const N = sh.B.length; this.P = sh.H.map((h) => h.clone()); this.Q = sh.B.map(() => Qn()); this.bones = sh.B.map((x) => { const o = new THREE.Bone(); o.name = x.n; o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; return o; });
    this.skeleton = new THREE.Skeleton(this.bones, sh.H.map((h) => new THREE.Matrix4().makeTranslation(-h.x, -h.y, -h.z))); this.W = V(); this.R = Qn(); this.feet = [0, 1].map(() => ({ cur: V(), yaw: 0, err: V(), lock: false, step: -1, from: V(), fy: 0, lift: 0, q: Qn(), tq: Qn(), g: 0, to: V(), ty: 0, down: true })); this.chest = Spring(); this.head = Spring(); this.kick = Spring(); this.N = N; this.reset();
  }
  reset() {
    Object.assign(this, { yaw: 0, aimYaw: 0, aimPitch: 0, crouch: 0, aim: 0, carry: 0, lean: 0, mv: 0, run: 0, th: 0, rev: false, phase: Math.random(), speed: 0, reload: -1, toss: -1, t: Math.random() * 9, stun: 0, knee: 0, tuck: 0, seat: null, slump: 0, steer: 0, gun: 1, gaze: null, gz: 0, big: 1, hipY: 0, slack: 0, fresh: true, hurt: 0 });
    const j = () => Math.random() * 2 - 1, st = STANCE[this.sh.kind] || STANCE.rifle; this.st = { ...st, width: st.width * (1 + .12 * j()), stag: st.stag + .04 * j(), sink: st.sink + .015 * j(), lean: st.lean + .03 * j(), sway: st.sway * (1 + .3 * j()), low: st.low.map((x, i) => x + [.12, .08, .06][i] * j()), side: Math.random() < .5 ? -1 : 1, head: st.head.map((x) => x + .08 * j()), shift: 5 + Math.random() * 5, glance: Math.random() * 9 }; this.wt = this.st.side; this.look = 0;
    this.bq = this.bp = undefined; (this.pos ||= V()).set(0, 0, 0); (this.vel ||= V()).set(0, 0, 0); for (const s of [this.chest, this.head, this.kick]) { s.x.set(0, 0, 0); s.v.set(0, 0, 0); }
  }
  place(p, yaw) { this.pos.copy(p); this.yaw = this.aimYaw = yaw; this.fresh = true; }
  // hit reaction: local direction of the bullet and the part struck
  flinch(part, dir, k = 1) {
    d.copy(dir).applyQuaternion(q.setFromAxisAngle(Y, -this.aimYaw)); const s = part === 'head' ? this.head : this.chest; s.v.x += -d.z * -9 * k * (part === 'head' ? 1.7 : 1); s.v.z += -d.x * 7 * k; s.v.y += (Math.random() - .5) * 8 * k + d.x * 5 * k;
    if (part === 'arms') { this.kick.v.x += 9 * k; this.kick.v.y -= 6 * k; } if (part === 'legs') this.knee = Math.max(this.knee, .16 * k); this.hurt = Math.min(1, this.hurt + .5 * k);
  }
  recoil(k = 1) { this.kick.v.z += 1.25 * k; this.kick.v.x += 1.1 * k * (.7 + Math.random() * .6); this.kick.v.y += (Math.random() - .5) * 1.1 * k; this.chest.v.x += .55 * k; }
  // ground(x, z, y): height under a foot. dt may be the accumulated time of skipped frames.
  // where the seat is in the world; the pose below stays in the seat's frame until flush()
  setBase(mat) { mat.decompose(this.bp ||= V(), this.bq ||= Qn(), e1); }
  sit(dt) {
    const S = this.sh, { P, Q } = this, s = this.seat, sl = this.slump, br = Math.sin(this.t * 1.7), out = Math.max(this.aim, s.roll ? .55 : 0);
    P[0].set(s.hip[0] * (s.roll ? lerp(.35, 1, out) : 1), s.hip[1] * (s.roll ? lerp(.45, 1, out) : 1) + br * .002 - .03 * sl, s.hip[2]); euler(Q[0], wrap(this.aimYaw) * .12 * this.aim, -(s.hipLean + .1 * sl), (s.hipRoll || 0) * out);
    for (let k = 0; k < 2; k++) { const f = this.feet[k], L = S.legs[k], p = s.feet[k]; f.yaw = k ? -.14 : .14; f.toeUp = 0; f.lift = 0; f.lock = false; f.step = -1; f.q.setFromAxisAngle(Y, f.yaw).multiply(q.setFromAxisAngle(X, s.knees ? -.12 : .16)); f.tq.copy(f.q); t2.copy(L.ball).applyQuaternion(f.q); (f.an ||= V()).set(p[0], p[1], p[2]).sub(t2); f.cur.set(p[0], p[1], p[2]); }
  }
  update(dt, ground, onStep) {
    const S = this.sh, { P, Q } = this, I = S.ix, vx = this.vel.x, vz = this.vel.z, sp = this.speed = Math.hypot(vx, vz); this.t += dt; this.chest.step(dt); this.head.step(dt, 150, 16); this.kick.step(dt, 210, 22); this.knee = damp(this.knee, 0, 5, dt); this.hurt = damp(this.hurt, 0, 3, dt);
    this.mv = damp(this.mv, sp > .12 ? 1 : 0, sp > .12 ? 10 : 9, dt); this.run = damp(this.run, ss(2.7, 3.9, sp), 7, dt); const mv = this.mv, run = this.run, cr = this.crouch;
    if (sp > .12) { let th = wrap(Math.atan2(-vx, -vz) - this.yaw); if (Math.abs(th) > (this.rev ? 1.65 : 1.95)) { this.rev = true; th = wrap(th - Math.PI); } else this.rev = false; this.th += wrap(th - this.th) * (1 - Math.exp(-9 * dt)); }
    const T0 = S.walk, T1 = S.run, cs = lerp(T0.speed, T1.speed, run), quick = 1 + (.22 * this.aim + .42 * Math.abs(Math.sin(this.th)) + (this.rev ? .15 : 0)) * (1 - run), cad = clamp(sp / cs * quick, .72, 1.28 * quick), sc = clamp(sp / (cs * cad), .25, 1.12); this.phase = (this.phase + dt * cad * (this.rev ? -1 : 1) * (sp > .12 ? 1 : 0) / lerp(T0.dur, T1.dur, run) + 1) % 1;
    const at = (T) => { const f = this.phase * KEYS + T.first, k = Math.floor(f); return [T.keys[k % KEYS], T.keys[(k + 1) % KEYS], f - k]; }, [w0, w1, wu] = at(T0), [r0, r1, ru] = at(T1), hipYaw = this.yaw + this.th * .5 * mv, dirYaw = this.yaw + this.th, kneel = cr * (1 - mv), sty = this.st, idle = (1 - mv) * (1 - this.aim) * (1 - cr), loose = (1 - mv) * (1 - cr) * (1 - .6 * this.aim); if (idle > .8 && (sty.shift -= dt) < 0) { sty.shift = 5 + Math.random() * 7; sty.side = -sty.side; } this.wt = damp(this.wt, sty.side, 1.6, dt); if ((sty.glance -= dt) < 0) { sty.glance = 1.2 + Math.random() * 3.5; sty.gy = (Math.random() * 2 - 1) * .55; } this.look = damp(this.look, sty.gy || 0, 4.5, dt); const wt = this.wt;
    // ---- feet: planted feet never move; swinging feet chase the clip or the stance ------------------------------------------------------
    const seat = this.seat, breathe = Math.sin(this.t * 1.7); if (seat) this.sit(dt); else { for (let s = 0; s < 2; s++) {
      const f = this.feet[s], L = S.legs[s], rt = s === 1;
      a.lerpVectors(w0.foot[s].ball, w1.foot[s].ball, wu); b.lerpVectors(r0.foot[s].ball, r1.foot[s].ball, ru); a.lerp(b, run); c.lerpVectors(T0.mean[s], T1.mean[s], run); const lift = Math.max(0, a.y - L.rest.y) * (.55 + .45 * sc), dx = (a.x - c.x), dz = (a.z - c.z) * sc; let cy = Math.cos(hipYaw), sy = Math.sin(hipYaw); c.x = lerp(c.x, Math.sign(c.x) * .115, .6 * (1 - run)); const lx = c.x * cy, lz = -c.x * sy; cy = Math.cos(dirYaw); sy = Math.sin(dirYaw); d.set(this.pos.x + lx + dx * cy + dz * sy, 0, this.pos.z + lz - dx * sy + dz * cy);
      const on = run > .5 ? (ru < .5 ? r0 : r1).foot[s].on : (wu < .5 ? w0 : w1).foot[s].on;
      const kn = cr > .5, st = this.aim > .5 ? 1 : 0, ox = rt ? (kn ? .13 : .135 + .035 * st) : (kn ? -.11 : -.125 - .02 * st), oz = rt ? (kn ? .30 : .10 + .09 * st) : (kn ? -.30 : -.235 - .05 * st), wd = kn ? 1 : 1 + (sty.width - 1) * (1 - .5 * this.aim), sg_ = kn ? 0 : sty.stag * (rt ? 1 : -1); cy = Math.cos(this.yaw); sy = Math.sin(this.yaw); t1.set(this.pos.x + ox * wd * cy + (oz + sg_) * sy + this.lean * .1 * cy, 0, this.pos.z - ox * wd * sy + (oz + sg_) * cy - this.lean * .1 * sy); const tyaw = this.yaw + (rt ? (kn ? -.2 : -.62) : .02);
      if (this.fresh) { f.cur.copy(t1); f.yaw = tyaw; f.lock = false; f.step = -1; f.lift = 0; f.err.set(0, 0, 0); f.g = ground ? ground(f.cur.x, f.cur.z, this.pos.y) : this.pos.y; f.down = true; }
      const was = f.down;
      if (mv > .45 && sp > .12) {
        f.step = -1; const fy = this.yaw + this.th * .72;
        if (on && !f.lock && Math.hypot(f.cur.x - d.x, f.cur.z - d.z) < .3) { f.lock = true; f.err.copy(f.cur); } else if (f.lock && (!on || Math.hypot(f.err.x - d.x, f.err.z - d.z) > .3)) { f.lock = false; f.err.subVectors(f.cur, d); }
        if (f.lock) { f.cur.copy(f.err); f.lift = damp(f.lift, lift * .6, 25, dt); f.down = true; } else { if (f.mode !== 1) f.err.subVectors(f.cur, d); f.err.multiplyScalar(Math.exp(-11 * dt)); f.err.y = 0; f.cur.addVectors(d, f.err); f.lift = damp(f.lift, lift, 40, dt); f.down = lift < .012; f.yaw += wrap(fy - f.yaw) * (1 - Math.exp(-14 * dt)); }
        f.mode = 1;
      } else {
        f.lock = false; const o = this.feet[1 - s], far = Math.hypot(f.cur.x - t1.x, f.cur.z - t1.z), tw = Math.abs(wrap(f.yaw - tyaw)); if (f.mode !== 0 && f.lift > .02) { f.step = 0; f.from.copy(f.cur); f.fy = f.yaw; } f.mode = 0;
        if (f.step < 0 && (o.step < 0 || o.step > .7) && (far > .13 || tw > .55 || (kn !== f.kn && far > .05))) { f.step = 0; f.from.copy(f.cur); f.fy = f.yaw; } f.kn = kn;
        if (f.step >= 0) { f.step += dt / (.24 + Math.min(.14, far * .3)); const u = ss(0, 1, f.step); f.cur.lerpVectors(f.from, t1, u); f.yaw = f.fy + wrap(tyaw - f.fy) * u; f.lift = Math.sin(Math.min(1, f.step) * Math.PI) * (.045 + Math.min(.06, far * .18)); f.down = false; if (f.step >= 1) { f.step = -1; f.down = true; } } else { f.lift = damp(f.lift, 0, 20, dt); f.down = true; }
      }
      if (f.down && !was) { if (ground) f.g = ground(f.cur.x, f.cur.z, this.pos.y); onStep?.(f.cur, sp); } else if (!f.down) f.g = damp(f.g, this.pos.y, 8, dt);
      f.cur.y = f.g + L.rest.y + f.lift; q.copy(w0.foot[s].q).slerp(w1.foot[s].q, wu); q2.copy(r0.foot[s].q).slerp(r1.foot[s].q, ru); q.slerp(q2, run); qh.identity(); const hk = rt ? ss(.55, 1, kneel) : 0; if (hk) qh.setFromAxisAngle(X, -.95 * hk); q.slerp(qh, 1 - mv * clamp(sc * 1.2, .4, 1)); f.q.setFromAxisAngle(Y, f.yaw).multiply(q); f.toeUp = hk;
      q.copy(w0.foot[s].tq).slerp(w1.foot[s].tq, wu); q2.copy(r0.foot[s].tq).slerp(r1.foot[s].tq, ru); q.slerp(q2, run); qh.identity(); if (f.lift < .05) q.slerp(qh, .6); q.slerp(qh, 1 - mv); f.tq.setFromAxisAngle(Y, f.yaw).multiply(q);
    }
    this.fresh = false;
    // ---- hips --------------------------------------------------------------------------------------------------------------------------
    a.lerpVectors(w0.hp, w1.hp, wu); b.lerpVectors(r0.hp, r1.hp, ru); a.lerp(b, run);  const H0 = S.H[0].y, hy = H0 + lerp(-.034 - sty.sink * (1 - kneel) - .045 * this.aim * (1 - kneel) - kneel * (.555 + .075 * this.tuck) + breathe * .003, a.y - .02 - cr * .24, mv) - this.knee; this.hipY = this.hipY ? damp(this.hipY, hy, mv > .5 ? 30 : 9, dt) : hy;
    const py = damp(this.py ?? this.pos.y, this.pos.y, 12, dt); this.py = Math.abs(py - this.pos.y) > .6 ? this.pos.y : py; let cy = Math.cos(hipYaw), sy = Math.sin(hipYaw); const hx = a.x * mv + this.lean * .16 + sty.sway * wt * loose, hz = a.z * mv - .02 * this.aim * (1 - mv) - kneel * .02; P[0].set(this.pos.x + hx * cy + hz * sy, this.py + this.hipY, this.pos.z - hx * sy + hz * cy);
    q.copy(w0.hq).slerp(w1.hq, wu); q2.copy(r0.hq).slerp(r1.hq, ru); q.slerp(q2, run); euler(Q[0], hipYaw).multiply(q); euler(q2, this.yaw - .3 - .1 * kneel, -.05 - kneel * .06 - .06 * cr, this.lean * -.08 + .105 * wt * idle); Q[0].slerp(q2, 1 - mv);
    let ex = 0; for (let s = 0; s < 2; s++) { const L = S.legs[s], f = this.feet[s]; t1.copy(S.off[L.up]).applyQuaternion(Q[0]).add(P[0]); t2.copy(L.ball).applyQuaternion(f.q); (f.an ||= V()).copy(f.cur).sub(t2); const h = Math.hypot(t1.x - f.an.x, t1.z - f.an.z), mx = (L.l1 + L.l2) * .992, v = Math.sqrt(Math.max(.01, mx * mx - h * h)); ex = Math.max(ex, t1.y - f.an.y - v); } const give = lerp(.35, .03, mv); this.slack = damp(this.slack, Math.max(0, Math.min(give, ex)), 28, dt); P[0].y -= Math.max(this.slack, Math.min(give, ex));
      // On the move the pelvis keeps its line: a foot left out of reach comes off the ground instead of dragging the body down.
      for (let s = 0; s < 2; s++) { const L = S.legs[s], f = this.feet[s]; t1.copy(S.off[L.up]).applyQuaternion(Q[0]).add(P[0]); t2.copy(f.an).sub(t1); const l = t2.length(), mx = (L.l1 + L.l2) * .995; if (l > mx) f.an.copy(t1).addScaledVector(t2, mx / l); } }
    // ---- torso and head ----------------------------------------------------------------------------------------------------------------
    const aw = this.aim, cw = this.carry, ch = this.chest.x, blade = lerp(lerp(-.30 + sty.blade - .05 * wt, -.44, aw), .06, cw); q.copy(w0.sp).slerp(w1.sp, wu); q2.copy(r0.sp).slerp(r1.sp, ru); q.slerp(q2, run); q2.identity(); q.slerp(q2, 1 - mv * lerp(.35, .8, cw));
    const lean = lerp(lerp(.06 + sty.lean, .22, aw) + cr * .1 + .38 * this.tuck * kneel, .13 + .1 * run * mv, cw) + .012 * breathe - .05 * this.hurt; euler(qc, wrap(this.aimYaw - this.yaw) * lerp(1, .25, cw) + this.yaw + blade + ch.y * .06, -lean + this.aimPitch * .45 * (1 - cw) + ch.x * .075, -this.lean * .3 + ch.z * .07 - .115 * wt * idle); qc.multiply(q);
    if (seat) { const sl = this.slump, out = Math.max(aw, seat.roll ? .55 : 0) * (1 - sl); euler(qc, clamp(wrap(this.aimYaw), -1.9, 1.9) * lerp(.15, seat.roll ? .5 : .72, aw) * (1 - sl) - .3 * aw * (seat.turn ? 0 : 1) + (seat.turn || 0) * out + ch.y * .06, -(seat.lean + .1 * aw * (seat.hands ? 0 : 1) + .5 * sl) + this.aimPitch * .4 * aw + ch.x * .075 + .012 * breathe, (seat.roll || 0) * out + ch.z * .07 + (seat.hands ? this.steer * -.1 : 0) + sl * .16 * wt); }
    const O = S.order; for (let k = 0; k < 3; k++) { const i = O[k]; Q[i].copy(Q[0]).slerp(qc, [.3, .66, 1][k]); this.fk(i); }
    this.gz = damp(this.gz, this.gaze == null ? 0 : 1 - .5 * cw, 6, dt); if (this.gaze != null) this.gy = clamp(wrap(this.gaze - this.aimYaw), -1.3, 1.3);   // an alert soldier keeps his eyes on the threat
    const hs = this.head.x; euler(q2, this.aimYaw + hs.y * .07 + lerp((sty.head[0] + this.look) * idle, (this.gy || 0) * (1 - aw), this.gz), this.aimPitch * .85 * (1 - cw * .5) - .07 * aw + (sty.head[1] - .05) * idle - .12 * this.tuck + hs.x * .08 + ch.x * .03, -.17 * aw * (1 - cw) + hs.z * .07 - this.lean * .1 + sty.head[2] * idle); if (seat) { q2.slerp(q3.copy(Q[O[2]]), .25); if (this.slump) q2.slerp(q.copy(Q[O[2]]).multiply(q3.setFromAxisAngle(X, -.75)), this.slump); } Q[O[3]].copy(Q[O[2]]).slerp(q2, .5).multiply(q3.setFromAxisAngle(X, -.3 * aw - .12)); this.fk(O[3]); Q[O[4]].copy(q2); this.fk(O[4]);
    // ---- weapon: shouldered, low ready and port arms, each solved from the chest --------------------------------------------------------
    const C = O[2], kk = this.kick.x; t1.copy(S.pocket).applyQuaternion(Q[C]).add(P[C]); euler(this.R, this.aimYaw + kk.y * .05, this.aimPitch + kk.x * .055, .0); this.W.copy(t1).sub(a.copy(S.pts.butt).applyQuaternion(this.R)); a.set(0, 0, kk.z * .55).applyQuaternion(this.R); this.W.add(a); a.copy(S.eye).applyQuaternion(Q[O[4]]).add(P[O[4]]).sub(this.W); b.copy(S.pts.sight).applyQuaternion(this.R); a.sub(b); b.set(1, 0, 0).applyQuaternion(this.R); this.W.y += clamp(a.y - .012, 0, .085); this.W.addScaledVector(b, clamp(a.dot(b), -.035, 0));
    if (aw < 1) { euler(q, this.aimYaw + sty.low[0], sty.low[1] + this.aimPitch * .3 + .02 * breathe, sty.low[2]); b.copy(t1); b.y -= sty.drop + .02 + .008 * breathe; b.sub(a.copy(S.pts.butt).applyQuaternion(q)); this.W.lerp(b, 1 - aw); this.R.slerp(q, 1 - aw); }
    const pt = sty.port * idle * (1 - cw); if (pt > .001) { q.copy(Q[C]).multiply(euler(q2, 1.0, .72, .5)); b.set(.15, 1.2, -.255).sub(S.H[C]).applyQuaternion(Q[C]).add(P[C]); this.W.lerp(b, pt); this.R.slerp(q, pt); }
    if (cw > 0) { q.copy(Q[C]).multiply(euler(q2, 1.02, .42, .35)); b.set(.13, 1.235, -.265).sub(S.H[C]).applyQuaternion(Q[C]).add(P[C]); this.W.lerp(b, cw); this.R.slerp(q, cw); }
    if (seat && !seat.hands && (aw < 1 || this.slump)) { euler(q, .95, -.32, .25); b.set(.16, .2, -.2).add(P[0]); const u = Math.max(1 - aw, this.slump); this.W.lerp(b, u); this.R.slerp(q, u); }
    const rl = this.reload, tilt = rl >= 0 ? ss(0, .12, rl) * (1 - ss(.86, 1, rl)) : 0; if (tilt) { this.R.multiply(euler(q, .12 * tilt, .22 * tilt, -.42 * tilt)); this.W.y -= .035 * tilt; } this.R.normalize();
    const G = I.weapon, M = I.mag; P[G].copy(this.W); Q[G].copy(this.R); Q[M].copy(this.R); P[M].copy(S.pts.mag).applyQuaternion(this.R).add(this.W);
    // ---- arms ---------------------------------------------------------------------------------------------------------------------------
    for (let s = 1; s >= 0; s--) {
      const A = S.arms[s], rt = s === 1; let fingers = A.grip; if (rt) { b.set(-.04, -.42, -1).normalize(); c.set(-1, .03, 0); t2.copy(S.handR); } else { b.set(.42, .12, -.9).normalize(); c.set(.42, .9, .1).normalize(); t2.copy(S.pts.left); }
      b.applyQuaternion(this.R); c.applyQuaternion(this.R); basis(q, b, c).multiply(A.rb); t2.applyQuaternion(this.R).add(this.W);
      a.copy(A.ax).multiplyScalar(rt ? .066 : .078).addScaledVector(A.palm, rt ? .03 : .034).applyQuaternion(q); t2.sub(a);
      if (seat && (seat.hands || this.slump)) {
        const sg = rt ? 1 : -1; if (seat.hands === 'wheel') { const w = seat.wheel, an = .35 - this.steer * 1.1 * sg, x = Math.cos(an) * seat.grip * sg, y = Math.sin(an) * seat.grip; n.set(w[0] + x, w[1] + y * .9, w[2] + y * -.42); b.set(-.25 * sg, .75, -.62).normalize(); c.set(-.55 * sg, -.35, -.75).normalize(); }
        else if (seat.hands === 'bars') { const w = seat.bars; n.set(w[0] * sg, w[1], w[2] + this.steer * .12 * sg); b.set(-.2 * sg, -.25, -.95).normalize(); c.set(-.05 * sg, -.97, .2).normalize(); } else { n.copy(t2).add(a.copy(A.ax).multiplyScalar(.07).applyQuaternion(q)); }
        if (this.slump) { t1.set(.17 * sg, .1, -.34).add(P[0]); n.lerp(t1, seat.hands ? this.slump : this.slump * .9); b.lerp(t1.set(0, -.5, -.85), this.slump).normalize(); c.lerp(t1.set(0, -1, .3), this.slump).normalize(); }
        basis(q, b, c).multiply(A.rb); a.copy(A.ax).multiplyScalar(.07).addScaledVector(A.palm, .03).applyQuaternion(q); t2.copy(n).sub(a); fingers = this.slump > .4 ? A.open || A.fist : A.fist;
      }
      if (!rt && rl >= 0) {                                 // strip the magazine, fetch a fresh one from the vest, seat it, slap the release
        t1.copy(P[M]); a.set(0, -.09, .01).applyQuaternion(this.R); t1.add(a); d.set(-.075, 1.2, -.27).sub(S.H[C]).applyQuaternion(Q[C]).add(P[C]); n.copy(t1); a.set(-.05, -.17, .03).applyQuaternion(this.R); n.add(a); a.copy(A.palm).multiplyScalar(-.045).applyQuaternion(q);
        const k0 = ss(0, .14, rl), k1 = ss(.17, .27, rl), k2 = ss(.27, .4, rl), k3 = ss(.45, .6, rl), k4 = ss(.6, .7, rl), k5 = ss(.76, .92, rl); b.copy(t2).lerp(t1, k0).lerp(n, k1).lerp(d, k2).lerp(n, k3).lerp(t1, k4).lerp(t2, k5); const held = rl > .16 && rl < .7; if (held) { P[M].add(a.copy(b).sub(t1)); if (rl > .33 && rl < .47) P[M].y -= .06; } t2.copy(b); fingers = k0 > .5 && k5 < .5 ? A.open : A.grip; b.set(.1, .85, -.5).normalize().applyQuaternion(this.R); c.set(.9, 0, .1).applyQuaternion(this.R); basis(q2, b, c).multiply(A.rb); q.slerp(q2, k0 * (1 - k5));
      }
      if (!rt && this.toss >= 0) { const u = this.toss, w = ss(0, .2, u) * (1 - ss(.8, 1, u)), cock = ss(.12, .42, u), rel = ss(.46, .62, u); b.set(-.42, lerp(1.3, 1.66, cock) - rel * .1, lerp(-.18, .3, cock) - rel * .95).sub(S.H[C]).applyQuaternion(Q[C]).add(P[C]); t2.lerp(b, w); b.set(-.1, .9, .2 - rel).normalize().applyQuaternion(Q[C]); c.set(.2, -.2, -1).applyQuaternion(Q[C]); basis(q2, b, c).multiply(A.rb); q.slerp(q2, w); fingers = u > .2 && u < .56 ? A.grip : A.open; }
      q.normalize(); Q[A.cl].copy(Q[C]); d.copy(t2).sub(P[C]).sub(a.copy(S.off[A.up]).add(S.off[A.cl]).applyQuaternion(Q[C])); // direction from shoulder to hand
      const reach = d.length() / (A.l1 + A.l2), up = (rt ? .1 * aw : 0) - .05 * idle + (rt ? .05 : -.05) * wt * idle; q3.setFromAxisAngle(Y, rt ? .1 : -.34 * ss(.8, 1.05, reach)); q2.setFromAxisAngle(Z, (rt ? 1 : -1) * (up + .04)); Q[A.cl].multiply(q3).multiply(q2); this.fk(A.cl); this.fk(A.up);
      if (rt) pole.set(lerp(.62, .5, cw), -.8, .28); else pole.set(-.5, -.86, .12); pole.applyQuaternion(Q[C]); this.ik(A, A.up, A.lo, A.hd, t2, pole); Q[A.hd].copy(q); P[A.hd].copy(t2);
      // share the wrist's twist with the forearm so the sleeve does not wring
      q2.copy(Q[A.lo]).invert().multiply(q); const tw = 2 * Math.atan2(q2.x * A.d2.x + q2.y * A.d2.y + q2.z * A.d2.z, q2.w); Q[A.lo].multiply(q3.setFromAxisAngle(A.d2, wrap(tw) * .5));
      for (const g of fingers) { Q[g.i].copy(q).multiply(g.q); P[g.i].copy(g.p).applyQuaternion(q).add(t2); }
    }
    // ---- legs ---------------------------------------------------------------------------------------------------------------------------
    for (let s = 0; s < 2; s++) { const L = S.legs[s], f = this.feet[s]; this.fk(L.up); const k = this.yaw + wrap(f.yaw - this.yaw) * .55; pole.set(-Math.sin(k), .0, -Math.cos(k)); if (seat) pole.set((s ? 1 : -1) * (seat.knees || .12), 1, -.55); if (f.toeUp) pole.y = -.9 * f.toeUp; b.set(s ? .1 : -.1, 0, 0).applyQuaternion(q3.setFromAxisAngle(Y, k)); pole.add(b); this.ik(L, L.up, L.lo, L.ft, f.an, pole); Q[L.ft].copy(f.q); P[L.ft].copy(f.an); Q[L.toe].copy(f.toeUp > .4 ? q3.setFromAxisAngle(Y, f.yaw) : f.tq); this.fk(L.toe); }
    this.flush();
  }
  fk(i) { const p = this.sh.B[i].p; this.P[i].copy(this.sh.off[i]).applyQuaternion(this.Q[p]).add(this.P[p]); }
  // two-bone solve; the end point is pulled in when out of reach
  ik(L, i, j, k, target, pl) {
    const { P, Q } = this; a.subVectors(target, P[i]); let D = a.length(); const mx = (L.l1 + L.l2) * .998; a.divideScalar(D || 1); if (D > mx) { D = mx; target.copy(P[i]).addScaledVector(a, D); } D = Math.max(D, Math.abs(L.l1 - L.l2) + .02); const x = (L.l1 * L.l1 - L.l2 * L.l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, L.l1 * L.l1 - x * x)); b.copy(pl).addScaledVector(a, -pl.dot(a)).normalize(); P[j].copy(P[i]).addScaledVector(a, x).addScaledVector(b, h);
    n.crossVectors(b, a).normalize(); c.subVectors(P[j], P[i]); basis(Q[i], c, n).multiply(L.r1); c.subVectors(target, P[j]); basis(Q[j], c, n).multiply(L.r2);
  }
  flush() {
    if (this.seat && this.bq) { for (let i = 0; i < this.N; i++) { this.P[i].applyQuaternion(this.bq).add(this.bp); this.Q[i].premultiply(this.bq); } this.W.applyQuaternion(this.bq).add(this.bp); this.R.premultiply(this.bq); }
    for (let i = 0; i < this.N; i++) this.bones[i].matrixWorld.compose(this.P[i], this.Q[i], i !== this.sh.ix.weapon && i !== this.sh.ix.mag ? ONE : this.gun ? BIG.setScalar(this.big) : NONE); this.skeleton.update();
  }
  point(name, o) { return o.copy(this.sh.pts[name]).multiplyScalar(this.big).applyQuaternion(this.R).add(this.W); }
  forward(o) { return o.set(0, 0, -1).applyQuaternion(this.R); }
  local(i, x, y, z, o) { return o.set(x, y, z).applyQuaternion(this.Q[i]).add(this.P[i]); }
}
