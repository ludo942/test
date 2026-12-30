import * as THREE from 'three';
import { MODES, DIFFICULTY, CALLSIGNS, waveSize, waveCap } from './modes.js';
import { createScoring } from './scoring.js';
import { createStreaks } from './streaks.js';
import { createZone, createCrate } from './props.js';
import { createRoster } from './roster.js';
import { WEAPONS } from '../weapons/defs.js';
import { makeRng } from '../core/rng.js';
import { t, className } from '../ui/strings.js';

const MISSION = { id: 'mission' };
const at = (s) => s.position || s;
export async function createMatch(ctx) {
  const { events, player, enemies, nav, level } = ctx, V = new THREE.Vector3(), prompt = { id: '', key: 'F', k: 0 };
  let rules = MODES[0], pending = 0, nextSpawn = 0, phaseEnd = 0, endAt = 0, outcome = '', startAt = 0, restock = 0, took = 0, restocked = false, zoneIx = 0, warned = 0, tick = 0, ids = 0, killer = null, queue = [];
  const m = { state: 'menu', mode: 'holdout', phase: 'live', difficulty: DIFFICULTY[1], score: 0, kills: 0, deaths: 0, wave: 0, waves: rules.waves, you: 0, them: 0, limit: 0, timeLeft: 0, lives: 3, maxLives: 3, streak: 0, bestStreak: 0, shots: 0, hits: 0, headshots: 0, respawnAt: 0, prompt: null, zone: null, zones: findZones(), reconUntil: -1, reconAt: 0,
    names: { you: () => t('feed.you') }, get accuracy() { return m.shots ? Math.min(1, m.hits / m.shots) : 0; }, get hostilesLeft() { return pending + enemies.alive.length; }, get streaks() { return streaks.list; }, get medals() { return scoring.medals; } };
  const scoring = createScoring(ctx, m), streaks = createStreaks(ctx, m), ring = createZone(ctx, MODES[2].radius), crate = m.crate = createCrate(ctx), zone = { position: new THREE.Vector3(), radius: MODES[2].radius, state: 'open', left: 60 };
  scoring.reset(); const roster = createRoster(); let warnedHeavy = -99;
  const banner = (key, v, o = {}) => events.emit('match:banner', { title: t(`b.${key}`, v), sub: o.sub === false ? '' : t(o.sub || `b.${key}.s`, v), ...o });

  // Five open patches of deck, spread out, each with room to fight in.
  function findZones() {
    if (level.zones?.length) return level.zones.map((z) => at(z).clone()); const rng = makeRng(77), b = level.bounds, c = [], o = new THREE.Vector3(), d = new THREE.Vector3();
    for (let i = 0; i < 260; i++) { const p = nav.closest(o.set(rng.range(b.min.x + 12, b.max.x - 12), 0, rng.range(b.min.z + 12, b.max.z - 12))); if (!p || p.y > 1.2) continue; let s = 0; for (let k = 0; k < 12; k++) { d.set(Math.sin(k * .5236), 0, Math.cos(k * .5236)); s += Math.min(11, ctx.physics.raycast(o.copy(p).setY(p.y + 1), d, 11)?.distance ?? 11); } c.push({ p, s: s / 12 }); }
    c.sort((x, y) => y.s - x.s); const out = []; for (const min of [24, 16, 9]) for (const q of c) { if (out.length >= 5) break; if (q.s > 5 && out.every((z) => z.distanceTo(q.p) > min)) out.push(q.p); } if (!out.length) out.push(at(level.playerSpawns[0]).clone()); return out;
  }
  // Hostiles never appear in sight or closer than 18 m while any other marker is left, and the scatter around a marker is held to the same rule.
  const seenFrom = (p) => p.distanceTo(player.position) < 60 && ctx.physics.lineOfSight(V.copy(p).setY(p.y + 1.5).clone(), player.eyePosition());
  function spawnPoint(near) {
    let best = null, bs = -1e9; for (const s of level.enemySpawns) { const p = at(s), d = p.distanceTo(player.position); let q = Math.random() * 14; if (d < 18) q -= 400; q -= Math.max(0, d - 45) * .25; if (near) q -= p.distanceTo(near) * .4; if (q > bs && seenFrom(p)) q -= 200; if (q > bs) { bs = q; best = p; } }
    for (let i = 0; i < 4; i++) { const p = nav.randomAround(best, 3); if (p && p.distanceTo(player.position) >= 18 && !seenFrom(p)) return p; } return best.clone();
  }
  // On foot in the mission: thumbs aim slower than a mouse, and every fall in the same place makes the hostiles there a little less sharp.
  const ease = () => (m.mode !== 'mission' ? 1 : (ctx.settings.touchInit ? .8 : 1) * Math.max(.55, 1 - .12 * falls));
  function spawn() {
    const e = enemies.spawn(spawnPoint(m.zone?.position), { kind: roster.next(m.mode === 'holdout' ? m.wave : 3, enemies.alive), wave: m.wave || 1, difficulty: m.difficulty.id, ease: ease() }); if (!e) return null; if (e.type === 'heavy' && ctx.time - warnedHeavy > 40) { warnedHeavy = ctx.time; events.emit('chase:say', { who: 'Sarcelle', key: 'heavy' }); } const k = m.difficulty.health * (m.mode === 'holdout' ? 1 + (m.wave - 1) * .03 : 1); e.health *= k; if (e.maxHealth) e.maxHealth *= k; e.callsign ||= CALLSIGNS[(ids++ * 7) % CALLSIGNS.length]; return e;
  }
  function resupply() { if (ctx.weapons.resupply) ctx.weapons.resupply(); else { for (const s of ctx.weapons.slots) { s.ammo = s.def.mag; s.reserve = s.def.reserve; } ctx.weapons.grenades = Math.max(ctx.weapons.grenades, 2); } }
  function equip(o) {
    const pick = [o.primary, o.secondary].map((id, i) => WEAPONS[id] || Object.values(WEAPONS)[i]); if (ctx.weapons.setLoadout) { const ids = pick.map((d) => d.id); if (!pick.some((d) => d.launcher)) ids.push('pelican'); return ctx.weapons.setLoadout(ids); }   // the launcher comes on top of the two guns, in every mode const w = ctx.weapons; pick.forEach((d, i) => { if (d && w.slots[i]) { w.slots[i].def = d; w.slots[i].ammo = d.mag; w.slots[i].reserve = d.reserve; } }); w.index = 0; w.reloading = false; w.viewmodel.setWeapon(w.slots[0].def);
  }
  function respawn() {
    player.respawn(); let best = null, bs = -1; for (const s of level.playerSpawns) { let d = 90; for (const e of enemies.alive) d = Math.min(d, e.position.distanceTo(at(s))); d += Math.random() * 6; if (d > bs) { bs = d; best = s; } } if (best) player.teleport(at(best), best.yaw ?? 0); if (!ctx.weapons.resupplyOnSpawn) resupply();
  }

  Object.assign(m, {
    start(o = {}) {
      const s = ctx.settings; rules = o.mode === 'mission' ? MISSION : MODES.find((q) => q.id === (o.mode || s.mode)) || MODES[0]; m.mode = rules.id; zone.radius = MODES[2].radius; m.difficulty = DIFFICULTY.find((q) => q.id === (o.difficulty || s.difficulty)) || DIFFICULTY[1]; clear(); scoring.reset(); streaks.reset(); roster.script([]); warnedHeavy = -99; Object.assign(m, { state: 'playing', phase: 'live', wave: 0, waves: rules.waves || 0, you: 0, them: 0, limit: rules.limit || 0, timeLeft: rules.time || 0, lives: rules.lives ?? 0, maxLives: rules.lives ?? 0 });
      startAt = ctx.time; warned = 0; equip({ primary: o.primary || s.primary, secondary: o.secondary || s.secondary }); events.emit('match:start', { mode: m.mode, difficulty: m.difficulty.id }); respawn();
      if (m.mode === 'mission') { m.phase = 'chase'; m.checkpoint = o.checkpoint || 0; if (ctx.level.mood === 'night') { ctx.chase.start(m.checkpoint); if (!m.checkpoint) events.emit('match:banner', { title: t('goal.chase'), sub: '', now: true, dur: 2.4 }); } else street('square'); } else if (m.mode === 'holdout') m.next(); else { if (m.mode === 'anchorage') { zoneIx = 0; placeZone(); } banner(m.mode, { n: m.limit }); for (let i = 0; i < 3; i++) spawn(); }
    },
    next() { m.wave++; roster.script(m.wave === 1 ? ['rifle', 'rifle', 'runner', 'breach'] : m.wave === 2 ? ['marks', 'runner', 'rifle', 'breach'] : m.wave === 3 ? ['rifle', 'runner', 'heavy', 'rifle'] : []); m.phase = 'live'; m.prompt = null; crate.hide(); took = 0; pending = waveSize(m.wave, m.difficulty); events.emit('match:banner', { title: t('b.wave', { n: m.wave }), sub: t('b.wave.s', { n: pending }), now: true, tone: 'hostile' }); for (let i = 0; i < 3 && pending; i++) { spawn(); pending--; } nextSpawn = ctx.time + 1.2; events.emit('match:wave', { wave: m.wave }); },
    end(result) {
      if (m.state !== 'playing') return; outcome = result; m.state = 'ended'; m.prompt = null; m.respawnAt = 0; endAt = ctx.time + .75; ctx.timeScale = .3; events.emit('match:banner', { title: t(m.mode === 'mission' ? 'end.mission' : `b.${result}`), sub: '', now: true, dur: 3, tone: result === 'win' ? 'friend' : 'hostile' }); events.emit('match:end', { result, mode: m.mode });
    },
    quit() { if (m.state === 'playing') events.emit('match:quit', {}); clear(); ctx.timeScale = 1; m.state = 'menu'; if (!player.alive) player.respawn(); },
    summary(result = outcome || 'win') {
      const fin = result === 'win' ? 500 : 150, base = Math.round((m.score - scoring.medalPoints) / 4), med = Math.round(scoring.medalPoints / 2), sum = base + med + fin, ex = Math.round(sum * (m.difficulty.xp - 1)); const parts = [['score', base], ['medals', med], ['finish', fin]]; if (ex > 0) parts.push(['diff', ex]);
      return { result, mode: m.mode, difficulty: m.difficulty.id, score: m.score, kills: m.kills, deaths: m.deaths, shots: m.shots, hits: m.hits, accuracy: m.accuracy, headshots: m.headshots, bestStreak: m.bestStreak, time: ctx.time - startAt, wave: m.wave, waves: m.waves, you: Math.floor(m.you), them: Math.floor(m.them), medals: { ...scoring.medals }, weapon: scoring.weapon, xp: Math.max(0, sum + ex), parts, best: m.score };
    },
    props(on) { ring.group.visible = crate.group.visible = on; },
    update(dt) { scoring.update(dt); ring.update(dt, zone.state); crate.update(dt); if (m.state === 'ended') { if (ctx.time > endAt) { ctx.timeScale = 1; m.state = 'over'; const s = m.summary(); clear(); events.emit('match:summary', s); } return; } if (m.state !== 'playing') return; streaks.update(); reinforce(); if (m.respawnAt && ctx.time > m.respawnAt) { m.respawnAt = 0; if (m.mode === 'mission') retry(); else respawn(); } modes[m.mode](dt); },
  });
  function clear() { enemies.clear(); pending = 0; queue = []; crate.hide(); ring.hide(); m.zone = null; m.prompt = null; m.respawnAt = 0; }
  function reinforce() { while (queue.length && queue[0] <= ctx.time) { queue.shift(); spawn(); } }
  const target = () => Math.max(3, Math.round(rules.bots * m.difficulty.count));
  function versus(dt) {
    m.timeLeft -= dt; if (enemies.alive.length + queue.length < target()) queue.push(ctx.time + 2 + Math.random() * 2.2);
    if (m.timeLeft < 60 && warned < 1) { warned = 1; banner('time', null, { sub: false }); } if (m.you >= m.limit) m.end('win'); else if (m.them >= m.limit) m.end('lose'); else if (m.timeLeft <= 0) m.end(Math.floor(m.you) > Math.floor(m.them) ? 'win' : Math.floor(m.you) < Math.floor(m.them) ? 'lose' : 'draw');
  }
  function placeZone() { zone.position.copy(m.zones[zoneIx % m.zones.length]); zone.left = rules.move; zone.state = 'open'; zone.warned = false; m.zone = zone; ring.place(zone.position); events.emit('match:zone', { position: zone.position, radius: zone.radius }); }
  const inside = (p) => Math.hypot(p.x - zone.position.x, p.z - zone.position.z) < zone.radius && Math.abs(p.y - zone.position.y) < 2.4;
  // ---- the mission: chase, then on foot through the square, the arcades and the cafe -------------------------------
  let goalLeft = 0, retryAt = null, falls = 0;
  const goal = (position, radius) => { zone.position.copy(position); zone.radius = radius; zone.state = 'open'; zone.left = 60; m.zone = zone; };
  function street(phase) {
    if (m.phase !== phase) falls = 0; m.phase = phase; m.checkpoint = phase; roster.script({ square: ['rifle', 'rifle', 'runner', 'breach', 'marks', 'rifle'], arcades: ['breach', 'runner', 'rifle', 'breach'], hold: ['runner', 'rifle', 'heavy', 'rifle', 'marks', 'runner'] }[phase] || []); ring.hide(); retryAt = { position: player.position.clone(), yaw: player.yaw }; goalLeft = 0; pending = phase === 'square' ? 6 : phase === 'arcades' ? 4 : 0; nextSpawn = ctx.time + (phase === 'square' ? 1.2 : 0);
    if (phase === 'square') goal(m.zones[0], 9); else if (phase === 'arcades') goal(nav.closest(at(level.playerSpawns[0])) || at(level.playerSpawns[0]), 5); else { goal(m.zones[2 % m.zones.length], MODES[2].radius); goalLeft = 45; ring.place(zone.position); }
    events.emit('match:banner', { title: t(`goal.${phase}`), sub: '', now: true, dur: 2.2 }); events.emit('mission:goal', { phase });
  }
  m.jump = (phase) => { enemies.clear(); if (ctx.chase.active) ctx.chase.stop(); street(phase); };      // tools and checkpoints
  function retry() {
    player.respawn(); resupply(); if (m.phase === 'chase') { ctx.chase.start(m.checkpoint); return; }
    // what was won stays won: hostiles already down and seconds already held are not asked for again
    const r = retryAt, p = m.phase, n = pending + enemies.alive.length, held = goalLeft; falls++; enemies.clear(); street(p); player.teleport(r.position, r.yaw); retryAt = r;
    if (p === 'square') pending = Math.min(pending, Math.max(1, n)); else if (p === 'hold') goalLeft = Math.min(goalLeft, held + 3);
  }
  events.on('chase:beat', (e) => { if (m.mode === 'mission') m.checkpoint = e.beat; }); events.on('chase:done', () => { if (m.mode === 'mission' && m.state === 'playing') { resupply(); player.health = player.maxHealth; scoring.add(500, 'chase'); street('square'); } }); events.on('chase:wreck', () => { if (m.mode === 'mission' && m.state === 'playing') scoring.add(150, 'wreck'); });
  Object.defineProperty(m, 'goal', { get() { return m.phase === 'chase' ? { key: 'chase', km: ctx.chase.left / 1000 } : m.phase === 'hold' ? { key: 'hold', time: goalLeft } : m.phase === 'square' ? { key: 'square', left: pending + enemies.alive.length } : { key: 'arcades', m: player.position.distanceTo(zone.position) }; } });
  const modes = {
    mission(dt) {
      if (m.phase === 'chase') return; const here = player.alive && inside(player.position), cap = m.phase === 'hold' ? 5 : 4;
      if (pending && ctx.time > nextSpawn && enemies.alive.length < cap) { spawn(); pending--; nextSpawn = ctx.time + (m.phase === 'hold' ? 2.4 : 1); }
      if (m.phase === 'square') { if (!pending && !enemies.alive.length) { scoring.add(300, 'goal'); street('arcades'); } }
      else if (m.phase === 'arcades') { if (here) { scoring.add(300, 'goal'); street('hold'); } }
      else { let foes = 0; for (const e of enemies.list) if (e.alive && inside(e.position)) foes++; zone.state = here && foes ? 'contested' : here ? 'you' : 'open'; if (here && !foes) goalLeft = Math.max(0, goalLeft - dt); if (!pending) pending = 1; if (goalLeft <= 0) { scoring.add(500, 'goal'); m.end('win'); } }
    },
    holdout(dt) {
      if (m.phase === 'live') {
        if (pending && ctx.time > nextSpawn && enemies.alive.length < waveCap(m.wave, m.difficulty)) { spawn(); pending--; nextSpawn = ctx.time + .9; }
        if (!pending && !enemies.alive.length && !m.respawnAt) { if (m.wave) scoring.add(200 + m.wave * 50, 'wave'); if (!took) scoring.medal('clean', 100); if (m.wave >= rules.waves) return m.end('win'); m.phase = 'intermission'; phaseEnd = ctx.time + rules.intermission; restocked = false; restock = 0; const y = player.yaw, p = nav.closest(V.set(player.position.x - Math.sin(y) * 5, player.position.y, player.position.z - Math.cos(y) * 5)) || player.position.clone(); crate.show(p, y + .5); banner('clear', { n: m.wave }, { tone: 'friend' }); events.emit('match:intermission', { wave: m.wave, duration: rules.intermission }); }
      } else {
        m.timeLeft = phaseEnd - ctx.time; const near = crate.ready && player.alive && player.position.distanceTo(crate.position) < 2.6; m.prompt = near ? prompt : null;
        if (near) { prompt.id = restocked ? 'hud.restocked' : 'hud.restock'; prompt.key = restocked ? '' : 'F'; if (!restocked) { restock = ctx.input.held('interact') ? restock + dt / .7 : Math.max(0, restock - dt * 3); prompt.k = restock; if (restock >= 1) { restocked = true; prompt.k = 0; resupply(); player.health = player.maxHealth; ctx.audio.play('resupply'); } } }
        if (m.timeLeft <= 0) m.next();
      }
    },
    skirmish(dt) { versus(dt); },
    anchorage(dt) {
      zone.left -= dt; if (zone.left < 10 && !zone.warned) { zone.warned = true; banner('zone.soon'); } if (zone.left <= 0) { zoneIx++; placeZone(); banner('zone', { n: Math.round(player.position.distanceTo(zone.position)) }); }
      const me = player.alive && inside(player.position); let them = 0; for (const e of enemies.list) if (e.alive && inside(e.position)) them++; const was = zone.state; zone.state = me && them ? 'contested' : me ? 'you' : them ? 'them' : 'open';
      if (zone.state === 'you' && was !== 'you') { if (zone.lastHeld === 'them') scoring.medal('anchor', 75); zone.lastHeld = 'you'; } else if (zone.state === 'them') zone.lastHeld = 'them';
      if (zone.state === 'you') { m.you += dt; if ((tick += dt) > 5) { tick = 0; scoring.add(50, 'zone'); } } else if (zone.state === 'them') m.them += dt; versus(dt);
    },
  };
  events.on('enemy:fire', (e) => { if (e.hit) killer = e.enemy; }); events.on('match:kill', () => { if (m.mode === 'skirmish') m.you++; });
  events.on('player:damage', (e) => { took += e.amount; });
  events.on('player:death', (e) => {
    if (m.state !== 'playing') return; scoring.down(); let out = false; if (m.mode === 'holdout') { m.lives--; out = m.lives < 0; m.lives = Math.max(0, m.lives); } if (m.mode === 'skirmish') m.them = Math.min(m.limit, m.them + rules.downCost);
    const k = e?.enemy || (e?.from && killer?.position.distanceTo(e.from) < 4 ? killer : null), w = k?.weapon; const d = { name: k ? k.callsign || t('hud.them') : '', weapon: w?.name || className(w?.class || 'Assault rifle'), distance: k ? k.position.distanceTo(player.position) : 0, lives: m.lives, out, wait: m.mode === 'mission' ? 2.2 : 4.5 };
    if (k) events.emit('match:feed', { a: d.name, b: t('feed.you'), weapon: w || { class: 'Assault rifle' }, mine: false }); events.emit('match:death', d);
    if (out) m.end('lose'); else { m.respawnAt = ctx.time + d.wait; if (m.mode === 'holdout' && m.lives === 0) banner('last'); }
  });
  return m;
}
