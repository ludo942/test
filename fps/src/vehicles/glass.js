import * as THREE from 'three';
import { sheen } from './sheen.js';

// Car glass that remembers its hits. Every pane of every car is drawn by one instanced mesh per kind; the hits sit in one small float texture, a row per car:
// first a texel per pane [hits shown, broken, haze, seed], then its hits [x, y in metres on the pane, seed, reach].
export const PANES = 8, CRACKS = { low: [6, 3], high: [9, 4] };              // cracks kept per windscreen and per side window
const FULL = [7, 4], HARD = 2.4, REACH = [.32, .5], SIDE_REACH = [.22, .34];  // hits a pane survives, how much longer armoured glass lasts, first and last length of a crack in metres

export function createGlass(ctx, material, cap, low) {
  const [WS, SD] = CRACKS[low ? 'low' : 'high'], width = PANES + WS * 2 + SD * (PANES - 2), rows = cap + 1, data = new Float32Array(width * rows * 4), tex = new THREE.DataTexture(data, width, rows, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
  const base = (p) => p < 2 ? PANES + p * WS : PANES + WS * 2 + (p - 2) * SD, room = (p) => p < 2 ? WS : SD, uniforms = { uHits: { value: tex }, uGlow: { value: 1 } }, free = Array.from({ length: cap }, (_, i) => cap - 1 - i);
  const mat = material.clone(), prev = material.onBeforeCompile; mat.name = 'car_glass_live'; mat.side = THREE.DoubleSide;
  mat.onBeforeCompile = function (s, r) {
    prev.call(this, s, r); Object.assign(s.uniforms, uniforms); sheen(s, '1. - gW', true);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aPane; attribute vec2 aSize; attribute float aSlot; varying vec2 vP; flat varying vec2 vHalf; flat varying ivec2 vId;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = aPane.yz; vHalf = aSize; vId = ivec2(int(aPane.x + .5), int(aSlot + .5));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform highp sampler2D uHits; uniform float uGlow; varying vec2 vP; flat varying vec2 vHalf; flat varying ivec2 vId;
float gH(float a, float b) { return fract(sin(a * 12.9898 + b * 78.233) * 43758.5453); }
float gN(float x, float s) { float i = floor(x), f = fract(x); return mix(gH(i, s), gH(i + 1., s), f) - .5; }
float gL(float d, float w, float px) { float q = max(w, px * .3); return (1. - smoothstep(q, q + px * .8, d)) * mix(.8, 1., clamp(w / q, 0., 1.)); }
// distance to the border of the nearest shard of a crazed sheet, and that shard's number
vec2 gDice(vec2 p) { vec2 b = floor(p), f = p - b; float d1 = 9., d2 = 9., id = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), c = b + g, o = g + vec2(gH(c.x, c.y), gH(c.y, c.x + 7.)) - f; float d = dot(o, o); if (d < d1) { d2 = d1; d1 = d; id = gH(c.x + 3., c.y); } else d2 = min(d2, d); } return vec2(sqrt(d2) - sqrt(d1), id); }
// one hit: a hole, a frosted collar, tapering forked spokes of unequal length, a few broken arcs close in. Real sizes up close; from afar fewer, longer, softer lines.
vec3 gCrack(vec2 p, vec4 h, float px) {
  vec2 q = p - h.xy; float r = length(q); if (r > h.w * 1.15) return vec3(0.); float far = smoothstep(.004, .013, px), gone = smoothstep(.05, .1, px), reach = h.w * mix(.8, 1.12, far), n = 10. + floor(gH(h.z, 1.) * 4.), a = (atan(q.y, q.x) / 6.28318 + .5) * n, best = 0.;
  for (int j = -1; j <= 1; j++) {
    float k = mod(floor(a) + float(j), n), c = k + .5 + (gH(k, h.z) - .5) * .8, odd = mod(k, 2.), len = reach * (.3 + .7 * gH(k + 5., h.z)) * mix(1., odd > .5 ? .62 : 1.08, far); float da = a - c; da -= n * floor(da / n + .5); if (r > len) continue;
    float off = da / n * 6.28318 * r + (gN(r * 13., k + h.z * 9.) * .03 + gN(r * 47., k + h.z) * .007) * smoothstep(.01, .14, r), run = r / len, fade = sqrt(1. - run); best = max(best, gL(abs(off), max(.0013 * (1.15 - run), px * .22 * far), px) * fade);
    float side = gH(k, 7. + h.z) > .5 ? 1. : -1., rb = len * (.22 + .3 * gH(k, h.z + 2.)), rc = len * (.55 + .2 * gH(k, h.z + 3.)); if (r > rb) best = max(best, gL(abs(off - side * (r - rb) * .42), .0009 * (1.1 - run), px) * fade * mix(.75, .4, far)); if (r > rc) best = max(best, gL(abs(off + side * (r - rc) * .6), .0007, px) * fade * .6 * (1. - far)); }
  float f = fract(a) - .5, id = floor(a), chord = r * cos(f / n * 6.28318), web = 0.; for (int m = 0; m < 3; m++) { float g = float(m), R = (.034 + .03 * g + .008 * g * g) * (.8 + .4 * gH(id, h.z + g * 3.)); if (gH(id + g * 5., h.z + 4.) < .72 - .16 * g) web = max(web, gL(abs(chord - R + gN(f * 5., id + g) * .006), .0009, px) * (.75 - .15 * g)); }
  float rag = r * (.82 + .4 * gH(floor(a * 2.), h.z)), hr = max(.0095, px * .8), fr = max(.027, px * 1.25), hole = 1. - smoothstep(hr, hr + px * .7 + .001, rag), frost = (1. - smoothstep(fr * .75, fr * 1.25 + px * .5, rag)) * (.62 + .3 * gH(floor(q.x * 330.), floor(q.y * 330.)) * (1. - far));
  return vec3(max(best, web * (1. - far)) * (1. - gone) * (1. - hole), max(frost, mix(.1, .16, far) * exp(-r * 7.) + gone * .3 * (1. - smoothstep(0., reach * .7, r))), hole);
}`).replace('#include <color_fragment>', `#include <color_fragment>
vec3 gC = vec3(0.); float gHaze = 0., gRim = 0., gDie = 0.; {
  vec4 m = texelFetch(uHits, vId, 0); if (m.x > .5 || m.y > .5) {
    float px = max(length(fwidth(vP)) * .72, .0005), ed = min(vHalf.x - abs(vP.x), vHalf.y - abs(vP.y)); vec2 die = px < .007 && (m.y > .5 || m.z > .1) ? gDice(vP * 82. + m.w * 9.) : vec2(.5); float fine = 1. - smoothstep(.0035, .007, px);
    if (m.y > .5) { float u = (abs(vP.x) / vHalf.x > abs(vP.y) / vHalf.y ? vP.y : vP.x) * 9. + m.w * 17., deep = .012 + .055 * pow(gN(u, m.w) + .5, 2.) + .012 * gN(u * 5., m.w + 2.); float keep = ed < .009 ? 1. : mix(step(ed, deep * .8), step(ed / deep, .25 + die.y), fine); if (keep < .5) discard; gRim = mix(.5, .35 + .4 * die.y, fine); gDie = fine * (1. - smoothstep(.02, .09, die.x)); }
    int n = int(m.x + .5), b = vId.x < 2 ? ${PANES} + vId.x * ${WS} : ${PANES + WS * 2} + (vId.x - 2) * ${SD}; for (int i = 0; i < ${Math.max(WS, SD)}; i++) { if (i >= n) break; vec4 h = texelFetch(uHits, ivec2(b + i, vId.y), 0); vec3 c = gCrack(vP, h, px); gC.xy = 1. - (1. - gC.xy) * (1. - c.xy); gC.z = max(gC.z, c.z);
      if (i == 0 && m.y < .5 && m.z > .42) { vec2 e = vP - h.xy - vec2(.03, -.02); float ang = atan(e.y, e.x) * 1.6, cut = (.05 + .07 * m.z) * (.75 + .6 * (gN(ang + 5., h.z) + .5)); if (length(e) < cut) discard; gRim = max(gRim, (1. - smoothstep(cut, cut + .012 + px, length(e))) * .6); } }
    gHaze = max(gHaze, m.y > .5 ? 0. : m.z * mix(.5, .55 + .45 * die.y, fine)); gDie = max(gDie, m.z * fine * (1. - smoothstep(.02, .085 + px * 3., die.x)) * .55); } }
float gW = clamp(max(max(gC.x, gC.y), max(gRim, gDie)) + gHaze * .4, 0., 1.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.19, .21, .225), gW);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .42, gW);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(.62, .7, .78) * uGlow * (gC.x * .034 + gC.y * .016 + gRim * .014 + gDie * .016 + gHaze * .006);')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = max(gl_FragColor.a, clamp(gC.x * .78 + gC.y * .66 + gRim * .85 + gDie * .5 + gHaze * .42, 0., .94)); if (gC.z > .01) gl_FragColor = vec4(gl_FragColor.rgb * (1. - gC.z), max(gl_FragColor.a, gC.z * .97));');
  };
  mat.customProgramCacheKey = () => `car-glass-night-${WS}-${SD}`;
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
