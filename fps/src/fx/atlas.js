import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// Flipbooks live in one pair of array textures, and the blast in a second, larger pair, so every sprite is a single draw call.
//   lit : light reaching the eye when lit from  R right, G top, B left   | A opacity
//   aux : R below, G camera side, B far side (translucency)              | A emission (0..1, premultiplied by its own opacity)
// smoke, jet, spray and blast are simulated offline by build/books.py; the rest is drawn at load.
export const BOOK = { smoke: 0, smokeN: 16, smokeV: 3, jet: 48, jetN: 16, jetV: 2, spray: 80, sprayN: 16, sprayV: 2, flame: 112, flameN: 24, star: 136, starN: 6, glow: 142, chips: 143, splash: 144, drops: 145, total: 146, blast: 1000, blastN: 48 };

// three only makes the first attachment of an array target an array texture.
export function arrayTarget(size, depth, options) {
  const o = { depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, ...options, count: 2 }, rt = new THREE.WebGLArrayRenderTarget(size, size, depth, o);
  rt.textures[1] = new THREE.DataArrayTexture(null, size, size, depth); rt.textures[1].isRenderTargetTexture = true; rt._setTextureOptions(o); return rt;
}
export function mipmap(renderer, rt) { const gl = renderer.getContext(); for (const t of rt.textures) { renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY, renderer.properties.get(t).__webglTexture); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); } renderer.state.unbindTexture(); }

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

const HASH = /* glsl */`
uint hu(uvec3 q){ q = q * 1664525u + 1013904223u; q.x += q.y*q.z; q.y += q.z*q.x; q.z += q.x*q.y; q ^= q >> 16u; q.x += q.y*q.z; q.y += q.z*q.x; q.z += q.x*q.y; return q.x ^ q.y ^ q.z; }
uvec3 hu3(uvec3 q){ q = q * 1664525u + 1013904223u; q.x += q.y*q.z; q.y += q.z*q.x; q.z += q.x*q.y; q ^= q >> 16u; q.x += q.y*q.z; q.y += q.z*q.x; q.z += q.x*q.y; return q; }
vec3 h3(ivec3 c){ return vec3(hu3(uvec3(c + 512))) / 4294967295.; }
float h1(float n){ return float(hu(uvec3(uint(n * 97. + 4096.), 7u, 13u))) / 4294967295.; }`;

// Tiling 3D noise. R gradient fbm, G billow (inverted cellular) fbm, B finer billow, A fine gradient noise.
const NOISE = /* glsl */`
precision highp float; varying vec2 vUv; uniform float uZ; ${HASH}
float per(vec3 p, int n){ ivec3 i = ivec3(floor(p)); vec3 f = fract(p), u = f*f*f*(f*(f*6.-15.)+10.); float r = 0.;
  for (int k = 0; k < 8; k++) { ivec3 o = ivec3(k & 1, (k >> 1) & 1, (k >> 2) & 1); vec3 g = h3((i + o) % n) * 2. - 1.; vec3 w = mix(1. - u, u, vec3(o)); r += dot(g, f - vec3(o)) * w.x * w.y * w.z; } return r; }
float wor(vec3 p, int n){ ivec3 i = ivec3(floor(p)); vec3 f = fract(p); float d = 1.;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { ivec3 o = ivec3(x, y, z); vec3 r = vec3(o) + h3((i + o + n) % n) - f; d = min(d, dot(r, r)); } return 1. - clamp(d, 0., 1.); }
void main(){ vec3 p = vec3(vUv, uZ);
  float a = per(p*4., 4) + .5*per(p*8., 8) + .25*per(p*16., 16);
  float b = .62*wor(p*4., 4) + .26*wor(p*8., 8) + .12*wor(p*16., 16);
  float c = .62*wor(p*8., 8) + .38*wor(p*16., 16);
  float e = per(p*12., 12) + .5*per(p*20., 20);
  gl_FragColor = vec4(a*.62 + .5, b, c, e*.62 + .5); }`;

const PACK = /* glsl */`
precision highp float; varying vec2 vUv; layout(location = 1) out vec4 aux; uniform sampler2D tA, tB, tC; uniform vec2 uGrid; uniform float uTile, uIn;
void main(){ vec2 q = clamp(vUv, uIn, 1. - uIn), c = vec2(mod(uTile, uGrid.x), floor(uTile / uGrid.x)), uv = vec2((c.x + q.x) / uGrid.x, 1. - (c.y + 1. - q.y) / uGrid.y); vec4 e = texture2D(tC, uv);
  gl_FragColor = vec4(texture2D(tA, uv).rgb, e.r); aux = vec4(texture2D(tB, uv).rgb, e.g); }`;

const FLAT = /* glsl */`
precision highp float; precision highp sampler3D;
varying vec2 vUv; layout(location = 1) out vec4 aux;
uniform sampler3D uN; uniform int uKind; uniform float uT, uSeed; ${HASH}
vec4 N(vec3 p){ return texture(uN, p); }
float sat(float x){ return clamp(x, 0., 1.); }
void main(){
  vec2 q = vUv*2. - 1.; float r = length(q), a = 0., e = 0.; vec3 li = vec3(.85); vec3 ax = vec3(.7, .85, .6); vec2 s = vec2(uSeed*.37, uSeed*.71);
  float rim = 1. - smoothstep(.82, .98, max(abs(q.x), abs(q.y)));
  if (uKind == 2) {                                            // flame, loops because the noise tiles over one book
    float y = vUv.y, x = q.x; vec3 f = vec3(0., -uT, 0.);
    vec4 w1 = N(vec3(x*.22, y*.42, .1) + f), w2 = N(vec3(x*.5 + .3, y*.8, .6) + f*2.), w3 = N(vec3(x*1.1, y*1.5, .37) + f*3.);
    x += ((w1.r - .5)*1.5 + (w2.r - .5)*.7) * smoothstep(.0, .75, y);
    float wd = mix(.62, .30, smoothstep(.05, .9, y)) * smoothstep(-.06, .10, y);
    float b = 1. - abs(x) / wd; float n = w2.g*.55 + w3.g*.45;
    float body = b + (n - .72) * mix(1.1, 3.4, y) - smoothstep(.25, 1., y) * .85 - (1. - smoothstep(0., .16, y)) * (1. - w3.g) * 1.6;
    float fl = smoothstep(0., .34, body); float hollow = mix(.42, 1., 1. - smoothstep(.2, .9, body) * (1. - y));
    e = fl * hollow * mix(.30, 1., smoothstep(.45, .9, n + body*.12)) * mix(.92, .55, y); a = fl * .28; e *= rim;
  } else if (uKind == 3) {                                      // muzzle gas seen along the bore
    float an = atan(q.y, q.x), lobes = 0.; float cnt = 3. + floor(h1(uSeed)*3.);
    vec2 wq = q + (vec2(N(vec3(q*.55, uSeed*.13)).r, N(vec3(q*.55, uSeed*.13 + .5)).r) - .5) * .55 * r;
    float wa = atan(wq.y, wq.x), wr = length(wq);
    for (int i = 0; i < 6; i++) { if (float(i) >= cnt) break; float fi = float(i); float dir = (fi + (h1(uSeed*3. + fi) - .5)*.62) / cnt * 6.2831853; float dl = abs(mod(wa - dir + 3.14159265, 6.2831853) - 3.14159265);
      float L = mix(.42, .95, h1(uSeed*7. + fi)), W = mix(.16, .34, h1(uSeed*11. + fi)); float t = wr / L;
      lobes += exp(-pow(dl / (W * (1.15 - .75*t) + .02), 2.)) * smoothstep(1., .25, t); }
    vec4 n = N(vec3(wq*.75, uSeed*.21)), n2 = N(vec3(cos(wa)*.55, sin(wa)*.55, wr*.20 + uSeed*.3));
    float gas = sat(lobes * (.35 + 1.1*n.g*n2.b) - .16 + (n.b - .6)*.55);
    float core = exp(-pow(wr / (.17 + .06*n.r), 2.)*1.4);
    e = sat(gas*.62 * mix(1., .35, smoothstep(.1, .9, wr)) + core*.95); a = 0.; e *= 1. - smoothstep(.8, 1., r);
  } else if (uKind == 5) {                                      // glow
    e = exp(-r*r*5.5) * (1. - smoothstep(.75, 1., r)) + pow(sat(1. - r), 3.) * .25; a = exp(-r*r*4.) * (1. - smoothstep(.7, 1., r));
    li = vec3(.7 + .25*q.x, .75 + .25*q.y, .7 - .25*q.x); ax = vec3(.6 - .2*q.y, .9, .5);
  } else if (uKind == 6) {                                      // grit thrown from an impact
    float best = 0.; vec3 nn = vec3(0., 0., 1.);
    for (int i = 0; i < 46; i++) { vec3 h = h3(ivec3(i, 3, int(uSeed))), h2 = h3(ivec3(i, 9, int(uSeed))); float an = h.x*6.2831853, rr = pow(h.y, .75)*.86; vec2 c = vec2(cos(an), sin(an))*rr; float sz = mix(.012, .055, h.z*h.z*h.z) * mix(1.2, .6, rr);
      vec2 d = q - c; float ca = cos(h2.x*6.), sa = sin(h2.x*6.); d = mat2(ca, sa, -sa, ca)*d; d.x *= mix(1., 1.9, h2.y); float an2 = atan(d.y, d.x); float g = 1. - length(d) / (sz * (1. + .28*sin(an2*3. + h2.z*6.) + .16*sin(an2*5. + h2.x*9.)));
      if (g > best) { best = g; nn = normalize(vec3(d / sz + (h2.xy - .5)*1.6, .7)); } }
    a = smoothstep(0., .28, best); li = vec3(sat(nn.x*.8 + .25), sat(nn.y*.8 + .25), sat(-nn.x*.8 + .25)); ax = vec3(sat(-nn.y*.6 + .15), sat(nn.z), .12);
  } else if (uKind == 7) {                                      // water sheet torn into ligaments, root at bottom
    float y = vUv.y, x = q.x; vec4 n0 = N(vec3(x*.35, y*.5, .17)); x += (n0.r - .5)*.7*y; float w = mix(.16, .80, pow(y, .8));
    vec4 n = N(vec3(x / w * .62, y*.34, .5)), n2 = N(vec3(x / w * 1.5, y*1.1, .8));
    float sh = 1. - smoothstep(.55, 1., abs(x) / w); float th = mix(.36, .86, pow(y, .8)); float g = n.g*.62 + n2.g*.38;
    a = smoothstep(th, th + .10, g*1.06) * sh * (1. - smoothstep(.72, .97, y)) * smoothstep(0., .06, y) * mix(.9, .6, y); a *= rim;
    float gx = N(vec3((x + .03) / w * 1.5, y*1.1, .8)).g - n2.g; li = vec3(sat(.55 - gx*6.), .95, sat(.55 + gx*6.)); ax = vec3(.4, .65, 1.);
  } else {                                      // droplet spray
    float hl = 0.;
    for (int i = 0; i < 60; i++) { vec3 h = h3(ivec3(i, 5, 77)), h2 = h3(ivec3(i, 11, 77)); float an = h.x*6.2831853, rr = pow(h.y, .7)*.88; vec2 dr = vec2(cos(an), sin(an)), d = q - dr*rr; float sz = mix(.008, .030, h.z*h.z); d = vec2(dot(d, dr) / mix(1., 3., h2.y), dot(d, vec2(-dr.y, dr.x))); float g = 1. - length(d) / sz; a = max(a, smoothstep(0., .5, g)); hl = max(hl, smoothstep(.3, .9, 1. - length(d - vec2(sz*.2)) / (sz*.6))); }
    li = vec3(.35 + .65*hl); ax = vec3(.35, .5 + .5*hl, 1.);
  }
  gl_FragColor = vec4(li, a); aux = vec4(ax, sat(e)); }`;

const sheet = (n) => ({ blast_a: new URL('./assets/blast_a.webp', import.meta.url), blast_b: new URL('./assets/blast_b.webp', import.meta.url), blast_c: new URL('./assets/blast_c.webp', import.meta.url),
  smoke_a: new URL('./assets/smoke_a.webp', import.meta.url), smoke_b: new URL('./assets/smoke_b.webp', import.meta.url), smoke_c: new URL('./assets/smoke_c.webp', import.meta.url),
  jet_a: new URL('./assets/jet_a.webp', import.meta.url), jet_b: new URL('./assets/jet_b.webp', import.meta.url), jet_c: new URL('./assets/jet_c.webp', import.meta.url),
  spray_a: new URL('./assets/spray_a.webp', import.meta.url), spray_b: new URL('./assets/spray_b.webp', import.meta.url), spray_c: new URL('./assets/spray_c.webp', import.meta.url) })[n].href;

export async function bakeAtlas(renderer, { size = 192, blast = 320, noise = 64 } = {}) {
  const loader = new THREE.TextureLoader(), load = (n) => Promise.all(['a', 'b', 'c'].map((k) => loader.loadAsync(sheet(`${n}_${k}`)))), names = ['smoke', 'jet', 'spray', 'blast'], sheets = await Promise.all(names.map(load));
  const old = { rt: renderer.getRenderTarget(), auto: renderer.autoClear, tm: renderer.toneMapping }; renderer.autoClear = false; renderer.toneMapping = THREE.NoToneMapping;
  const q = new FullScreenQuad(), mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const nrt = new THREE.WebGL3DRenderTarget(noise, noise, noise, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  nrt.texture.wrapR = THREE.RepeatWrapping;
  const nm = mk(NOISE, { uZ: { value: 0 } }); q.material = nm;
  for (let z = 0; z < noise; z++) { nm.uniforms.uZ.value = (z + .5) / noise; renderer.setRenderTarget(nrt, z); q.render(renderer); }

  const rt = arrayTarget(size, BOOK.total), big = arrayTarget(blast, BOOK.blastN);
  const flat = mk(FLAT, { uN: { value: nrt.texture }, uKind: { value: 0 }, uT: { value: 0 }, uSeed: { value: 0 } }), pack = mk(PACK, { tA: { value: null }, tB: { value: null }, tC: { value: null }, uGrid: { value: new THREE.Vector2() }, uTile: { value: 0 }, uIn: { value: 0 } });
  q.material = pack; sheets.forEach((t, s) => { const n = names[s], hero = n === 'blast', count = hero ? BOOK.blastN : BOOK[n + 'N'] * BOOK[n + 'V'], u = pack.uniforms, tile = t[0].image.width / 8; [u.tA.value, u.tB.value, u.tC.value] = t; u.uGrid.value.set(8, Math.ceil(count / 8)); u.uIn.value = .75 / tile;
    for (let i = 0; i < count; i++) { u.uTile.value = i; renderer.setRenderTarget(hero ? big : rt, (hero ? 0 : BOOK[n]) + i); q.render(renderer); } t.forEach((x) => x.dispose()); });
  q.material = flat; const draw = (layer, kind, t, seed) => { const u = flat.uniforms; u.uKind.value = kind; u.uT.value = t; u.uSeed.value = seed; renderer.setRenderTarget(rt, layer); q.render(renderer); };
  for (let i = 0; i < BOOK.flameN; i++) draw(BOOK.flame + i, 2, i / BOOK.flameN, 1);
  for (let i = 0; i < BOOK.starN; i++) draw(BOOK.star + i, 3, 0, i + 1);
  [BOOK.glow, BOOK.chips, BOOK.splash, BOOK.drops].forEach((l, i) => draw(l, 5 + i, 0, 2));

  mipmap(renderer, rt); mipmap(renderer, big);
  renderer.setRenderTarget(old.rt); renderer.autoClear = old.auto; renderer.toneMapping = old.tm; nm.dispose(); pack.dispose(); flat.dispose(); q.dispose();
  return { lit: rt.textures[0], aux: rt.textures[1], blastLit: big.textures[0], blastAux: big.textures[1], noise: nrt.texture, dispose() { rt.dispose(); big.dispose(); nrt.dispose(); } };
}
