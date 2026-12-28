// Film strip of a soldier walking and running past the camera, seen from the side. node tools/stride.mjs OUT [carry]   Prints foot slip while planted (m/s) and how much the pelvis rises and falls (cm).
import { open } from './browser.mjs'; import fs from 'node:fs';
const [,, out = '/tmp/stride', carry = '1'] = process.argv; fs.mkdirSync(out, { recursive: true }); const { page, close, errors } = await open({ w: 420, h: 480, q: 'medium' });
await page.evaluate(async () => { const g = __game; g.shot('foe_run', 1); g.enemies.clear(); });
for (const [name, v] of [['walk', 1.7], ['jog', 3.2], ['run', 4.6]]) {
  const r = await page.evaluate(([v, carry]) => {
    const g = __game, T = g.THREE; g.enemies.clear(); document.getElementById('ui').style.display = 'none'; const o = g.player.position.clone(); o.z -= 6; o.x -= 2.6 * v + .5; const e = g.enemies.spawn(o, { frozen: true, kind: 'rifle', yaw: -Math.PI / 2, pose: { carry, velocity: new T.Vector3(v, 0, 0) } });
    window.go = (dt) => { e.skip = 99; g.update(dt); }; window.E = e; let slip = 0, n = 0; const last = [null, null]; let low = 1e9, high = -1e9;
    for (let i = 0; i < 130; i++) { go(1 / 60); if (i < 60) continue; e.rig.feet.forEach((f, s) => { if (f.down && last[s]) { slip = Math.max(slip, Math.hypot(f.cur.x - last[s].x, f.cur.z - last[s].z) * 60); n++; } last[s] = f.down ? f.cur.clone() : null; }); low = Math.min(low, e.rig.P[0].y); high = Math.max(high, e.rig.P[0].y); }
    return { slip: +slip.toFixed(2), bob: +((high - low) * 100).toFixed(1), planted: n };
  }, [v, +carry]); if (r.slip > .1 || r.bob > 9) errors.push(name); console.log(name, JSON.stringify(r));
  for (let k = 0; k < 6; k++) { await page.evaluate((k) => { const g = __game; for (let i = 0; i < 6; i++) go(1 / 60); const c = g.camera; c.position.set(E.position.x + .3, E.position.y + 1.05, E.position.z + 3.3); c.fov = 42; c.updateProjectionMatrix(); c.lookAt(E.position.x, E.position.y + .95, E.position.z); c.updateMatrixWorld(true); if (g.weapons.viewmodel?.root) g.weapons.viewmodel.root.visible = false; __game.render(); }, k); await page.screenshot({ path: `${out}/${name}_${k}.png` }); }
}
console.log(errors.length ? `FAIL ${errors}` : 'PASS feet hold, body level, no console errors'); await close();
