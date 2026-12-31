import * as THREE from 'three';
import { makeRng } from '../../core/rng.js';
import { mat } from './geo.js';
// Detail layers: 0 blasted anodise, 1 moulded polymer, 2 parkerised steel, 3 grip stipple, 4 rubber, 5 turned metal, 6 bead cerakote, 7 polished, 8 wound composite (cylindrical), 9 oiled wood, grain along the bore (drawn with layer 5). wear 1 marks coated metal rubbed bare on every edge
export const M = {
  lower: mat(0x35332f, .52, .55, .85, 0),
  black: mat(0x272829, .355, .82, .75, 0), satin: mat(0x0b0c0d, .34, .5, 0, 0), graphite: mat(0x35373a, .42, .85, .8, 0), grey: mat(0x55595d, .5, .3, .7, 6, 0),
  tan: mat(0x8a7355, .56, .0, .85, 6), olive: mat(0x3a3e34, .58, 0, .8, 6), teal: mat(0x1d3a42, .5, .1, .8, 6), sand: mat(0x4b4740, .60, 0, .8, 6, 1), slate: mat(0x3d464c, .54, .1, .85, 6, 1),
  poly: mat(0x17181a, .70, 0, .3, 1), polyTan: mat(0x7a664b, .64, 0, .35, 1), polyGrey: mat(0x202326, .70, 0, .35, 1), grip: mat(0x161718, .74, 0, .25, 3), rubber: mat(0x0b0b0c, .93, 0, .1, 4),
  steel: mat(0x2c2f33, .34, .92, .75, 2), barrel: mat(0x24272b, .30, .9, .5, 5), bolt: mat(0x8d9094, .26, 1, .3, 5), chrome: mat(0xb9bcc0, .16, 1, .2, 7), matte: mat(0x070707, .93, 0, 0, 7), tube: mat(0x2a2b2d, .36, .88, .25, 7), dark: mat(0x050506, .9, 0, 0, 4), pin: mat(0x3a3d41, .33, .95, .9, 2),
  brass: mat(0xb8863f, .24, 1, .15, 7), copper: mat(0xa8603c, .27, 1, .15, 7), orange: mat(0xb8480f, .5, 0, .3, 1), red: mat(0x8e1512, .45, 0, .2, 7), white: mat(0xd6d6d0, .5, 0, .1, 7), lume: mat(0x9fe8c0, .4, 0, 0, 7),
  wound: mat(0x46412a, .66, 0, .72, 8), ring: mat(0x1b1d1d, .46, .1, 1, 6), wood: mat(0x5a3118, .46, 0, .55, 9), blued: mat(0x15171a, .40, .72, .7, 2), yellow: mat(0xa87710, .52, 0, .8, 6),
};
export const GRIP = 3;

const wrap = (n, i) => ((i % n) + n) % n;
function noiseTile(rng, n, cells) { const g = Array.from({ length: cells * cells }, () => rng()); return (x, y) => { const fx = x / n * cells, fy = y / n * cells, i = Math.floor(fx), j = Math.floor(fy); let a = fx - i, b = fy - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const G = (p, q) => g[wrap(cells, p) + wrap(cells, q) * cells]; return (G(i, j) * (1 - a) + G(i + 1, j) * a) * (1 - b) + (G(i, j + 1) * (1 - a) + G(i + 1, j + 1) * a) * b; }; }
function fbmTile(rng, n, base, oct) { const L = Array.from({ length: oct }, (_, i) => noiseTile(rng, n, base << i)); return (x, y) => { let s = 0, a = 1, t = 0; for (const f of L) { s += f(x, y) * a; t += a; a *= .5; } return s / t; }; }
function cellTile(rng, n, cells, jit) { const P = Array.from({ length: cells * cells }, () => [rng() * jit + (1 - jit) / 2, rng() * jit + (1 - jit) / 2, rng()]); return (x, y) => { const fx = x / n * cells, fy = y / n * cells, i = Math.floor(fx), j = Math.floor(fy); let d1 = 9, d2 = 9, id = 0; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const c = P[wrap(cells, i + p) + wrap(cells, j + q) * cells], d = Math.hypot(i + p + c[0] - fx, j + q + c[1] - fy); if (d < d1) { d2 = d1; d1 = d; id = c[2]; } else if (d < d2) d2 = d; } return [d1, d2, id]; }; }

export function detailArray() {
  const n = 256, L = 9, D = new Uint8Array(n * n * L * 4), rng = makeRng(77), H = new Float32Array(n * n), R = new Float32Array(n * n);
  const f64 = fbmTile(rng, n, 32, 3), f16 = fbmTile(rng, n, 8, 4), w1 = noiseTile(rng, n, 128), peb = cellTile(rng, n, 72, .95), stip = cellTile(rng, n, 15, .28), sand = cellTile(rng, n, 64, .95), line = Array.from({ length: n }, () => rng());
  const F = [
    (x, y) => { const g = w1(x, y); return [g * .5 + f64(x, y) * .5, .5 + (g - .5) * .5]; },
    (x, y) => { const [a] = peb(x, y); return [Math.max(0, 1 - a * 1.25) * .6 + w1(x, y) * .25, .5 + (f16(x, y) - .5) * .4]; },
    (x, y) => { const g = f64(x, y) * .6 + w1(x, y) * .4; return [g, .5 + (f16(x, y) - .5) * 1.2]; },
    (x, y) => { const [a, , id] = stip(x, y); const p = Math.max(0, 1 - a * 1.75); return [Math.min(1, p * 1.7) * (.8 + .2 * id) + w1(x, y) * .06, .55 - p * .25]; },
    (x, y) => [f64(x, y) * .5 + .2, .5 + (f16(x, y) - .5) * .5],
    (x, y) => { const l = line[y] * .6 + line[wrap(n, y + 1)] * .4; return [l * .8 + w1(x, y) * .1, .4 + l * .3]; },
    (x, y) => { const [a] = sand(x, y); return [Math.max(0, 1 - a * 1.2) * .7 + f64(x, y) * .3, .5 + (f16(x, y) - .5) * .5]; },
    (x, y) => [f16(x, y) * .3, .5 + (f16(x, y) - .5) * .6],
    (x, y) => { let u = (x + y) / n * 9, v = (x - y) / n * 9 + 9; const over = (Math.floor(u) + Math.floor(v)) & 1; u -= Math.floor(u); v -= Math.floor(v); if (over) [u, v] = [v, u]; const h = Math.sin(Math.PI * v) ** .6 * (.55 + .45 * Math.sin(Math.PI * u)); return [h * .82 + Math.sin(v * 31.4) * .05 + w1(x, y) * .10, .5 + (over ? .16 : -.16) + (f16(x, y) - .5) * .3]; }];
  const K = [1.1, 2.4, 2.2, 6, 1.4, 1.6, 1.8, .4, 2.6];
  for (let l = 0; l < L; l++) { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const [h, r] = F[l](x, y); H[x + y * n] = h; R[x + y * n] = r; }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = (H[wrap(n, x + 1) + y * n] - H[wrap(n, x - 1) + y * n]) * K[l], dy = (H[x + wrap(n, y + 1) * n] - H[x + wrap(n, y - 1) * n]) * K[l], m = 1 / Math.hypot(dx, dy, 1), o = (l * n * n + y * n + x) * 4; D[o] = (-dx * m * .5 + .5) * 255; D[o + 1] = (-dy * m * .5 + .5) * 255; D[o + 2] = THREE.MathUtils.clamp(H[x + y * n], 0, 1) * 255; D[o + 3] = THREE.MathUtils.clamp(R[x + y * n], 0, 1) * 255; } }
  const t = new THREE.DataArrayTexture(D, n, n, L); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
// R blotches, G hairline scratches, B finger grease, A break-up noise
export function grungeMap() {
  const n = 512, D = new Uint8Array(n * n * 4), rng = makeRng(911), a = fbmTile(rng, n, 4, 6), b = fbmTile(rng, n, 16, 5), S = new Float32Array(n * n), P = new Float32Array(n * n);
  for (let k = 0; k < 260; k++) { let x = rng() * n, y = rng() * n, g = rng() * 6.28, l = 8 + rng() ** 3 * 150, v = .25 + rng() * .75, cv = (rng() - .5) * .01; for (let i = 0; i < l; i++) { x += Math.cos(g); y += Math.sin(g); g += cv; const f = v * Math.sin(Math.PI * i / l), xi = Math.floor(x), yi = Math.floor(y); S[wrap(n, xi) + wrap(n, yi) * n] = Math.max(S[wrap(n, xi) + wrap(n, yi) * n], f); } }
  for (let k = 0; k < 14; k++) { const cx = rng() * n, cy = rng() * n, g = rng() * 6.28, rx = 20 + rng() * 9, ry = rx * 1.35, v = .5 + rng() * .5, ph = rng() * 9; for (let y = -45; y <= 45; y++) for (let x = -45; x <= 45; x++) { const u = (x * Math.cos(g) + y * Math.sin(g)) / rx, w = (-x * Math.sin(g) + y * Math.cos(g)) / ry, d = Math.hypot(u, w); if (d > 1) continue; const r = Math.hypot(u * 1.2, w - .25 + u * u * .3), f = (.55 + .45 * Math.sin(r * 42 + ph + Math.sin(u * 5) * .8)) * (1 - d ** 4) * v, o = wrap(n, Math.floor(cx + x)) + wrap(n, Math.floor(cy + y)) * n; P[o] = Math.max(P[o], f * (.4 + a(x + cx, y + cy))); } }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = x + y * n; D[o * 4] = a(x, y) * 255; D[o * 4 + 1] = S[o] * 255; D[o * 4 + 2] = Math.min(1, P[o]) * 255; D[o * 4 + 3] = b(x, y) * 255; }
  const t = new THREE.DataTexture(D, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export const SDF_GLSL = /* glsl */`
uniform highp sampler3D tSdf; uniform vec3 uSdfMin, uSdfInv;
float sdfMm(vec3 p) { return texture(tSdf, clamp((p - uSdfMin) * uSdfInv, 0., 1.)).r * 31.875 - 8.; }
float sdfAO(vec3 p, vec3 n) { float a = clamp(1. - sdfMm(p + n * .004) / 4., 0., 1.), b = clamp(1. - sdfMm(p + n * .010) / 10., 0., 1.), c = clamp(1. - sdfMm(p + n * .021) / 20., 0., 1.); return clamp(1. - a * .38 - b * .42 - c * .32, .04, 1.); }`;
const AO_GLSL = /* glsl */`
  // open sky tints shaded dark surfaces far bluer than they read in life: pull cool light back towards grey
#define COOL(c) { float l_ = dot(c, vec3(.25, .6, .15)); c = mix(c, vec3(l_), .82 * smoothstep(.0, .35, (c.b - c.r) / max(l_, 1e-5))); }
  COOL(reflectedLight.indirectDiffuse) COOL(reflectedLight.indirectSpecular) COOL(reflectedLight.directDiffuse) COOL(reflectedLight.directSpecular)

#if defined( USE_ENVMAP ) || defined( STANDARD )
  { float nv = saturate(dot(geometryNormal, geometryViewDir)); reflectedLight.indirectDiffuse *= gAO; reflectedLight.indirectSpecular *= saturate(pow(nv + gAO, exp2(-16. * material.roughness - 1.)) - 1. + gAO) * mix(.55, 1., gAO); reflectedLight.directSpecular *= mix(.25, 1., gAO); reflectedLight.directDiffuse *= mix(.45, 1., gAO); }
#endif`;

export function createGunMaterials() {
  const shared = { tDetail: { value: detailArray() }, tGrunge: { value: grungeMap() }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uWarmDir: { value: new THREE.Vector3(.5, .4, .77).normalize() }, uWarm: { value: new THREE.Color(.30, .18, .08) }, uCool: { value: new THREE.Color(.10, .14, .20) } };
  // one material per weapon part group; every instance shares the same program
  const make = (vol, o = {}) => {
    const u = { ...shared, tSdf: { value: vol.tex }, uSdfMin: { value: vol.min }, uSdfInv: { value: vol.inv }, uAO: { value: 1 }, uWear: { value: o.wear ?? 1 }, uDust: { value: o.dust ?? 1 }, uSeed: { value: o.seed ?? 0 }, uCamo: { value: new THREE.Color(o.camo ?? 0x2b2f33) }, uHeat: { value: 0 }, uSoot: { value: 0 } };
    const m = new THREE.MeshStandardMaterial(); m.userData.u = u; m.customProgramCacheKey = () => 'vm-gun';
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aCol, aMat; varying vec4 vC, vMt; varying vec3 vRP, vRN; varying float vEdge;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvC = vec4(aCol.rgb * aCol.rgb, aCol.a); vMt = aMat; vRP = position; vRN = normal; vEdge = aEdge;`).replace('attribute vec4 aCol', 'attribute float aEdge; attribute vec4 aCol');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vC, vMt; varying vec3 vRP, vRN; varying float vEdge; uniform highp sampler2DArray tDetail; uniform sampler2D tGrunge; uniform float uAO, uWear, uDust, uSeed, uHeat, uSoot; uniform vec3 uCamo, uUp, uWarmDir, uWarm, uCool; uniform mat3 normalMatrix; ${SDF_GLSL}
float gR, gM, gAO, gF0; vec3 gN;`)
        .replace('#include <map_fragment>', /* glsl */`
  vec3 rn = normalize(vRN), an = abs(rn); int ax = an.x > an.y ? (an.x > an.z ? 0 : 2) : (an.y > an.z ? 1 : 2);
  vec3 T = ax == 0 ? vec3(0., 0., 1.) : ax == 1 ? vec3(0., 0., 1.) : vec3(1., 0., 0.), B = ax == 0 ? vec3(0., 1., 0.) : ax == 1 ? vec3(1., 0., 0.) : vec3(0., 1., 0.);
  vec2 uv = ax == 0 ? vRP.zy : ax == 1 ? vRP.zx : vRP.xy; vec2 dx = dFdx(uv), dy = dFdy(uv); float layer = floor(vMt.a * 15. + .5);
  if (layer == 5.) { uv = uv.yx; dx = dx.yx; dy = dy.yx; vec3 t_ = T; T = B; B = t_; }
  if (layer == 8.) { vec3 px = dFdx(vRP), py = dFdy(vRP); B = normalize(vec3(vRP.y, -vRP.x, 1e-6)); T = vec3(0., 0., 1.); uv = vec2(vRP.z, atan(vRP.x, vRP.y) * .04); dx = vec2(px.z, dot(px, B)); dy = vec2(py.z, dot(py, B)); }
  if (layer == 9.) uv.y += (texture(tGrunge, uv * vec2(1.4, 4.)).a - .5) * .016;
  float sc = layer == 9. ? 9. : layer == 8. ? 31.831 : layer == 3. ? 62. : layer == 1. ? 64. : layer == 5. ? 150. : 88.; vec4 det = textureGrad(tDetail, vec3(uv * sc, layer == 9. ? 5. : layer), dx * sc, dy * sc);
  vec2 gu = uv * 5.6 + uSeed + float(ax) * .37; vec4 gr = textureGrad(tGrunge, gu, dx * 5.6, dy * 5.6); vec4 gr2 = textureGrad(tGrunge, gu.yx * 3.1 + .21, dx.yx * 17.4, dy.yx * 17.4);
  gAO = mix(1., sdfAO(vRP, rn), uAO); float convex = clamp((sdfMm(vRP - rn * .0055) + 5.5) / 5.5, 0., 1.), cav = 1. - gAO;
  vec3 base = vC.rgb; float metal = vMt.g, rough = vMt.r;
  if (vC.a > .5) { float c1 = texture(tGrunge, vRP.zy * vec2(3.1, 5.2) + vRP.x * 2.3 + uSeed).r, c2 = texture(tGrunge, vRP.zy * vec2(4.6, 7.7) + vRP.x * 3.1 + .47).r; base = mix(base, base * .66 + uCamo * .2, smoothstep(.52, .535, c1) * .8); base = mix(base, uCamo * .8 + base * .2, smoothstep(.57, .582, c2) * .85); }
  base *= .88 + .24 * gr.r; base *= .72 + .42 * mix(.5, det.b, layer == 3. ? 1. : layer == 8. ? .5 : layer == 1. ? .55 : .3);
  if (layer == 9.) { float band = texture(tGrunge, uv * vec2(.9, 11.) + uSeed).a, pore = texture(tGrunge, uv * vec2(5., 70.) + .3).r; base *= mix(.34, 1.30, smoothstep(.22, .78, band * .62 + det.b * .22 + pore * .16)); }
  // coating loss: thin on bevels, chipped where the volume says the shape is convex
  float n1 = gr2.a * .65 + gr2.r * .35, wear = vMt.b * uWear, gate = smoothstep(.40, .74, gr.r * .75 + n1 * .30 - .02 + (wear - .7) * .35), touch = smoothstep(.50, .66, gr2.r * .55 + gr.r * .45), edge = smoothstep(.02, .6, vEdge) * smoothstep(.34, .72, convex) * touch * smoothstep(.46, .62, n1) * smoothstep(.0, .5, wear); if (vMt.b > .98) edge = max(edge, smoothstep(.02, .5, vEdge) * smoothstep(.38, .56, n1 * .6 + gr.r * .4) * 1.7);
  float chip = touch * smoothstep(.84, .90, vEdge * .30 + min(convex, .8) * .30 + n1 * .52 + (gr.a - .5) * .35 - (1. - wear) * .3) * gate * wear; float scr = gr.g * smoothstep(.45, .75, gr.r + convex * .1) * wear * .7;
  float bare = clamp(max(edge * .5, chip * .85) + scr * .45, 0., 1.); bool painted = layer == 6., plastic = layer == 1. || layer == 3. || layer == 4. || layer == 8. || layer == 9.;
  vec3 under = plastic ? base * 1.7 + .012 : painted ? mix(vec3(.10, .105, .11), vec3(.42), smoothstep(.55, .9, bare)) : mix(base * 1.9, vec3(.36, .355, .35), .5);
  base = mix(base, under, bare * (plastic ? .55 : .85)); metal = mix(metal, plastic ? 0. : 1., bare * .9); rough = mix(rough, plastic ? rough - .12 : .34, bare * .7);
  // every machined lip keeps a thin paler line, so plates part from each other even in shade
  { float lip = smoothstep(.2, .85, vEdge) * smoothstep(.30, .62, convex) * (1. - bare) * smoothstep(.0, .4, vMt.b); base = mix(base, plastic ? base * 1.35 + .006 : base * 1.5 + mix(vec3(.030), vec3(.17, .165, .155), smoothstep(.42, .62, n1 * .6 + gr.r * .4) * wear), lip * (.55 + .45 * gr.r)); rough = mix(rough, rough * .82, lip); }
  gF0 = mix(plastic ? .028 : metal > .87 ? .30 : .13, .55, bare * (plastic ? .1 : .8));
  // dust settles in recesses, grease burnishes handled areas
  float dust = .6 * uDust * clamp(cav * 1.3 - .42, 0., 1.) * smoothstep(.35, .8, gr.r + det.b * .15) * .42 + uDust * smoothstep(.62, .95, gr.r) * .06; dust *= (1. - bare) * smoothstep(0., .12, vMt.b); base = mix(base, vec3(.13, .112, .088), dust * .75); metal *= 1. - dust * .9; rough = mix(rough, .92, dust);
  rough += (det.a - .5) * (plastic ? .14 : .08) + (gr.r - .5) * .14 + (gr2.r - .5) * .08; rough = mix(rough, rough * .72, gr.b * .55 * (1. - dust)); { vec3 fw = fwidth(rn); rough = sqrt(rough * rough + min(.12, dot(fw, fw) * .5)); } gR = clamp(rough, plastic ? .3 : .16, 1.); gM = clamp(metal, 0., 1.);
  { float st = uSoot * smoothstep(.236, .300, -vRP.z) * smoothstep(.15, .55, gr2.a * .5 + gr.r * .4 + smoothstep(.27, .31, -vRP.z) * .4); base = mix(base, vec3(.010, .0095, .009), st * .93); gM *= 1. - st; gR = mix(gR, .94, st); }
  float ds = (layer == 3. ? 1. : layer == 8. ? .42 : layer == 1. ? .6 : layer == 7. ? .03 : .26) * (1. - bare * .5) * clamp(length(vViewPosition) * 5.5, .2, 1.); vec2 dn = (det.xy * 2. - 1.) * ds; dn += (vec2(gr2.a, gr2.r) - .5) * chip * (1. - chip) * 1.6; gN = normalize(normalMatrix * normalize(rn + T * dn.x + B * dn.y));
  diffuseColor.rgb = base;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gM;').replace('#include <normal_fragment_maps>', 'normal = gN;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(1., .16, .02) * uHeat * uHeat * (layer == 5. ? smoothstep(.16, .42, -vRP.z) : 0.);')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nif (plastic) { float sk = layer == 4. ? .35 : .55; material.specularColor *= sk; material.specularColorBlended *= sk; material.specularF90 *= .7; }')
        // The muzzle flash stands a hand's width from the receiver when aimed: close point light is held to a glint and loses most of its orange, or dark metal turns to copper.
        .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getPointLightInfo( pointLight, geometryPosition, directLight );', '$& { float fl = dot(directLight.color, vec3(.2126, .7152, .0722)); directLight.color = mix(vec3(fl), directLight.color, .62) * (.22 / (.22 + fl)); }'))
        // Two broad reflections of the place: sky from above, the nearest lamps from their side. Satin aluminium spreads them, steel tightens them, polymer barely answers.
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  { vec3 rv = reflect(-geometryViewDir, normal); float gl = 1. - gR, nv = saturate(dot(normal, geometryViewDir)), fr = gF0 + (1. - gF0) * pow(1. - nv, 5.) * .5 * gl; float up_ = dot(rv, uUp);
    vec3 sky = uCool * smoothstep(.05, .95, up_) * 1.15, lamp = uWarm * (pow(saturate(dot(rv, uWarmDir) * .5 + .5), mix(3., 26., gl * gl)) + .23 * exp(-pow((up_ + .08) * mix(1.8, 3.4, gl), 2.)) + .10 * smoothstep(-.1, -.9, up_));
    reflectedLight.indirectSpecular += (sky + lamp) * fr * (.45 + .9 * gl); }`)
        .replace('#include <aomap_fragment>', AO_GLSL);
    }; return m;
  };
  return { make, shared, dispose() { shared.tDetail.value.dispose(); shared.tGrunge.value.dispose(); } };
}
export { AO_GLSL, fbmTile, noiseTile, cellTile };
