// Turns game events into score, medals and the figures shown at the end. Knows nothing about modes.
const HOLD = 1.3;                                                // seconds a badge waits in the van
const STRIKE = { id: 'strike', class: 'strike' };
export function createScoring(ctx, m) {
  const { events } = ctx; let held = null, wait = 0, chain = 0, lastKill = -99, open = false, weapons = new Map();
  const s = { medals: {}, medalPoints: 0,
    reset() { Object.assign(m, { score: 0, kills: 0, deaths: 0, headshots: 0, shots: 0, hits: 0, streak: 0, bestStreak: 0 }); s.medals = {}; s.medalPoints = 0; held = null; chain = 0; lastKill = -99; open = false; weapons = new Map(); },
    add(n, reason) { m.score += n; events.emit('match:score', { points: n, reason }); },
    medal(id, bonus = 25) { s.medals[id] = (s.medals[id] || 0) + 1; s.medalPoints += bonus; m.score += bonus; const e = { id, points: bonus }; if (ctx.player.mount) { held = e; wait = HOLD; } else events.emit('match:medal', e); },
    // In the van one badge, the last earned, waits until the wreck has been seen; a new wreck makes it wait again.
    update(dt) { if (held && (wait -= dt) <= 0) { const e = held; held = null; events.emit('match:medal', e); } },
    get weapon() { let b = null, n = 0; for (const [w, k] of weapons) if (k > n) { b = w; n = k; } return b; },
    down() { m.deaths++; m.streak = 0; chain = 0; },
  };
  const live = () => m.state === 'playing' || m.state === 'shot';
  events.on('chase:wreck', () => { wait = HOLD; });
  events.on('weapon:fire', () => { if (!live()) return; m.shots++; open = true; });
  // A shotgun blast or a penetrating round still counts as one shot on target.
  events.on('enemy:hit', () => { if (open && live()) { m.hits++; open = false; } });
  events.on('enemy:death', (e) => {
    if (!live() || (e.kind === 'explosion' && !e.weapon)) return; const p = ctx.player, w = ctx.match.striking ? STRIKE : e.weapon, head = e.part === 'head', blast = w === STRIKE || e.kind === 'explosion', blade = w?.id === 'melee' || e.kind === 'melee', d = Math.hypot(e.enemy.position.x - p.position.x, e.enemy.position.z - p.position.z);
    events.emit('match:kill', e); m.kills++; m.streak++; m.bestStreak = Math.max(m.bestStreak, m.streak); if (head) m.headshots++; if (w?.name) weapons.set(w, (weapons.get(w) || 0) + 1);
    chain = ctx.time - lastKill < 4 ? chain + 1 : 1; lastKill = ctx.time;
    s.add(head ? 150 : 100, head ? 'headshot' : 'kill'); events.emit('match:feed', { a: m.names.you(), b: e.enemy.callsign || 'Hostile', weapon: blast && w !== STRIKE ? { id: 'grenade' } : blade ? { id: 'melee', class: 'melee' } : w || ctx.weapons.current.def, head, mine: true });
    if (m.kills === 1) s.medal('first'); if (chain === 2) s.medal('double', 50); else if (chain === 3) s.medal('triple', 75); else if (chain >= 4) s.medal('multi', 100);
    if (m.streak === 5) s.medal('run5', 100); else if (m.streak === 10) s.medal('run10', 200);
    if (blade) s.medal('blade', 50); else if (blast) s.medal('blast', 50); else { if (head) s.medal('nest'); if (d > 40) s.medal('far', 50); else if (d < 4) s.medal('close'); if (ctx.weapons.current.ammo === 0) s.medal('dry'); }
    if (p.alive && p.health / p.maxHealth < .25) s.medal('low', 50);
  });
  return s;
}
