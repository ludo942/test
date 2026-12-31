// Quick synchronous sketches of the sounds that must never be missing: heard only until the worker has delivered the real take.
const SR = 24000;
const KINDS = [[/^gun\..*\.(shot|far)$/, 'shot'], [/^explosion\.(near|far)$/, 'boom'], [/^rocket\.launch$/, 'launch'], [/^c4\.beep$/, 'beep'], [/^(glass\.|impact\.glass$)/, 'glass'], [/^(impact|body\.blow|grenade|c4)\b/, 'thud'], [/^ui\.(hit|head|kill|click)$/, 'tick']];
const noise = (dur, f) => { const n = Math.ceil(dur * SR), x = new Float32Array(n); let lp = 0; for (let i = 0; i < n; i++) { const s = i / SR, [cut, amp, tone = 0] = f(s); lp += (Math.random() * 2 - 1 - lp) * cut; x[i] = lp * amp + tone; } return x; };
const sweep = (s, f0, f1, k) => Math.sin(6.2832 * (f1 * s + (f0 - f1) * k * (1 - Math.exp(-s / k))));
const MAKE = {
  shot: () => noise(.42, (s) => [.10 + .85 * Math.exp(-s / .02), 1.6 * Math.exp(-s / .028) + .5 * Math.exp(-s / .13), .8 * sweep(s, 190, 60, .02) * Math.exp(-s / .05)]),
  boom: () => noise(2.2, (s) => [.02 + .6 * Math.exp(-s / .06), 2 * Math.exp(-s / .07) + 1.6 * Math.exp(-s / .5), 1.1 * sweep(s, 110, 30, .08) * Math.exp(-s / .35)]),
  launch: () => noise(1.5, (s) => [.12 + .6 * Math.exp(-(((s - .14) / .16) ** 2)), 1.4 * Math.exp(-s / .05) + 1.1 * Math.min(1, s / .05) * Math.exp(-s / .4), .7 * sweep(s, 150, 45, .05) * Math.exp(-s / .1)]),
  beep: () => noise(.09, (s) => [.1, 0, .8 * Math.sin(6.2832 * 2480 * s) * Math.min(1, s / .002, (.09 - s) / .012)]),
  glass: () => { const x = noise(.5, (s) => [1, .8 * Math.exp(-s / .02) + .12 * Math.exp(-s / .15)]); let p = 0; for (let i = 1; i < x.length; i++) { const v = x[i]; x[i] = v - p; p = v; } return x; },
  thud: () => noise(.16, (s) => [.25, 1.6 * Math.exp(-s / .018), .5 * sweep(s, 240, 110, .01) * Math.exp(-s / .02)]),
  tick: () => noise(.06, (s) => [.8, .5 * Math.exp(-s / .003), .6 * Math.sin(6.2832 * 1830 * s) * Math.exp(-s / .012)]),
};
export function createStandIns() {
  const made = new Map(), kind = new Map();
  return (name) => {
    let k = kind.get(name); if (k === undefined) kind.set(name, k = KINDS.find(([re]) => re.test(name))?.[1] ?? null); if (!k) return null; let b = made.get(k); if (b) return b;
    const x = MAKE[k](); let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] *= .9 / pk * Math.min(1, (x.length - i) / 480); const a = new AudioBuffer({ length: x.length, numberOfChannels: 1, sampleRate: SR }); a.copyToChannel(x, 0); made.set(k, b = [a]); return b;
  };
}
