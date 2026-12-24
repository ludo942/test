// Regenerates src/render/assets/ambient.bin. Run after any change to static level geometry or base material colours: node src/render/bake/ambient.mjs
import path from 'node:path'; import fs from 'node:fs'; import { open } from '../../../tools/browser.mjs';
const out = path.join(import.meta.dirname, '../assets/ambient.bin'), { page, close } = await open({ w: 320, h: 180, q: 'high' });
const b64 = await page.evaluate(async () => { const { packAmbient } = await import('/src/render/ambient.js'); __game.lighting.rebake(true); const u = new Uint8Array(await packAmbient(__game)); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); });
fs.writeFileSync(out, Buffer.from(b64, 'base64')); console.log(out, fs.statSync(out).size); await close(); process.exit(0);
