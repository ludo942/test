import * as THREE from 'three';
import { DEPTH, FOG } from './env.js';

// Pressure front skimming the ground: a thin bright lip of torn-up water or dust with a ragged wake behind it. One draw for all of them.
const CAP = 4;
export function createRings(frame) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]);
  const at = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4), look = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4), hot = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 2), 2); for (const a of [at, look, hot]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('at', at); g.setAttribute('look', look); g.setAttribute('hot', hot); g.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({ depthWrite: false, depthTest: false, transparent: true, fog: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...frame.u },
    vertexShader: /* glsl */`
#include <common>
#include <fog_pars_vertex>
attribute vec4 at, look; attribute vec2 hot; varying vec2 q; varying vec4 c; varying vec2 h; varying float vZ;
void main(){ q = position.xz; c = look; h = hot; vec3 transformed = at.xyz + position * at.w; vec4 worldPosition = vec4(transformed, 1.); vec4 mvPosition = viewMatrix * worldPosition; vZ = -mvPosition.z; gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: /* glsl */`
#include <common>
#include <fog_pars_fragment>
${DEPTH}
uniform vec3 uAmb[6]; uniform float uLum; varying vec2 q; varying vec4 c; varying vec2 h; varying float vZ;
float n2(float x){ float i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(fract(sin(i*91.7)*4375.5), fract(sin((i+1.)*91.7)*4375.5), f); }
void main(){
  float r = length(q); if (r > 1.) discard; float fade = 1.; if (uHasDepth > .5) { float dz = sceneZ() - vZ; if (dz < -.35) discard; fade = smoothstep(-.35, -.05, dz); }
  float a = atan(q.y, q.x) * 3.1831, w = n2(a*2.3 + h.y) * .5 + n2(a*7.1 - h.y) * .3 + n2(a*19. + h.y) * .2, edge = .80 + .17 * w, lip = exp(-pow((r - edge) / .06, 2.)), wake = smoothstep(edge, edge - .02, r) * smoothstep(.30, .9, r) * (.25 + .75 * n2(a*11. + r*2. + h.y));
  float k = (lip * .9 + wake * .55) * c.a * fade; if (k < .003) discard;
  gl_FragColor = vec4(c.rgb * (uAmb[2] * k + vec3(1., .52, .22) * uLum * h.x * (lip * .8 + wake * .35) * c.a * fade), k * .75);
  ${FOG}
}` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 45; mesh.visible = false;
  const items = Array.from({ length: CAP }, () => ({ x: 0, y: 0, z: 0, vx: 0, vz: 0, t: 1, life: 0, r: 1, c: [1, 1, 1], a: 1, seed: 0 })); let head = 0;
  return { mesh, get live() { return items.filter((i) => i.t < i.life).length; },
    add(x, y, z, radius, life, c, a, vx = 0, vz = 0, seed = 0) { const i = items[head]; head = (head + 1) % CAP; i.x = x; i.y = y; i.z = z; i.r = radius; i.life = life; i.t = 0; i.c = c; i.a = a; i.vx = vx; i.vz = vz; i.seed = seed; },
    clear() { for (const i of items) i.life = 0; mesh.visible = false; },
    update(dt) { let m = 0; for (const i of items) { if (i.t >= i.life) continue; i.t += dt; const u = Math.min(1, i.t / i.life); if (u >= 1) continue; const k = Math.exp(-2 * dt); i.vx *= k; i.vz *= k; i.x += i.vx * dt; i.z += i.vz * dt; at.setXYZW(m, i.x, i.y, i.z, i.r * (.12 + .88 * (1 - Math.exp(-4.2 * u)))); look.setXYZW(m, i.c[0] * 1.5, i.c[1] * 1.5, i.c[2] * 1.5, i.a * Math.pow(1 - u, 1.5)); hot.setXY(m, 11 * Math.exp(-i.t * 8), i.seed); m++; }
      g.instanceCount = m; mesh.visible = m > 0; if (m) at.needsUpdate = look.needsUpdate = hot.needsUpdate = true; },
    dispose() { g.dispose(); mat.dispose(); } };
}
