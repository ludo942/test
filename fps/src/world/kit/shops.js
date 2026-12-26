import * as THREE from 'three';
import { surfPrim, lowDetail, VERTEX } from '../builder.js';
const PI = Math.PI, HP = PI / 2;

// Shop goods, coloured on the vertices and lit from the display lamps above them by the material itself.
const DISP = { cream: 0xd8c8a4, red: 0x6a2a28, blue: 0x2c3a4c, green: 0x3e5538, brown: 0x6b4424, straw: 0xc09450, bread: 0xb8702c, dark: 0x2a2420, glassy: 0x24502e, wine: 0x4a1420, pink: 0xc87888, gold: 0xb08a3c, white: 0xe6e2d8, plum: 0x392839 };
{ const c = new THREE.Color(); for (const n in DISP) { c.setHex(DISP[n]); VERTEX['disp_' + n] = ['display_v', [c.r, c.g, c.b].map((v) => Math.round(v * 255))]; } }
export function shopMaterials(sheet, low) {
  const display = new THREE.MeshStandardMaterial({ name: 'world_display', vertexColors: true, roughness: .6 });
  display.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat up = dot(normal, normalize((viewMatrix * vec4(.0, 1., 0., 0.)).xyz)) * .5 + .5; totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .74, .46) * (.1 + .75 * up * up);'); };
  // The room behind the display, ray-cast from the pane: walls, stocked back wall, counter, floor and two pendant lamps. uv = [room * 8 + metres across, metres above the floor]; room = type + 4 * variant + 16 * lit.
  const room = new THREE.MeshBasicMaterial({ name: 'world_shoproom' });
  room.onBeforeCompile = (s) => {
    s.uniforms.tShop = { value: sheet };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRoom; varying vec3 vRay;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec3 n = normalize(mat3(modelMatrix) * normal), t = normalize(cross(vec3(0., 1., 0.), n)), v = (modelMatrix * vec4(transformed, 1.)).xyz - cameraPosition; vRay = vec3(dot(v, t), v.y, -dot(v, n)); vRoom = uv; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vRoom; varying vec3 vRay; uniform sampler2D tShop;
vec3 shopRoom() {
  float id = floor(vRoom.x / 8. + .001), lit = step(16., id), k = mod(id, 16.), type = mod(k, 4.), v = floor(k / 4.);
  vec3 o = vec3(vRoom.x - id * 8., vRoom.y, 0.), d = normalize(vRay); d.z = max(d.z, .02); d.xy += step(abs(d.xy), vec2(1e-4)) * 2e-4;
  float D = 2.2 + v * .55; vec3 lo = vec3(-.35, 0., 0.), hi = vec3(2.95, 3.35, D), tt = max((lo - o) / d, (hi - o) / d); float t = min(min(tt.x, tt.y), tt.z); vec3 p = o + d * t, c;
  vec3 paint = v < .5 ? vec3(.34, .25, .15) : v < 1.5 ? vec3(.17, .22, .2) : v < 2.5 ? vec3(.36, .32, .25) : vec3(.24, .1, .08);
  if (t == tt.z) c = textureLod(tShop, vec2((type + .02 + .96 * (p.x + .35) / 3.3) * .25, .253 + .244 * p.y / 3.35), clamp(log2(length(vRay) * .45), 0., 4.)).rgb * .9;
  else if (t == tt.y) c = d.y > 0. ? vec3(.4, .36, .3) : mix(vec3(.09, .06, .045), vec3(.2, .16, .11), step(.5, fract((floor(p.x * 3.) + floor(p.z * 3.)) * .5)));
  else c = paint * (p.y < 1. ? .6 : 1.) * (.45 + .55 * step(.1, fract(p.y * 2.2))) * (.6 + .4 * step(.03, fract(p.z * 1.3)));
  float q = D * .56, tc = q / d.z; vec3 pc = o + d * tc; if (tc < t && pc.y < 1.02 && pc.x > .5 && pc.x < 2.35) { p = pc; t = tc; c = pc.y > .95 ? vec3(.5, .4, .28) : paint * .55 * (.6 + .4 * step(.05, fract(pc.x * 2.))); }
  float l = .05; vec3 glow = vec3(0.);
  for (int i = 0; i < 2; i++) { vec3 L = vec3(.65 + float(i) * 1.25, 2.55, D * .5); vec3 e = p - L; l += .5 / (.4 + dot(e, e)); vec3 w = L - o; float b = dot(w, d), r = length(w - d * b); if (b < t) glow += vec3(1., .7, .38) * (smoothstep(.13, .1, r) * 2.6 + .012 / (r * r + .03)); }
  vec3 a = min(p - lo, hi - p); l *= .55 + .45 * min(1., min(max(a.x, 0.), max(a.y, 0.)) * 3. + .1);
  vec3 warm = type > 1.5 && type < 2.5 ? vec3(1., .86, .74) : vec3(1., .74, .46);
  return lit > .5 ? c * l * warm * .95 + glow : c * vec3(.03, .036, .046);
}`).replace('#include <map_fragment>', 'diffuseColor.rgb = shopRoom();'); };
  const pane = new THREE.MeshStandardMaterial({ name: 'world_shopglass', color: 0x05070a, roughness: .04, transparent: true, depthWrite: false, envMapIntensity: 1.6 }); mirrorAlpha(pane, .07);
  return { display, room, pane };
}
// Glass that is only as opaque as what it reflects.
export function mirrorAlpha(m, base) { m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 r = outgoingLight; float k = max(r.r, max(r.g, r.b)); diffuseColor.a = clamp(${base.toFixed(3)} + k * 1.2, 0., .92); outgoingLight = r / max(diffuseColor.a, .02); }\n#include <opaque_fragment>`); }; return m; }

// What stands in the window, on a board `y` high and .34 deep behind z = 0. Returns the room type behind it.
export const STOCK = ['books', 'bread', 'dress', 'wine', 'hats', 'flowers', 'vases'], ROOM = { books: 0, bread: 1, dress: 2, wine: 3, hats: 2, flowers: 1, vases: 3 };
const DIM = { red: 'shop_red', plum: 'shop_red', blue: 'shop_blue', green: 'shop_green', cream: 'shop_cream', white: 'shop_cream', straw: 'shop_cream', brown: 'terracotta', bread: 'terracotta', pink: 'shop_red' }; // the same goods with the lights off
export function display(b, kind, w, X, y, lit, R) {
  const low = lowDetail(), n = (c) => lit ? 'disp_' + c : DIM[c] || 'car_trim', z = -.2, sg = low ? (lit ? 6 : 5) : 12, W = w - .34, lathe = (c, p, x, Y, o = {}) => b.lathe(n(c), p, [X + x, Y, z + (o.z || 0)], { seg: sg, exact: true, ...o });
  b.noShadow(() => {
    if (kind === 'books') { for (let r = 0; r < 2; r++) { const Y = y + r * .3; if (r) b.box(n('brown'), [W, .02, .14], [X, Y - .02, z - .1], { c: 0 }); for (let x = -W / 2; x < W / 2;) { const t = R.range(.035, .07), h = R.range(.18, .27); if (R() < (low && !lit ? .5 : .82)) b.box(n(R.pick(['red', 'blue', 'green', 'brown', 'cream', 'plum'])), [t * .92, h, .15], [X + x + t / 2, Y, z - (r ? .1 : -.02)], { c: 0, rx: r ? 0 : -.18 }); x += t * (r || low ? 1 : 1) + (R() < .2 ? .09 : 0); } } }
    else if (kind === 'bread') { for (let i = 0; i < 3; i++) { const x = (i - 1) * W * .33; lathe('straw', [[.15, 0], [.2, .13], [.17, .13], [.13, .06]], x, y); for (let k = 0; k < 5; k++) lathe(k % 2 ? 'bread' : 'straw', [[0, -.13], [.045, -.09], [.058, 0], [.045, .09], [0, .13]], x + (k % 3 - 1) * .07, y + .13 + (k > 2 ? .07 : 0), { rz: HP, ry: .4 + k * .5, seg: 6, z: (k % 2 - .5) * .1 }); } for (let i = 0; i < 6; i++) b.beam(n('bread'), [X + W * .43 + (i % 3) * .05 - .05, y, z - .05 - (i > 2 ? .06 : 0)], [X + W * .43 + (i % 3) * .09 - .09, y + .62, z - .1], .06, .06, { c: low ? 0 : .02 }); }
    else if (kind === 'dress') { const N = w > 2.4 ? 3 : 2; for (let i = 0; i < N; i++) { const x = (i - (N - 1) / 2) * W / N * 1.05, c = R.pick(['red', 'blue', 'cream', 'green', 'dark', 'plum']), skirt = R() < .6, P = skirt ? [[.27, .5], [.24, .72], [.17, .98], [.12, 1.14], [.15, 1.32], [.17, 1.42], [.11, 1.5], [.045, 1.53], [.045, 1.6], [0, 1.61]] : [[.15, .72], [.17, .92], [.135, 1.12], [.17, 1.32], [.19, 1.42], [.12, 1.5], [.045, 1.53], [.045, 1.6], [0, 1.61]]; b.add(surfPrim(low ? (lit ? 9 : 7) : 18, P.length - 1, (u, v) => { const [r, h] = P[Math.round(v * (P.length - 1))], a = -u * 2 * PI; return [Math.cos(a) * r, h, Math.sin(a) * r * .62 + Math.sin(a * 6) * (h < .8 && skirt ? .012 : 0)]; }), n(c), b.xf([X + x, y - .3, z], { ry: R.range(-.4, .4) })); b.cyl(n('dark'), .014, .5, [X + x, y, z], { seg: 5, c: 0 }); b.cyl(n('dark'), .13, .02, [X + x, y, z], { seg: 10, c: 0 }); if (R() < .6) b.beam(n(R.pick(['gold', 'cream', 'red'])), [X + x - .13, y + 1.12, z + .08], [X + x + .1, y + .84, z + .13], .035, .02, { c: 0 }); } }
    else if (kind === 'wine') { for (let i = 0, x = -W / 2; x < W / 2; x += .125, i++) { const r = i % 5 === 4; if (R() < .12) continue; lathe(R.pick(['glassy', 'glassy', 'wine', 'gold', 'dark']), [[.038, 0], [.038, .19], [.014, .245], [.014, .31], [0, .312]], x, y + (r ? .1 : 0), { z: (i % 2 - .5) * .1 }); if (!low) b.cyl(n('cream'), .039, .08, [X + x, y + (r ? .1 : 0) + .06, z + (i % 2 - .5) * .1], { seg: 12, open: true }); if (r) b.box(n('brown'), [.24, .1, .24], [X + x, y, z], { c: 0 }); } }
    else if (kind === 'hats') { for (let i = 0; i < 4; i++) { const x = (i - 1.5) * W / 4, h = .16 + (i * 5 % 3) * .2, c = R.pick(['dark', 'straw', 'red', 'blue', 'brown', 'cream']); b.cyl(n('dark'), .012, h, [X + x, y, z], { seg: 5, c: 0 }); b.cyl(n('dark'), .07, .015, [X + x, y, z], { seg: 8, c: 0 }); lathe(c, [[.09, -.004], [.19, .004], [.185, .016], [.105, .02], [.1, .12], [.075, .145], [0, .135]], x, y + h, { rx: .16, rz: R.range(-.1, .1), seg: sg + 2 }); lathe(c === 'dark' ? 'cream' : 'dark', [[.107, .02], [.104, .05]], x, y + h, { rx: .16, seg: sg + 2 }); } }
    else if (kind === 'flowers') { for (let i = 0; i < 5; i++) { const x = (i - 2) * W / 5, h = .24 + (i % 2) * .16; lathe('dark', [[.06, 0], [.085, .2], [.07, .2]], x, y); for (let k = 0; k < 7; k++) { const a = k * 2.4, r = .05 + k * .014; b.beam(n('green'), [X + x, y + .18, z], [X + x + Math.cos(a) * r, y + .18 + h, z + Math.sin(a) * r * .7], .012, .012, { c: 0 }); lathe(['red', 'pink', 'white', 'gold', 'plum'][i], [[0, -.02], [.045, 0], [.03, .035], [0, .03]], x + Math.cos(a) * r, y + .18 + h, { z: Math.sin(a) * r * .7, seg: 5 }); } lathe('green', [[0, .16], [.12, .24], [.13, .32], [0, .4]], x, y, { seg: 5 }); } }
    else for (let i = 0; i < 5; i++) { const x = (i - 2) * W / 5, c = R.pick(['gold', 'blue', 'cream', 'green', 'red']), s = R.range(.7, 1.3), P = i % 2 ? [[.05, 0], [.09, .1], [.1, .18], [.04, .27], [.06, .32], [.05, .32]] : [[.06, 0], [.02, .03], [.02, .2], [.1, .28], [.11, .33], [.09, .33]]; lathe(c, P.map(([r, h]) => [r * s, h * s]), x, y); }
  }); return ROOM[kind];
}
// Pane quad for the room behind; id as above.
export const roomPrim = (w, y0, y1, id) => ({ p: [-w / 2, y0, 0, w / 2, y0, 0, w / 2, y1, 0, -w / 2, y1, 0], n: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], u: [id * 8 + .2, y0, id * 8 + .2 + w, y0, id * 8 + .2 + w, y1, id * 8 + .2, y1], i: [0, 1, 2, 0, 2, 3] });
