// Regenerates src/render/assets/clouds.webp (three stacked grey bands: transmittance, sun scattering, sky scattering, square-root encoded; x azimuth, y = 1 - (elevation / 90deg)^0.6).
// node src/render/bake/clouds.mjs [width] [height] [out.png|webp]
import path from 'node:path'; import fs from 'node:fs'; import { open } from '../../../tools/browser.mjs';
const [w = 4096, h = 1024, out = path.join(import.meta.dirname, '../assets/clouds.webp')] = process.argv.slice(2);
const { page, close } = await open({ w: 320, h: 180, q: 'low' });
const url = await page.evaluate(async ([W, H, ext]) => {
  const { bakeClouds } = await import('/src/render/bake/clouds.js'); const px = await bakeClouds(__game.renderer, W, H);
  const c = document.createElement('canvas'); c.width = W; c.height = H * 3; const im = new ImageData(W, H * 3); for (let k = 0; k < 3; k++) for (let i = 0; i < W * H; i++) { const o = (k * W * H + i) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = px[i * 4 + k]; im.data[o + 3] = 255; } c.getContext('2d').putImageData(im, 0, 0); return c.toDataURL(ext === '.png' ? 'image/png' : 'image/webp', .9);
}, [+w, +h, path.extname(out)]);
fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); console.log(out, fs.statSync(out).size); await close(); process.exit(0);
