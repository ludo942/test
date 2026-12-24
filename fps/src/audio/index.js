// Game audio. Listens to events, owns no gameplay. Sounds: synth/*; mixer: engine.js; rooms and occlusion: space.js; music: score.js.
import { BANK, SURFACES } from './synth/bank.js';
import { GUNS, gunFor, reloadPlan } from './synth/guns.js';
import { createLoader } from './loader.js';
import { createEngine } from './engine.js';
import { createSpace } from './space.js';
import { createScore } from './score.js';
const ALIAS = { 'ui.select': 'ui.click', 'ui.confirm': 'ui.click', 'ui.cancel': 'ui.back', 'ui.error': 'ui.deny', 'ui.tick': 'ui.hover', hover: 'ui.hover', click: 'ui.click', back: 'ui.back', hitmarker: 'ui.hit', headshot: 'ui.head', kill: 'ui.kill', explosion: 'explosion.near' };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

export async function createAudio(ctx) {
  const { THREE, events } = ctx, loader = createLoader(), space = createSpace(ctx), L = space.listener;
  const V = new THREE.Vector3(), W = new THREE.Vector3(), F = new THREE.Vector3(), U = new THREE.Vector3(), H = {};
  let eng = null, score = null, loads = null, clock = 0;
  const reload = [], tails = [], amb = {}, timers = { horn: 14, gull: 5, creak: 8, clang: 11, drip: 3 }, seen = { step: false, shell: false, slide: false, foeImpact: false };
  const st = { ads: 0, slide: false, mantle: false, walked: 0, lastGrounded: true, shock: 0, dead: false, beat: 0, breath: 0, inhale: false, probe: 0, scan: 0, threat: 0, bed: 0, roomRefresh: 0, wasPaused: false };
  const surf = (s) => (SURFACES.includes(s) ? s : s === 'flesh' ? 'dirt' : 'concrete');
  const has = (n) => (loader.buffers.get(n)?.length || 0) > 0;
  const guns = () => { const s = new Set(['rifle', 'pistol']); for (const q of ctx.weapons?.slots || []) if (q?.def) s.add(gunFor(q.def)); return [...s]; };
  const load = () => (loads ||= loader.plan(guns()));

  function build(ac) { load(); eng = createEngine(ac, loader.buffers, ctx.settings); score = createScore(eng, has); loads.core.then(() => eng?.loadRooms()); return eng; }
  function open() {      // only ever reached from a user gesture, so the browser has nothing to complain about
    if (!eng) { const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return; try { build(new A({ sampleRate: 48000, latencyHint: 'interactive' })); } catch { try { build(new A({ latencyHint: 'interactive' })); } catch { return; } } }
    if (eng.ac.state === 'suspended') eng.ac.resume?.().catch?.(() => {});
  }
  const live = !ctx.headless || ctx.params?.has('audio');
  if (live) {
    load(); const first = () => { open(); if (eng) for (const t of ['pointerdown', 'keydown', 'touchend']) removeEventListener(t, first, true); }; for (const t of ['pointerdown', 'keydown', 'touchend']) addEventListener(t, first, true);
    document.addEventListener('visibilitychange', () => { const ac = eng?.ac; if (ac?.suspend && !ac.startRendering) (document.hidden ? ac.suspend() : ac.resume()).catch(() => {}); });
  }

  // ---- placement ---------------------------------------------------------------------------
  // Plays at a world point with distance, air, occlusion, travel time and room.
  function at(name, p, o = {}) { if (!eng) return null; const h = space.hear(p, o.ref, o.roll, o.occ, H), g = h.gain * (o.gain ?? 1); if (g < .004) return null; o.pos = p; o.gain = g; o.lp = Math.min(h.lp, o.lp ?? 20000); o.delay = (o.delay || 0) + (o.instant ? 0 : h.delay); o.send = h.send * (o.wet ?? 1); return eng.play(name, o); }
  const self = (name, o = {}) => eng?.play(name, { bus: 'foley', cat: 'foley', send: .05, ...o });

  // ---- weapons -----------------------------------------------------------------------------
  const stopReload = () => { for (const v of reload) eng?.stop(v); reload.length = 0; };
  function fire(e) {
    if (!eng) return; const id = gunFor(e.weapon), mag = e.weapon?.mag || 30, low = clamp(1 - e.ammo / (mag * .3)); stopReload(); if (!has(`gun.${id}.shot`)) loader.gun(id);
    eng.play(`gun.${id}.shot`, { bus: 'weapon', cat: 'shot', prio: 10, jitter: .018, send: .1 });
    if (low > 0) eng.play(`gun.${id}.mech`, { bus: 'weapon', cat: 'shot', prio: 5, gain: 1 + 2.4 * low, rate: 1 + .12 * low });      // the emptying magazine rings through
    while (tails.length > 1) eng.stop(tails.shift(), .16); const inn = space.indoor; const t = eng.play(`gun.${id}.${inn ? 'in' : 'out'}`, { bus: 'weapon', cat: 'tail', prio: 6, delay: inn ? .004 : .012, jitter: .04, gain: space.room === 'alley' ? 1.15 : 1 }); if (t) tails.push(t);
    eng.duck('music', .62, .16, .5); eng.duck('amb', .4, .25, .6); eng.duck('foley', .7, .06, .12); score.excite(.035);
    if (!seen.shell) { const a = ctx.camera; V.set(1, 0, 0).transformDirection(a.matrixWorld); W.copy(ctx.player.position).addScaledVector(V, .9 + Math.random() * .8); W.y += .05; eng.play(id === 'shotgun' ? 'shell.shotgun' : `shell.${surf(space.floor)}`, { pos: W, hrtf: false, bus: 'foley', cat: 'shell', prio: 0, delay: .38 + Math.random() * .2, send: .12, gain: .8 }); }
  }
  function enemyFire(e) {
    if (!eng) return; const id = e.weapon ? gunFor(e.weapon) : e.enemy?.weapon?.class ? gunFor(e.enemy.weapon) : 'hostile', o = e.origin; if (!has(`gun.${id}.shot`)) loader.gun(id);
    const h = space.hear(o, 4, .62), far = smooth(14, 65, h.d), occ = h.occ, d = h.d;
    if (far < .98) at(`gun.${id}.shot`, o, { ref: 4, roll: .62, occ, bus: 'enemy', cat: 'enemy', prio: 6, gain: .9 * Math.sqrt(1 - far), jitter: .035 });
    if (far > .02) at(`gun.${id}.far`, o, { ref: 9, roll: .45, occ: occ * .6, bus: 'enemy', cat: 'far', prio: 4, gain: Math.sqrt(far), jitter: .05 });
    else if (d < 30) at(`gun.${id}.${space.indoor ? 'in' : 'out'}`, o, { ref: 6, roll: .5, occ: occ * .5, bus: 'enemy', cat: 'tail', prio: 2, gain: .5, wet: .4 });
    // the round outruns the report: shock at closest approach, thump later
    F.subVectors(e.end, o); const len = F.length(); if (len > .5) { F.divideScalar(len); V.subVectors(L, o); const k = V.dot(F); W.copy(o).addScaledVector(F, k); const miss = W.distanceTo(L);
      if (k > 3 && miss < 7) { if (miss < .25) W.addScaledVector(U.set(-F.z, 0, F.x), Math.random() < .5 ? .5 : -.5); const t = k / 800, near = 1 / (1 + miss * .8); eng.play('bullet.snap', { pos: W, bus: 'enemy', cat: 'crack', prio: 7, delay: t + miss / 343, gain: near, send: .2, jitter: .1 }); if (miss < 3.5) eng.play('bullet.whiz', { pos: W, bus: 'enemy', cat: 'crack', prio: 3, delay: Math.max(0, t - .02), gain: near * .7, jitter: .18 }); if (miss < 1.6) score.excite(.05); }
      if (!e.hit && !seen.foeImpact) { const w = ctx.physics?.raycast?.(o, F, 120); if (w && w.point.distanceTo(L) < 22) hitSurface(w.surface, w.point, w.normal, F, w.distance / 800, .8); } }
    score.excite(.03);
  }
  function hitSurface(s, p, n, dir, delay = 0, gain = 1) {
    const name = BANK[`impact.${s}`] ? `impact.${s}` : 'impact.concrete'; at(name, p, { ref: 3.2, roll: .8, bus: 'world', cat: 'impact', prio: 2, delay, gain, jitter: .08, occ: 0, hrtf: L.distanceTo(p) < 12 });
    if ((s === 'metal' || s === 'concrete') && n && dir) { const graze = 1 - Math.abs(n.dot(dir)); if (Math.random() < (s === 'metal' ? .16 : .07) + graze * .3) at('bullet.ricochet', p, { ref: 4, roll: .6, bus: 'world', cat: 'crack', prio: 2, delay: delay + .004, gain: gain * .8, jitter: .16, occ: 0 }); }
  }
  events.on('weapon:fire', fire);
  events.on('enemy:fire', enemyFire);
  events.on('bullet:impact', (e) => { if (e.enemy || e.shooter?.isEnemy) seen.foeImpact = true; if (eng) hitSurface(e.surface, e.point, e.normal, e.direction, L.distanceTo(e.point) / 800); });
  events.on('weapon:dry', (e) => self(`foley.${gunFor(e.weapon)}.dry`));
  events.on('weapon:equip', (e) => { stopReload(); const id = gunFor(e.weapon); if (live) loader.gun(id); self(`foley.${id}.equip`); });
  events.on('weapon:reload', (e) => { if (!eng) return; stopReload(); const id = gunFor(e.weapon); for (const [k, f] of e.stages || e.weapon?.reloadSounds || reloadPlan(id, e.empty)) { const v = self(`foley.${id}.${k}`, { delay: f * e.duration, prio: 6, jitter: .015 }); if (v) reload.push(v); } });
  events.on('weapon:melee', () => self('grenade.throw', { gain: 1.2 }));
  events.on('shell:land', (e) => { seen.shell = true; if (e?.point) at(`shell.${surf(e.surface)}`, e.point, { ref: 1.5, hrtf: false, bus: 'foley', cat: 'shell', prio: 0, occ: 0, gain: clamp((e.speed ?? 3) / 3, .3, 1.3) }); });

  // ---- hits --------------------------------------------------------------------------------
  events.on('enemy:hit', (e) => { if (!eng) return; eng.play(e.part === 'head' ? 'ui.head' : 'ui.hit', { bus: 'ui', cat: 'ui', prio: 9, jitter: .02 }); if (e.point) at('impact.flesh', e.point, { ref: 3.5, roll: .7, bus: 'world', cat: 'impact', prio: 3, occ: 0, delay: L.distanceTo(e.point) / 900 }); if (e.enemy?.health > 0 && Math.random() < .4 && ctx.time - (e.enemy._cry || -9) > 1.2) { e.enemy._cry = ctx.time; W.copy(e.enemy.position); W.y += 1.6; at('body.enemyPain', W, { ref: 3, cat: 'body', bus: 'enemy', prio: 3, delay: .06, rate: .9 + (e.enemy.id % 5) * .05 }); } });
  events.on('enemy:death', (e) => { if (!eng) return; eng.play('ui.kill', { bus: 'ui', cat: 'ui', prio: 10, delay: .05, jitter: 0, rate: e.part === 'head' ? 1.06 : 1 }); W.copy(e.enemy.position); W.y += 1.3; at('body.enemyDeath', W, { ref: 3.2, cat: 'body', bus: 'enemy', prio: 4, delay: .04, rate: .9 + (e.enemy.id % 5) * .05 }); score.excite(.1); });
  events.on('player:damage', (e) => { if (!eng) return; self('body.hurt', { bus: 'self', cat: 'body', prio: 9, gain: .7 + Math.min(.5, e.amount / 60) }); if (e.from) { W.copy(e.from).sub(L).normalize().multiplyScalar(.6).add(L); eng.play('impact.flesh', { pos: W, bus: 'self', cat: 'impact', prio: 8, gain: .8 }); } eng.duck('music', .6, .15, .5); score.excite(.12); });
  events.on('player:death', () => { st.dead = true; stopReload(); if (!eng) return; self('body.death', { bus: 'self', cat: 'body', prio: 10 }); score.sting('death'); eng.duck('music', .5, 2, .8); });
  events.on('player:spawn', () => { st.dead = false; st.shock = 0; st.walked = 0; });

  // ---- explosives --------------------------------------------------------------------------
  events.on('grenade:pin', () => self('grenade.pin', { prio: 5 }));
  events.on('grenade:throw', () => self('grenade.throw', { prio: 5 }));
  events.on('grenade:bounce', (e) => { if (e?.point) at(e.surface === 'metal' ? 'grenade.bounce.metal' : 'grenade.bounce', e.point, { ref: 3, roll: .7, cat: 'impact', prio: 5, gain: clamp((e.speed ?? 5) / 5, .15, 1.2) }); });
  events.on('explosion', (e) => { if (!eng || !e?.point) return; const p = e.point, d = L.distanceTo(p), r = e.radius || 6, h = space.occlusion(p), far = smooth(18, 80, d);
    if (far < .98) at('explosion.near', p, { ref: 9, roll: .45, occ: h * .6, cat: 'blast', prio: 11, gain: Math.sqrt(1 - far), jitter: .05 }); if (far > .02) at('explosion.far', p, { ref: 22, roll: .4, occ: h * .4, cat: 'blast', prio: 9, gain: Math.sqrt(far), jitter: .06 });
    const near = clamp(1.25 - d / (r * 2.2)) * (1 - .5 * h); for (const k of ['music', 'amb', 'enemy', 'foley']) eng.duck(k, .25 + .5 * Math.min(1, d / 60), .3 + near * .8, .7); if (near > .2) { st.boom = near; st.fuse = .09 + H.delay; eng.play('body.ringing', { bus: 'self', cat: 'body', prio: 10, gain: near, jitter: 0, delay: .05 }); } score.excite(.25); });

  // ---- movement ----------------------------------------------------------------------------
  const footfall = (s, gait) => self(`step.${surf(s)}.${gait}`, { cat: 'step', prio: 2, jitter: .045, gain: .85 + Math.random() * .3, pan: st.foot = -(st.foot || .1), send: space.indoor ? .3 : .12 });
  events.on('player:footstep', (e) => { seen.step = true; const p = ctx.player; footfall(e?.surface || space.floor, e?.sprinting || p.sprinting ? 'sprint' : p.crouching ? 'crouch' : 'walk'); });
  events.on('player:jump', () => self('body.jump', { cat: 'step', prio: 3 }));
  events.on('player:land', (e) => { const v = e?.speed ?? 4; if (v < 1.5) return; const g = clamp(v / 8, .25, 1.4); self('body.land', { cat: 'step', prio: 4, gain: g }); self(`step.${surf(space.floor)}.sprint`, { cat: 'step', prio: 4, gain: g }); });
  const slide = () => self('body.slide', { cat: 'step', prio: 4 }), mantle = () => self('body.mantle', { cat: 'step', prio: 4 });
  events.on('player:slide', (e) => { seen.slide = true; if (e?.active !== false) slide(); }); events.on('player:mantle', () => { seen.mantle = true; mantle(); });
  events.on('match:wave', (e) => { score?.sting('wave', e?.wave > 1 ? 1 : .85); eng?.duck('music', .7, 2, 1); });
  events.on('match:end', (e) => { score?.sting(e?.won || e?.victory || e?.win || e?.result === 'win' ? 'win' : 'lose'); });

  function movement(dt) {
    const p = ctx.player; if (!p) return; const a = p.ads || 0; if (a > .02 && st.ads <= .02) self(`foley.${gunFor(ctx.weapons?.current?.def)}.adsIn`, { prio: 1 }); else if (a < .98 && st.ads >= .98) self(`foley.${gunFor(ctx.weapons?.current?.def)}.adsOut`, { prio: 1 }); st.ads = a;
    if (p.sliding && !st.slide && !seen.slide) slide(); st.slide = !!p.sliding; if (p.mantling && !st.mantle && !seen.mantle) mantle(); st.mantle = !!p.mantling;
    if (!seen.step && p.alive && p.grounded && !p.sliding && p.speed > .6) { st.walked += p.speed * dt; const g = p.sprinting ? 'sprint' : p.crouching ? 'crouch' : 'walk', len = g === 'sprint' ? 2.35 : g === 'crouch' ? 1.35 : 1.85; if (st.walked > len) { st.walked = 0; footfall(space.floor, g); } }
  }
  function foes(dt) {      // enemy footsteps from how far each one moved, and the threat that drives the score
    const list = ctx.enemies?.list; if (!list) return; let t = 0;
    for (let i = 0; i < list.length; i++) { const e = list[i]; if (!e.alive) continue; const d = e.position.distanceTo(L); t += d < 60 ? 1 / (1 + d / 14) : 0; const q = e._aud || (e._aud = { x: e.position.x, z: e.position.z, w: Math.random() }), m = Math.hypot(e.position.x - q.x, e.position.z - q.z); q.x = e.position.x; q.z = e.position.z; if (m > 2 || d > 32) continue; q.w += m; if (q.w > 1.75) { q.w = 0; at(`step.${surf(space.floor)}.${m / Math.max(dt, .001) > 3 ? 'sprint' : 'walk'}`, e.position, { ref: 3, roll: .75, bus: 'enemy', cat: 'step', prio: 3, gain: 1.7, jitter: .06 }); } }
    st.threat = clamp(t / 2.2);
  }

  // ---- body state --------------------------------------------------------------------------
  function body(dt) {
    const p = ctx.player; if (!p) return; const hp = p.health / (p.maxHealth || 100), hurt = p.alive ? clamp((.45 - hp) / .35) : 0; if (st.boom && (st.fuse -= dt) < 0) { st.shock = Math.max(st.shock, st.boom); st.boom = 0; } st.shock *= Math.exp(-dt / 1.7); if (st.shock < .02) st.shock = 0;
    const m = st.dead ? 1 : Math.max(st.shock, hurt * .62); if ((st.hear = (st.hear || 0) - dt) < 0) { st.hear = .06; eng.hearing(20000 * Math.pow(.022, m), 1 - .5 * m, .07); }
    if (hurt > .05) { if ((st.beat -= dt) < 0) { st.beat = .95 - .38 * hurt; eng.play('body.heart', { bus: 'self', cat: 'body', prio: 8, gain: .35 + .75 * hurt, jitter: .01 }); } if ((st.breath -= dt) < 0) { st.inhale = !st.inhale; st.breath = st.inhale ? .85 : 1.1; eng.play(st.inhale ? 'body.breathIn' : 'body.breathOut', { bus: 'self', cat: 'body', prio: 6, gain: .5 + hurt * .7, jitter: .06 }); } }
    else { st.beat = Math.min(st.beat, .1); if (p.sprinting && p.speed > 5) { st.run = Math.min(9, (st.run || 0) + dt); } else st.run = Math.max(0, (st.run || 0) - dt * 1.4); if (st.run > 4.5 && (st.breath -= dt) < 0) { st.inhale = !st.inhale; st.breath = .62; eng.play(st.inhale ? 'body.breathIn' : 'body.breathOut', { bus: 'self', cat: 'body', prio: 4, gain: .5 * clamp((st.run - 4) / 4), rate: 1.5, jitter: .06 }); } }
  }

  // ---- harbour -----------------------------------------------------------------------------
  const around = (min, max, h) => { const a = Math.random() * 6.283, d = min + Math.random() * (max - min); return W.set(L.x + Math.cos(a) * d, L.y + h, L.z + Math.sin(a) * d); };
  function quay(o) { const b = ctx.level?.bounds; if (!b) return null; const e = [L.x - b.min.x, b.max.x - L.x, L.z - b.min.z, b.max.z - L.z]; let k = 0; for (let i = 1; i < 4; i++) if (e[i] < e[k]) k = i; o.set(k === 0 ? b.min.x : k === 1 ? b.max.x : L.x, 0, k === 2 ? b.min.z : k === 3 ? b.max.z : L.z); return o; }
  function ambience(dt) {
    if (!amb.wind && has('amb.wind')) amb.wind = eng.play('amb.wind', { bus: 'amb', cat: 'amb', prio: 9, fadeIn: 2 });
    if (!amb.water && has('amb.water') && quay(V)) amb.water = eng.play('amb.water', { pos: V, hrtf: false, bus: 'amb', cat: 'amb', prio: 9, fadeIn: 2 });
    if (!amb.hum && has('amb.hum') && ctx.level?.bounds) { const b = ctx.level.bounds, h = ctx.level.audioEmitters?.hum; amb.humAt = h ? new THREE.Vector3().copy(h) : new THREE.Vector3(b.min.x * .6 + b.max.x * .4, 2, b.min.z * .7 + b.max.z * .3); amb.hum = eng.play('amb.hum', { pos: amb.humAt, bus: 'amb', cat: 'amb', prio: 9, fadeIn: 2 }); }
    if ((st.bed -= dt) < 0) { st.bed = .2; if (amb.wind) eng.setGain(amb.wind, space.indoor ? .35 : .75 + .25 * space.open, .5); if (amb.water && quay(V)) { const d = V.distanceTo(L); eng.move(amb.water, V, .3); eng.setGain(amb.water, (space.indoor ? .4 : 1) * 9 / (9 + d), .4); } if (amb.hum) { const h = space.hear(amb.humAt, 5, 1, null, H); eng.setGain(amb.hum, h.gain, .3); amb.hum.lp.frequency.setTargetAtTime(h.lp, eng.ac.currentTime, .3); } }
    for (const k in timers) if ((timers[k] -= dt) < 0) { const far = k === 'horn'; timers[k] = { horn: 48, gull: 9, creak: 13, clang: 17, drip: 1.6 }[k] * (.5 + Math.random()); if (space.indoor && k !== 'drip' && k !== 'creak' && Math.random() < .6) continue;
      const p = k === 'drip' ? around(2, 7, -1) : k === 'gull' ? around(18, 45, 14) : k === 'horn' ? around(60, 80, 3) : around(20, 55, 5); eng.play(`amb.${k}`, { pos: p, bus: 'amb', cat: 'amb', prio: 1, gain: far ? .9 : .5 + Math.random() * .6, lp: far ? 3000 : k === 'drip' ? 16000 : 6500, send: .25, jitter: .08 }); }
  }

  const api = {
    get engine() { return eng; }, get score() { return score; }, space, loader, sounds: Object.keys(BANK),
    resume() { if (live) open(); },
    // play('ui.click'), play('impact.metal', { position }) ... unknown names are ignored. Options: position, volume, rate, bus, delay.
    play(name, o = {}) { if (!eng) return null; const n = String(name).replace(/[:/_-]/g, '.'), id = BANK[n] ? n : ALIAS[n]; if (!id) return null; if (!has(id)) { loader.sound(id); return null; } const ui = id.startsWith('ui.'), q = { bus: o.bus || (ui ? 'ui' : 'world'), cat: ui ? 'ui' : 'foley', prio: ui ? 8 : 3, gain: o.volume ?? o.gain ?? 1, rate: o.rate, delay: o.delay }; const p = o.position || o.point; return p ? at(id, p, q) : eng.play(id, q); },
    setVolume(v) { ctx.settings.volume = v; eng?.setVolume(v); },
    setBusVolume(bus, v) { eng?.setBus(bus, v); },        // weapon enemy world foley amb music ui self
    // Builds the mix on a given context (an OfflineAudioContext in the measuring tool). Resolves when all sounds exist.
    async attach(ac) { build(ac); await loads.all; eng.loadRooms(); return eng; },
    update(dt) {
      if (!eng || !dt && !ctx.paused) return; const paused = !!ctx.paused; if (paused !== st.wasPaused) { st.wasPaused = paused; eng.pause(paused); }
      const m = ctx.camera.matrixWorld.elements; L.set(m[12], m[13], m[14]); eng.listener(m[12], m[13], m[14], -m[8], -m[9], -m[10], m[4], m[5], m[6]);
      const state = ctx.match?.state; if (state === 'menu') { score.menu(true); } else if (!paused) { score.menu(false); score.start(); }
      if (paused) return; clock += dt; if (!eng.ready && (st.roomRefresh -= dt) < 0) { st.roomRefresh = .5; eng.loadRooms(); }
      if ((st.probe -= dt) < 0) { st.probe = .025; space.probe(); eng.setRoom(space.room, { yard: .55, alley: .8, hall: 1, steel: 1.1 }[space.room]); }
      ambience(dt); if (state === 'menu') return; movement(dt); foes(dt); body(dt); if ((st.scan -= dt) < 0) { score.update(.1 - st.scan, st.threat); st.scan = .1; }
    } };
  return api;
}
