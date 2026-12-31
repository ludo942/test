import * as THREE from 'three';
import { SHADE, DEPTH, FOG } from './env.js';

// Sparks, droplets, embers and tracers: written once at spawn, integrated entirely in the vertex shader.
export const SPARK = 0, DROP = 1, TRACER = 2, EMBER = 3;
const VERT = /* glsl */`
#include <common>
#include <fog_pars_vertex>
${SHADE}
uniform vec2 uRes; uniform mat4 uPI;
attribute vec4 iA, iB, iC, iD, iE; varying vec2 vQ; varying vec4 vCol; varying float vZ, vMode, vHot;

void step1(inout vec3 p, inout vec3 v, float h, float t){
  v.y -= iD.x * h; v *= exp(-iD.y * h); if (iE.y > 2.5) { v += vec3(sin(t*2.3 + iE.w*40.), sin(t*3.1 + iE.w*17.)*.4, cos(t*1.9 + iE.w*23.)) * 1.8 * h; }
  p += v * h; if (p.y < iD.w && v.y < 0.) { p.y = iD.w + (iD.w - p.y) * iD.z; v.y *= -iD.z * (.7 + .5*fract(iE.w*37. + t*9.)); v.xz *= .62; }
}
void main(){
  float t = uTime - iA.w; float u = t / iB.w; vMode = iE.y; vQ = position.xy; vCol = vec4(0.); vZ = 0.; vHot = 0.;
  vec4 mvPosition = vec4(0., 0., 1., 1.); vec4 worldPosition = vec4(0.); vec3 transformed = vec3(0.);
  if (t < 0. || u >= 1.) { gl_Position = vec4(2., 2., 2., 1.); }
  else {
    vec3 p = iA.xyz, b = p, v = iB.xyz; float a = 1.;
    if (vMode > 1.5 && vMode < 2.5) { float sp = length(v); vec3 d = v / sp; float hd = min(t * sp, iE.z), tl = clamp(t * sp - iE.x, 0., iE.z); b = p + d * tl; p += d * hd; a = step(.05, hd - tl) * iC.w; }
    else {
      float tb = max(t - iE.x, 0.); float s = 0.; bool got = false; b = p;
      for (int i = 0; i < 72; i++) { if (s >= t) break; float h = min(vMode > 2.5 ? 1./24. : 1./40., t - s); if (!got && s + h >= tb) { vec3 pb = p, vb = v; step1(pb, vb, tb - s, s); b = pb; got = true; } step1(p, v, h, s); s += h; }
      vHot = vMode < .5 ? pow(1. - u, 1.3) : 1. - u; a = vMode < .5 || vMode > 2.5 ? 1. : iC.w * (1. - u*u);
    }
    vec3 P = (viewMatrix * vec4(p, 1.)).xyz, B = (viewMatrix * vec4(b, 1.)).xyz; P.z = min(P.z, -.03); B.z = min(B.z, -.03);
    vec3 d = P - B; vec3 c = position.x > 0. ? P : B; float w = iE.z > 0. && vMode < 1.5 ? iE.z : iE.z; w = vMode > 1.5 && vMode < 2.5 ? iC.w : iE.z;
    vec3 sd = cross(length(d) > 1e-4 ? d : vec3(1e-3, 0., 0.), -c); sd = normalize(sd + vec3(0., 1e-7, 0.)); vec3 al = normalize(length(d) > 1e-4 ? d : vec3(1., 0., 0.));
    float px = w * uRes.y * projectionMatrix[1][1] * .5 / -c.z; float k = min(px / 1.7, 1.); w = max(w, w / max(px, 1e-4) * 1.7);
    c += sd * position.y * w * (position.x > 0. || vMode > .5 && vMode < 1.5 ? 1. : .45) + al * position.x * w; mvPosition = vec4(c, 1.); vZ = -c.z; gl_Position = projectionMatrix * mvPosition; worldPosition = vec4(uV2W * c + cameraPosition, 1.); transformed = worldPosition.xyz;
    vCol = vec4(iC.rgb, k * (vMode > 1.5 && vMode < 2.5 ? step(.05, length(p - b)) * min(1., 3. - 3.*u) : a));
    if (vMode > .5 && vMode < 1.5) vCol.rgb = (ambient(vec3(0., 1., 0.)) + ambient(uV2W * vec3(0., 0., 1.))) * .5 * iC.rgb + uSunC * iC.rgb * (.25 + 1.4 * pow(max(dot(normalize(c), uSunV), 0.), 4.));
  }
  #include <fog_vertex>
}`;
const FRAG = /* glsl */`
#include <common>
#include <fog_pars_fragment>
${SHADE} ${DEPTH}
varying vec2 vQ; varying vec4 vCol; varying float vZ, vMode, vHot;
void main(){
  if (uHasDepth > .5 && sceneZ() < vZ) discard;
  float y = abs(vQ.y), x = vQ.x*.5 + .5; float end = 1. - smoothstep(.70, 1., abs(vQ.x));
  if (vMode > .5 && vMode < 1.5) { float a = vCol.a * (1. - smoothstep(.45, 1., length(vQ))); if (a < .01) discard; gl_FragColor = vec4(vCol.rgb * a, a); }
  else if (vMode > 1.5 && vMode < 2.5) { float core = exp(-y*y*60.), halo = exp(-y*y*7.) * .085; float l = pow(x, 1.6) * end; vec3 c = mix(vCol.rgb, vec3(1., .93, .8), .62) * core * 13. + vCol.rgb * halo * 9.; gl_FragColor = vec4(c * l * vCol.a * uLum * (1. - smoothstep(.8, 1., y)), 0.); }
  else { float core = exp(-y*y*4.) * (1. - smoothstep(.75, 1., y)) * end; float h = vHot; vec3 c = mix(vec3(1., .12, .01), vec3(1., .50, .13), smoothstep(0., .45, h)); c = mix(c, vec3(1., .84, .58), smoothstep(.45, 1., h)); gl_FragColor = vec4(c * vCol.rgb * core * mix(.25, 1., x) * vCol.a * uLum * mix(1., uFire, .8) * (.4 + 15. * h * h), 0.); }
  ${FOG}
}`;
const F = 20;
export function createStreaks(frame, cap) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * F).fill(0), F).setUsage(THREE.DynamicDrawUsage); ['iA', 'iB', 'iC', 'iD', 'iE'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, 4, i * 4))); g.instanceCount = 0;
  for (let i = 0; i < cap; i++) { buf.array[i * F + 3] = -1e6; buf.array[i * F + 7] = 1; }
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...frame.u }, depthWrite: false, transparent: true, side: THREE.DoubleSide, fog: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 60; mesh.visible = false; let head = 0, top = 0, until = -1, lo = 1e9, hi = -1;
  const put = (x, y, z, vx, vy, vz, life, r, gr, b, alpha, grav, drag, rest, floor, shutter, mode, width, seed, delay) => {
    const o = head * F, a = buf.array, t = frame.u.uTime.value + delay; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = t; a[o + 4] = vx; a[o + 5] = vy; a[o + 6] = vz; a[o + 7] = life; a[o + 8] = r; a[o + 9] = gr; a[o + 10] = b; a[o + 11] = alpha; a[o + 12] = grav; a[o + 13] = drag; a[o + 14] = rest; a[o + 15] = floor; a[o + 16] = shutter; a[o + 17] = mode; a[o + 18] = width; a[o + 19] = seed;
    lo = Math.min(lo, head); hi = Math.max(hi, head); head = (head + 1) % cap; top = Math.max(top, head === 0 ? cap : head); until = Math.max(until, t + life);
  };
  return { mesh, cap, get live() { const a = buf.array, t = frame.u.uTime.value; let n = 0; for (let i = 0; i < top; i++) if (t - a[i * F + 3] < a[i * F + 7]) n++; return n; },
    spark(x, y, z, vx, vy, vz, { life = .5, width = .004, gain = 1, grav = 9.8, drag = 1.6, rest = .45, floor = -1e3, shutter = 1 / 70, mode = SPARK, r = 1, g: gg = 1, b = 1, alpha = 1, delay = 0 } = {}, seed = 0) { put(x, y, z, vx, vy, vz, life, r * gain, gg * gain, b * gain, alpha, grav, drag, rest, floor, shutter, mode, width, seed, delay); },
    tracer(from, dir, dist, { speed = 420, length = 9, width = .035, r = 1, g: gg = .52, b = .2, delay = 0 } = {}) { put(from.x, from.y, from.z, dir.x * speed, dir.y * speed, dir.z * speed, (dist + length) / speed, r, gg, b, width, 0, 0, 0, 0, length, TRACER, dist, 0, delay); },
    clear() { for (let i = 0; i < top; i++) buf.array[i * F + 3] = -1e6; lo = 0; hi = Math.max(0, top - 1); until = -1; },
    update() { const on = frame.u.uTime.value <= until; if (!on) { top = head = 0; } mesh.visible = on; g.instanceCount = top; if (hi >= lo) { if (buf.updateRanges.length > 24) { buf.clearUpdateRanges(); lo = 0; hi = cap - 1; } buf.addUpdateRange(lo * F, (hi - lo + 1) * F); buf.needsUpdate = true; lo = 1e9; hi = -1; } },
    dispose() { g.dispose(); mat.dispose(); } };
}
