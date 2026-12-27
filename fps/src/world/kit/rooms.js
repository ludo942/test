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
  float l, cl = 0., sh = 1., gain = 1.; vec3 tint = vec3(.95, .84, .68);
  if (foyer) { // a hall two storeys high: columns, a gallery with its lit edge across the back, desk and lift doors under it
    float zg = 3.6, tg = (zg - o.z) / d.z, yg = o.y + d.y * tg, top = step(3.2, yg), tb = (8.5 - o.z) / d.z; vec2 g; lo.y = top * 3.2; hi.y = mix(2.86, 5.2, top); vec3 wood = vec3(.21, .125, .07);
    if (yg > 2.86 && yg < 3.2) { t = tg; p = o + d * t; c = vec3(.42, .39, .34); glow = vec3(1., .86, .62) * smoothstep(.03, .015, abs(p.y - 2.91)) * 1.6; l = .55; }
    else {
      float yy = o.y + d.y * tb, ty = d.y > 0. ? (hi.y - o.y) / d.y : (lo.y - o.y) / d.y, tf = tb; bool flat_ = ty > 0. && ty < tb; if (flat_) tf = ty; p = o + d * tf; bool front = p.z < zg; if (front && flat_ && d.y > 0.) { tf = (5.2 - o.y) / d.y; p = o + d * tf; } if (front && flat_ && d.y < 0.) { tf = -o.y / d.y; p = o + d * tf; } t = tf; float bx = fract(p.x / 3.1) * 3.1 - 1.55;
      if (flat_) { g = abs(fract(vec2(p.x / 1.55, p.z / 1.7)) - .5) * vec2(1.55, 1.7); if (d.y > 0.) { c = vec3(.34, .30, .24); glow = vec3(1., .84, .58) * smoothstep(.11, .07, length(g)) * 1.9; } else { c = vec3(.17, .15, .13) * (.8 + .2 * step(.02, abs(fract(p.x / .775) - .5)) ); glow = vec3(1., .82, .55) * exp(-dot(g, g) * 14.) * .10; } l = .4 + .6 * exp(-dot(g, g) * 2.5); }
      else if (top > .5) { c = mix(wood * .8, vec3(.5, .44, .34), step(abs(bx), .8) * step(3.5, p.y) * step(p.y, 4.7)); c *= .8 + .2 * step(.05, fract(p.x * 2.6)); l = .7; }
      else { c = wood * (.7 + .3 * step(.12, fract(p.x * 4.))); float lift = step(abs(bx), .62) * step(p.y, 2.15); c = mix(c, vec3(.42, .43, .43) * (.75 + .25 * step(.015, abs(bx))), lift); glow = vec3(.9, .95, 1.) * step(abs(bx), .16) * step(abs(p.y - 2.32), .05) * .9; l = .45 + .5 * exp(-bx * bx * 2.) * p.y / 2.86; }
    }
    if (yg > 3.2 && yg < 4.15) { float px = o.x + d.x * tg; float bar = max(step(4.08, yg), step(.94, fract(px * 4.))); c = mix(c, vec3(.03), bar * .85); glow *= 1. - bar; }
    float tk = 5.1 / d.z; vec3 e = o + d * tk; float ex = abs(fract(e.x / 3.1) - .5) * 3.1; if (tk < t && e.y < 1.1 && ex > .75) { c = e.y > 1.02 ? vec3(.5, .46, .4) : vec3(.10, .06, .04); l = .8; glow = vec3(1., .8, .5) * smoothstep(.05, .0, abs(e.y - .12)) * .5; t = tk; p = e; }
    tk = 1.9 / d.z; e = o + d * tk; ex = fract(e.x / 3.1) * 3.1 - .35; if (tk < t && abs(ex) < .2) { c = vec3(.46, .42, .35) * (1. - .65 * abs(ex + .05) / .2); l = .35 + .45 * smoothstep(0., 5., e.y); glow = vec3(0.); }
    e = o + d * (.7 / d.z); vec2 pl = vec2(fract(e.x / 3.1) * 3.1 - 2.3, e.y - 1.15); float leaf = length(pl * vec2(1., .8)) - .24 - .2 * abs(sin(atan(pl.y, pl.x) * 5.5 + pic * 1.7 + pl.y * 2.)); if ((leaf < 0. && mod(k, 3.) < 1.) || (abs(pl.x) < .2 && e.y < .5 && mod(k, 3.) < 1.)) { c = vec3(.012, .017, .010) * (1. + leaf * 2.); l = .6; glow = vec3(0.); }
    gain = .75 + .25 * mod(k, 4.) / 3.; lo = vec3(-1e3); hi = vec3(1e3);
  } else if (office) {
    if (t == tt.z) c = textureLod(tRooms, vec2((mod(floor(p.x / 3.1 + .5), 2.) + clamp(fract(p.x / 3.1 + .5), .01, .99)) * .25, .01 + .48 * p.y / 2.7), clamp(log2(length(vRay) * .3), 0., 4.)).rgb; else if (t == tt.y) c = d.y > 0. ? vec3(.62) * (.8 + .2 * step(.03, fract(p.x / .6)) * step(.03, fract(p.z / .6))) : vec3(.13, .14, .15); else c = paint;
    vec2 q = abs(fract(vec2(p.x, p.z) / vec2(1.55, 1.8)) - .5) * vec2(1.55, 1.8); if (t == tt.y && d.y > 0.) glow = vec3(1.7) * step(q.x, .09) * step(q.y, .62); l = .75;
    float dk = 1.3 / d.z; vec3 e = o + d * dk; if (dk < t && e.y < .74 + .5 * step(abs(fract(e.x / 1.6) - .5), .16) * step(.82, e.y + .1)) { c = e.y > .74 ? vec3(.02, .025, .03) : vec3(.24, .18, .12); l = .6; glow = vec3(0.); }
  } else {
    if (t == tt.z) c = textureLod(tRooms, vec2((mod(pic, 4.) + .01 + .98 * (p.x + 1.35) / 2.7) * .25, (1. - floor(pic / 4.)) * .5 + .005 + .49 * (p.y + .1) / 2.8), clamp(log2(length(vRay) * .25), 0., 4.)).rgb; else if (t == tt.y) c = d.y > 0. ? vec3(.62, .58, .5) * (.8 + .2 * smoothstep(.0, .12, min(min(p.x - lo.x, hi.x - p.x), hi.z - p.z))) : vec3(.2, .12, .07); else c = paint * (p.y < .9 ? .7 : 1.) * (.85 + .15 * step(.03, fract(p.z * 1.1)));
    vec3 L = vec3(.12 * (pic - 3.5), 2.0 - .16 * hue, 1.35), e = p - L, w = L - o; l = .22 + .75 / (.55 + dot(e, e)); float b = dot(w, d), r = length(w - d * b); if (b < t) glow = vec3(1., .84, .56) * (smoothstep(.17, .13, r) * 1.7 + .02 / (r * r + .03));
  }
  if (!office) { // how each flat dresses its window: blind, lace, drawn curtains, plant, furniture, lamp by the glass, light left on next door, television
    vec2 w = vec2(fract(uv.x * 8.), uv.y * 4. - 3.); float s = mod(k * 5. + floor(k / 8.) * 3., 8.), fw = fwidth(w.y) + .004;
    if (s < 1.) { float y = .34 + .06 * pic; cl = smoothstep(y - fw, y + fw, w.y) * (.8 + .2 * step(.18, fract(w.y * 26.))); sh = 1. - .7 * smoothstep(fw * 2., 0., abs(w.y - y)); tint = vec3(.8, .62, .4); }
    else if (s < 2.) { cl = smoothstep(.52 + fw, .52 - fw, w.y) * .82; tint = vec3(.8, .78, .7) * (.75 + .25 * sin(w.x * 60.)); }
    else if (s < 3.) { float x = abs(w.x - .42 - .02 * pic); cl = smoothstep(.05, .08, x) * .97; tint = (mod(pic, 2.) < 1. ? vec3(.62, .13, .08) : vec3(.42, .36, .16)) * (.55 + .45 * abs(sin(w.x * 34. + sin(w.y * 3.)))); gain = .8; }
    else if (s < 4.) { vec2 q = w - vec2(.66, .30); float r = length(q * vec2(1., 1.5)), a = atan(q.y, q.x); sh = 1. - .95 * max(step(r, .17 + .06 * sin(a * 7.) + .04 * sin(a * 3. + 1.)), step(abs(q.x), .07) * step(w.y, .2)); }
    else if (s < 5.) { sh = 1. - .93 * max(step(w.y, .2 + .16 * step(w.x, .45)), max(step(abs(w.x - .72), .05) * step(w.y, .42), step(abs(length(w - vec2(.72, .5)) - .0), .09))); gain = .85; }
    else if (s < 6.) { vec2 q = w - vec2(.3, .52); float sd = step(abs(q.x), .1 - q.y * .45) * step(abs(q.y), .08); glow = mix(glow, vec3(2.1, 1.5, .8), sd); sh = 1. - .9 * max(step(abs(q.x), .008) * step(q.y, -.08), step(w.y, .13)); sh = max(sh, sd); glow += vec3(.5, .3, .12) * exp(-dot(q, q) * 16.); gain = .7; }
    else if (s < 7.) { float dr = step(abs(w.x - .6), .13) * step(w.y, .74); c = mix(c * .16, vec3(1.1, .85, .5), dr * .8); glow *= .0; gain = .6; }
    else { warm = vec3(.35, .55, 1.); c *= .45; glow = vec3(.7, .9, 1.) * step(abs(w.x - .55), .2) * step(abs(w.y - .3), .1) * 1.1; gain = .8; }
  }
  vec3 a = min(p - lo, hi - p); l *= .6 + .4 * min(1., min(max(a.x, 0.), max(a.y, 0.)) * 4. + .1);
  float cloth = (.42 + .3 * smoothstep(.0, 1., uv.y * 4. - floor(uv.y * 4.))) * (office ? .8 : 1.);
  vec3 inside = mix((c * l + glow) * sh, tint * .62, cl); return warm * (inside * mask.r + (mod(pic, 4.) < 1. ? vec3(.95, .84, .68) : mod(pic, 4.) < 2. ? vec3(.62, .30, .20) : mod(pic, 4.) < 3. ? vec3(.55, .56, .46) : vec3(.8, .62, .38)) * cloth * mask.g) * gain * mix(foyer ? .95 : office ? .52 : 1.05, .016, off);
}`).replace('#include <emissivemap_fragment>', '{ vec4 em = texture2D(emissiveMap, vEmissiveMapUv); totalEmissiveRadiance *= vRoom.x >= 1. ? roomLight(em.rg) : em.rgb; }');
  };
  return m;
}
