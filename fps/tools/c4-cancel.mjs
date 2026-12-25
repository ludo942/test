// The hands must come back to the gun when a charge is interrupted: chase skipped, player killed, chase over, back to the title, in every phase of the throw.
import { open } from './browser.mjs';
const { page, errors, close } = await open({ w: 320, h: 180, q: 'low' }); let bad = 0; const ok = (c, m, x = '') => { console.log(c ? 'PASS' : 'FAIL', m, x); if (!c) bad++; };
const r = await page.evaluate(() => {
  const g = __game, w = g.weapons, out = [], step = (n) => { for (let i = 0; i < n; i++) g.update(1 / 60); }; g.ui.hideMenu(); g.input.enabled = true;
  const ride = () => { g.match.start({ mode: 'mission', checkpoint: 0, primary: 'kestrel', secondary: 'pelican' }); g.player.invulnerable = true; step(60); };
  const WAY = { skip: () => g.chase.skip(), death: () => { g.player.invulnerable = false; g.player.damage(999, g.player.position.clone()); }, end: () => { g.chase.stop(); g.events.emit('chase:done', {}); }, swap: () => w.equip(1) };
  for (const [phase, frames] of [['draw', 8], ['hold', 40], ['throw', 5], ['clacker', 60]]) for (const how in WAY) {
    if (how === 'swap' && phase !== 'clacker') continue; ride(); g.input.set('tactical', true); step(phase === 'draw' ? frames : 40); if (phase !== 'draw' && phase !== 'hold') { g.input.set('tactical', false); step(frames); } const was = g.c4.phase, state = w.state; WAY[how](); step(how === 'death' ? 2 : 1); g.input.set('tactical', false);
    const now = { phase: g.c4.phase, state: w.state, act: w.viewmodel.action }; step(how === 'swap' ? 110 : 45); const am = w.current.ammo, alive = g.player.alive; g.input.set('fire', true); step(12); g.input.set('fire', false); step(2);
    out.push({ how, phase, was, state, now, later: w.state, alive, shots: am - w.current.ammo, live: g.c4.charges.length }); g.player.invulnerable = false;
  } return out; });
for (const t of r) ok(t.was === t.phase && t.now.phase === null && t.now.state !== 'c4' && t.later !== 'c4' && !t.now.act && (!t.alive || t.shots > 0) && !(['skip', 'end'].includes(t.how) && t.live), `${t.how} during ${t.phase}`, JSON.stringify(t));
ok(!errors.length, 'no console errors', errors.length); await close(); process.exit(bad ? 1 : 0);
