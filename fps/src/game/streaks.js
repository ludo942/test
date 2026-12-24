import * as THREE from 'three';
// Rewards for staying up: a recon sweep, then an airstrike along the line of sight.
export function createStreaks(ctx, m) {
  const list = [{ id: 'recon', need: 4, key: '4', action: 'streak1', ready: false, active: false }, { id: 'strike', need: 8, key: '5', action: 'streak2', ready: false, active: false }];
  const KEY = { Digit4: 'streak1', Digit5: 'streak2' }, o = new THREE.Vector3(), d = new THREE.Vector3(), queue = []; let last = 0;
  addEventListener('keydown', (e) => { if (KEY[e.code] && !e.repeat && ctx.input.enabled) ctx.input.set(KEY[e.code], true); }); addEventListener('keyup', (e) => { if (KEY[e.code]) ctx.input.set(KEY[e.code], false); });
  const damageAt = (p, r) => { for (const e of [...ctx.enemies.alive]) { const q = e.position.distanceTo(p); if (q < r) e.damage(260 * (1 - q / r) + 40, { part: 'torso', point: e.position.clone().setY(e.position.y + 1), direction: d.subVectors(e.position, p).normalize().clone(), weapon: { id: 'strike', class: 'strike' } }); } const q = ctx.player.position.distanceTo(p); if (q < r * .8) ctx.player.damage(120 * (1 - q / r), p.clone()); };
  function strike() {
    ctx.camera.getWorldPosition(o); ctx.camera.getWorldDirection(d); const hit = ctx.physics.raycast(o, d, 160); if (!hit || hit.distance < 9) return false; const t = hit.point, f = new THREE.Vector3(d.x, 0, d.z).normalize(), side = new THREE.Vector3(-f.z, 0, f.x);
    for (let i = 0; i < 7; i++) { const p = t.clone().addScaledVector(f, (i - 2) * 4.2).addScaledVector(side, (i % 2 ? 1 : -1) * 1.6); const g = ctx.physics.raycast(o.set(p.x, t.y + 14, p.z), d.set(0, -1, 0), 30); if (g) p.copy(g.point); queue.push({ at: ctx.time + 2.3 + i * .17, p }); }
    ctx.events.emit('match:strike', { point: t, direction: f }); ctx.audio.play('airstrike_incoming', { position: t }); return true;
  }
  const s = { list, reset() { for (const q of list) q.ready = q.active = false; queue.length = 0; last = 0; m.reconUntil = -1; m.reconAt = 0; },
    call(q) {
      if (!q.ready || !ctx.player.alive) return; if (q.id === 'recon') { m.reconAt = ctx.time; m.reconUntil = ctx.time + 16; ctx.audio.play('recon'); ctx.events.emit('match:recon', {}); ctx.events.emit('match:banner', { key: 'recon', dur: 1.8 }); } else { if (!strike()) return; ctx.events.emit('match:banner', { key: 'strike', dur: 1.8 }); }
      q.ready = false; q.active = true; },
    update() {
      if (m.streak < last) last = 0; if (m.streak !== last) { last = m.streak; for (const q of list) if (m.streak === q.need && !q.ready) { q.ready = true; ctx.audio.play('streak_ready'); ctx.events.emit('match:banner', { key: `${q.id}ready`, press: q.key, dur: 2, tone: 'friend' }); } }
      for (const q of list) if (ctx.input.pressed(q.action)) s.call(q);
      list[0].active = m.reconUntil > ctx.time; list[1].active = queue.length > 0; while (queue.length && queue[0].at <= ctx.time) { const q = queue.shift(); ctx.fx.explosion(q.p, 7); damageAt(q.p, 7); }
    } };
  return s;
}
