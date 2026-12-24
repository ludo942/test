export async function createMatch(ctx) {
  const m = { state: 'menu', score: 0, kills: 0, deaths: 0, wave: 0, start() { m.state = 'playing'; m.kills = m.score = m.deaths = 0; m.wave = 0; ctx.enemies.clear(); ctx.player.respawn(); m.next(); },
    next() { m.wave++; for (let i = 0; i < 3 + m.wave * 2; i++) { const s = ctx.level.enemySpawns[i % ctx.level.enemySpawns.length]; ctx.enemies.spawn(ctx.nav.randomAround(s, 3) || s); } ctx.events.emit('match:wave', { wave: m.wave }); },
    update() { if (m.state === 'playing' && !ctx.enemies.alive.length) m.next(); } };
  ctx.events.on('enemy:death', () => { m.kills++; m.score += 100; }); ctx.events.on('player:death', () => { m.deaths++; m.respawnAt = ctx.time + 3; });
  const u = m.update; m.update = (dt) => { u(dt); if (m.respawnAt && ctx.time > m.respawnAt) { m.respawnAt = 0; ctx.player.respawn(); } }; return m;
}
