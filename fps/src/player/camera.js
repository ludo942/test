import { T } from './tuning.js';
const DEG = Math.PI / 180, damp = (a, b, r, h) => a + (b - a) * (1 - Math.exp(-r * h));
// Everything the view does beyond aim. Integrated on the player's fixed step and interpolated, so it looks the same at any frame rate.
// None of it moves the point of aim except breathing sway, which bullets follow.
export const C = { EYE: 0, STEP: 1, DIP: 2, BX: 3, BY: 4, ROLL: 5, PITCH: 6, KICKP: 7, KICKR: 8, KICKZ: 9, SWX: 10, SWY: 11, FOV: 12, SHX: 13, SHY: 14, SHR: 15, AMP: 16 };
const N = 17;
export const shakeScale = (s) => (s.cameraShake ?? 1) * (s.reducedMotion ? .3 : 1);
export function createCameraFeel(p, settings) {
  const cur = new Float64Array(N), prev = new Float64Array(N), v = new Float64Array(N); let breath = 0, trauma = 0, clock = 0;
  const spring = (i, k, c, h) => { v[i] += (-k * cur[i] - c * v[i]) * h; cur[i] += v[i] * h; };
  const f = {
    cur, prev, breath: 1, holding: false,
    reset() { cur.fill(0); v.fill(0); cur[C.EYE] = T.stance[p.stance].eye; prev.set(cur); breath = trauma = 0; f.breath = 1; },
    begin() { prev.set(cur); },
    stepUp(dy) { cur[C.STEP] -= dy; },
    land(speed) { v[C.DIP] -= Math.min(2.6, speed * .24); v[C.PITCH] -= Math.min(.9, speed * .07); },
    kick(pitch, roll, z) { v[C.KICKP] += pitch * 60; v[C.KICKR] += roll * 60; v[C.KICKZ] += z * 60; },
    flinch(a, side) { v[C.KICKP] += a * .5; v[C.KICKR] += a * side; },
    shake(a) { trauma = Math.min(1, trauma + a); },
    step(h, s) {   // s: { bobPhase, moveAmp, lateral, mantle, sway, hold }
      clock += h; const calm = settings.reducedMotion ? .3 : 1, bob = (settings.headBob ?? 1) * calm, ads = p.ads;
      const st = T.stance[p.sliding ? 'slide' : p.stance]; cur[C.EYE] = damp(cur[C.EYE], !p.alive ? .32 : s.mantle ? (s.mantle.low ? 1 : 1.32) : st.eye, p.alive ? st.blend : 5, h);
      cur[C.STEP] = damp(cur[C.STEP], 0, 15, h); if (Math.abs(cur[C.STEP]) > .6) cur[C.STEP] = Math.sign(cur[C.STEP]) * .6;
      spring(C.DIP, 190, 19, h); spring(C.PITCH, 170, 17, h); spring(C.KICKP, 420, 30, h); spring(C.KICKR, 330, 22, h); spring(C.KICKZ, 480, 32, h);
      cur[C.AMP] = damp(cur[C.AMP], s.moveAmp * (1 - .86 * ads), 9, h); const a = cur[C.AMP] * bob;
      cur[C.BX] = Math.sin(s.bobPhase) * a * .55; cur[C.BY] = -Math.abs(Math.cos(s.bobPhase)) * a + a * .64;
      let roll = -s.lateral / 4.7 * 1.15 * DEG * (1 - .6 * ads) + Math.sin(s.bobPhase) * a * .13; if (p.sliding) roll += 3.2 * DEG * (1 - .5 * ads);
      if (s.mantle) roll += Math.sin(Math.PI * s.mantle.t) * (s.mantle.vault ? -4.5 : -2.4) * DEG;
      if (!p.alive) roll = 24 * DEG;
      cur[C.ROLL] = damp(cur[C.ROLL], roll, 10, h);
      if (s.mantle) v[C.PITCH] -= Math.cos(Math.PI * s.mantle.t) * (s.mantle.vault ? .9 : .7) * h * 6;
      // breath: hold with sprint while aiming, then recover winded
      f.holding = s.hold && f.breath > 0 && (f.holding || f.breath > .25); f.breath = Math.min(1, Math.max(0, f.breath + (f.holding ? -h / 3.6 : h / 4.5)));
      const quiet = f.holding ? .1 : 1 + (1 - f.breath) * .7, amp = damp(v[C.SWX], s.sway * quiet, 6, h); v[C.SWX] = amp; breath += h * (1 + (1 - p.stamina) * .5);
      cur[C.SWX] = amp * (Math.sin(breath * 1.13) + .45 * Math.sin(breath * 2.71 + 1)) * .7; cur[C.SWY] = amp * (Math.sin(breath * 1.83 + .6) + .35 * Math.sin(breath * 3.9)) * .8;
      cur[C.FOV] = damp(cur[C.FOV], (p.sliding ? 4 : p.tacSprinting ? 3.2 : p.sprinting ? 1.4 : 0) * (1 - ads) * calm, 9, h);
      trauma = Math.max(0, trauma - h * 1.5); const t2 = trauma * trauma * shakeScale(settings), t = clock * 31;
      cur[C.SHX] = t2 * .035 * (Math.sin(t) + Math.sin(t * 1.7 + 2)); cur[C.SHY] = t2 * .035 * (Math.sin(t * 1.23 + 1) + Math.sin(t * .81 + 4)); cur[C.SHR] = t2 * .045 * Math.sin(t * .93 + 3);
    },
  };
  return f;
}
