// Pure DSP toolbox: no Web Audio, no DOM. Runs in a worker, on the main thread and in node.
export const SR = 48000;
export const TAU = Math.PI * 2;
export const db = (d) => Math.pow(10, d / 20);
export const buf = (seconds, sr = SR) => new Float32Array(Math.ceil(seconds * sr));

export function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }

export function makeRand(seed) {
  let a = (seed >>> 0) || 1;
  const r = () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return (a >>> 0) / 4294967296; };
  for (let i = 0; i < 8; i++) r();
  r.range = (lo, hi) => lo + r() * (hi - lo);
  r.log = (lo, hi) => lo * Math.pow(hi / lo, r());
  r.bi = () => r() * 2 - 1;
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.noise = (n) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; o[i] = a * 4.656612873e-10; } return o; };
  return r;
}

// ---- filters (all in place) ----------------------------------------------------------------
// Zero-delay state variable filter. f may be a number or a function of seconds, sampled every 16 samples.
export function svf(x, type, f, q = .707, sr = SR) {
  let s1 = 0, s2 = 0, g, a1, a2, a3; const k = 1 / q, dyn = typeof f === 'function';
  const mode = { lp: 0, bp: 1, hp: 2, notch: 3 }[type];
  const set = (fc) => { g = Math.tan(Math.PI * Math.min(.49, Math.max(5, fc) / sr)); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; };
  const m0 = mode === 0 ? 0 : mode === 1 ? 0 : 1, m1 = mode === 0 ? 0 : mode === 1 ? k : -k, m2 = mode === 0 ? 1 : mode === 2 ? -1 : 0, n = x.length;
  if (!dyn) set(f);
  for (let b = 0; b < n; b += 16) {
    if (dyn) set(f(b / sr)); const e = Math.min(n, b + 16);
    for (let i = b; i < e; i++) { const v0 = x[i], v3 = v0 - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2; x[i] = m0 * v0 + m1 * v1 + m2 * v2; }
  }
  return x;
}
export function peak(x, f, gainDb, q = 1, sr = SR) {
  const A = Math.pow(10, gainDb / 40), w = TAU * f / sr, al = Math.sin(w) / (2 * q), c = Math.cos(w), a0 = 1 + al / A;
  return biquad(x, (1 + al * A) / a0, -2 * c / a0, (1 - al * A) / a0, -2 * c / a0, (1 - al / A) / a0);
}
export function shelf(x, f, gainDb, high = true, sr = SR) {
  const A = Math.pow(10, gainDb / 40), w = TAU * f / sr, c = Math.cos(w) * (high ? 1 : -1), s = Math.sin(w) * Math.SQRT1_2 * 2 * Math.sqrt(A) / 1, m = high ? 1 : -1;
  const a0 = (A + 1) - (A - 1) * c + s;
  return biquad(x, A * ((A + 1) + (A - 1) * c + s) / a0, m * -2 * A * ((A - 1) + (A + 1) * c) / a0, A * ((A + 1) + (A - 1) * c - s) / a0, m * 2 * ((A - 1) - (A + 1) * c) / a0, ((A + 1) - (A - 1) * c - s) / a0);
}
function biquad(x, b0, b1, b2, a1, a2) {
  let z1 = 0, z2 = 0; for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + z1; z1 = b1 * v - a1 * y + z2; z2 = b2 * v - a2 * y; x[i] = y; } return x;
}

// ---- shaping -------------------------------------------------------------------------------
export function decay(x, tau, attack = .0005, sr = SR) {      // attack ramp, then exponential decay
  const k = Math.exp(-1 / (tau * sr)), na = Math.max(1, attack * sr); let e = 1;
  for (let i = 0; i < x.length; i++) { if (i < na) x[i] *= i / na; else { x[i] *= e; e *= k; } } return x;
}
export function shape(x, f, sr = SR) { let g = f(0), n; for (let i = 0; i < x.length; i += 16) { n = f((i + 16) / sr); const e = Math.min(16, x.length - i); for (let j = 0; j < e; j++) x[i + j] *= g + (n - g) * j / 16; g = n; } return x; }
export function drive(x, g, bias = 0) { const o = Math.tanh(bias), n = 1 / Math.tanh(g); for (let i = 0; i < x.length; i++) x[i] = (Math.tanh(x[i] * g + bias) - o) * n; return x; }
export function gain(x, g) { for (let i = 0; i < x.length; i++) x[i] *= g; return x; }
export function mix(dst, src, g = 1, at = 0, sr = SR) { const o = Math.round(at * sr), n = Math.min(src.length, dst.length - o); for (let i = Math.max(0, -o); i < n; i++) dst[o + i] += src[i] * g; return dst; }
export function peakOf(chs) { let m = 0; for (const c of chs) for (let i = 0; i < c.length; i++) { const v = Math.abs(c[i]); if (v > m) m = v; } return m; }
export function normalize(chs, level = .97) { const m = peakOf(chs); if (m > 0) for (const c of chs) gain(c, level / m); return chs; }
export function fade(chs, tin = .0005, tout = .02, sr = SR) {
  for (const c of chs) { const a = Math.floor(tin * sr), b = Math.floor(tout * sr), n = c.length;
    for (let i = 0; i < a; i++) c[i] *= i / a; for (let i = 0; i < b; i++) { const k = i / b; c[n - 1 - i] *= k * k * (3 - 2 * k); } } return chs;
}
export function dcBlock(x, f = 18, sr = SR) { const k = Math.exp(-TAU * f / sr); let px = 0, y = 0; for (let i = 0; i < x.length; i++) { y = x[i] - px + k * y; px = x[i]; x[i] = y; } return x; }

// ---- sources (all add into dst at time t) --------------------------------------------------
// Friedlander blast pulse: instant rise, positive phase of length T, weaker long negative phase.
export function blast(dst, t, T, amp, b = 1.2, sr = SR) {
  const o = t * sr, i0 = Math.max(0, Math.ceil(o)), n = Math.min(dst.length, i0 + Math.ceil(T * 9 * sr));
  for (let i = i0; i < n; i++) { const u = (i - o) / sr / T; dst[i] += amp * (1 - u) * Math.exp(-b * u); } return dst;
}
// Ballistic shock: N-wave, near-linear from + to - with two sharp edges.
export function nwave(dst, t, T, amp, sr = SR) { const o = Math.round(t * sr), n = Math.max(3, Math.round(T * sr)); for (let i = 0; i <= n && o + i < dst.length; i++) dst[o + i] += amp * (1 - 2 * i / n); return dst; }
export function burst(dst, t, r, { dur, tau = dur / 5, attack = .0004, type = 'lp', f = 4000, q = .707, amp = 1, hp = 0, sr = SR }) {
  const x = r.noise(Math.ceil(dur * sr)); svf(x, type, f, q, sr); if (hp) svf(x, 'hp', hp, .707, sr); decay(x, tau, attack, sr); fade([x], 0, dur * .2, sr);
  let e = 0; const n = Math.min(x.length, Math.ceil(tau * 2 * sr)); for (let i = 0; i < n; i++) e += x[i] * x[i]; e = Math.sqrt(e / n) * 2.4 || 1;
  return mix(dst, x, amp / e, t, sr);
}
// Low body: a wandering swept sine under noise pushed through the same falling resonance, so it reads as mass, not as a tone.
export function thump(dst, t, r, { f0, f1, sweep = .03, tau = .06, attack = .002, amp = 1, wander = .06, tone = .45, dur = tau * 6, sr = SR }) {
  const o = Math.round(t * sr), n = Math.min(Math.ceil(dur * sr), dst.length - o), ka = attack * sr; if (n <= 0) return dst; let p = r() * .6, w = 0, fr = 0, s1 = 0, s2 = 0, a1 = 0, a2 = 0, a3 = 0, lv = 1, tg = 1; const k = .75, nz = r.noise(n);
  for (let i = 0; i < n; i++) { const s = i / sr; if ((i & 31) === 0) { w += (r.bi() * wander - w) * .15; tg = .45 + r() * 1.1; fr = (f1 + (f0 - f1) * Math.exp(-s / sweep)) * (1 + w); const g = Math.tan(Math.PI * fr * 1.15 / sr); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; }
    lv += (tg - lv) * .004; p += TAU * fr / sr; const v3 = nz[i] - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
    dst[o + i] += amp * (tone * Math.sin(p) + (1 - tone) * v1 * k * Math.min(26, 1.35 * Math.sqrt(sr / fr / 2))) * lv * Math.exp(-s / tau) * (i < ka ? i / ka : 1) * Math.min(1, (n - i) / (.15 * n)); } return dst;
}
// Struck resonant body: sum of exponentially damped partials. modes: [f, amp, t60]
export function ring(dst, t, modes, amp = 1, r = null, sr = SR) {
  const o = Math.round(t * sr);
  for (const [f, a, t60] of modes) { if (f > sr * .46) continue; const w = TAU * f / sr, k = Math.pow(10, -3 / (t60 * sr)), n = Math.min(dst.length - o, Math.ceil(t60 * 1.1 * sr)), c = 2 * k * Math.cos(w), k2 = k * k;
    const ph = r ? r() * TAU : 0; let y1 = Math.sin(ph - w) / k, y2 = Math.sin(ph - 2 * w) / k2; const g = amp * a;
    for (let i = 0; i < n; i++) { const y = c * y1 - k2 * y2; y2 = y1; y1 = y; dst[o + i] += y * g * (i < 24 ? i / 24 : 1); } } return dst;
}
// Dense inharmonic mode set for plates, shells and small steel parts; higher modes die sooner.
export function plate(r, { f0, n = 14, spread = 1.5, t60 = .5, damp = .7, top = 14000, tilt = .5 }) {
  const m = []; for (let i = 0; i < n; i++) { const f = f0 * Math.pow(1 + i * .82, spread * .62) * r.range(.93, 1.07); if (f > top) break; m.push([f, Math.pow(f / f0, -tilt) * r.range(.35, 1) * (i ? 1 : .45), t60 * Math.pow(f / f0, -damp) * (i ? 1 : .6) * r.range(.6, 1.3)]); } return m;
}
// Many small random collisions (grit, shards, debris). energy(t in 0..1) weights loudness and rate.
export function grains(dst, t, r, { n, dur, f = [1500, 8000], tau = [.001, .006], amp = 1, power = 2, tone = 0, curve = 2, sr = SR }) {
  for (let k = 0; k < n; k++) {
    const u = Math.pow(r(), power), at = Math.round((t + u * dur) * sr), fc = r.log(f[0], f[1]), ta = r.log(tau[0], tau[1]), a = amp * Math.pow(r(), curve) * (1 - u * .7) * (r() < .5 ? -1 : 1), len = Math.min(dst.length - at, Math.ceil(ta * 7 * sr));
    const w = TAU * fc / sr, kk = Math.exp(-1 / (ta * sr)), c = 2 * kk * Math.cos(w); let y1 = Math.sin(-w) / kk, y2 = Math.sin(-2 * w) / kk / kk, lp = 0; const z = 1 - tone;
    for (let i = 0; i < len; i++) { const y = c * y1 - kk * kk * y2; y2 = y1; y1 = y; lp += (r.bi() - lp) * .5; dst[at + i] += a * y * (tone + z * (.35 + lp * 1.3)); }
  } return dst;
}
// Steel-on-steel part contact: click, two-body ring, optional rattle.
export function clack(dst, t, r, { f = 1800, t60 = .06, amp = 1, body = 240, n = 12, bright = 9000, sr = SR }) {
  burst(dst, t, r, { dur: .02, tau: .0022, type: 'bp', f: bright * .55, q: .6, amp: amp * .55, sr });
  blast(dst, t, .00012, amp * .5, 1.2, sr);
  ring(dst, t, plate(r, { f0: f, n, t60, tilt: .35, damp: .5, top: bright * 1.3 }), amp * .16, r, sr);
  if (body) thump(dst, t, r, { f0: body * 1.6, f1: body, sweep: .004, tau: .007, amp: amp * .4, tone: .3, sr });
  grains(dst, t + .002, r, { n: 6, dur: .03, f: [f, bright], tau: [.0008, .004], amp: amp * .2, sr }); return dst;
}
// Dry friction / slide: noise whose band and level follow a stroke.
export function scrape(dst, t, r, { dur, f0 = 1500, f1 = 3500, amp = 1, q = .9, rough = 60, sr = SR }) {
  const n = Math.ceil(dur * sr), x = r.noise(n); svf(x, 'bp', (s) => f0 + (f1 - f0) * s / dur, q, sr); let g = 0, tg = 0;
  for (let i = 0; i < n; i++) { if (r() < rough * 6 / sr) tg = .25 + r(); g += (tg - g) * .01; const u = i / n; x[i] *= g * Math.pow(Math.sin(Math.PI * Math.pow(u, .8)), .8); } return mix(dst, x, amp * 1.6, t, sr);
}
export function cloth(dst, t, r, { dur = .25, amp = 1, f = 1100, sr = SR }) {
  const n = Math.ceil(dur * sr), x = r.noise(n); svf(x, 'bp', f, .5, sr); svf(x, 'hp', 220, .7, sr); let g = 0, tg = 0; for (let i = 0; i < n; i++) { if (r() < 38 / sr) tg = Math.pow(r(), 2.2) * 1.6; g += (tg - g) * .0022; x[i] *= g * Math.sin(Math.PI * i / n); } return mix(dst, x, amp * 1.15, t, sr);
}

// ---- FFT convolution and impulse responses -------------------------------------------------
const TW = new Map();
function twiddle(h) { let t = TW.get(h); if (!t) { t = new Float64Array(h * 2); for (let i = 0; i < h; i++) { t[i * 2] = Math.cos(Math.PI * i / h); t[i * 2 + 1] = -Math.sin(Math.PI * i / h); } TW.set(h, t); } return t; }
export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let h = 1; h < n; h <<= 1) { const tw = twiddle(h); for (let i = 0; i < n; i += h * 2) for (let k = 0; k < h; k++) { const c = tw[k * 2], d = tw[k * 2 + 1], a = i + k, j = a + h, xr = re[j] * c - im[j] * d, xi = re[j] * d + im[j] * c; re[j] = re[a] - xr; im[j] = im[a] - xi; re[a] += xr; im[a] += xi; } }
}
// ir may carry its spectrum between calls: rooms are shared by many takes.
export function convolve(x, irL, irR, outLen, cache = null) {
  let n = 1; while (n < x.length + irL.length) n <<= 1; const ar = new Float64Array(n), ai = new Float64Array(n); ar.set(x); fft(ar, ai);
  let sp = cache?.sp; if (!sp || sp[0].length !== n) { const br = new Float64Array(n), bi = new Float64Array(n); br.set(irL); bi.set(irR); fft(br, bi); sp = [br, bi]; if (cache) cache.sp = sp; } const [br, bi] = sp;
  for (let i = 0; i < n; i++) { const r = ar[i] * br[i] - ai[i] * bi[i], m = ar[i] * bi[i] + ai[i] * br[i]; ar[i] = r; ai[i] = -m; }   // conj -> inverse through a forward transform
  fft(ar, ai); const L = new Float32Array(outLen), R = new Float32Array(outLen), k = 1 / n; for (let i = 0; i < Math.min(n, outLen); i++) { L[i] = ar[i] * k; R[i] = -ai[i] * k; } return [L, R];
}
const PLACES = new Map();
// A fixed place: the impulse response of `key` is built once from its own seed and reused.
export function place(key, build, x, outLen) { let p = PLACES.get(key); if (!p) { p = { ir: build(makeRand(hash(key))) }; PLACES.set(key, p); } return convolve(x, p.ir[0], p.ir[1], outLen, p); }
// taps: [metres of extra path, gain, pan]. bands: [split Hz, t60, level]. Late energy is noise per band, so highs die first.
export function impulse(r, { dur, taps = [], bands, onset = .01, build = .03, late = 1, smear = .003, dull = 1, sr = SR, flutter = 0 }) {
  const n = Math.ceil(dur * sr), out = [new Float32Array(n), new Float32Array(n)];
  for (let c = 0; c < 2; c++) {
    let lo = 20; for (const [hi, t60, lv] of bands) { const x = r.noise(n); if (hi < sr * .45) svf(x, 'lp', hi, .6, sr); if (lo > 30) svf(x, 'hp', lo, .6, sr); const k = 6.9 / t60, bw = Math.sqrt(sr * .5 / Math.max(200, hi - lo)); let w = 0, wt = 0, g1 = 1, g2 = 1; const i0 = Math.ceil(onset * sr), d1 = Math.exp(-1 / (build * sr)), d2 = Math.exp(-k / sr), lev = lv * late * bw * .3; x.fill(0, 0, i0);
      for (let i = i0; i < n; i++) { if ((i & 1023) === 0) wt = r(); w += (wt - w) * .002; g1 *= d1; g2 *= d2; x[i] *= (1 - g1) * g2 * lev * (1 - flutter + flutter * 2 * w); } mix(out[c], x); lo = hi; }
    for (const [d, g, pan] of taps) { const at = d / 343 + (c ? 1 : -1) * pan * .0003, x = new Float32Array(Math.ceil(smear * 6 * sr) + 64); for (let j = 0; j < 9; j++) { const q = Math.floor(Math.pow(r(), 2) * smear * 4 * sr); x[q] += r.bi() * .6; } x[0] += 1; svf(x, 'lp', Math.max(900, 15000 * Math.exp(-d * dull / 60)), .6, sr); mix(out[c], x, g * (c ? 1 + pan * .6 : 1 - pan * .6), at, sr); }
  } return out;
}
// 48 kHz -> 48/k kHz for material without top end.
export function decimate(x, k, sr = SR) { const y = x.slice(); svf(y, 'lp', sr / k * .4, .54, sr); svf(y, 'lp', sr / k * .4, 1.3, sr); return resample(y, k); }
export function resample(x, ratio) { const n = Math.floor(x.length / ratio), o = new Float32Array(n); for (let i = 0; i < n; i++) { const p = i * ratio, j = p | 0, f = p - j; o[i] = x[j] + ((x[j + 1] ?? 0) - x[j]) * f; } return o; }
// Turns a take of length n + x into a seamless loop of length n (equal-power, since both ends are uncorrelated).
export function loopify(x, seconds, sr = SR) { const c = Math.floor(seconds * sr), n = x.length - c, o = x.slice(0, n); for (let i = 0; i < c; i++) { const k = i / c * Math.PI / 2; o[i] = x[i] * Math.sin(k) + x[n + i] * Math.cos(k); } return o; }
export function upsample2(x) { const o = new Float32Array(x.length * 2), n = x.length; for (let i = 0; i < n; i++) { const a = x[Math.max(0, i - 1)], b = x[i], c = x[i + 1] ?? 0, d = x[i + 2] ?? 0; o[i * 2] = b; o[i * 2 + 1] = .5625 * (b + c) - .0625 * (a + d); } return o; }
