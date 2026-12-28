// Measures every touch button against every other one and against the text the player must read, on the built game. node tools/touch-layout.mjs OUT PORT
// Everything that can show at once is shown at once: live charge, low ammo, low health, subtitle, points, use prompt, both streaks.
import { createRequire } from 'module'; import { spawn } from 'child_process'; const { chromium } = createRequire(import.meta.url)('playwright');
const [,, out = '/tmp/layout', port = '8123'] = process.argv, SIZES = [[800, 730], [860, 400], [390, 800]];
const srv = spawn('python3', ['-m', 'http.server', port, '-d', 'dist', '--bind', '127.0.0.1'], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 800));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let bad = 0;
const c = await b.newContext({ viewport: { width: 800, height: 730 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, locale: 'fr-FR' }), p = await c.newPage(); p.setDefaultTimeout(300000);
p.on('pageerror', (e) => { bad++; console.log('PAGEERR', String(e.stack).slice(0, 400)); }); p.on('console', (m) => { if (m.type() === 'error') { bad++; console.log('ERR', m.text().slice(0, 200)); } });
const measure = (ride) => p.evaluate((ride) => {
  const g = __game, U = document.getElementById('ui'), w = g.weapons, was = { hp: g.player.health, ammo: w.current.ammo }, V = g.THREE.Vector3, Q = g.THREE.Quaternion, far = g.camera.position.clone().add(new V(0, 0, 118)), live = { distance: 118, lit: 9, alive: true, vehicle: null, age: 9, next: 99, position: far.clone(), from: far, quaternion: new Q(), rel: new Q(), anchor: { alive: true, position: far, quaternion: new Q() }, led: { scale: new V() }, object: {} }; g.player.invulnerable = true;
  w.setLoadout(['kestrel', 'marten', 'pelican']); w.current.ammo = 3; g.player.health = 18; g.c4.charges.push(live); const q = g.match.streaks || [], ready = q.map((s) => s.ready); if (!ride) for (const s of q) s.ready = true;
  g.ui.hud.E.say.classList.toggle('off', !ride); if (ride) g.events.emit('chase:say', { who: 'Mercier', key: 'limp' }); else g.ui.hud.setPrompt({ id: 'hud.restock', key: 'F', k: .4 }); g.events.emit('match:score', { points: 250, reason: 'wreck' });
  for (let i = 0; i < 50; i++) { g.time += 1 / 60; g.ui.update(1 / 60); } document.getAnimations().forEach((a) => a.finish?.());
  const box = (e) => { const r = document.createRange(); r.selectNodeContents(e); const a = e.getBoundingClientRect(), x = e.tagName === 'BUTTON' || !e.childNodes.length || e.matches('.t-stick,.gauges') ? a : r.getBoundingClientRect(); return [x.left, a.top, x.right, a.bottom].map((v) => +v.toFixed(1)); };
  const shown = (e) => { for (let n = e; n && n !== U; n = n.parentElement) { const s = getComputedStyle(n); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < .02) return false; } return e.getBoundingClientRect().width > 0; };
  const list = [...U.querySelectorAll('.t-b')].filter(shown).map((e) => ({ n: e.className.match(/t-(?!b)\w+/)[0], k: 'button', r: box(e) }));
  for (const [n, s] of [['stick', '.t-stick'], ['health', '.v-hp b'], ['take cover', '.v-hp span'], ['health bar', '.gauges'], ['low ammo', '.hint'], ['subtitle', '.say'], ['ammo', '.g-ammo'], ['rounds', '.rounds'], ['weapon', '.g-top'], ['points', '.pts > div:not(.off)'], ['prompt', '.prompt'], ['objective', '.m-title'], ['objective value', '.m-row']]) { const e = U.querySelector(s); if (e && shown(e)) list.push({ n, k: 'text', r: box(e), t: e.textContent.slice(0, 60) }); }
  const W = innerWidth, H = innerHeight, bad = []; let gap = 1e9, pair = ''; for (const a of list) if (a.r[0] < -.5 || a.r[1] < -.5 || a.r[2] > W + .5 || a.r[3] > H + .5) bad.push(`${a.n} leaves the screen ${a.r}`);
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i].r, b = list[j].r, d = Math.max(b[0] - a[2], a[0] - b[2], b[1] - a[3], a[1] - b[3]); if (d < (list[i].k === 'text' && list[j].k === 'text' ? -1.5 : 0)) bad.push(`${list[i].n} / ${list[j].n} by ${(-d).toFixed(1)} px`); else if ((list[i].k === 'button' || list[j].k === 'button') && d < gap) { gap = d; pair = `${list[i].n} / ${list[j].n}`; } }
  const small = list.filter((e) => e.k === 'button').reduce((m, e) => Math.min(m, e.r[2] - e.r[0]), 1e9);
  const tiny = [], tw = document.createTreeWalker(U, 4); let least = 99; while (tw.nextNode()) { const n = tw.currentNode, e = n.parentElement; if (!n.data.trim() || !shown(e)) continue; const f = parseFloat(getComputedStyle(e).fontSize); least = Math.min(least, f); if (f < 10.95) tiny.push(`${n.data.trim().slice(0, 24)} ${f.toFixed(1)} (${e.className || e.tagName} in ${e.parentElement.className})`); }
  window.__undo = () => { const i = g.c4.charges.indexOf(live); if (i >= 0) g.c4.charges.splice(i, 1); q.forEach((s, k) => { s.ready = ready[k]; }); g.ui.hud.setPrompt(null); g.player.health = was.hp; }; return { list, bad, gap: +gap.toFixed(1), pair, small: +small.toFixed(1), tiny, least: +least.toFixed(1) };
}, ride);
try {
  await p.goto(`http://127.0.0.1:${port}/?q=low&touch`, { waitUntil: 'commit' }); await p.waitForFunction(() => window.__game?.frame > 6 && !document.querySelector('.boot'));
  for (const ride of [true, false]) {
    await p.evaluate((ride) => { const g = __game; g.ui.hideMenu(); g.input.enabled = true; g.match.start(ride ? { mode: 'mission', checkpoint: 0, primary: 'kestrel', secondary: 'pelican' } : { mode: 'holdout' }); g.player.invulnerable = true; g.timeScale = 0; }, ride); await p.waitForTimeout(1500);
    for (const [w, h] of SIZES) {
      await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(600); const r = await measure(ride); await p.screenshot({ path: `${out}_${ride ? 'ride' : 'foot'}_${w}x${h}.png` }); await p.evaluate(() => window.__undo());
      if (r.small < 44) r.bad.push(`touch area of ${r.small} px`); for (const m of r.tiny) r.bad.push(`text under 11 px: ${m}`); const need = ride ? ['subtitle', 'low ammo', 'take cover', 't-tactical', 't-detonate', 't-swap', 't-launcher'] : ['low ammo', 'take cover', 't-tactical', 't-detonate', 't-swap', 't-launcher']; for (const n of need) if (!r.list.some((e) => e.n === n)) r.bad.push(`${n} not shown`);
      console.log(r.bad.length ? 'FAIL' : 'PASS', `${ride ? 'van' : 'street'} ${w}x${h}`, `${r.list.length} boxes, smallest gap to a button ${r.gap} px (${r.pair}), smallest button ${r.small} px, smallest text ${r.least} px`); for (const m of r.bad) console.log('   ', m); bad += r.bad.length; if (process.argv.includes('-v')) for (const e of r.list) console.log('   ', e.n.padEnd(16), e.r.join(' '), e.t || '');
    }
  }
} catch (e) { bad++; console.log('FAIL', String(e).slice(0, 400)); await p.screenshot({ path: `${out}_fail.png` }).catch(() => {}); }
await b.close(); srv.kill(); process.exit(bad ? 1 : 0);
