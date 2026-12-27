import * as THREE from 'three';
import { G } from '../core/physics.js';
// Final poses. Once the fall has spent itself on level ground, the body relaxes into one of three laid-out shapes (on the back, on the front, on one side) chosen by how it landed, with the rifle beside the hand.
// Where the ground is uneven or something is in the way it returns null and the simulated pose stays.
const V = () => new THREE.Vector3(), UP = V().set(0, 1, 0), X = V(), Y = V(), Z = V(), o = V(), d = V(), t = V(), pole = V(), g = V(), m = new THREE.Matrix4(), q = new THREE.Quaternion();
// bone frame: Y along `up`, -Z towards `front`
const frame = (out, up, front) => { Y.copy(up).normalize(); Z.copy(front).negate(); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); X.crossVectors(Y, Z); return out.setFromRotationMatrix(m.makeBasis(X, Y, Z)); };
const grasp = (A, dir, palm) => { X.copy(dir).normalize(); Y.copy(palm).addScaledVector(X, -palm.dot(X)).normalize(); Z.crossVectors(X, Y); return new THREE.Quaternion().setFromRotationMatrix(m.makeBasis(X, Y, Z)).multiply(A.rb); };
export function layOut(ctx, rig, bulk) {
  const S = rig.sh, ix = S.ix, { P, Q } = rig, phys = ctx.physics, hip = P[0].clone(), floor = (p, up = .5) => { o.copy(p); o.y += up; const h = phys.raycast(o, d.set(0, -1, 0), 1.4, G.STATIC); return h && h.normal.y > .93 ? h.point.y : null; };
  const h = V().subVectors(P[ix.Neck], hip).setY(0); if (h.length() < .12) return null; h.normalize(); const front = V().set(0, 0, -1).applyQuaternion(Q[ix.Spine2]), right = V().crossVectors(h, UP), kind = front.y > .3 ? 0 : front.y < -.3 ? 1 : 2, side = kind === 2 ? (front.dot(right) > 0 ? 1 : -1) : Math.random() < .5 ? 1 : -1;
  const y0 = floor(hip); if (y0 == null) return null; for (const [a, b] of [[.55, 0], [.85, 0], [-.5, 0], [-.85, .1], [-.85, -.1], [.2, .5], [.2, -.5]]) { t.copy(hip).addScaledVector(h, a).addScaledVector(right, b); const y = floor(t); if (y == null || Math.abs(y - y0) > .07) return null; g.subVectors(t, hip).setY(0); const L = g.length(); o.copy(hip).setY(y0 + .22); if (phys.raycast(o, g.divideScalar(L), L + .12, G.STATIC | G.PROP)) return null; }
  // save the live pose, solve the target in place, swap back
  const p0 = P.map((x) => x.clone()), q0 = Q.map((x) => x.clone()), at = (a, b, y, from = P[0]) => V().copy(from).addScaledVector(h, a).addScaledVector(right, b).setY(y0 + y), dir = (a, b, c) => V().set(0, c, 0).addScaledVector(h, a).addScaledVector(right, b).normalize();
  const f = kind === 0 ? dir(0, .12 * side, 1) : kind === 1 ? dir(0, .1 * side, -1) : dir(0, side, -.12), low = kind === 0 ? bulk[0][1] : kind === 1 ? -bulk[0][0] : .155, high = kind === 0 ? bulk[1][1] : kind === 1 ? -bulk[1][0] : .165;
  P[0].copy(hip).setY(y0 + Math.max(.1, low) + .01); const rise = THREE.MathUtils.clamp((Math.max(.12, high) - Math.max(.1, low)) / .3, -.35, .45), bend = side * (kind === 2 ? .16 : .12); frame(Q[0], dir(1, 0, rise * .3), f);
  ['Spine', 'Spine1', 'Spine2'].forEach((n, i) => { frame(Q[ix[n]], dir(1, bend * (i + 1) / 3, rise * [1, 1, .5][i]), f); rig.fk(ix[n]); });
  rig.fk(ix.Neck); const drop = THREE.MathUtils.clamp((y0 + .115 - P[ix.Neck].y) / .21, -.95, .5), nk = Math.sqrt(1 - drop * drop), face = kind === 0 ? dir(0, .75 * side, .75) : kind === 1 ? dir(.1, side, -.35) : dir(.05, side, -.25); const crown = dir(nk, bend + (kind === 1 ? .1 * side : 0), drop); frame(Q[ix.Neck], dir(1, bend, drop * .7), f); rig.fk(ix.Head); frame(Q[ix.Head], crown, face);
  // legs: [ankle along, across, height, knee pole along, across, up, toe along, across, up]
  const near = side > 0 ? 1 : 0, LEG = [[[-.845, .17, .06, 0, .3, 1, -.35, .75, .6], [-.47, .30, .06, .1, 1, .55, -.6, .8, .05]], [[-.85, .15, .1, 0, .3, -1, -.95, .25, -.25], [-.42, .42, .1, .2, 1, -.25, -.9, .45, -.2]], [[-.72, .26, .06, .2, 1, 0, -.35, .9, 0], [-.46, .22, .16, .3, 1, .12, -.45, .9, -.1]]][kind];
  S.legs.forEach((L, s) => {
    const bent = kind === 2 ? s !== near : s === near, [a, b, y, pa, pb, pu, ta, tb, tu] = LEG[bent ? 1 : 0], w = kind === 2 ? side : s ? 1 : -1; rig.fk(L.up); const T = at(a, b * w, y); pole.copy(dir(pa, pb * w, pu)); rig.ik(L, L.up, L.lo, L.ft, T, pole);
    P[L.ft].copy(T); const toe = dir(ta, tb * w, tu), up = kind === 1 ? dir(-.2, 0, -1) : dir(1, 0, .15); frame(Q[L.ft], up, toe); Q[L.toe].copy(Q[L.ft]); rig.fk(L.toe);
  });
  // arms: [hand along, across (outwards), height, relative to the shoulder; pole along, across, up; palm up?]
  const ARM = [[[.24, .40, .05, -.6, 1, 0, 1], [-.40, -.20, .27, -.2, 1, -.4, 0]], [[.36, .26, .045, -.4, 1, .1, 0], [-.38, -.06, .06, -.2, 1, .1, 1]], [[.12, .46, .045, 1, .2, -.1, 0], [-.10, .44, .06, -1, .3, .35, 0]]][kind];
  let hand = null; S.arms.forEach((A, s) => {
    Q[A.cl].copy(Q[ix.Spine2]); rig.fk(A.cl); rig.fk(A.up); const lowest = kind === 2 ? s === near : s === 1, [a, b, y, pa, pb, pu, palmUp] = ARM[lowest ? 0 : 1], w = kind === 2 ? side : s ? 1 : -1, T = at(a, b * w, y, P[A.up]); if (kind === 0 && !lowest) T.y = Math.max(T.y, P[ix.Spine1].y - bulk[1][0] * .9);
    pole.copy(dir(pa, pb * w, pu)); rig.ik(A, A.up, A.lo, A.hd, T, pole); P[A.hd].copy(T); g.subVectors(T, P[A.lo]).setY(0).normalize(); g.y = kind === 0 && !lowest ? -.35 : -.12; Q[A.hd].copy(grasp(A, g, t.set(0, palmUp ? 1 : -1, 0))); for (const k of A.limp) { Q[k.i].copy(Q[A.hd]).multiply(k.q); P[k.i].copy(k.p).applyQuaternion(Q[A.hd]).add(P[A.hd]); }
    if (kind === 2 ? lowest : s === 1) hand = { T, g: g.clone().setY(0).normalize(), w };
  });
  const W = V().copy(hand.T).addScaledVector(hand.g, .10).addScaledVector(right, .13 * hand.w).setY(y0 + .035), barrel = V().copy(h).multiplyScalar(kind === 1 ? 1 : .55).addScaledVector(right, hand.w * .7).normalize(), wq = frame(new THREE.Quaternion(), t.crossVectors(barrel, UP).multiplyScalar(-hand.w).clone(), barrel); let gun = { p: W, q: wq }; { const y = floor(W, .3); if (y == null || Math.abs(y - y0) > .07 || W.distanceTo(p0[ix.weapon]) > 1.5) gun = null; }
  const out = { q: Q.map((x) => x.clone()), hip: P[0].clone(), gun, t: 0 }; P.forEach((x, i) => x.copy(p0[i])); Q.forEach((x, i) => x.copy(q0[i])); return out;
}
// Blends the live pose into the target; returns true when it has arrived.
export function relax(rig, goal, dt) {
  goal.t = Math.min(1, goal.t + dt / .55); const { P, Q, sh } = rig, k = goal.t * goal.t * (3 - 2 * goal.t), wp = sh.ix.weapon, mg = sh.ix.mag;
  for (let i = 0; i < rig.N; i++) if (i !== wp && i !== mg) { Q[i].slerp(goal.q[i], k); if (!i) P[0].lerp(goal.hip, k); else { t.copy(sh.off[i]).applyQuaternion(Q[sh.B[i].p]).add(P[sh.B[i].p]); P[i].lerp(t, k); } }
  if (goal.gun) { P[wp].lerp(goal.gun.p, k); Q[wp].slerp(goal.gun.q, k); Q[mg].copy(Q[wp]); P[mg].copy(sh.pts.mag).applyQuaternion(Q[wp]).add(P[wp]); } return goal.t >= 1;
}
