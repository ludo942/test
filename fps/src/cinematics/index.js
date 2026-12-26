// Short staging moves shared by the launcher, the charges and dying cars: field-of-view kick, slow motion, flash, distant shake.
// The kick travels through player.fovKick, because the weapon system rewrites camera.fov every frame.
export const SLOWMO = { cooldown: 6, fadeIn: .05, fadeOut: .28, min: .15, max: 1.2, pitch: .55 };     // seconds of real time; pitch: how much of the slowdown the sound follows
export const KICK = { max: 9, launch: [4.2, .42], detonate: [2.6, .5], wreck: [3.4, .55] };          // degrees, seconds
export const FLASH = { max: .7, gap: .12, calm: .3 };
export const WRECK = { reach: 45, close: 9, shake: .38, scale: .35, time: .55, bossTime: .8 };       // metres; closer than `close` slows time

export function createCinematics(ctx) {
  const { events } = ctx, S = ctx.settings, num = (x, d) => (Number.isFinite(x) ? x : d), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const calm = () => !!S.reducedMotion, playing = () => !ctx.paused && ctx.player?.alive !== false && (ctx.match?.state ?? 'playing') === 'playing';
  const slow = { on: false, t: 0, time: 0, scale: 1, set: 1 }, fov = { t: 0, time: 0, deg: 0, added: 0, seen: NaN }; let clock = 0, last = -1e3, flashed = -1e3;

  // Gives time back. Whoever else changed ctx.timeScale in the meantime (match end, quit, a freeze-frame) keeps the last word.
  function restore() { if (!slow.on) return; slow.on = false; if (ctx.timeScale === slow.set) ctx.timeScale = 1; slow.set = 1; ctx.audio?.setPace?.(1); }
  const api = {
    get active() { return slow.on; },
    kick(degrees = 3, time = .4) { degrees = num(degrees, 0) * (calm() ? .3 : 1); time = clamp(num(time, .4), .05, 2); if (!degrees) return; const now = fov.time ? Math.abs(shape(fov.t / fov.time) * fov.deg) : 0; if (now > Math.abs(degrees)) return; fov.deg = clamp(degrees, -KICK.max, KICK.max); fov.time = time; fov.t = 0; },
    slowmo(scale = WRECK.scale, time = WRECK.time) {
      if (S.slowmo === false || calm() || slow.on || clock - last < SLOWMO.cooldown || ctx.timeScale !== 1 || !playing()) return false;
      slow.scale = clamp(num(scale, WRECK.scale), SLOWMO.min, 1); slow.time = clamp(num(time, WRECK.time), .1, SLOWMO.max); slow.t = 0; slow.set = 1; slow.on = true; last = clock; return true;
    },
    flash(strength = .4) { strength = clamp(num(strength, 0), 0, FLASH.max) * (calm() ? FLASH.calm : 1); if (strength < .02 || clock - flashed < FLASH.gap) return; flashed = clock; ctx.pipeline?.flash?.(strength); },
    // Trauma falling off with distance; the camera rig scales it by the player's own shake setting.
    shake(amount, distance = 0) { const k = clamp(1 - num(distance, 1e3) / WRECK.reach, 0, 1), a = num(amount, 0) * k * k; if (a > .01) ctx.fx?.shake?.add?.(Math.min(.8, a)); },
    stop() { restore(); fov.t = fov.time = 0; },
    // Real seconds, before the step is scaled; runs while paused too, so a pause can never freeze a slowed clock.
    tick(raw) {
      const h = clamp(num(raw, 0), 0, .1); clock += h; if (!slow.on) return; if (!playing() || S.slowmo === false || ctx.timeScale !== slow.set) { restore(); return; }
      slow.t += h; const left = slow.time + SLOWMO.fadeOut - slow.t; if (left <= 0) { restore(); return; } const k = Math.min(1, slow.t / SLOWMO.fadeIn, left / SLOWMO.fadeOut); ctx.timeScale = slow.set = 1 + (slow.scale - 1) * k * k * (3 - 2 * k); ctx.audio?.setPace?.(1 + (ctx.timeScale - 1) * SLOWMO.pitch);
    },
    // After the player has written its own kick for this step, before the weapon reads it.
    view(raw) {
      const p = ctx.player; if (!p) return; const h = clamp(num(raw, 0), 0, .1); if (fov.time && !ctx.paused && (fov.t += h) >= fov.time) fov.t = fov.time = 0;
      const base = p.fovKick === fov.seen ? p.fovKick - fov.added : num(p.fovKick, 0); fov.added = fov.time ? shape(fov.t / fov.time) * fov.deg : 0; p.fovKick = fov.seen = base + fov.added;
    },
  };
  const shape = (u) => (u < .12 ? u / .12 : (1 - (u - .12) / .88) ** 2);      // out in a snap, back on a curve

  const eye = () => ctx.camera.position, away = (p) => (p && Number.isFinite(p.x + p.y + p.z) ? eye().distanceTo(p) : 1e3);
  events.on('rocket:fire', () => api.kick(...KICK.launch));
  events.on('c4:detonate', (e) => { const d = away(e?.position ?? e?.charge?.position), k = clamp(1 - d / WRECK.reach, 0, 1); if (k > .1) api.kick(KICK.detonate[0] * k, KICK.detonate[1]); });
  events.on('chase:wreck', (e) => {
    const by = e?.by ?? (e?.why === 'explosion' ? 'explosion' : e?.why); if (by === 'crash' || by === 'driver') return; const d = away(e?.point ?? e?.car?.pos), k = clamp(1 - d / WRECK.reach, 0, 1); if (k <= 0) return; const heavy = by === 'rocket' || by === 'c4' || by === 'explosion';
    api.flash((heavy ? .42 : .22) * k); api.kick(KICK.wreck[0] * k * (heavy ? 1 : .5), KICK.wreck[1]); api.shake(WRECK.shake * (heavy ? 1 : .5), d);
    if (by === 'c4' || heavy && (e?.close ?? d < WRECK.close)) api.slowmo(WRECK.scale, e?.car?.spec?.boss ? WRECK.bossTime : WRECK.time);
  });
  for (const n of ['player:death', 'player:spawn', 'match:quit', 'match:end', 'match:start', 'chase:done']) events.on(n, api.stop);
  return api;
}
