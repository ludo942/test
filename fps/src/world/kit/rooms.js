import * as THREE from 'three';
import { makeRng } from '../../core/rng.js';

// Rooms behind lit windows, ray-cast from the pane so they shift as you walk by.
// A lit pane adds an id to u (the sheet repeats): id = 1 + picture (0..7) + 8 * light (0..3), +32 when the light is off. The emissive sheet then holds masks instead of colours:
// red = clear glass, green = cloth or blind lit from behind. Panes without an id show the sheet as it is.
export const roomId = (h, off = false) => 1 + (Math.abs(Math.floor(h * 7919)) % 32) + (off ? 32 : 0);
function pictures(low) { // back walls: bookcase, sideboard, open door, fireplace, office shelf, office board, kitchen, wardrobe
  const k = low ? .5 : 1, c = document.createElement('canvas'), R = makeRng(9); c.width = 1024 * k; c.height = 512 * k; const g = c.getContext('2d'); g.scale(k, k);
  const box = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); }, cell = (i, wall, fn) => { g.save(); g.translate(i % 4 * 256, (i >> 2) * 256); g.beginPath(); g.rect(0, 0, 256, 256); g.clip(); box(0, 0, 256, 256, wall); box(0, 8, 256, 5, 'rgba(255,255,255,.22)'); box(0, 13, 256, 3, 'rgba(0,0,0,.3)'); box(0, 238, 256, 18, 'rgba(255,250,235,.35)'); fn(); g.restore(); };
  const frame = (x, y, w, h, f) => { box(x + 3, y + 4, w, h, 'rgba(0,0,0,.35)'); box(x, y, w, h, '#7a5a28'); box(x + 5, y + 5, w - 10, h - 10, '#e6dcc4'); box(x + 12, y + 12, w - 24, h - 24, f); box(x + 12, y + h * .6, w - 24, h * .4 - 12, 'rgba(30,40,30,.5)'); };
  const books = (x0, x1, y, h) => { for (let x = x0; x < x1;) { const w = R.range(4, 10), t = h * R.range(.68, .95); if (R() < .93) { box(x, y - t, w - 1, t, R.pick(['#6a2420', '#27415a', '#34553a', '#b89a5c', '#8a6238', '#d8ccb0', '#3c2a44', '#1f2428'])); box(x, y - t * .8, w - 1, 2, 'rgba(240,210,140,.5)'); } x += w; } };
  cell(0, '#a08a68', () => { box(24, 34, 208, 206, '#3e2817'); for (let r = 0; r < 5; r++) { box(30, 40 + r * 40, 196, 35, '#1f130a'); books(32, 222, 75 + r * 40, 33); } box(126, 34, 5, 206, '#4e3420'); });
  cell(1, '#8f9a8a', () => { frame(74, 58, 108, 78, '#7f9ab0'); box(40, 176, 176, 58, '#4a2f1a'); for (const x of [44, 104, 163]) { box(x, 182, 54, 46, '#5f3f25'); box(x + 24, 202, 6, 4, '#d8b060'); } box(60, 150, 16, 26, '#c8c0ac'); box(180, 140, 22, 36, '#2f5a3a'); });
  cell(2, '#b09c7c', () => { box(84, 52, 100, 190, '#e8dcc0'); box(94, 62, 80, 180, '#f8dca0'); box(94, 62, 80, 180, 'rgba(120,80,40,.35)'); box(150, 120, 24, 120, '#5a3c22'); frame(22, 88, 46, 60, '#a86a4a'); frame(204, 84, 40, 56, '#5a7a6a'); });
  cell(3, '#7f6248', () => { box(66, 150, 124, 90, '#d8d0c0'); box(88, 172, 80, 68, '#0c0806'); box(58, 142, 140, 12, '#eee6d6'); box(80, 40, 96, 96, '#8a6a30'); box(86, 46, 84, 84, '#cfd6d2'); g.fillStyle = 'rgba(255,230,170,.8)'; g.beginPath(); g.arc(150, 70, 13, 0, 7); g.fill(); for (const x of [66, 184]) box(x, 112, 8, 30, '#c09040'); });
  cell(4, '#b8bcb8', () => { box(0, 84, 256, 154, '#8d9290'); for (let r = 0; r < 4; r++) { box(8, 90 + r * 37, 240, 32, '#3c4042'); for (let x = 10; x < 240; x += 13) box(x, 94 + r * 37, 11, 28, R.pick(['#d8d4c8', '#2a4a6a', '#a83a2c', '#454a4c', '#c8b070', '#e4e2da'])); } });
  cell(5, '#c4c6c0', () => { box(36, 52, 150, 92, '#6a6e70'); box(40, 56, 142, 84, '#eef0ec'); for (let i = 0; i < 9; i++) box(52, 66 + i * 8, R.range(30, 110), 2, i % 3 ? '#3a5a8a' : '#b04030'); box(200, 70, 40, 168, '#8a8e8c'); box(228, 150, 4, 14, '#222'); });
  cell(6, '#c0b294', () => { box(0, 40, 256, 62, '#a8b4a8'); box(0, 150, 256, 90, '#94a296'); for (let x = 0; x < 256; x += 51) { box(x, 40, 2, 62, '#5a645c'); box(x, 154, 2, 84, '#5a645c'); } box(0, 146, 256, 8, '#4a3624'); for (let y = 104; y < 146; y += 14) for (let x = 0; x < 256; x += 14) box(x, y, 12, 12, '#e4e0d2'); box(150, 108, 34, 38, '#b04a2c'); });
  cell(7, '#94808a', () => { box(30, 46, 116, 194, '#6a4628'); for (const x of [36, 91]) { box(x, 54, 50, 180, '#7f5633'); box(x + 6, 62, 38, 78, '#8f6640'); box(x + 6, 150, 38, 76, '#8f6640'); } box(84, 140, 3, 14, '#e0c070'); frame(170, 74, 60, 74, '#c89a7a'); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
export function injectRooms(m, low) {
  const tRooms = { value: pictures(low) };
  m.onBeforeCompile = (s) => {
    s.uniforms.tRooms = tRooms;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRoom; varying vec3 vRay;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec3 n = normalize(mat3(modelMatrix) * normal), t = normalize(cross(vec3(0., 1., 0.), n)), v = (modelMatrix * vec4(transformed, 1.)).xyz - cameraPosition; vRay = vec3(dot(v, t), v.y, -dot(v, n)); vRoom = uv; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vRoom; varying vec3 vRay; uniform sampler2D tRooms;
vec3 roomLight(vec2 mask) {
  float id = floor(vRoom.x + 1e-4) - 1., off = step(32., id), k = mod(id, 32.), pic = mod(k, 8.), hue = floor(k / 8.); vec2 uv = vec2(fract(vRoom.x), vRoom.y); bool office = uv.y < .25, foyer = office && uv.x > .25 && uv.x < .5;
  vec3 warm = office ? (foyer ? vec3(1., .72, .42) : hue < 2. ? vec3(1., .93, .80) : vec3(.86, .95, 1.)) : hue < 1. ? vec3(1., .66, .34) : hue < 2. ? vec3(1., .78, .50) : hue < 3. ? vec3(1., .86, .68) : vec3(1., .56, .25);
  vec3 o, lo, hi, d = normalize(vRay); d.z = max(d.z, .02); d.xy += step(abs(d.xy), vec2(1e-4)) * 2e-4;
  if (office) { vec2 c = vec2(fract(uv.x * 4.), uv.y * 4.); float H = foyer ? 5.2 : 2.7; o = vec3((c.x - .5) * 3.1, c.y * H, 0.); lo = vec3(-1.6 - 3.1 * mod(pic, 3.), 0., 0.); hi = vec3(1.6 + 3.1 * mod(hue + pic, 3.), H, foyer ? 6.5 : 4.2); }
  else { vec2 c = vec2(fract(uv.x * 8.), uv.y * 4. - 3.); o = vec3((c.x - .5) * 1.12, c.y * 2.35, 0.); lo = vec3(-1.35, -.1, 0.); hi = vec3(1.35, 2.7, 2.6 + hue * .4); }
  vec3 tt = max((lo - o) / d, (hi - o) / d); float t = min(min(tt.x, tt.y), tt.z); vec3 p = o + d * t, c, glow = vec3(0.);
  vec3 paint = pic < 2. ? vec3(.42, .36, .26) : pic < 4. ? vec3(.34, .24, .17) : pic < 6. ? vec3(.36, .38, .37) : vec3(.40, .33, .26);
  float l;
  if (foyer) {
    if (t == tt.z) c = mix(vec3(.30, .17, .08), vec3(.52, .33, .17), step(.22, fract(p.x * 3.2))) * (.75 + .25 * step(.03, fract(p.y * .42))) * mix(.25, 1., step(.5, abs(fract(p.x / 3.1) - .5) * 2.)); else if (t == tt.y) c = d.y > 0. ? vec3(.5, .42, .32) : vec3(.20, .15, .11); else c = vec3(.42, .33, .24);
    vec2 q = abs(fract(vec2(p.x, p.z) / vec2(1.3, 1.6)) - .5) * vec2(1.3, 1.6); if (t == tt.y && d.y > 0.) glow = vec3(1., .82, .55) * smoothstep(.13, .08, length(q)) * 2.2; l = .55 + .5 * exp(-dot(q, q) * 3.) * (.4 + .6 * p.y / 5.2);
    float dk = (3.4 - o.z) / d.z; vec3 e = o + d * dk; if (dk < t && e.y < 1.15 && abs(fract(e.x / 6.2) - .5) < .3) { c = e.y > 1.05 ? vec3(.6, .5, .38) : vec3(.16, .09, .05); l = .8; glow = vec3(0.); }
  } else if (office) {
    if (t == tt.z) c = textureLod(tRooms, vec2((mod(floor(p.x / 3.1 + .5), 2.) + clamp(fract(p.x / 3.1 + .5), .01, .99)) * .25, .01 + .48 * p.y / 2.7), clamp(log2(length(vRay) * .3), 0., 4.)).rgb; else if (t == tt.y) c = d.y > 0. ? vec3(.62) * (.8 + .2 * step(.03, fract(p.x / .6)) * step(.03, fract(p.z / .6))) : vec3(.13, .14, .15); else c = paint;
    vec2 q = abs(fract(vec2(p.x, p.z) / vec2(1.55, 1.8)) - .5) * vec2(1.55, 1.8); if (t == tt.y && d.y > 0.) glow = vec3(1.7) * step(q.x, .09) * step(q.y, .62); l = .75;
    float dk = 1.3 / d.z; vec3 e = o + d * dk; if (dk < t && e.y < .74 + .5 * step(abs(fract(e.x / 1.6) - .5), .16) * step(.82, e.y + .1)) { c = e.y > .74 ? vec3(.02, .025, .03) : vec3(.24, .18, .12); l = .6; glow = vec3(0.); }
  } else {
    if (t == tt.z) c = textureLod(tRooms, vec2((mod(pic, 4.) + .01 + .98 * (p.x + 1.35) / 2.7) * .25, (1. - floor(pic / 4.)) * .5 + .005 + .49 * (p.y + .1) / 2.8), clamp(log2(length(vRay) * .25), 0., 4.)).rgb; else if (t == tt.y) c = d.y > 0. ? vec3(.62, .58, .5) * (.8 + .2 * smoothstep(.0, .12, min(min(p.x - lo.x, hi.x - p.x), hi.z - p.z))) : vec3(.2, .12, .07); else c = paint * (p.y < .9 ? .7 : 1.) * (.85 + .15 * step(.03, fract(p.z * 1.1)));
    vec3 L = vec3(.12 * (pic - 3.5), 2.0 - .16 * hue, 1.35), e = p - L, w = L - o; l = .22 + .75 / (.55 + dot(e, e)); float b = dot(w, d), r = length(w - d * b); if (b < t) glow = vec3(1., .84, .56) * (smoothstep(.17, .13, r) * 1.7 + .02 / (r * r + .03));
  }
  vec3 a = min(p - lo, hi - p); l *= .6 + .4 * min(1., min(max(a.x, 0.), max(a.y, 0.)) * 4. + .1);
  float cloth = (.42 + .3 * smoothstep(.0, 1., uv.y * 4. - floor(uv.y * 4.))) * (office ? .8 : 1.);
  return warm * ((c * l + glow) * mask.r + vec3(.95, .84, .68) * cloth * mask.g) * mix(foyer ? .6 : office ? .52 : 1.05, .016, off);
}`).replace('#include <emissivemap_fragment>', '{ vec4 em = texture2D(emissiveMap, vEmissiveMapUv); totalEmissiveRadiance *= vRoom.x >= 1. ? roomLight(em.rg) : em.rgb; }');
  };
  return m;
}
