// A radio line belongs to the ride: it must not outlive it, except the call for the exit. node tools/radio-line.mjs
import { open } from './browser.mjs'; const { page, close, errors } = await open({ w: 800, h: 730, q: 'low', query: 'touch&lang=fr' });
const out = await page.evaluate(() => {
  const g = __game, step = (n) => { for (let i = 0; i < n; i++) { g.update(1 / 60); g.ui.update(1 / 60); } }, on = () => { const s = g.ui.hud.E.say; return !s.classList.contains('off') && +getComputedStyle(s).opacity > .02 ? s.textContent : ''; }, r = [];
  const ride = () => { g.ui.hideMenu(); g.match.start({ mode: 'mission', checkpoint: 0, primary: 'kestrel', secondary: 'marten' }); g.player.invulnerable = true; step(60); }, say = (key) => { g.events.emit('chase:say', { who: 'Sarcelle', key }); step(10); };
  const leave = { skip: () => g.chase.skip(), stop: () => g.chase.stop(), jump: () => g.match.jump('arcades'), holdout: () => g.match.start({ mode: 'holdout' }), quit: () => g.match.quit(), shot: () => g.shot('cafe', { hud: true }) };
  for (const n in leave) { ride(); say('nice1'); const a = on(); g.events.emit('match:score', { points: 150, reason: 'wreck' }); leave[n](); step(3); const pts = [...g.ui.hud.E.pts.children].some((e) => !e.classList.contains('off') && /150/.test(e.textContent)); step(30); const b = on(); r.push([n, !!a && !b && !pts, a, b]); }
  ride(); say('hold'); g.chase.skip(); step(10); const a = on(); step(200); r.push(['the call for the exit finishes, then goes', !!a && !on(), a, on()]); return r; });
let bad = 0; for (const [n, ok, a, b] of out) { if (!ok) bad++; console.log(ok ? 'PASS' : 'FAIL', n, '| in the van:', a, '| after:', b || '-'); }
await close(); process.exit(bad || errors.length ? 1 : 0);
