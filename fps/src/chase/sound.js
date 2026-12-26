import * as THREE from 'three';
// Voices of the chase: the van around the listener, engines and tyres on the pursuers. Runs in place of the level's ambience.
export function createChaseSound(ctx, chase) {
  let eng = null, bed = {}, seen = new Map(), last = -9; const P = new THREE.Vector3(), { events } = ctx, clamp = (x, a = 0, b = 1) => THREE.MathUtils.clamp(x, a, b);
  const rate = (src, v, at, k) => { if (src?.playbackRate && Number.isFinite(v) && Number.isFinite(at)) src.playbackRate.setTargetAtTime(clamp(v, .25, 4), at, k); };
  const has = (n) => !!ctx.audio?.play && ctx.audio.sounds.includes(n);
  const once = (name, p, o = {}) => { if (chase.active && has(name)) ctx.audio.play(name, { position: p, ...o }); };
  events.on('chase:crash', (e) => { if (ctx.time - last < .07) return; last = ctx.time; once('chase.crash', e.point, { volume: clamp(e.speed / 9, .25, 1.4), rate: .85 + Math.random() * .3 }); });
  events.on('chase:skid', (e) => once('chase.skid', e.point, { rate: .9 + Math.random() * .25 })); events.on('chase:tyre', (e) => once('chase.pop', e.point));
  events.on('chase:hit', (e) => { once(`impact.${e.surface}`, e.point); ctx.audio.play('ui.hit', { volume: .55 }); });
  events.on('chase:ram', (e) => { if (chase.active) ctx.audio.play('chase.crash', { volume: .7 + e.speed * .1, rate: .8 }); });
  return {
    update(dt, engine) {
      eng = engine; const v = chase.van, t = eng.ac.currentTime; for (const [k, g] of [['van', 1], ['tyre', 1], ['wind', 1]]) if (!bed[k]) bed[k] = eng.play(`chase.${k}`, { bus: 'amb', cat: 'amb', prio: 9, fadeIn: .25, gain: g });
      const k = clamp(v.v / 28); if (bed.van) { rate(bed.van.src, .62 + .42 * k + v.jolt * .05, t, .12); eng.setGain(bed.van, .5 + .5 * k, .2); } if (bed.tyre) { rate(bed.tyre.src, .7 + .35 * k, t, .2); eng.setGain(bed.tyre, k * (1 - .25 * chase.tunnel), .2); } if (bed.wind) eng.setGain(bed.wind, k * k * (1 + .8 * chase.tunnel), .2);
      for (const c of chase.cars.list) { let s = seen.get(c); const live = c.motion === 'drive' || c.motion === 'loose'; if (!live) { if (s) { eng.stop(s, .5); seen.delete(c); } continue; } P.copy(c.pos); P.y += .6; const d = P.distanceTo(ctx.camera.position); if (!s && d < 70 && seen.size < 5) { s = eng.play(c.kind === 'moto' ? 'chase.moto' : 'chase.car', { pos: P, hrtf: false, bus: 'world', cat: 'amb', prio: 8, fadeIn: .2 }); if (s) seen.set(c, s); } if (!s) continue; eng.move(s, P, .04); eng.setGain(s, clamp(9 / (5 + d), 0, 1.1), .08); rate(s.src, .7 + c.v / 60 + (c.id % 4) * .04, t, .1); }
      for (const [c, s] of seen) if (!chase.cars.list.includes(c)) { eng.stop(s, .3); seen.delete(c); }
    },
    stop(fade = .4) { if (!eng) return; for (const k in bed) if (bed[k]) eng.stop(bed[k], fade); bed = {}; for (const s of seen.values()) eng.stop(s, fade); seen.clear(); },
  };
}
