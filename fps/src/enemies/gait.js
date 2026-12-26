import * as THREE from 'three';
// Walk and run cycles authored as curves over one stride. Phase 0 is left heel strike; the right foot runs half a cycle later. Angles: + lifts the toes; z is backwards, metres from the pelvis.
const TAU = Math.PI * 2, X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const GAITS = {
  walk: { dur: 1.03, speed: 1.75, stance: .62, flat: .1, front: -.60,
    pitch: [[0, .3], [.1, 0], [.34, 0], [.5, -.42], [.62, -1.0], [.72, -.88], [.84, -.12], [.94, .26]], lift: [[.62, 0], [.7, .055], [.8, .05], [.9, .062], [1, .058]], swing: [[.72, .42], [.82, -.12], [.92, -.58]],
    hip: { y: -.034, bob: .02, at: .31, sway: .022, yaw: .085, roll: .05, pitch: -.03 }, spine: { yaw: .17, roll: .045, pitch: 0 } },
  run: { dur: .68, speed: 4.6, stance: .33, flat: .05, front: -.50,
    pitch: [[0, .1], [.05, 0], [.15, 0], [.24, -.45], [.33, -1.12], [.43, -1.7], [.56, -1.6], [.7, -.75], [.84, .02], [.94, .14]], lift: [[.33, 0], [.41, .15], [.52, .35], [.62, .37], [.74, .24], [.87, .09], [1, .02]], swing: [[.42, .74], [.55, .55], [.68, .08], [.8, -.38], [.92, -.62]],
    hip: { y: -.085, bob: -.04, at: .16, sway: .014, yaw: .15, roll: .045, pitch: -.05 }, spine: { yaw: .31, roll: .05, pitch: -.03 } },
};
function curve(keys, p, periodic) {                       // monotone-ish cubic through the keys
  let k = keys; if (periodic) k = [[keys.at(-2)[0] - 1, keys.at(-2)[1]], [keys.at(-1)[0] - 1, keys.at(-1)[1]], ...keys, [keys[0][0] + 1, keys[0][1]], [keys[1][0] + 1, keys[1][1]]]; let i = 0; while (i < k.length - 2 && p > k[i + 1][0]) i++;
  const sl = (a) => { if (a <= 0 || a >= k.length - 1) return a <= 0 ? (k[1][1] - k[0][1]) / (k[1][0] - k[0][0]) : (k[a][1] - k[a - 1][1]) / (k[a][0] - k[a - 1][0]); const s0 = (k[a][1] - k[a - 1][1]) / (k[a][0] - k[a - 1][0]), s1 = (k[a + 1][1] - k[a][1]) / (k[a + 1][0] - k[a][0]); return s0 * s1 <= 0 ? 0 : 2 * s0 * s1 / (s0 + s1); };
  const h = k[i + 1][0] - k[i][0], u = THREE.MathUtils.clamp((p - k[i][0]) / h, 0, 1), u2 = u * u, u3 = u2 * u; return k[i][1] * (2 * u3 - 3 * u2 + 1) + sl(i) * h * (u3 - 2 * u2 + u) + k[i + 1][1] * (3 * u2 - 2 * u3) + sl(i + 1) * h * (u3 - u2);
}
export function gait(name, rests, N) {
  const g = GAITS[name], rot = (yaw, pitch, roll) => new THREE.Quaternion().setFromAxisAngle(Y, yaw).multiply(new THREE.Quaternion().setFromAxisAngle(X, pitch)).multiply(new THREE.Quaternion().setFromAxisAngle(Z, roll)), stride = g.speed * g.dur, off = g.front + stride * g.stance, keys = [], wide = name === 'walk' ? 1.28 : 1.12;
  const z = [[g.stance - .06, off - stride * .06], [g.stance, off], ...g.swing, [1, g.front], [1.05, g.front + stride * .05]];
  for (let i = 0; i < N; i++) {
    const p = i / N, c = Math.cos(TAU * p), h = g.hip, m = Math.cos(TAU * (p - h.at)), foot = [0, 1].map((s) => { const q = (p + s * .5) % 1, pt = curve(g.pitch, q, true), st = q < g.stance, y = st ? (q < g.flat ? .2 * Math.sin(Math.max(0, pt)) : 0) : curve(g.lift, q), on = q > g.flat * .7 && q < g.stance - .02, toe = st ? Math.max(0, pt) : pt * THREE.MathUtils.smoothstep(q, g.stance, g.stance + .12) * .8, r = rests[s]; return { on, q: rot(0, pt, 0), tq: rot(0, toe, 0), ball: new THREE.Vector3(r.x * wide, r.y + y, st ? g.front + stride * q : curve(z, q)) }; });
    keys.push({ hp: new THREE.Vector3(-h.sway * m, h.y + h.bob * Math.cos(2 * TAU * (p - h.at)), 0), hq: rot(-h.yaw * c, h.pitch, -h.roll * m), sp: rot((h.yaw + g.spine.yaw) * c, g.spine.pitch, (h.roll + g.spine.roll) * m), foot });
  }
  const mean = [0, 1].map((s) => keys.reduce((a, k) => a.add(k.foot[s].ball), new THREE.Vector3()).divideScalar(N)); return { dur: g.dur, speed: g.speed, keys, mean, first: Math.round((g.flat + g.stance) / 2 * N) };
}
