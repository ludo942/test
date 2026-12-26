// Plays the real game headlessly through the input layer and asserts the core loop works.
import { open } from './browser.mjs';
const map = process.argv[2] || '';   // node tools/smoke.mjs [paris|port]
const { page, errors, close } = await open({ w: 320, h: 180, q: 'low', query: map ? `map=${map}` : '' }); let bad = 0; const ok = (c, m, x = '') => { console.log(c ? 'PASS' : 'FAIL', m, x); if (!c) bad++; };
const r = await page.evaluate(() => {
  const g = __game, o = {}, S = (n) => g.steps(n); g.ui.hideMenu(); g.input.enabled = true; g.match.start(); S(10); g.player.invulnerable = true;
  o.wave = g.enemies.alive.length; const p0 = g.player.position.clone(); g.input.set('forward', true); S(60); g.input.set('forward', false); o.moved = g.player.position.distanceTo(p0); S(30);
  g.input.set('jump', true); S(12); o.jump = g.player.position.y; g.input.set('jump', false); S(60); o.landed = g.player.position.y;
  const am = g.weapons.current.ammo; g.input.set('fire', true); S(30); g.input.set('fire', false); o.shots = am - g.weapons.current.ammo; S(20); g.input.set('reload', true); S(2); o.reloading = g.weapons.reloading; g.input.set('reload', false); S(240); o.ammo = g.weapons.current.ammo; o.mag = g.weapons.current.def.mag;
  g.enemies.clear(); const e = g.enemies.spawn(g.nav.closest(new g.THREE.Vector3(0, 0, -20)) || new g.THREE.Vector3(0, 0, -20)); const d0 = e.position.distanceTo(g.player.position); S(180); o.approach = [d0, e.position.distanceTo(g.player.position)];
  let killed = 0; g.events.on('enemy:death', () => killed++); e.damage(500, { part: 'head', point: e.position.clone(), direction: new g.THREE.Vector3(0, 0, -1) }); S(30); o.killed = killed;
  g.player.invulnerable = false; g.player.damage(30, new g.THREE.Vector3()); o.hurt = g.player.health; g.player.damage(500, new g.THREE.Vector3()); o.dead = !g.player.alive; S(600); o.respawned = g.player.alive || g.match.state !== 'playing';
  g.fx.explosion(g.player.position.clone(), 5); S(20); g.render(); o.nan = [g.player.position.x, g.player.position.y, g.camera.position.z].some(Number.isNaN); o.nav = g.nav.ok; return o; });
ok(r.nav, 'navmesh built'); ok(r.wave > 0, 'wave spawned', r.wave); ok(r.moved > 1.5, 'player moves', r.moved.toFixed(2)); ok(r.jump > .3 && Math.abs(r.landed) < 3, 'jump and land', `${r.jump.toFixed(2)} -> ${r.landed.toFixed(2)}`); ok(r.shots >= 3, 'automatic fire', r.shots); ok(r.reloading && r.ammo === r.mag, 'reload completes', r.ammo); ok(r.approach[1] !== r.approach[0], 'enemy moves', r.approach.map((x) => x.toFixed(1)).join(' -> ')); ok(r.killed === 1, 'kill registers'); ok(r.hurt < 100 && r.dead, 'player damage and death'); ok(r.respawned, 'respawn or match end'); ok(!r.nan, 'no NaN'); ok(!errors.length, 'no console errors', errors.length);
await close(); process.exit(bad ? 1 : 0);
