import * as THREE from 'three';
import { SHADE, DEPTH, FOG } from './env.js';
import { BOOK } from './atlas.js';

const VERT = /* glsl */`
#include <common>
#include <fog_pars_vertex>
${SHADE}
attribute vec4 iPos, iAxis, iTex, iMix, iCol, iMisc;
varying vec2 vUv, vWarp; varying vec4 vFrame, vMix, vMisc; varying vec3 vSun, vTop, vBot, vSide, vPt, vL, vAlb; varying float vZ, vSeed;
void main(){
  vSeed = iTex.x; vec4 mv = modelViewMatrix * vec4(iPos.xyz, 1.); vec2 c = position.xy; float s = sin(iTex.x), k = cos(iTex.x); vec2 rx = vec2(k, s), ry = vec2(-s, k); float sz = iPos.w; vec3 off; vec3 fwd = vec3(0., 0., 1.);
  if (iAxis.w > 0.) {
    vec3 ax = normalize((modelViewMatrix * vec4(iAxis.xyz, 0.)).xyz), to = normalize(-mv.xyz), sd = cross(ax, to); float l = length(sd); sd /= max(l, 1e-3);
    float len = iAxis.w; off = ax * (c.x + 1.) * len + sd * c.y * sz; vec2 a2 = normalize(ax.xy + vec2(1e-4, 0.)); rx = a2; ry = normalize(sd.xy + vec2(0., 1e-4));
  } else off = vec3(rx * c.x + ry * c.y, 0.) * sz;
  mv.xyz += off; vec4 mvPosition = mv; vec4 worldPosition = vec4(uV2W * mv.xyz + cameraPosition, 1.); vec3 transformed = worldPosition.xyz;
  gl_Position = projectionMatrix * mv; vZ = -mv.z; vUv = uv; if (iMisc.w > .5) { if (iAxis.w > 0.) vUv.y = 1. - vUv.y; else vUv.x = 1. - vUv.x; }
  float f0 = floor(iTex.z), f1 = min(f0 + 1., iTex.w - 1.); if (iMisc.z > .5) f1 = mod(f0 + 1., iTex.w); vFrame = vec4(iTex.y + f0, iTex.y + f1, fract(iTex.z), iCol.w);
  bool hero = iTex.y > 999.; if (hero && iAxis.w > 0.) { vUv = vec2(iMisc.w > .5 ? 1. - uv.y : uv.y, uv.x); vec2 q = rx; rx = ry; ry = q; }
  vMix = iMix; vMisc = iMisc; vAlb = iCol.rgb; vec3 X = vec3(rx, 0.), Y = vec3(ry, 0.);
  vL = vec3(dot(uSunV, X), dot(uSunV, Y), uSunV.z); if (iMisc.w > .5) { if (iAxis.w > 0. && !hero) vL.y = -vL.y; else vL.x = -vL.x; }
  vSun = uSunC * iMix.w; vTop = ambient(uV2W * Y); vBot = ambient(uV2W * -Y); vSide = ambient(uV2W * fwd);
  vPt = vec3(0.); for (int i = 0; i < 3; i++) { vec3 d = uPL[i].xyz - mv.xyz; float r2 = dot(d, d); float w = max(1. - r2 / (uPL[i].w*uPL[i].w), 0.); vPt += uPC[i] * (i == 0 ? .12 : 1.) * w * w / (r2 + sz*sz*.5 + .05); }
  vPt = vPt / (1. + max(vPt.r, max(vPt.g, vPt.b)) / (uLum * 2.2));
  if (hero) vPt *= .12;
  #include <fog_vertex>
}`;
const FRAG = /* glsl */`
precision highp sampler2DArray; precision highp sampler3D;
#include <common>
#include <fog_pars_fragment>
${SHADE} ${DEPTH}
uniform sampler2DArray tLit, tAux, tBigL, tBigA; uniform float uNear;
varying vec2 vUv; varying vec4 vFrame, vMix, vMisc; varying vec3 vSun, vTop, vBot, vSide, vPt, vL, vAlb; varying float vZ, vSeed; uniform sampler3D tNoise;
vec3 fire(float e, float t){ vec3 c = mix(vec3(1., .17, .022), vec3(1., .27, .04), smoothstep(.05, .45, t)); c = mix(c, vec3(1., .44, .12), smoothstep(.4, .95, t)); c = mix(c, vec3(1., .74, .42), smoothstep(.95, 1.9, t)); c = mix(c, vec3(1., .90, .74), smoothstep(1.9, 3., t)); return c * e * e * 1.5; }
void main(){
  float fade = 1.;
  #ifndef VIEW
  if (uHasDepth > .5) { float dz = sceneZ() - vZ; if (dz < 0.) discard; fade *= smoothstep(0., 1., dz / vFrame.w); }
  #endif
  fade *= smoothstep(uNear, uNear * 4., vZ);
  vec4 A, B; float under = 0.;
  // While the ball still doubles in size per frame a cross-fade would show both outlines, so early frames switch instead.
  // The simulated ball gives the shape. Noise finer than its grid tears the outline and decides what burns: white core first, then flame, then soot closing in from outside.
  if (vFrame.x > 999.) { float z = vFrame.x < 1010. ? step(.5, vFrame.z) : vFrame.z, F = vFrame.x - 1000. + vFrame.z, young = 1. - smoothstep(15., 21., F);
    vec4 n1 = texture(tNoise, vec3(vUv * 1.3, F * .012 + vSeed)), n2 = texture(tNoise, vec3(vUv * 3.6 + n1.ra * .12, F * .022 + vSeed * 1.7)), n3 = texture(tNoise, vec3(vUv * 8.5 + n2.ra * .10, F * .03 + vSeed * 2.3));
    vec2 w = ((n1.ra - .5) * .085 + (n2.ra - .5) * .045 + (n3.ra - .5) * .016) * smoothstep(2., 9., F) * (1. - .6 * smoothstep(24., 40., F)); w.y *= smoothstep(.02, .2, vUv.y);
    vec3 p = vec3(vUv + w, vFrame.x - 1000.), q = vec3(vUv + w, vFrame.y - 1000.); A = mix(texture(tBigL, p), texture(tBigL, q), z); B = mix(texture(tBigA, p), texture(tBigA, q), z); B.a = pow(B.a, 1.8);
    // The ball leaves soot lit by what still burns under it: warm at the foot, cold and thinner toward the top, frayed at the rim.
    { float late = smoothstep(12., 19., F), up = vUv.y + (n2.b - .5) * .22 + (n1.g - .5) * .16; under = late * exp(-max(up - .10, 0.) * 5.5) * (1. - .92 * smoothstep(20., 32., F)); B.a *= mix(1., smoothstep(.62, .16, up), late); A.a = mix(A.a, pow(A.a, 1.7) * mix(1., .72, smoothstep(.45, .95, up)), smoothstep(16., 24., F)); }
    if (young > 0.) { float lod = log2(float(textureSize(tBigL, 0).x)) - 4., in0 = mix(textureLod(tBigL, p, lod).a, textureLod(tBigL, q, lod).a, z), grain = n2.b * .5 + n3.b * .34 + n3.a * .16;
      A.a *= mix(1., smoothstep(.04, .34, in0 * 1.5 - grain * .62), young * smoothstep(3., 9., F)) * mix(1., smoothstep(.03, .15, vUv.y + (grain - .5) * .22), young);
      vec2 c = (vUv - vec2(.5, .27)) * vec2(1., 1.15); float core = exp(-dot(c, c) * 24.) * (1. - smoothstep(5., 13., F)), heat = in0 * .95 + (n1.g - .5) * 1.1 + (n2.b - .5) * .8 + (n3.b - .5) * .42 + (B.a - .35) * .3, cold = mix(-.45, .72, smoothstep(3., 18., F)), e = smoothstep(cold, cold + .95, heat);
      e *= mix(1., .5 + .8 * smoothstep(.3, .75, n1.g * .4 + grain * .6), smoothstep(5., 10., F)) * mix(.62, 1., clamp((uFire - 1.) / 1.6, 0., 1.));
      B.a = mix(B.a, e * mix(.52, .33, smoothstep(3., 9., F)) + core * 1.15, young) * mix(1., A.a, young); } }
  else { A = texture(tLit, vec3(vUv, vFrame.x)); B = texture(tAux, vec3(vUv, vFrame.x)); if (vFrame.z > .01 && vFrame.y != vFrame.x) { A = mix(A, texture(tLit, vec3(vUv, vFrame.y)), vFrame.z); B = mix(B, texture(tAux, vec3(vUv, vFrame.y)), vFrame.z); } }
  float a = clamp(A.a * vMisc.x, 0., 1.) * vMix.x * fade; float em = B.a * vMix.y;
  if (a + em < .003) discard;
  vec3 w = vL * vL; float back = max(-vL.z, 0.);
  float sun = w.x * (vL.x > 0. ? A.r : A.b) + w.y * (vL.y > 0. ? A.g : B.r) + w.z * (vL.z > 0. ? B.g : B.b * (1. + 2.2*back*back));
  vec3 lit = vSun * sun + (vTop * A.g + vBot * B.r + vSide * (A.r + A.b + B.g * 2.)) * .25 + vPt * (B.g * .7 + B.b * .3);
  vec3 col = vAlb * lit * a; if (under > 0.) col += vec3(1., .40, .10) * (B.r * 1.1 + B.g * .35) * under * a * uLum * uFire * .55;
  if (vMisc.y > 0.) { float g = B.b; col += (vTop * .5 + vSide * .3 + vSun * (g*g*.5 + pow(max(-vL.z, 0.), 6.) * 1.6)) * a * vMisc.y; }
  // Pure light sources carry no opacity, so their density slot holds a colour-temperature floor instead.
  float t = em; t *= vMix.z; col += fire(t, t + (vMix.x > 0. ? 0. : vMisc.x - 1.)) * uLum * (vFrame.x > 999. ? uFire : sqrt(uFire)) * fade * step(.0001, em) * 1.0;
  gl_FragColor = vec4(col, a);
  ${FOG}
}`;

const F = 24;   // floats per instance
export function createSprites(frame, atlas, cap, { view = false, thinnest = 0 } = {}) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * F), F).setUsage(THREE.DynamicDrawUsage); ['iPos', 'iAxis', 'iTex', 'iMix', 'iCol', 'iMisc'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, 4, i * 4))); g.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, defines: view ? { VIEW: 1 } : {}, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...frame.u, tLit: { value: atlas.lit }, tAux: { value: atlas.aux }, tBigL: { value: atlas.blastLit }, tBigA: { value: atlas.blastAux }, tNoise: { value: atlas.noise }, uNear: { value: view ? .02 : .12 } },
    depthWrite: false, depthTest: true, transparent: true, side: THREE.DoubleSide, fog: !view, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, blendEquation: THREE.AddEquation });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 50; mesh.visible = false;

  const D = { size0: .2, size1: .4, grow: 2, life: 1, alpha: 1, tin: .04, fall: 1.4, drag: 2, buoy: 0, wind: 0, turb: 0, roll: 0, spin: 0, layer: BOOK.smoke, frames: BOOK.smokeN, f0: 0, f1: null, loop: 0, r: .5, g: .5, b: .5, em: 0, emFall: 0, pop: 0, heat: 1, sun: 1, soft: .4, dens: 1, water: 0, flip: 0, ax: 0, ay: 0, az: 0, len: 0, len1: 0, floor: -1e9, delay: 0, hold: 0, fp: 1, near: .8, vx: 0, vy: 0, vz: 0, x: 0, y: 0, z: 0 };
  const keys = Object.keys(D), pool = Array.from({ length: cap }, () => ({ ...D, age: 0, d2: 0, area: 0 })), order = new Array(cap); for (let i = 0; i < cap; i++) order[i] = pool[i]; let n = 0;
  return { mesh, get live() { return n; }, cap, layers: 0, windX: .5, windZ: .25,
    // Options are the keys of D. When full, the emission is dropped rather than stealing a visible sprite.
    emit(o) { if (n >= cap) return null; const p = order[n++]; for (let i = 0; i < keys.length; i++) p[keys[i]] = D[keys[i]]; for (const k in o) p[k] = o[k]; if (p.f1 === null) p.f1 = p.frames - 1; p.age = -p.delay; p.phase = (p.x * 7.3 + p.z * 3.1 + n * 1.7) % 6.283; return p; },
    clear() { n = 0; g.instanceCount = 0; mesh.visible = false; },
    update(dt, cam, tanHalf, budget) {
      const cx = cam.x, cy = cam.y, cz = cam.z, t = frame.u.uTime.value, wx = this.windX, wz = this.windZ;
      for (let i = n - 1; i >= 0; i--) {
        const p = order[i]; p.age += dt; if (p.age >= p.life) { order[i] = order[--n]; order[n] = p; continue; } if (p.age < 0) { p.d2 = 1e9; continue; }
        if (dt > 0) { const k = Math.exp(-p.drag * dt); p.vx = p.vx * k + (1 - k) * wx * p.wind; p.vz = p.vz * k + (1 - k) * wz * p.wind; p.vy = p.vy * k + p.buoy * dt;
          const T = p.turb; if (T) { p.vx += Math.sin(p.y * 1.9 + t * 1.3 + p.phase) * T * dt; p.vz += Math.cos(p.x * 1.7 + t * 1.1 + p.phase * 2) * T * dt; p.vy += Math.sin(p.x * 2.1 + p.z * 1.3 + t + p.phase) * T * .4 * dt; }
          p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.floor) { p.y = p.floor; if (p.vy < 0) p.vy = 0; } }
        const dx = p.x - cx, dy = p.y - cy, dz = p.z - cz; p.d2 = dx * dx + dy * dy + dz * dz;
      }
      for (let i = 1; i < n; i++) { const p = order[i], d = p.d2; let j = i - 1; while (j >= 0 && order[j].d2 < d) { order[j + 1] = order[j]; j--; } order[j + 1] = p; }
      // `near` is the share of the half-height a sprite may cover: closer than that it thins out instead of blinding the player.
      // A fireball (near > 2) is one card and is never traded away for the dust in front of it.
      // `thinnest`: wide cards fainter than this are not worth their fill, and flames are never dimmed by the smoke before them.
      // Fill-rate guard: walk front to back and fade out whatever lies behind the budgeted number of full-screen layers.
      let acc = 0; for (let i = n - 1; i >= 0; i--) { const p = order[i]; if (p.age < 0) { p.area = 0; continue; } const u = p.age / p.life, e = 1 - Math.pow(1 - u, p.grow), s = p.size0 + (p.size1 - p.size0) * e; p.cur = s; p.e = e; const q = Math.max(s, (p.len + p.len1) * .4), h = q / (Math.sqrt(p.d2) * tanHalf + .01), n1 = h > p.near ? Math.pow(p.near / h, 2.5) : 1; const life = Math.pow(1 - Math.max(0, u - p.hold) / (1 - p.hold), p.fall); if (n1 < .06 || (h > .22 && p.em === 0 && p.alpha * life * n1 < thinnest && p.age > p.tin)) { p.area = 0; continue; } if (p.near > 2) { p.area = 1; continue; } const f = Math.min(1, h); acc += f * f * (p.alpha > 0 ? 1 : .3); if (p.em > 0 && h < .6) p.area = n1; else p.area = n1 * Math.min(1, Math.max(0, (budget * 1.4 - acc) / (budget * .4))); } this.layers = acc;
      const a = buf.array; let o = 0, m = 0;
      for (let i = 0; i < n; i++) {
        const p = order[i]; if (p.age < 0 || p.area <= 0) continue; const u = p.age / p.life, env = p.area * Math.min(1, p.tin > 0 ? p.age / p.tin : 1) * Math.pow(1 - Math.max(0, u - p.hold) / (1 - p.hold), p.fall), al = p.alpha * env, em = p.em * env * Math.exp(-p.emFall * p.age) * (1 + p.pop * Math.exp(-24 * p.age)); if (al < .004 && em < .01) continue;
        const fr = p.loop ? (p.age * p.loop + p.f0) % p.frames : p.f0 + (p.f1 - p.f0) * (p.fp === 1 ? u : Math.pow(u, p.fp));
        a[o] = p.x; a[o + 1] = p.y; a[o + 2] = p.z; a[o + 3] = p.cur; a[o + 4] = p.ax; a[o + 5] = p.ay; a[o + 6] = p.az; a[o + 7] = p.len ? p.len + (p.len1 - p.len) * p.e : 0;
        a[o + 8] = p.roll + p.spin * p.age; a[o + 9] = p.layer; a[o + 10] = fr; a[o + 11] = p.frames; a[o + 12] = al; a[o + 13] = em; a[o + 14] = p.heat; a[o + 15] = p.sun;
        a[o + 16] = p.r; a[o + 17] = p.g; a[o + 18] = p.b; a[o + 19] = p.soft; a[o + 20] = p.dens; a[o + 21] = p.water; a[o + 22] = p.loop ? 1 : 0; a[o + 23] = p.flip; o += F; m++;
      }
      g.instanceCount = m; mesh.visible = m > 0; if (m) { buf.clearUpdateRanges(); buf.addUpdateRange(0, m * F); buf.needsUpdate = true; }
    },
    dispose() { g.dispose(); mat.dispose(); } };
}
