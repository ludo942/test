import * as THREE from 'three';

// Car glass that remembers its hits. Every pane of every car is drawn by one instanced mesh per kind; the hits sit in one small float texture, a row per car:
// first a texel per pane [hits shown, broken, haze, seed], then its hits [x, y in metres on the pane, seed, reach].
export const PANES = 8, CRACKS = { low: [6, 3], high: [9, 4] };              // cracks kept per windscreen and per side window
const FULL = [7, 4], HARD = 2.4, REACH = [.34, .62], SIDE_REACH = [.26, .4];  // hits a pane survives, how much longer armoured glass lasts, first and last length of a crack in metres

export function createGlass(ctx, material, cap, low) {
  const [WS, SD] = CRACKS[low ? 'low' : 'high'], width = PANES + WS * 2 + SD * (PANES - 2), rows = cap + 1, data = new Float32Array(width * rows * 4), tex = new THREE.DataTexture(data, width, rows, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
  const base = (p) => p < 2 ? PANES + p * WS : PANES + WS * 2 + (p - 2) * SD, room = (p) => p < 2 ? WS : SD, uniforms = { uHits: { value: tex }, uGlow: { value: 1 } }, free = Array.from({ length: cap }, (_, i) => cap - 1 - i);
  const mat = material.clone(), prev = material.onBeforeCompile; mat.name = 'car_glass_live'; mat.side = THREE.DoubleSide;
  mat.onBeforeCompile = function (s, r) {
    prev.call(this, s, r); Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aPane; attribute vec2 aSize; attribute float aSlot; varying vec2 vP; flat varying vec2 vHalf; flat varying ivec2 vId;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = aPane.yz; vHalf = aSize; vId = ivec2(int(aPane.x + .5), int(aSlot + .5));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform highp sampler2D uHits; uniform float uGlow; varying vec2 vP; flat varying vec2 vHalf; flat varying ivec2 vId;
float gH(float a, float b) { return fract(sin(a * 12.9898 + b * 78.233) * 43758.5453); }
float gN(float x, float s) { float i = floor(x), f = fract(x); return mix(gH(i, s), gH(i + 1., s), f) - .5; }
float gL(float d, float w, float px) { float q = max(w, px * .3); return (1. - smoothstep(q, q + px * .8, d)) * mix(.8, 1., clamp(w / q, 0., 1.)); }
// one hit: crushed core, crooked spokes with a fork each, straight chords between the spokes
vec3 gCrack(vec2 p, vec4 h, float px) {
  vec2 q = p - h.xy; float r = length(q); if (r > h.w * 1.05) return vec3(0.); float far = smoothstep(.005, .016, px), n = (far > .6 ? 6. : 8.) + floor(gH(h.z, 1.) * 4.), a = (atan(q.y, q.x) / 6.28318 + .5) * n, best = 0.;
  for (int j = -1; j <= 1; j++) {
    float k = mod(floor(a) + float(j), n), c = k + .5 + (gH(k, h.z) - .5) * .7; float da = a - c; da -= n * floor(da / n + .5); float off = da / n * 6.28318 * r + gN(r * 21., k + h.z * 9.) * .022 * smoothstep(.0, .12, r), len = h.w * (.42 + .58 * gH(k + 5., h.z)), w = .0026 * (1.2 - r / len);
    if (r < len) best = max(best, gL(abs(off), w, px)); float rb = len * (.3 + .3 * gH(k, h.z + 2.)); if (r > rb && r < len * .92) best = max(best, gL(abs(off - (r - rb) * (gH(k, 7.) > .5 ? .55 : -.55)), w * .7, px) * .7 * (1. - far)); }
  float f = fract(a) - .5, id = floor(a), chord = r * cos(f / n * 6.28318), web = 0.; for (int m = 0; m < 3; m++) { float g = float(m), R = h.w * (.17 + .17 * g + .05 * g * g) * (.88 + .24 * gH(id, h.z + g * 3.)); if (gH(id + g * 5., h.z + 4.) < .8 - .22 * g) web = max(web, gL(abs(chord - R + gN(f * 5., id + g) * .008), .0018, px) * (.7 - .12 * g) * (m == 1 ? 1. - far * .35 : 1. - far)); }
  float hole = 1. - smoothstep(max(.011, px * .55), max(.011, px * .55) + px * .8, r), crush = (1. - smoothstep(max(.016, px), .036 + px * 1.7, r)) * (.55 + .35 * gH(floor(q.x * 260.), floor(q.y * 260.))); return vec3(max(best, web), max(crush, .16 * exp(-r * 9.) * step(r, h.w)), hole);
}`).replace('#include <color_fragment>', `#include <color_fragment>
vec3 gC = vec3(0.); float gHaze = 0., gRim = 0.; {
  vec4 m = texelFetch(uHits, vId, 0); if (m.x > .5 || m.y > .5) {
    float px = max(length(fwidth(vP)) * .72, .0008), ed = min(vHalf.x - abs(vP.x), vHalf.y - abs(vP.y));
    if (m.y > .5) { float u = (abs(vP.x) / vHalf.x > abs(vP.y) / vHalf.y ? vP.y : vP.x) * 11. + m.w * 17., t = abs(fract(u) - .5) * 2., jag = .012 + (.02 + .075 * gH(floor(u), m.w)) * t; if (ed > jag) discard; gRim = 1. - smoothstep(0., px * 1.4 + .003, jag - ed); gHaze = .5; }
    int n = int(m.x + .5), b = vId.x < 2 ? ${PANES} + vId.x * ${WS} : ${PANES + WS * 2} + (vId.x - 2) * ${SD}; for (int i = 0; i < ${Math.max(WS, SD)}; i++) { if (i >= n) break; vec3 c = gCrack(vP, texelFetch(uHits, ivec2(b + i, vId.y), 0), px); gC.xy = 1. - (1. - gC.xy) * (1. - c.xy); gC.z = max(gC.z, c.z); }
    gHaze = max(gHaze, m.z * (.6 + .4 * gH(floor(vP.x * 90.), floor(vP.y * 90.)))); } }
float gW = clamp(max(gC.x, gC.y) + gHaze * .22 + gRim, 0., 1.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .47, .5), gW);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .55, gW);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(.62, .74, .86) * uGlow * (gC.x * .085 + gC.y * .06 + gRim * .07 + gHaze * .012);')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = max(gl_FragColor.a, clamp(gC.x * .88 + gC.y * .8 + gRim * .8 + gHaze * .2, 0., .96)); if (gC.z > .01) gl_FragColor = vec4(gl_FragColor.rgb * (1. - gC.z), max(gl_FragColor.a, gC.z * .97));');
  };
  mat.customProgramCacheKey = () => `car-glass-${WS}-${SD}`;
  const at = (c, p) => (c.slot * width + p) * 4;
  const api = {
    material: mat, texture: tex, uniforms, blank: cap,
    // Splits the glass of a car into its panes: 0 windscreen, 1 rear, then the side panes. Adds the attributes the shader reads and returns what the ray test needs.
    prepare(g) {
      const n = g.attributes.position.count, P = g.attributes.position.array, U = g.attributes.uv.array, N = g.attributes.normal.array, I = g.index.array, up = new Int32Array(n).map((_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
      for (let i = 0; i < I.length; i += 3) { up[find(I[i])] = find(I[i + 1]); up[find(I[i + 1])] = find(I[i + 2]); } const sets = new Map(); for (let i = 0; i < n; i++) { const r = find(i); if (!sets.has(r)) sets.set(r, []); sets.get(r).push(i); }
      const pane = new Float32Array(n * 3), size = new Float32Array(n * 2), info = []; for (const v of sets.values()) { let u0 = 1e9, u1 = -1e9, w0 = 1e9, w1 = -1e9, nx = 0, nz = 0, x = 0, z = 0; for (const i of v) { u0 = Math.min(u0, U[i * 2]); u1 = Math.max(u1, U[i * 2]); w0 = Math.min(w0, U[i * 2 + 1]); w1 = Math.max(w1, U[i * 2 + 1]); nx += N[i * 3]; nz += N[i * 3 + 2]; x += P[i * 3] / v.length; z += P[i * 3 + 2] / v.length; }
        const corner = (a, b) => { let k = v[0], d = 1e9; for (const i of v) { const q = Math.hypot((U[i * 2] - u0) / (u1 - u0) - a, (U[i * 2 + 1] - w0) / (w1 - w0) - b); if (q < d) { d = q; k = i; } } return k; }, gap = (i, j) => Math.hypot(P[i * 3] - P[j * 3], P[i * 3 + 1] - P[j * 3 + 1], P[i * 3 + 2] - P[j * 3 + 2]);
        info.push({ v, u0, u1, w0, w1, x, z, side: Math.abs(nx) > Math.abs(nz), front: nz < 0, W: gap(corner(0, .5), corner(1, .5)), H: gap(corner(.5, 0), corner(.5, 1)) }); }
      const sides = info.filter((p) => p.side).sort((a, b) => a.x - b.x || a.z - b.z).sort((a, b) => Math.sign(a.x) - Math.sign(b.x) || a.z - b.z); info.forEach((p) => { p.id = p.side ? Math.min(PANES - 1, 2 + sides.indexOf(p)) : p.front ? 0 : 1; });
      for (const p of info) for (const i of p.v) { pane[i * 3] = p.id; pane[i * 3 + 1] = ((U[i * 2] - p.u0) / (p.u1 - p.u0) - .5) * p.W; pane[i * 3 + 2] = ((U[i * 2 + 1] - p.w0) / (p.w1 - p.w0) - .5) * p.H; size[i * 2] = p.W / 2; size[i * 2 + 1] = p.H / 2; }
      g.setAttribute('aPane', new THREE.BufferAttribute(pane, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(size, 2)); g.setAttribute('aSlot', new THREE.InstancedBufferAttribute(new Float32Array(cap).fill(cap), 1).setUsage(THREE.DynamicDrawUsage)); g.deleteAttribute('uv');
      return { panes: info.map(({ id, x, z, W, H, side }) => ({ id, x, z, W, H, side })), tag: (i) => 1 + pane[i * 3], coord: (h) => { const w = 1 - h.u - h.v; return [pane[h.a * 3 + 1] * w + pane[h.b * 3 + 1] * h.u + pane[h.c * 3 + 1] * h.v, pane[h.a * 3 + 2] * w + pane[h.b * 3 + 2] * h.u + pane[h.c * 3 + 2] * h.v]; } };
    },
    take(c) { c.slot = free.pop() ?? cap; c.gone = 0; c.wear = new Float32Array(PANES); data.fill(0, c.slot * width * 4, (c.slot + 1) * width * 4); if (c.slot < cap) tex.needsUpdate = true; },
    give(c) { if (c.slot < cap) free.push(c.slot); c.slot = cap; },
    // One more round through a pane. Returns true when it falls out.
    hit(c, p, x, y, force = 1) {
      if (c.gone >> p & 1 || c.slot >= cap) return false; const o = at(c, p), side = p > 1, max = room(p), full = FULL[+side] * (c.spec.boss ? HARD : 1); c.wear[p] += force; const k = Math.min(1, c.wear[p] / full), n = data[o], [r0, r1] = side ? SIDE_REACH : REACH;
      let i = n; if (n >= max) { i = 0; let d = 1e9; for (let j = 0; j < max; j++) { const q = (c.slot * width + base(p) + j) * 4, e = Math.hypot(data[q] - x, data[q + 1] - y); if (e < d) { d = e; i = j; } } } else data[o] = n + 1;
      const q = (c.slot * width + base(p) + i) * 4; if (i === n || c.spec.boss) { data[q] = x; data[q + 1] = y; data[q + 2] = Math.random() * 40; } data[q + 3] = Math.min(r1, (r0 + (r1 - r0) * k) * (.85 + Math.random() * .3) * Math.sqrt(force)); for (let j = 0; j < data[o]; j++) { const e = (c.slot * width + base(p) + j) * 4 + 3; data[e] = Math.min(r1, data[e] * 1.09); }
      data[o + 2] = k * k * .9; data[o + 3] = c.id * .37 % 1 + p; tex.needsUpdate = true; if (c.wear[p] < full) return false; api.smash(c, p); return true;
    },
    smash(c, p) { if (c.gone >> p & 1) return false; c.gone |= 1 << p; if (c.slot < cap) { const o = at(c, p); data[o] = Math.min(data[o], 2); data[o + 1] = 1; data[o + 3] = c.id * .37 % 1 + p; tex.needsUpdate = true; } return true; },
    dispose() { tex.dispose(); mat.dispose(); },
  };
  return api;
}
