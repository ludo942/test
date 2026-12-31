// Shared by shot.mjs / smoke.mjs: builds nothing, serves the source tree through vite, opens headless Chromium. One browser at a time machine-wide (lock).
import { createServer } from 'vite'; import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url); let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'))); }
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LOCKS = [0, 1].map((i) => `/tmp/blacktide-gpu-${i}.lock`);
async function lock() { for (;;) { for (const f of LOCKS) { try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); const rm = () => { try { if (fs.readFileSync(f, 'utf8') === String(process.pid)) fs.unlinkSync(f); } catch {} }; process.on('exit', rm); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { rm(); process.exit(1); }); return; } catch { try { process.kill(Number(fs.readFileSync(f, 'utf8')), 0); } catch (e) { if (e.code === 'ESRCH') try { fs.unlinkSync(f); } catch {} } } } await new Promise((r) => setTimeout(r, 500)); } }
export async function open({ w = 1280, h = 720, q = 'high', query = '' } = {}) {
  await lock();
  const server = await createServer({ root, logLevel: 'error', cacheDir: `/tmp/blacktide-vite-${process.pid}`, server: { port: 0, host: '127.0.0.1', hmr: false, watch: null } }); await server.listen(); const port = server.httpServer.address().port;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: w, height: h } }); page.setDefaultTimeout(600000); const errors = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|favicon/.test(m.text())) { errors.push(m.text()); console.log(`[${m.type()}]`, m.text().slice(0, 600)); } }); page.on('pageerror', (e) => { errors.push(String(e)); console.log('[pageerror]', e.stack || e); });
  const t = Date.now(); await page.goto(`http://127.0.0.1:${port}/?headless&q=${q}&${query}`); await page.waitForFunction(() => window.__error || window.__game?.ready); const err = await page.evaluate(() => window.__error); if (err) throw new Error(err); console.log(`loaded in ${((Date.now() - t) / 1000).toFixed(1)}s`);
  return { page, errors, close: async () => { await browser.close(); await server.close(); fs.rmSync(`/tmp/blacktide-vite-${process.pid}`, { recursive: true, force: true }); } };
}
