// node tools/shot.mjs <name|x,y,z,yaw,pitch> [more...] [--out dir] [--w 1280 --h 720] [--q high] [--nohud] [--novm] [--settle n] [--eval "js"]
import path from 'node:path'; import fs from 'node:fs'; import { open, root } from './browser.mjs';
const a = process.argv.slice(2), names = [], o = {}; for (let i = 0; i < a.length; i++) { if (a[i].startsWith('--')) { const k = a[i].slice(2); o[k] = ['nohud', 'novm'].includes(k) ? true : a[++i]; } else names.push(a[i]); }
const out = path.resolve(o.out || path.join(root, '.shots')); fs.mkdirSync(out, { recursive: true });
const { page, close } = await open({ w: +(o.w || 1280), h: +(o.h || 720), q: o.q || 'high', query: o.query || '' });
for (const n of names.length ? names : ['spawn']) {
  const t = Date.now(); const info = await page.evaluate(([n, s, js]) => { __game.shot(n, s); if (js) { (0, eval)(js); __game.render(); } const i = __game.renderer.info; return { calls: i.render.calls, tris: i.render.triangles, tex: i.memory.textures, prog: i.programs?.length }; }, [n, { hud: !o.nohud, viewmodel: !o.novm, settle: o.settle ? +o.settle : undefined }, o.eval]);
  // drawing buffer is not preserved between tasks: render and grab within one frame
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => { __game.render(); r(); })));
  const f = path.join(out, `${n.replace(/[^\w.-]+/g, '_')}.png`); await page.screenshot({ path: f }); console.log(f, `${((Date.now() - t) / 1000).toFixed(1)}s`, JSON.stringify(info));
}
await close(); process.exit(0);
