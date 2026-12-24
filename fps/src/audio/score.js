// Dynamic score: five stems locked to one clock, faded by how much trouble the player is in.
const STEMS = [['drone', 0, .06], ['pulse', .16, .34], ['perc', .36, .56], ['drive', .6, .78], ['brass', .74, .95]];
export function createScore(engine, has) {
  let on = false, menu = null, heat = 0, level = 0; const v = [];
  const sting = (n, g = 1) => { engine.play(`sting.${n}`, { bus: 'music', cat: 'music', prio: 9, gain: g, jitter: 0 }); };
  return { get level() { return level; }, sting,
    menu(play) { if (play && !menu && has('music.menu')) menu = engine.play('music.menu', { bus: 'music', cat: 'music', prio: 9, fadeIn: 2.5 }); else if (!play && menu) { engine.stop(menu, 2.2); menu = null; } },
    start() { if (on || !STEMS.every(([n]) => has(`music.${n}`))) return; on = true; const at = engine.ac.currentTime + .08; for (const [n] of STEMS) { const x = engine.play(`music.${n}`, { bus: 'music', cat: 'music', prio: 9, at, gain: 1 }); if (x) { x.gain.gain.value = 0; v.push(x); } } },
    stop() { for (const x of v) engine.stop(x, 1.6); v.length = 0; on = false; heat = level = 0; },
    excite(x) { heat = Math.min(1, heat + x); },
    // threat: 0..1 from enemies near the player. Rises within a beat or two, cools over several bars.
    update(dt, threat) { heat *= Math.exp(-dt / 7); const want = Math.min(1, threat * .62 + heat * .7), k = 1 - Math.exp(-dt / (want > level ? .9 : 5.5)); level += (want - level) * k; if (!on) return;
      for (let i = 0; i < v.length; i++) { const [, a, b] = STEMS[i], x = Math.max(0, Math.min(1, (level - a) / (b - a))), g = i ? x * x * (3 - 2 * x) : 1 - .35 * level; engine.setGain(v[i], g, .35); } } };
}
