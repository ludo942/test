import * as THREE from 'three';
import { SHADE, DEPTH, FOG } from './env.js';
import { BOOK } from './atlas.js';
import { EMBER } from './streaks.js';
import { G, groups } from '../core/physics.js';

// Airborne dust and ash in a box that wraps around the camera. Each mote remembers whether the sun reaches it.
const BOXX = 16, BOXY = 7;
export function createMotes(ctx, frame, rng, cap) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const A = new Float32Array(cap * 4), B = new Float32Array(cap * 2); for (let i = 0; i < cap; i++) { A[i * 4] = rng() * BOXX; A[i * 4 + 1] = rng() * BOXY; A[i * 4 + 2] = rng() * BOXX; A[i * 4 + 3] = i % 14 === 0 ? 2 + rng() : rng(); B[i * 2] = 0; B[i * 2 + 1] = rng(); }
  const ia = new THREE.InstancedBufferAttribute(A, 4), ib = new THREE.InstancedBufferAttribute(B, 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', ia); g.setAttribute('iB', ib); g.instanceCount = cap;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...frame.u, uCam: { value: new THREE.Vector3() }, uAsh: { value: .5 } },
    vertexShader: `#include <common>
#include <fog_pars_vertex>
${SHADE}
uniform vec2 uRes; uniform vec3 uCam; attribute vec4 iA; attribute vec2 iB; varying vec2 vQ; varying vec4 vC; varying float vZ, vK;
void main(){ float ash = step(1.5, iA.w), s = fract(iA.w); vec3 D = vec3(${BOXX}., ${BOXY}., ${BOXX}.); float ph = iB.y * 6.283;
  vec3 w = iA.xyz + vec3(uTime*(.10 + .08*s) , mix(-.015, -.16, ash)*uTime, uTime*.06) + vec3(sin(uTime*.31 + ph)*.35, sin(uTime*.23 + ph*3.)*.22, cos(uTime*.27 + ph*2.)*.35) * (1. + ash);
  vec3 c = mod(w - uCam + D*.5, D) - D*.5; vec3 wp = uCam + c; vec4 mvPosition = viewMatrix * vec4(wp, 1.); vZ = -mvPosition.z; vQ = position.xy; vK = ash;
  float size = mix(mix(.0011, .0026, s*s), mix(.004, .009, s), ash); float px = size * uRes.y * projectionMatrix[1][1] * .5 / max(vZ, .01); float blur = max(0., .55 / max(vZ, .05) - .35) * 2.2; float k = px*px / pow(max(px, .8) + blur, 2.); size *= (max(px, .8) + blur) / px;
  vec2 q = position.xy; if (ash > .5) { float r = uTime*(1.5 + s) + ph; q = mat2(cos(r), sin(r), -sin(r), cos(r)) * (q * vec2(1., .35 + .65*abs(sin(uTime*2.3 + ph)))); } mvPosition.xy += q * size; gl_Position = projectionMatrix * mvPosition; vec4 worldPosition = vec4(wp, 1.); vec3 transformed = wp;
  float tw = .55 + .45*sin(uTime*(1. + 2.*s) + ph*5.); float fw = pow(max(dot(normalize(mvPosition.xyz), uSunV), 0.), 5.); float fade = smoothstep(${BOXX / 2}., 4., length(c)) * smoothstep(.18, .5, vZ);
  vec3 amb = ambient(vec3(0., 1., 0.)); vC = ash > .5 ? vec4((amb*.5 + uSunC*iB.x*.35) * .11, .85*min(k, 1.)*fade) : vec4((uSunC * iB.x * (.5 + 5.*fw) + amb*.12) * tw * 1.5, 0.) * k * fade; if (ash > .5) vC.rgb *= vC.a; if (vZ < .05) gl_Position = vec4(2., 2., 2., 1.);
#include <fog_vertex>
}`,
    fragmentShader: `#include <common>
#include <fog_pars_fragment>
${SHADE} ${DEPTH}
varying vec2 vQ; varying vec4 vC; varying float vZ, vK;
void main(){ if (uHasDepth > .5 && sceneZ() < vZ) discard; float r = length(vQ); float a = smoothstep(1., mix(.35, .75, vK), r); if (a * (vC.a + vC.r + vC.g) < .002) discard; gl_FragColor = vC * a;
${FOG}
}` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 40; let cur = 0; const o = new THREE.Vector3(), ray = new ctx.physics.RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }), mask = groups(G.ALL, G.STATIC), wrap = (v, D) => v - Math.floor(v / D) * D;
  const refresh = (k) => { const cam = ctx.camera.position, t = frame.u.uTime.value; for (let j = 0; j < k; j++) { const i = cur; cur = (cur + 1) % cap; const aw = A[i * 4 + 3], ash = aw > 1.5 ? 1 : 0, s = aw % 1, ph = B[i * 2 + 1] * 6.283; const wx = A[i * 4] + t * (.10 + .08 * s) + Math.sin(t * .31 + ph) * .35 * (1 + ash), wy = A[i * 4 + 1] - (ash ? .16 : .015) * t + Math.sin(t * .23 + ph * 3) * .22 * (1 + ash), wz = A[i * 4 + 2] + t * .06 + Math.cos(t * .27 + ph * 2) * .35 * (1 + ash);
    o.set(cam.x + wrap(wx - cam.x + BOXX / 2, BOXX) - BOXX / 2, cam.y + wrap(wy - cam.y + BOXY / 2, BOXY) - BOXY / 2, cam.z + wrap(wz - cam.z + BOXX / 2, BOXX) - BOXX / 2); const S = ctx.lighting.sunDirection; ray.origin.x = o.x; ray.origin.y = o.y; ray.origin.z = o.z; ray.dir.x = S.x; ray.dir.y = S.y; ray.dir.z = S.z; const lit = ctx.physics.world.castRay(ray, 80, true, undefined, mask) ? 0 : 1; if (B[i * 2] !== lit) { B[i * 2] = lit; ib.needsUpdate = true; } } };
  return { mesh, cap, refresh, update(dt) { m.uniforms.uCam.value.copy(ctx.camera.position); if (dt > 0) refresh(6); }, dispose() { g.dispose(); m.dispose(); } };
}

// Persistent sources. Types: fire, steam, cable, mist, smoke.
export function createEmitters(ctx, sys, fxs) {
  const { W, K, rng, lights } = sys, R = rng.range, list = []; let id = 0;
  const tick = {
    fire(e, dt, s) {
      e.a += dt * 9; while (e.a > 1) { e.a--; const h = rng() * 6.283, r = Math.sqrt(rng()) * .17 * s; W.emit({ x: e.x + Math.cos(h) * r, y: e.y + .30 * s, z: e.z + Math.sin(h) * r, vy: R(.25, .6) * s, size0: R(.26, .34) * s, size1: R(.36, .52) * s, life: R(.6, 1.0), tin: .16, fall: .7, alpha: .8, layer: BOOK.flame, frames: BOOK.flameN, loop: R(20, 28), f0: rng.int(0, 23), roll: R(-.16, .16), flip: rng() < .5 ? 1 : 0, em: 1.1, heat: R(.95, 1.25), r: .05, g: .045, b: .04, soft: .12, drag: 0, wind: .1 }); }
      e.b += dt * 11 * Math.min(1, sys.scale + .1); while (e.b > 1) { e.b--; W.emit({ x: e.x + R(-.1, .1), y: e.y + .85 * s, z: e.z + R(-.1, .1), vy: R(1, 1.6), buoy: .35, drag: .55, wind: 1, size0: .15 * s, size1: R(.6, 1.5) * s, grow: 1.5, life: R(3, 5) * (sys.scale < .5 ? .7 : 1), alpha: sys.scale < .5 ? .24 : .17, tin: .5, fall: 1.5, layer: fxs.smoke(), roll: R(0, 6.28), spin: R(-.4, .4), r: .06, g: .058, b: .056, sun: e.sun, soft: .4, turb: .9 }); }
      e.c += dt * 7; while (e.c > 1) { e.c--; K.spark(e.x + R(-.15, .15) * s, e.y + R(.1, .5) * s, e.z + R(-.15, .15) * s, R(-.3, .5), R(1, 2.4), R(-.3, .4), { life: R(.8, 2.2), width: R(.0018, .0036), gain: R(.3, .7), drag: .7, grav: -.7, mode: EMBER, shutter: 1 / 45 }, rng()); }
      const t = sys.time, f = .78 + .13 * Math.sin(t * 11.3 + e.id) + .09 * Math.sin(t * 23.7 + e.id * 2) + .06 * Math.sin(t * 41.1); lights.persist(e.x, e.y + 1.35 * s, e.z, 1, .50, .20, .28 * s * f, 3.6 * s);
    },
    steam(e, dt, s) { const gust = .65 + .35 * Math.sin(sys.time * .9 + e.id * 2); e.a += dt * 11 * gust; while (e.a > 1) { e.a--; const v = R(1.6, 2.7) * s, k = .28; W.emit({ x: e.x, y: e.y, z: e.z, vx: (e.dx + R(-k, k)) * v, vy: (e.dy + R(-k, k)) * v, vz: (e.dz + R(-k, k)) * v, drag: 1.5, buoy: .85, wind: 1, size0: .05 * s, size1: R(.42, .85) * s, grow: 1.6, life: R(1.3, 2.5), alpha: .24, tin: .10, fall: 1.7, layer: fxs.smoke(), roll: R(0, 6.28), spin: R(-.8, .8), r: .82, g: .83, b: .84, sun: e.sun, soft: .3, turb: 1.2 }); } },
    cable(e, dt, s) {
      e.a -= dt; if (e.a > 0) return; e.b--; if (e.b <= 0) { e.a = R(.8, 3.6); e.b = rng.int(2, 6); } else e.a = R(.04, .16); const floor = e.floor, k = rng.int(8, 26); const jx = R(-.5, .5), jz = R(-.5, .5);
      for (let i = 0; i < k; i++) K.spark(e.x, e.y, e.z, jx + e.dx * R(0, 2) + R(-1.7, 1.7), R(-1.4, 2.4) + e.dy, jz + e.dz * R(0, 2) + R(-1.7, 1.7), { life: R(.5, 1.6), width: R(.0015, .0034), gain: R(.6, 1.3), drag: .5, rest: .42, floor, shutter: 1 / 55, r: .95, g: 1, b: 1.25 }, rng());
      W.emit({ x: e.x, y: e.y, z: e.z, size0: .09, size1: .12, life: .055, tin: 0, fall: .6, alpha: 0, layer: BOOK.star + rng.int(0, 5), frames: 1, roll: R(0, 6.28), em: 1, heat: 4, soft: .04 }); W.emit({ x: e.x, y: e.y, z: e.z, size0: .5, size1: .6, life: .07, tin: 0, fall: .6, alpha: 0, layer: BOOK.glow, frames: 1, dens: 2.2, em: .25, heat: 1.6, soft: .3 });
      W.emit({ x: e.x, y: e.y, z: e.z, vy: .3, drag: 1, buoy: .3, size0: .03, size1: .3, life: 1.2, alpha: .22, fall: 1.6, layer: fxs.smoke(), roll: R(0, 6.28), r: .55, g: .55, b: .56, sun: e.sun, soft: .2, wind: .7 }); lights.flash(2, e.x, e.y, e.z, .75, .88, 1, 34 * s, 11, .07);
    },
    mist(e, dt, s) { e.a += dt * .55; while (e.a > 1 || e.first > 0) { if (e.first > 0) e.first--; else e.a--; const h = rng() * 6.283, r = Math.sqrt(rng()) * 9 * s; const p = W.emit({ x: e.x + Math.cos(h) * r, y: e.y + R(.5, 1.5), z: e.z + Math.sin(h) * r, vx: .3, vz: .15, drag: .2, wind: .7, size0: R(2.2, 3.4) * s, size1: R(3.4, 4.8) * s, grow: 1, life: R(12, 20), alpha: .085, tin: 4, fall: 1.1, layer: fxs.smoke(), f0: 4, roll: R(0, 6.28), spin: R(-.03, .03), r: .72, g: .72, b: .70, sun: e.sun * .8, soft: 2.2 }); if (p && e.first > 0) p.age = R(2, 8); } },
    smoke(e, dt, s) { e.a += dt * 2.6; while (e.a > 1) { e.a--; W.emit({ x: e.x, y: e.y, z: e.z, vx: R(-.2, .2), vy: R(1.1, 1.9) * s, vz: R(-.2, .2), buoy: .4, drag: .4, wind: 1, size0: .3 * s, size1: R(1.8, 3) * s, grow: 1.3, life: R(6, 9), alpha: .5, tin: .5, fall: 1.5, layer: fxs.smoke(), roll: R(0, 6.28), spin: R(-.2, .2), r: .13, g: .12, b: .115, sun: e.sun, soft: .8, turb: .6 }); } },
  };
  return { list,
    add(type, position, { direction = null, scale = 1, range = 55 } = {}) { if (!tick[type]) return null; const e = { id: ++id, type, x: position.x, y: position.y, z: position.z, dx: direction?.x ?? 0, dy: direction?.y ?? (type === 'steam' ? 1 : 0), dz: direction?.z ?? 0, scale, range, a: 0, b: 0, c: 0, first: type === 'mist' ? 10 : 0, sun: 1, floor: 0 }; e.sun = fxs.sunAt(e.x + e.dx * .5, e.y + .6, e.z + e.dz * .5); e.floor = fxs.floorAt(e.x + e.dx * .1, e.y, e.z + e.dz * .1); list.push(e); return { remove() { const i = list.indexOf(e); if (i >= 0) list.splice(i, 1); }, set(p) { e.x = p.x; e.y = p.y; e.z = p.z; } }; },
    reset() { for (const e of list) { e.a = e.b = e.c = 0; e.first = e.type === 'mist' ? 10 : 0; } },
    update(dt) { if (dt <= 0) return; const c = ctx.camera.position; for (let i = 0; i < list.length; i++) { const e = list[i], dx = e.x - c.x, dz = e.z - c.z; if (dx * dx + dz * dz < e.range * e.range) tick[e.type](e, dt, e.scale); } } };
}

// Props that own a source: an open burning drum and a torn supply cable hanging from whatever wall the ray meets.
export function createFixtures(ctx, emitters) {
  const { physics, scene } = ctx, root = new THREE.Group(); scene.add(root); const V = (x, y, z) => new THREE.Vector3(x, y, z), mat = (c, r, m, e) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, side: THREE.DoubleSide, emissive: e || 0 });
  const shell = mat(0x4a2c1d, .82, .55), soot = mat(0x0b0908, 1, 0), box = mat(0x6d7274, .5, .7), wire = mat(0x0c0c0d, .6, 0), coal = mat(0x120805, 1, 0, 0xff4a12); coal.emissiveIntensity = 5; coal.side = THREE.FrontSide;
  const put = (g, m, x, y, z, c = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = c; o.receiveShadow = true; root.add(o); return o; };
  const api = { root,
    drum(x, z, y0 = 3) {
      const h = physics.raycast(V(x, y0, z), V(0, -1, 0), 20); if (!h) return; const y = h.point.y, P = []; for (let i = 0; i <= 44; i++) { const t = i / 44, rib = Math.exp(-Math.pow((t - .34) / .022, 2)) + Math.exp(-Math.pow((t - .67) / .022, 2)), lip = Math.exp(-Math.pow((t - 1) / .012, 2)) + Math.exp(-Math.pow(t / .012, 2)); P.push(new THREE.Vector2(.286 + rib * .012 + lip * .010, t * .86)); }
      const g = new THREE.LatheGeometry(P, 40), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), b = p.getY(i), k = 1 - .05 * Math.exp(-Math.pow((a - .8) / .35, 2) - Math.pow((b - .45) / .14, 2)) - .03 * Math.exp(-Math.pow((a + 1.9) / .25, 2) - Math.pow((b - .7) / .1, 2)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals();
      put(g, shell, x, y, z); put(new THREE.CylinderGeometry(.272, .268, .60, 32, 1, true), soot, x, y + .54, z, false); const c = put(new THREE.IcosahedronGeometry(.27, 3), coal, x, y + .60, z, false); c.scale.y = .28; const cp = c.geometry.attributes.position; for (let i = 0; i < cp.count; i++) { const k = 1 + .16 * Math.sin(cp.getX(i) * 41 + cp.getZ(i) * 23) * Math.sin(cp.getZ(i) * 37); cp.setY(i, cp.getY(i) * k * 1.3); }
      physics.staticBox(V(x, y + .43, z), V(.27, .43, .27), null, 'metal'); emitters.add('fire', V(x, y + .56, z), { scale: 1 }); ctx.pipeline.addHeatShimmer?.(V(x, y + 1.5, z), .55, .7, 0);
    },
    cable(from, dir) {
      const h = physics.raycast(from, dir.clone().normalize(), 30); if (!h || Math.abs(h.normal.y) > .3) return; const n = h.normal, p = h.point, b = put(new THREE.BoxGeometry(.26, .34, .12), box, p.x + n.x * .06, p.y, p.z + n.z * .06); b.rotation.y = Math.atan2(n.x, n.z); const s = V(-n.z, 0, n.x), at = (o, y, k) => V(p.x + n.x * o + s.x * k, p.y + y, p.z + n.z * o + s.z * k), end = at(.30, -.95, .16);
      put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([at(.05, 2.2, -.05), at(.05, 1, -.02), at(.06, .15, 0)]), 16, .014, 8), wire, 0, 0, 0); put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([at(.06, -.15, .02), at(.16, -.42, .06), at(.20, -.72, .10), end]), 24, .013, 8), wire, 0, 0, 0); emitters.add('cable', end, { direction: V(n.x, 0, n.z) });
    } };
  return api;
}
