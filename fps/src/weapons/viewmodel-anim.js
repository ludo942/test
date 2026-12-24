import * as THREE from 'three';
const { Vector3, Quaternion, Matrix4, Euler } = THREE;
export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); }, smoother = (x) => { x = clamp01(x); return x * x * x * (x * (x * 6 - 15) + 10); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

// Damped spring in n dimensions; freq in Hz, zeta damping ratio.
export class Spring {
  constructor(n, freq, zeta) { this.x = new Float32Array(n); this.v = new Float32Array(n); this.t = new Float32Array(n); this.w = freq * Math.PI * 2; this.z = zeta; }
  step(dt) { const k = this.w * this.w, c = 2 * this.z * this.w; for (let i = 0; i < this.x.length; i++) { this.v[i] += (k * (this.t[i] - this.x[i]) - c * this.v[i]) * dt; this.x[i] += this.v[i] * dt; } }
  hit(...a) { for (let i = 0; i < a.length; i++) this.v[i] += a[i]; }
  reset() { this.x.fill(0); this.v.fill(0); this.t.fill(0); }
}

// Keyed vector track, C1 through the keys. keys: [t, ...values]
export function sampleTrack(keys, t, out) {
  const n = keys.length, D = keys[0].length - 1; if (t <= keys[0][0]) { for (let i = 0; i < D; i++) out[i] = keys[0][i + 1]; return out; } if (t >= keys[n - 1][0]) { for (let i = 0; i < D; i++) out[i] = keys[n - 1][i + 1]; return out; }
  let k = 0; while (t > keys[k + 1][0]) k++; const a = keys[k], b = keys[k + 1], p = keys[k ? k - 1 : 0], q = keys[k + 2 < n ? k + 2 : n - 1], h = b[0] - a[0], u = (t - a[0]) / h, u2 = u * u, u3 = u2 * u;
  for (let i = 1; i <= D; i++) { const flat = (b[i] - a[i]) * (a[i] - p[i]) <= 0, flat2 = (q[i] - b[i]) * (b[i] - a[i]) <= 0, m0 = flat ? 0 : (b[i] - p[i]) / (b[0] - p[0]) * h, m1 = flat2 ? 0 : (q[i] - a[i]) / (q[0] - a[0]) * h; out[i - 1] = (2 * u3 - 3 * u2 + 1) * a[i] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b[i] + (u3 - u2) * m1; } return out;
}
const _x = new Vector3(), _y = new Vector3(), _z = new Vector3();
// Wrist frame from the direction of the knuckles and of the back of the hand (gun space, mm).
export function wrist(pos, fingers, back, left) { _y.set(...fingers).normalize().negate(); _x.set(...back); _x.addScaledVector(_y, -_x.dot(_y)).normalize(); if (left) _x.negate(); _z.crossVectors(_x, _y); return new Matrix4().makeBasis(_x, _y, _z).setPosition(pos[0] * .001, pos[1] * .001, pos[2] * .001); }

// Closes fingers on the weapon volume: coordinate descent on joint angles, penetration against contact.
export function solveGrip(hand, M, dist, { index, thumb, start, grow = 0 } = {}) {
  const g = hand.group, keepP = g.parent, p = new Float32Array(21); p.set(start || [.1, 0, 0, .15, .2, .5, 0, .6, .35, .55, 0, .65, .4, .6, 0, .7, .4, .65, 0, .7, .4]); keepP?.remove(g); g.matrixAutoUpdate = false; g.matrix.copy(M); hand.apply(p); g.updateMatrixWorld(true);
  const names = hand.chain, a = new Vector3(), b = new Vector3(), T = new Vector3(), LO = [-.25, -.22, 0, 0], HI = [1.55, .22, 1.9, 1.15], TLO = [-.35, -.75, -.3, -.1, -.2], THI = [1.0, .85, .3, .95, 1.25];
  const run = (f, k, n, prior, lo, hi, target, w) => { const c = names[f].map((x) => hand.by[x]), first = f ? 1 : 0, rad = f === 4 ? 6.6 : f === 0 ? 8.6 : 7.8;
    const cost = () => { hand.apply(p); c[first].updateMatrixWorld(true); let s = 0; a.setFromMatrixPosition(c[first].matrixWorld); for (let i = first; i < c.length - 1; i++) { b.setFromMatrixPosition(c[i + 1].matrixWorld); const S = 4; for (let j = i === first && f ? 1 : f ? 0 : 1; j < S; j++) { const t = j / S, d = dist(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t) - rad * (i === c.length - 2 ? .9 : 1) - grow; s += d < 0 ? d * d * 1.6 : Math.min(d, 26) ** 2 * (target ? .03 : .11) * (i === first ? .45 : 1); } a.copy(b); } if (target) { T.set(target[0], target[1], target[2]).multiplyScalar(.001); s += b.distanceToSquared(T) * 1e6 * w; } for (let i = 0; i < n; i++) s += (p[k + i] - prior[i]) ** 2 * (f && i === 1 ? 260 : f ? 26 : 9); if (f) s += (p[k + 3] - p[k + 2] * .62) ** 2 * 60; return s; };
    const seed = p.slice(k, k + n); let win = 1e9, keep = seed; const starts = f ? [seed, [.3, 0, .5, .3], [.8, 0, 1.1, .7], [1.1, 0, 1.5, .9], [.55, 0, 1.6, .9], [1.35, 0, .9, .6]] : [seed, seed.map((x) => x * 2.2), [.5, -.3, 0, .3, .4], [.5, .4, 0, .3, .4]]; if (last) starts.push(last); for (const st0 of starts) { for (let i = 0; i < n; i++) p[k + i] = Math.min(hi[i], Math.max(lo[i], st0[i])); let best = cost(), st = .3; while (st > .012) { let better = false; for (let i = 0; i < n; i++) for (const sg of [1, -1]) { const o = p[k + i], q = Math.min(hi[i], Math.max(lo[i], o + sg * st)); if (q === o) continue; p[k + i] = q; const e = cost(); if (e < best - 1e-5) { best = e; better = true; break; } p[k + i] = o; } if (!better) st *= .55; } if (best < win) { win = best; keep = p.slice(k, k + n); } } p.set(keep, k); last = f ? keep : null; hand.apply(p); total += win; return win; }; let last = null, total = 0;
  for (let f = 1; f < 5; f++) { const k = 5 + (f - 1) * 4, tg = f === 1 ? index : null; run(f, k, 4, f === 1 && index ? [.45, 0, .8, .45] : [1.0, 0, 1.45, .8], LO, HI, tg, 1.4); } run(0, 0, 5, [p[0], p[1], 0, p[3], p[4]], TLO, THI, thumb, .8);
  if (keepP) keepP.add(g); const out = p.slice(); out.cost = total; return out;
}
export { Vector3, Quaternion, Matrix4, Euler };
