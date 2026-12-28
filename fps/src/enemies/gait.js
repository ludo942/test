import * as THREE from 'three';
import { MOTION } from './motion.js';
// Walk and run strides captured on real people, fitted to a soldier's legs. Each key: pelvis offset and turn, chest turn, and for each foot its pitch, toe bend and ball position. + pitch lifts the toes; z is backwards.
// stretch: a longer stride at the same rhythm, for men in a hurry. bob: how much of the captured rise and fall survives twenty kilos of kit.
const FIT = { walk: { stretch: 1.06, bob: .8, wide: 1.1, lean: -.03 }, run: { stretch: 1.1, bob: .85, wide: 1.25, lean: -.07 } };
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const rot = (yaw, pitch, roll) => new THREE.Quaternion().setFromAxisAngle(Y, yaw).multiply(new THREE.Quaternion().setFromAxisAngle(X, pitch)).multiply(new THREE.Quaternion().setFromAxisAngle(Z, roll));
export function gait(name, rests, N, leg) {
  const g = MOTION[name], f = FIT[name], M = g.hip.length, keys = [], mid = g.hip.reduce((a, h) => a + h[1], 0) / M;
  const at = (list, i, k) => { const u = i / N * M, j = Math.floor(u), a = list[j % M], b = list[(j + 1) % M]; return k === undefined ? a + (b - a) * (u - j) : a[k] + (b[k] - a[k]) * (u - j); };
  for (let i = 0; i < N; i++) keys.push({
    hp: new THREE.Vector3(at(g.hip, i, 0) * leg, (mid + (at(g.hip, i, 1) - mid) * f.bob) * leg, at(g.hip, i, 2) * leg * f.stretch), hq: rot(at(g.hr, i, 0), f.lean + at(g.hr, i, 1), at(g.hr, i, 2)), sp: rot(at(g.chest, i, 0), at(g.chest, i, 1), at(g.chest, i, 2)),
    foot: g.feet.map((t, s) => { const on = t.on[Math.floor(i / N * M)] === '1', pt = at(t.pitch, i), toe = on ? Math.max(0, pt) : pt * .8; return { on, q: rot(0, pt, 0), tq: rot(0, toe, 0), ball: new THREE.Vector3(at(t.p, i, 0) * leg * f.wide, rests[s].y + Math.max(0, at(t.p, i, 1)) * leg, at(t.p, i, 2) * leg * f.stretch) }; }) });
  const mean = [0, 1].map((s) => keys.reduce((a, k) => a.add(k.foot[s].ball), new THREE.Vector3()).divideScalar(N)), held = keys.flatMap((k, i) => k.foot[0].on ? [i > N / 2 ? i - N : i] : []);
  return { dur: g.dur, speed: g.speed * leg * f.stretch, keys, mean, first: Math.round(held.reduce((a, b) => a + b, 0) / held.length + N) % N };
}
