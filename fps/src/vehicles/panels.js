import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Bonnet, front doors and boot that spring open, hang and fly off, bullet marks that ride on the bodywork, and the pool of thrown parts.
// The shells are one piece: an open panel is cut out of the car in its shader and drawn again, on its hinge, by one instanced mesh per kind.
export const CAPS = { low: { marks: 24, thrown: 12 }, high: { marks: 64, thrown: 24 } };
const BONNET = 0, LEFT = 1, RIGHT = 2, REAR = 3, BUMPER = 4, PARTS = 5, G = 14, OPEN = 24;            // OPEN: hinged and thrown panels drawn per kind
const MARK = .055, SCORCH = .62, LIFE = 22;                                  // half size of a bullet mark and of a blast scorch in metres; seconds a thrown part is kept
const HANG = .22;                                                            // radians a bumper held by one end drops
const BUCKLE = '.085';                                                       // metres a sprung bonnet folds up in the middle
const V3 = THREE.Vector3, rnd = (a, b) => a + Math.random() * (b - a), clamp = THREE.MathUtils.clamp;

export function createPanels(ctx, K, kinds, root, glass, cap) {
  const C = CAPS[K.low ? 'low' : 'high'], live = {}, marks = [], thrown = [], M = new THREE.Matrix4(), T = new THREE.Matrix4(), W = new THREE.Matrix4(), Q = new THREE.Quaternion(), A = new V3(), B = new V3(), D = new V3(), ONE = new V3(1, 1, 1), X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1), col = new THREE.Color(), patched = new Map(); let markAt = 0;
  // Boxes of the panels in the frame of the car; `flat` ones only count where the sheet faces up.
  const layout = (s) => { const L = s.L / 2, side = s.cab[3] - s.cab[0], zB = s.cab[0] + .16 + (s.pillars[0][0] + s.pillars[0][1]) / 2 * (side - .26), nose = (s.len || s.L) / 2; return [
    { min: [-s.hw * .8, s.belt * .66, -nose + .3], max: [s.hw * .8, s.belt + .1, s.cab[0] - .03], flat: true, hinge: [0, s.belt, s.cab[0] - .03], axis: X, sign: 1 },
    { min: [-s.hw - .1, s.sill + .1, s.cab[0] + .22], max: [-s.hw + .125, s.belt - .01, zB], hinge: [-s.hw + .03, s.belt * .6, s.cab[0] + .22], axis: Y, sign: -1 },
    { min: [s.hw - .125, s.sill + .1, s.cab[0] + .22], max: [s.hw + .1, s.belt - .01, zB], hinge: [s.hw - .03, s.belt * .6, s.cab[0] + .22], axis: Y, sign: 1 },
    s.boot ? { min: [-s.hw * .82, s.belt * .7, s.cab[3] - .02], max: [s.hw * .82, s.belt + .15, nose - .12], flat: true, hinge: [0, s.belt, s.cab[3] - .02], axis: X, sign: -1 } : { min: [-s.hw * .8, s.sill + .32, nose - .34], max: [s.hw * .8, s.belt - .03, nose + .1], hinge: [0, s.belt, nose - .12], axis: X, sign: -1 },
    s.armor ? { min: [9, 9, 9], max: [8, 8, 8], hinge: [0, 0, 0], axis: Z, sign: 1 } : { min: [-s.hw - .1, s.sill - .16, -nose - .3], max: [s.hw + .1, s.sill + (s.top[0][1] - s.sill) * .72, -nose + .3], hinge: [s.hw * .92, s.sill + .16, -nose + .28], axis: Z, sign: 1 }]; };
  const inside = (p, x, y, z, ny) => x > p.min[0] && y > p.min[1] && z > p.min[2] && x < p.max[0] && y < p.max[1] && z < p.max[2] && (!p.flat || ny > .5);
  const find = (R, x, y, z, ny) => { for (let i = 0; i < PARTS; i++) if (inside(R[i], x, y, z, ny)) return i; return -1; };
  const GLSL = `uniform vec3 uLo[${PARTS}]; uniform vec3 uHi[${PARTS}]; uniform vec2 uFlat; varying vec4 vPan; int pReg(vec4 p) { for (int i = 0; i < ${PARTS}; i++) if (all(greaterThan(p.xyz, uLo[i])) && all(lessThan(p.xyz, uHi[i])) && ((i == 0 ? 1. : i == 3 ? uFlat.y : 0.) < .5 || p.w > .5)) return i; return -1; }`;
  function patch(m, R, panel, key) {
    const keep = m.userData; m.userData = {}; const c = m.clone(); m.userData = keep; c.userData = Object.fromEntries(Object.entries(keep).filter(([, v]) => typeof v !== 'object')); const prev = m.onBeforeCompile, was = m.customProgramCacheKey.call(m), u = { uLo: { value: R.map((p) => new V3(...p.min)) }, uHi: { value: R.map((p) => new V3(...p.max)) }, uFlat: { value: new THREE.Vector2(1, R[3].flat ? 1 : 0) }, uBend: { value: new THREE.Vector4((R[0].min[0] + R[0].max[0]) / 2, (R[0].min[2] + R[0].max[2]) / 2, (R[0].max[0] - R[0].min[0]) / 2, (R[0].max[2] - R[0].min[2]) / 2) } }; c.name = `${m.name}_${key}`; if (panel) c.side = THREE.DoubleSide;
    c.onBeforeCompile = function (s, r) {
      prev.call(this, s, r); Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec4 vPan; attribute float aPick; flat varying float vPick; ${panel ? 'attribute float aPart; attribute float aTint; uniform vec4 uBend;' : ''}`).replace('#include <color_vertex>', `#include <color_vertex>${panel ? '\nif (aTint < .5) vColor.rgb = color.rgb * .4;' : ''}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvPan = vec4(position, normal.y); vPick = aPick;').replace('#include <project_vertex>', `${panel ? `if (aPick < .5) { vec2 b = (position.xz - uBend.xy) / uBend.zw; transformed.y += ${BUCKLE} * (1. - b.y * b.y) * (.75 + .25 * sin(b.x * 5. + 1.)) * (1. - .5 * b.x * b.x); }` : ''}\n#include <project_vertex>\n${panel ? 'if (abs(aPart - aPick) > .5) gl_Position = vec4(2., 2., 2., 1.);' : ''}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nflat varying float vPick; ${GLSL}`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${panel ? 'if (pReg(vPan) != int(vPick + .5)) discard;' : 'if (vPick > .5) { int r = pReg(vPan); if (r >= 0 && (int(vPick + .5) >> r & 1) == 1) discard; }'}`);
    };
    c.customProgramCacheKey = () => `${was}|panel${panel ? 1 : 0}`; return c;
  }
  for (const k in kinds) {
    const q = kinds[k]; if (k === 'moto') continue; const R = q.regions = layout(q.spec), geos = [];
    for (const m of q.body) {
      const g = m.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index.array, pick = [], part = [];
      for (let i = 0; i < I.length; i += 3) for (let r = 0; r < PARTS; r++) { const p = R[r], v = [I[i], I[i + 1], I[i + 2]]; let ok = true; for (let a = 0; a < 3 && ok; a++) { const lo = Math.min(...v.map((j) => P[j * 3 + a])), hi = Math.max(...v.map((j) => P[j * 3 + a])); if (hi < p.min[a] || lo > p.max[a]) ok = false; } if (ok && p.flat && !v.some((j) => N[j * 3 + 1] > .5)) ok = false; if (ok) { pick.push(...v); part.push(r, r, r); } }
      if (pick.length && g.attributes.color) { const f = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'uv', 'color']) { const a = g.attributes[n], o = new a.array.constructor(pick.length * a.itemSize); pick.forEach((j, i) => { for (let b = 0; b < a.itemSize; b++) o[i * a.itemSize + b] = a.array[j * a.itemSize + b]; }); f.setAttribute(n, new THREE.BufferAttribute(o, a.itemSize, a.normalized)); } f.setAttribute('aTint', new THREE.BufferAttribute(new Float32Array(pick.length).fill(m.userData.tint ? 1 : 0), 1)); f.setAttribute('aPart', new THREE.BufferAttribute(Float32Array.from(part), 1)); geos.push(f); }
      g.setAttribute('aPick', new THREE.InstancedBufferAttribute(new Float32Array(cap), 1).setUsage(THREE.DynamicDrawUsage)); m.material = patch(m.material, R, false, k); patched.set(m.material, 1);
    }
    const paint = q.body.find((m) => m.userData.tint), geo = mergeGeometries(geos), m = new THREE.InstancedMesh(geo, patch(paint.userData.raw, R, true, k), OPEN); for (const g of geos) g.dispose(); patched.set(m.material, 1);
    geo.setAttribute('aPick', new THREE.InstancedBufferAttribute(new Float32Array(OPEN), 1).setUsage(THREE.DynamicDrawUsage)); m.setColorAt(0, col.setHex(0xffffff)); m.name = `${k}_panels`; m.count = 0; m.visible = false; m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = !K.low; m.receiveShadow = true; m.userData.moving = true; root.add(m); live[k] = { mesh: m, n: 0 };
  }
  // Marks: a punched hole with bright torn metal and a ring of lost paint in a shallow dent, or a sooty star after a blast.
  const mg = new THREE.PlaneGeometry(2, 2), mm = new THREE.MeshStandardMaterial({ name: 'car_marks', color: 0xffffff, roughness: .5, metalness: .6, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide }), seed = new THREE.InstancedBufferAttribute(new Float32Array(C.marks), 1).setUsage(THREE.DynamicDrawUsage); mg.setAttribute('aMark', seed);
  mm.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aMark; flat varying float vMark; varying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMark = aMark; vQ = uv * 2. - 1.;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nflat varying float vMark; varying vec2 vQ; float mH(float a) { return fract(sin(a * 91.7 + vMark * 37.1) * 4375.5); } float mN(float a, float n) { float i = floor(a * n), f = fract(a * n); return mix(mH(mod(i, n)), mH(mod(i + 1., n)), f); }')
      .replace('#include <color_fragment>', `float mr = length(vQ), ma = atan(vQ.y, vQ.x) / 6.28318 + .5, bare = 0., dent = 0.; if (vMark < 0.) { float star = mr * (1.35 - .5 * mN(ma, 17.)), a = (1. - smoothstep(.25, .95, star)); diffuseColor = vec4(vec3(.012), a * .86); if (a < .01) discard; }
 else { float fw = length(fwidth(vQ)) * .7, e = mr * (.8 + .45 * mN(ma, 9.)), rh = max(.2, fw * .75), hole = 1. - smoothstep(rh, rh + .05 + fw * .5, e); bare = smoothstep(.2, .25, e) * (1. - smoothstep(.36, .46, e)) * (1. - smoothstep(.12, .4, fw)); dent = 1. - smoothstep(.45, 1., mr); if (dent < .01) discard; diffuseColor = vec4(mix(mix(vec3(.012), vec3(.3, .31, .32), bare), vec3(.003), hole), max(max(hole, bare * .9), dent * dent * .5)); }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (dent > 0. && mr > .01) { vec3 tx = normalize(dFdx(vViewPosition)), px3 = dFdx(vViewPosition), py3 = dFdy(vViewPosition); vec2 qx = dFdx(vQ), qy = dFdy(vQ); vec3 g3 = (px3 * dot(qx, vQ) + py3 * dot(qy, vQ)); g3 -= normal * dot(g3, normal); float gl = length(g3); if (gl > 1e-7) normal = normalize(normal + g3 / gl * .55 * smoothstep(0., .4, mr) * dent); }')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(vMark < 0. ? .9 : .4, .38, bare);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = bare * .5;');
  }; mm.customProgramCacheKey = () => 'car-marks';
  const mi = new THREE.InstancedMesh(mg, mm, C.marks); mi.name = 'chase_marks'; mi.count = 0; mi.visible = false; mi.frustumCulled = false; mi.matrixAutoUpdate = false; mi.userData.moving = true; root.add(mi);

  const hinge = (R, r, angle, out, side = 1) => { const p = R[r]; out.makeRotationFromQuaternion(Q.setFromAxisAngle(p.axis, p.sign * side * angle)); A.set(p.hinge[0] * side, p.hinge[1], p.hinge[2]); if (r === BUMPER) out.multiply(W.makeRotationY(side * angle * 1.7)); T.makeTranslation(-A.x, -A.y, -A.z); out.multiply(T); out.elements[12] += A.x; out.elements[13] += A.y; out.elements[14] += A.z; return out; };
  function put(kind, part, mat, color) { const l = live[kind]; if (!l || l.n >= OPEN) return; l.mesh.setMatrixAt(l.n, mat); l.mesh.setColorAt(l.n, color); l.mesh.geometry.attributes.aPick.array[l.n++] = part; }
  function drop(c, part) { for (let i = marks.length - 1; i >= 0; i--) if (marks[i].car === c && (part == null || marks[i].part === part)) marks.splice(i, 1); }
  const api = {
    marks, thrown, caps: C, region: (kind, x, y, z, ny) => kinds[kind].regions ? find(kinds[kind].regions, x, y, z, ny) : -1,
    take(c) { c.off = 0; c.parts = []; c.flutter = 0; },
    // A hole in the bodywork at a point of the car. The oldest mark goes when the pool is full.
    mark(c, point, normal, big = false) {
      const m = marks.length >= C.marks ? marks.splice(markAt = 0, 1)[0] : { m: new THREE.Matrix4() }; A.copy(point).applyMatrix4(c.inv); B.copy(normal).transformDirection(c.inv); m.car = c; m.part = api.region(c.kind, A.x, A.y, A.z, B.y); m.seed = (big ? -1 : 1) * (Math.random() * 40 + 1); const s = (big ? SCORCH : MARK) * rnd(.85, 1.2); A.addScaledVector(B, big ? .02 : .006); m.m.compose(A, Q.setFromUnitVectors(Z, B).multiply(new THREE.Quaternion().setFromAxisAngle(Z, Math.random() * 6.28)), D.set(s, s, s)); marks.push(m);
    },
    // Springs a panel off its lock: 0 bonnet, 1 left door, 2 right door, 3 boot, 4 front bumper.
    open(c, r, limit = r === BONNET ? .16 : r === BUMPER ? HANG : r === REAR ? 1.1 : 1.15, push = 2) { if (!kinds[c.kind].regions || c.off >> r & 1 || (r === BUMPER && c.spec.armor)) return false; c.off |= 1 << r; c.parts.push({ r, side: c.id % 2 ? 1 : -1, a: .02, v: push, limit, m: new THREE.Matrix4(), t: 0 }); if (r === LEFT || r === RIGHT) glass.smash(c, sidePane(c, r)); return true; },
    // Tears a panel off; it flies on with the car's speed.
    tear(c, r, kick = 1) {
      if (!kinds[c.kind].regions || (r === BUMPER && c.spec.armor)) return; const i = c.parts.findIndex((p) => p.r === r); if (c.off >> r & 1 && i < 0) return; const R = kinds[c.kind].regions[r]; M.identity(); if (i >= 0) { M.copy(c.parts[i].m); c.parts.splice(i, 1); } c.off |= 1 << r; drop(c, r); if (r === LEFT || r === RIGHT) glass.smash(c, sidePane(c, r));
      const o = { kind: c.kind, part: r, color: c.tint.clone(), centre: new V3((R.min[0] + R.max[0]) / 2, (R.min[1] + R.max[1]) / 2, (R.min[2] + R.max[2]) / 2), pos: new V3(), quat: new THREE.Quaternion(), vel: new V3().copy(c.vel), spin: new V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), rate: rnd(4, 9) * kick, t: 0, rest: false };
      W.multiplyMatrices(c.mat, M); o.pos.copy(o.centre).applyMatrix4(W); o.quat.setFromRotationMatrix(W); B.set(r === LEFT ? -1 : r === RIGHT ? 1 : rnd(-.4, .4), r === BONNET || r === REAR ? 1.3 : r === BUMPER ? .9 : .7, r === REAR ? .8 : .2).applyQuaternion(c.quat); o.vel.multiplyScalar(r === BONNET && kick < 1.2 ? .55 : .85).addScaledVector(B, rnd(2.6, 4.4) * kick); fling(o);
    },
    wheel(c, w, spots) { if (c.lost != null) return; c.lost = w; const [x, y, z] = spots[w], o = { wheel: true, r: c.spec.r, w: c.spec.tw, pos: new V3(x, y, z).applyMatrix4(c.mat), quat: c.quat.clone(), vel: new V3().copy(c.vel).multiplyScalar(.9), spin: new V3(1, 0, 0), rate: 14, t: 0, rest: false }; o.vel.addScaledVector(B.set(Math.sign(x), 1, 0).applyQuaternion(c.quat), rnd(3, 5)); fling(o); },
    drop,
    // Hinged panels of one car.
    update(c, dt) {
      if (!c.parts.length) return; const R = kinds[c.kind].regions, ax = c.wr * .6 + c.vx * .2;
      for (let i = c.parts.length - 1; i >= 0; i--) { const p = c.parts[i]; p.t += dt; const wind = Math.min(1, c.v / 26); if (p.r === BONNET) { p.v += ((.07 + wind * .06 + Math.sin(ctx.time * 31 + c.id) * .03 * wind - p.a) * 160 - p.v * 9) * dt; } else if (p.r === BUMPER) p.v += ((HANG * .8 + rnd(-.6, .6) * HANG * wind - p.a) * 120 - p.v * 8) * dt; else if (p.r === REAR) p.v += ((.5 - wind * .28 - p.a) * 30 - p.v * 3 + rnd(-6, 6) * wind) * dt; else p.v += ((.62 - wind * .42) * 6 - p.a * 6 + (p.r === LEFT ? -1 : 1) * ax * 3 - p.v * 1.4 + rnd(-9, 9) * wind) * dt; p.a += p.v * dt; if (p.a < .01) { p.a = .01; p.v = Math.abs(p.v) * .3; } if (p.a > p.limit) { p.a = p.limit; p.v = -Math.abs(p.v) * .35; } hinge(R, p.r, p.a, p.m, p.r === BUMPER ? p.side : 1); }
    },
    step(dt, behind) {
      for (let i = thrown.length - 1; i >= 0; i--) {
        const o = thrown[i]; o.t += dt; if (o.t > LIFE || behind(o.pos)) { thrown.splice(i, 1); continue; } if (o.rest) continue; o.vel.y -= G * dt; o.pos.addScaledVector(o.vel, dt); o.quat.premultiply(Q.setFromAxisAngle(o.spin, o.rate * dt)); const low = o.wheel ? .16 : .07;
        if (o.pos.y < low) { o.pos.y = low; const h = -o.vel.y; if (h > 1.4) { o.vel.y = h * .32; o.vel.x *= .78; o.vel.z *= .78; o.rate *= .72; if (h > 3) ctx.events.emit('chase:crash', { car: null, point: o.pos, speed: h * .5 }); } else { o.vel.y = 0; const f = Math.exp(-2.6 * dt); o.vel.x *= f; o.vel.z *= f; o.rate *= Math.exp(-5 * dt); // settles on its flat side
            B.copy(o.wheel || o.part === LEFT || o.part === RIGHT ? X : Y).applyQuaternion(o.quat); A.set(0, B.y < 0 ? -1 : 1, 0); Q.setFromUnitVectors(B, A); const E = o.quat.clone().premultiply(Q); o.quat.slerp(E, 1 - Math.exp(-7 * dt)); if (Math.hypot(o.vel.x, o.vel.z) < .3 && o.rate < .3) o.rest = true; } }
      }
    },
    begin() { for (const k in live) live[k].n = 0; },
    car(c) { for (const p of c.parts) { W.multiplyMatrices(c.mat, p.m); put(c.kind, p.r, W, c.tint); } },
    end(wheel) {
      for (const o of thrown) { M.compose(o.pos, o.quat, ONE); if (o.wheel) { wheel(M, o.r, o.w); continue; } T.makeTranslation(-o.centre.x, -o.centre.y, -o.centre.z); put(o.kind, o.part, M.multiply(T), o.color); }
      for (const k in live) { const { mesh, n } = live[k]; mesh.count = n; mesh.visible = n > 0; if (n) { mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = mesh.geometry.attributes.aPick.needsUpdate = true; } }
      let n = 0; for (const m of marks) { const p = m.part >= 0 && m.car.off >> m.part & 1 ? m.car.parts.find((q) => q.r === m.part) : null; W.copy(m.car.mat); if (p) W.multiply(p.m); mi.setMatrixAt(n, W.multiply(m.m)); seed.array[n++] = m.seed; } mi.count = n; mi.visible = n > 0; if (n) mi.instanceMatrix.needsUpdate = seed.needsUpdate = true;
    },
    clear() { marks.length = thrown.length = 0; for (const k in live) { live[k].mesh.count = 0; live[k].mesh.visible = false; } mi.count = 0; mi.visible = false; },
    dispose() { for (const m of patched.keys()) m.dispose(); mm.dispose(); },
  };
  const sidePane = (c, r) => { let best = 2, d = 1e9; for (const g of kinds[c.kind].panes) for (const p of g.panes) if (p.side && Math.sign(p.x) === (r === LEFT ? -1 : 1) && p.z < d) { d = p.z; best = p.id; } return best; };
  function fling(o) { if (thrown.length >= C.thrown) thrown.shift(); thrown.push(o); }
  return api;
}
