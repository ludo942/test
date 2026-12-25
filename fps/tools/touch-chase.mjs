import { createRequire } from 'module'; import { spawn } from 'child_process'; const { chromium } = createRequire(import.meta.url)('playwright');
const [,, out, W, H, port] = process.argv, w = +W, hh = +H; const srv = spawn('python3', ['-m', 'http.server', port, '-d', 'dist', '--bind', '127.0.0.1'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 800));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const c = await b.newContext({ viewport: { width: w, height: hh }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, locale: 'fr-FR' }), p = await c.newPage(); p.setDefaultTimeout(150000); const T0 = Date.now(), log = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(0) + 's', ...a);
// same starting point as the phone in the report: settings saved by the earlier build
await p.addInitScript(() => { if (!localStorage.getItem('blacktide.settings')) localStorage.setItem('blacktide.settings', JSON.stringify({ quality: 'high', crouchToggle: false, language: 'fr' })); });
p.on('console', m => m.type() === 'error' && log('ERR', m.text().slice(0, 200))); p.on('pageerror', e => log('PAGEERR', String(e.stack).slice(0, 400)));
try {
  await p.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'commit' }); await p.waitForFunction(() => window.__game?.frame > 6 && !document.querySelector('.boot')); log('menu', await p.evaluate(() => JSON.stringify({ q: __game.settings.quality, touch: __game.input.useTouch, crouch: __game.settings.crouchToggle })));
  const tap = async (re) => { const r = await p.evaluate((s) => { const e = [...document.querySelectorAll('.menus button')].find((x) => new RegExp(s, 'i').test(x.textContent) && x.offsetParent); if (!e) return null; const q = e.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }, re); if (!r) throw new Error('no button ' + re); await p.touchscreen.tap(...r); await p.waitForTimeout(700); };
  await p.screenshot({ path: `${out}_menu.png` }); log('buttons', await p.evaluate(() => [...document.querySelectorAll('.menus button')].map((b) => b.textContent.trim().slice(0, 40)).join(' | ')));
  await tap('^Jouer'); await p.waitForTimeout(3000); const st = () => p.evaluate(() => { const g = __game, q = g.player; for (let i = 0; i < 45; i++) g.update(1 / 60); return JSON.stringify({ chase: g.chase.active, van: Math.round(g.chase.van?.s ?? -1), cars: g.chase.cars?.list.length, yaw: +q.yaw.toFixed(2), ammo: g.weapons.current.ammo, ads: +q.ads.toFixed(1), hp: Math.round(q.health), phase: g.match.phase, state: g.match.state, menu: g.ui.menus.name }); });
  log('start', await st()); await p.screenshot({ path: `${out}_start.png` });
  const cdp = await c.newCDPSession(p), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) }), at = (id) => p.evaluate((i) => { const q = document.querySelector('.t-' + i).getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2, Math.round(q.width)]; }, id);
  log('visible', await p.evaluate(() => [...document.querySelectorAll('.touch > *')].filter((b) => b.offsetWidth && getComputedStyle(b).display !== 'none').map((b) => b.className).join(' | ')));
  await touch('touchStart', [[w * .6, hh * .4, 1]]); await touch('touchMove', [[w * .6 + 40, hh * .4, 1]]); await touch('touchEnd', []); log('swipe', await st());
  const f = await at('fire'); await touch('touchStart', [[f[0], f[1], 2]]); log('fire', await st(), f[2]); await p.screenshot({ path: `${out}_fire.png` }); await touch('touchEnd', []);
  const d = await at('ads'); await touch('touchStart', [[d[0], d[1], 3]]); await touch('touchEnd', []); log('ads', await st());
  const q = await at('pause'); await touch('touchStart', [[q[0], q[1], 5]]); await touch('touchEnd', []); await p.waitForTimeout(500); await p.screenshot({ path: `${out}_pause.png` }); log('pause', await p.evaluate(() => [...document.querySelectorAll('.menus button')].map((b) => b.textContent.trim().slice(0, 30)).join(' | ')));
  await tap('^Passer'); await p.waitForTimeout(2500); for (let i = 0; i < 4; i++) await st(); log('skip', await st()); await p.screenshot({ path: `${out}_street.png` });
} catch (e) { log('FAIL', String(e).slice(0, 400)); await p.screenshot({ path: `${out}_fail.png` }).catch(() => {}); }
await b.close(); srv.kill();
