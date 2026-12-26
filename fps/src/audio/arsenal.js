// Launcher, charges and shot-up cars. Voices that ride on something moving are followed here until it is gone.
const MOTOR = { ref: 7, roll: .7, gain: 1, time: 6 }, FAIL = { ref: 6, roll: .7, gain: 1 }, GAP = { glass: .06, click: .25 };
export function createArsenalSound(ctx, au) {
  const { events } = ctx, live = [], last = { glass: -9, click: -9 }, H = {}, where = (r) => r?.position ?? r?.object?.position ?? r?.mesh?.position ?? null, ok = (p) => !!p && Number.isFinite(p.x + p.y + p.z);
  const ride = (name, src, pos, set, time, extra) => { const p = pos(src); if (!au.eng || !ok(p)) return; const v = au.at(name, p, { ...set, bus: 'world', cat: 'blast', prio: 7, instant: true, occ: 0, hrtf: false, ...extra }); if (v) live.push({ v, src, pos, set, t: 0, time, d: au.space.listener.distanceTo(p) }); };
  const drop = (test) => { for (let i = live.length - 1; i >= 0; i--) if (test(live[i])) { if (!live[i].v.dead) au.eng.stop(live[i].v, .09); live.splice(i, 1); } };
  events.on('rocket:fire', (e) => {
    const eng = au.eng; if (!eng) return; eng.play('rocket.launch', { bus: 'weapon', cat: 'blast', prio: 10, send: .3, jitter: .03 }); eng.duck('music', .45, .4, .7); eng.duck('amb', .35, .4, .7); eng.duck('enemy', .6, .2, .3);
    if (e?.rocket) ride('rocket.motor', e.rocket, where, MOTOR, MOTOR.time, { fadeIn: .06 });
  });
  events.on('rocket:hit', (e) => drop((q) => q.set === MOTOR && (!e?.rocket || q.src === e.rocket)));
  events.on('c4:throw', () => au.self('grenade.throw', { prio: 5 }));
  events.on('c4:stick', (e) => { const p = e?.point ?? e?.charge?.position; if (p) au.at('c4.stick', p, { ref: 5, roll: .6, cat: 'impact', prio: 8, occ: 0 }); });
  events.on('c4:beep', (e) => { const p = e?.position ?? e?.charge?.position, k = Number.isFinite(e?.rate) ? e.rate : 1; if (p) au.at('c4.beep', p, { ref: 6, roll: .7, cat: 'impact', prio: 6, occ: 0, hrtf: false, jitter: 0, rate: Math.min(1.12, 1 + .02 * k) }); });
  events.on('c4:detonate', () => { if (au.now - last.click < GAP.click) return; last.click = au.now; au.self('c4.click', { bus: 'weapon', prio: 9 }); });
  events.on('vehicle:glass', (e) => { if (!e?.point || au.now - last.glass < GAP.glass && !e.broken) return; last.glass = au.now; au.at(e.broken ? 'glass.burst' : 'glass.crack', e.point, { ref: 6, roll: .7, cat: 'impact', prio: e.broken ? 6 : 4, occ: 0, jitter: .09, instant: true }); });
  const pos = (c) => c?.pos ?? c?.position ?? null;
  const fail = (c) => { if (c && !live.some((q) => q.src === c && q.set === FAIL)) ride('engine.fail', c, pos, FAIL, 3.6, { jitter: .06 }); };
  events.on('vehicle:state', (e) => { if (e?.state === 'critical') fail(e.vehicle); });
  events.on('chase:wreck', (e) => { if (e?.by === 'bullet' || e?.why === 'engine') fail(e.car); });
  events.on('match:quit', () => { if (au.eng) drop(() => true); });
  return { get live() { return live.length; }, update(dt) {
    for (let i = live.length - 1; i >= 0; i--) { const q = live[i], p = pos0(q); q.t += dt; const over = !p || q.t > q.time || q.src.alive === false && q.set === MOTOR || q.set === MOTOR && (q.src.dead || q.src.object?.isObject3D && !q.src.object.parent); if (over || q.v.dead) { if (!q.v.dead) au.eng.stop(q.v, .12); live.splice(i, 1); continue; }
      const h = au.space.hear(p, q.set.ref, q.set.roll, 0, H); au.eng.move(q.v, p, .03); au.eng.setGain(q.v, h.gain * q.set.gain / (q.first ||= Math.max(.01, h.gain * q.set.gain)), .04);
      if (q.set === MOTOR && dt > 0) { const away = (h.d - q.d) / dt; q.d = h.d; const r = 343 / (343 + Math.max(-80, Math.min(120, away))); if (Number.isFinite(r)) q.v.src.playbackRate.setTargetAtTime(r, au.eng.ac.currentTime, .05); } }
  } };
  function pos0(q) { const p = q.pos(q.src); return ok(p) ? p : null; }
}
