import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Bonnet, front doors and boot that spring open, hang and fly off, bullet marks that ride on the bodywork, and the pool of thrown parts.
// The shells are one piece: an open panel is cut out of the car in its shader and drawn again, on its hinge, by one instanced mesh per kind.
export const CAPS = { low: { marks: 24, thrown: 12 }, high: { marks: 64, thrown: 24 } };
const BONNET = 0, LEFT = 1, RIGHT = 2, REAR = 3, BUMPER = 4, PARTS = 5, G = 14, OPEN = 24;            // OPEN: hinged and thrown panels drawn per kind
const MARK = .055, SCORCH = .62, LIFE = 22;                                  // half size of a bullet mark and of a blast scorch in metres; seconds a thrown part is kept
const HANG = .22;                                                            // radians a bumper held by one end drops
const BUCKLE = '.085';                                                       // metres a sprung bonnet folds up in the middle
const CHIPS = 7, CHIP_LIFE = 1, CHIP_CAP = 24, WRECK = 32, BENT = 8;           // small parts one blast throws, seconds they live, pool; bits that mark a crushed shell and its panels
const FLIP = 1.2;                                                            // radians a bonnet opens once the wind has folded it back
// A blast folds the shell: nose pushed in and up in ridges, roof sagging to one side, flanks dented. uCar: half width, half length, cowl z, belt. uTop: roof, roof half width.
const CRUSH = `uniform vec4 uCar; uniform vec2 uTop; varying vec3 vCr; float cFold(float x) { return abs(fract(x) - .5) * 2.; }
 vec3 cCrush(vec3 p) { float f = smoothstep(uCar.z + .12, -uCar.y, p.z), up = smoothstep(.25, uCar.w, p.y), roof = smoothstep(uCar.w, uTop.x, p.y), r = smoothstep(uCar.y * .55, uCar.y, p.z); vec3 q = p;
 q.z += f * f * (.36 + .16 * sin(p.x * 2.3 + .7)) + r * (-.12 + .07 * sin(p.x * 4.)); q.y += f * up * (.17 * cFold(p.z * 1.5 + p.x * .35) - .05 - .10 * smoothstep(0., 1., p.x / uCar.x)); q.x += f * .10 * sin(p.z * 3.1 + 1.);
 q.y -= roof * (.13 + .10 * sin(p.z * 2.6 + p.x * 1.7) + .11 * p.x / uTop.y); q.x += roof * .11;
 float side = smoothstep(.55, .95, abs(p.x) / uCar.x) * (1. - roof); q.x -= sign(p.x) * side * .10 * (1. - cFold(p.z * .62 + .2)) * smoothstep(.2, .5, p.y) ; q.y += .035 * sin(p.z * 1.9 + p.x * 2.) * up; return q; }`;
// What the fire leaves: soot from the nose and the cabin outward, a rusty edge, the old paint only on the far lower corners.
const BURN = `float cN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(1., 0.); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + e, vec2(127.1, 311.7)), dot(i + e.yx, vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7)))) * 43758.5); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }`;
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
    const keep = m.userData; m.userData = {}; const c = m.clone(); m.userData = keep; c.userData = Object.fromEntries(Object.entries(keep).filter(([, v]) => typeof v !== 'object')); const prev = m.onBeforeCompile, was = m.customProgramCacheKey.call(m), u = { uLo: { value: R.map((p) => new V3(...p.min)) }, uHi: { value: R.map((p) => new V3(...p.max)) }, uFlat: { value: new THREE.Vector2(1, R[3].flat ? 1 : 0) }, uCar: { value: new THREE.Vector4(R.spec.hw, (R.spec.len || R.spec.L) / 2, R.spec.cab[0], R.spec.belt) }, uSoot: { value: new THREE.Vector2((R.spec.len || R.spec.L) * .42, R.spec.belt) }, uTop: { value: new THREE.Vector2(R.spec.roof, R.spec.rw) }, uBend: { value: new THREE.Vector4((R[0].min[0] + R[0].max[0]) / 2, (R[0].min[2] + R[0].max[2]) / 2, (R[0].max[0] - R[0].min[0]) / 2, (R[0].max[2] - R[0].min[2]) / 2) } }; c.name = `${m.name}_${key}`; if (panel) c.side = THREE.DoubleSide;
    c.onBeforeCompile = function (s, r) {
      prev.call(this, s, r); Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec4 vPan; attribute float aPick; flat varying float vPick; ${panel ? 'attribute float aPart; uniform vec4 uBend;' : ''} flat varying float vWreck; ${CRUSH}`).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nbool wreck = aPick > ${panel ? BENT - .5 : WRECK - .5}; float pick = ${panel ? `mod(aPick, ${BENT}.)` : 'aPick'}; vWreck = wreck ? 1. : 0.; vec3 crushed = position; if (wreck) { vec3 t1 = normalize(cross(objectNormal, abs(objectNormal.y) > .8 ? vec3(1., 0., 0.) : vec3(0., 1., 0.))), t2 = cross(objectNormal, t1); crushed = cCrush(position); objectNormal = normalize(cross(cCrush(position + t1 * .04) - crushed, cCrush(position + t2 * .04) - crushed)); }`).replace('#include <color_vertex>', `#include <color_vertex>`).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = crushed; vCr = position; vPan = vec4(position, normal.y); vPick = pick;').replace('#include <project_vertex>', `${panel ? `if (pick < .5) { vec2 b = (position.xz - uBend.xy) / uBend.zw; transformed.y += (wreck ? 1.7 : 1.) * ${BUCKLE} * (1. - b.y * b.y) * (.75 + .25 * sin(b.x * 5. + 1.)) * (1. - .5 * b.x * b.x); }` : ''}\n#include <project_vertex>\n${panel ? 'if (abs(aPart - pick) > .5) gl_Position = vec4(2., 2., 2., 1.);' : ''}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nflat varying float vPick; flat varying float vWreck; varying vec3 vCr; uniform vec2 uSoot; ${GLSL} ${BURN}`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${panel ? 'if (pReg(vPan) != int(vPick + .5)) discard;' : 'if (vPick > .5) { int r = pReg(vPan); if (r >= 0 && (int(vPick + .5) >> r & 1) == 1) discard; }'}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
 float soot = 0., rust = 0.; if (vWreck > .5) { vec2 cp = vCr.xz * 1.7 + vCr.yx * 1.3; float n = cN(cp * 1.6) * .55 + cN(cp * 4.7) * .3 + cN(cp * 13.) * .15, h = max(smoothstep(.6, -uSoot.x, vCr.z), smoothstep(uSoot.y * .72, uSoot.y * 1.15, vCr.y) * .95) + .22; soot = smoothstep(.34, .60, h * .75 + n * .5 - .08); rust = soot * (1. - smoothstep(.25, .9, h * .55 + n * .6 - .1)); float ash = smoothstep(.62, .78, cN(cp * 3.1 + 7.)) * soot;
 diffuseColor.rgb = mix(diffuseColor.rgb * .8, mix(vec3(.011, .010, .009), vec3(.085, .08, .075), ash * .7), soot * .94) + vec3(.13, .045, .014) * rust * (.4 + .6 * n); roughnessFactor = mix(roughnessFactor, .94 - ash * .1, soot); }`).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1. - soot * .9;').replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectSpecular *= 1. - .82 * soot; reflectedLight.directSpecular *= 1. - .7 * soot;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nif (vWreck > .5) { float cb = cN(vCr.xz * 7. + vCr.y * 5.) * .022 + cN(vCr.zy * 17. + vCr.x * 9.) * .007; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); vec3 g = sign(dt) * (dFdx(cb) * r1 + dFdy(cb) * r2); normal = normalize(abs(dt) * normal - g); }`);
    };
    c.customProgramCacheKey = () => `${was}|panel${panel ? 1 : 0}`; return c;
  }
  for (const k in kinds) {
    const q = kinds[k]; if (k === 'moto') continue; const R = q.regions = layout(q.spec), geos = []; R.spec = q.spec;
    for (const m of q.body) {
      const g = m.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index.array, pick = [], part = [];
      for (let i = 0; i < I.length; i += 3) for (let r = 0; r < PARTS; r++) { const p = R[r], v = [I[i], I[i + 1], I[i + 2]]; let ok = true; for (let a = 0; a < 3 && ok; a++) { const lo = Math.min(...v.map((j) => P[j * 3 + a])), hi = Math.max(...v.map((j) => P[j * 3 + a])); if (hi < p.min[a] || lo > p.max[a]) ok = false; } if (ok && p.flat && !v.some((j) => N[j * 3 + 1] > .5)) ok = false; if (ok) { pick.push(...v); part.push(r, r, r); } }
      if (pick.length && m !== q.body[1]) { const f = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'uv']) { const a = g.attributes[n], o = new a.array.constructor(pick.length * a.itemSize); pick.forEach((j, i) => { for (let b = 0; b < a.itemSize; b++) o[i * a.itemSize + b] = a.array[j * a.itemSize + b]; }); f.setAttribute(n, new THREE.BufferAttribute(o, a.itemSize, a.normalized)); } f.setAttribute('aPart', new THREE.BufferAttribute(Float32Array.from(part), 1)); geos.push(f); }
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

  // Pieces: a bumper corner, a grille bar with its ribs, a curled rag of sheet. All under 60 cm, all with thickness.
  const bend = (w, h, d, arc, nx, curl = 0) => { const g = new THREE.BoxGeometry(w, h, d, nx, 2, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), a = x / w * arc, r = w / arc, k = r + p.getZ(i) + curl * (y / h) * (y / h) * 4 + .012 * Math.sin(x * 31 + y * 23); p.setXYZ(i, Math.sin(a) * k, y + .02 * Math.sin(x * 17), Math.cos(a) * k - r); } g.computeVertexNormals(); return g; };
  const shape = [bend(.52, .15, .022, 1.5, 7, .05), mergeGeometries([bend(.46, .035, .03, .7, 6), bend(.42, .03, .03, .8, 6).translate(0, .075, .008), ...[-.15, -.03, .1].map((x) => new THREE.BoxGeometry(.018, .1, .03, 1, 2, 1).translate(x, .04, 0))]), bend(.36, .27, .014, 1.1, 7, .045)];
  shape.forEach((g, i) => g.setAttribute('aShape', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(i), 1))); const cg = mergeGeometries(shape); for (const g of shape) g.dispose(); const cw = new THREE.InstancedBufferAttribute(new Float32Array(CHIP_CAP), 1).setUsage(THREE.DynamicDrawUsage); cg.setAttribute('aWhich', cw);
  const cm = new THREE.MeshStandardMaterial({ name: 'car_chips', roughness: .55, metalness: .35, envMapIntensity: 1.2 }); cm.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aShape; attribute float aWhich;').replace('#include <project_vertex>', '#include <project_vertex>\nif (abs(aShape - aWhich) > .5) gl_Position = vec4(2., 2., 2., 1.);'); }; cm.customProgramCacheKey = () => 'car-chips';
  const ci = new THREE.InstancedMesh(cg, cm, CHIP_CAP), chips = Array.from({ length: CHIP_CAP }, () => ({ pos: new V3(), vel: new V3(), spin: new V3(), quat: new THREE.Quaternion(), color: new THREE.Color(), t: 9, life: 0, rate: 0, size: 1, shape: 0 })); let chipAt = 0;
  ci.setColorAt(0, col); ci.name = 'chase_chips'; ci.count = 0; ci.visible = false; ci.frustumCulled = false; ci.matrixAutoUpdate = false; ci.userData.moving = true; root.add(ci);

  const hinge = (R, r, angle, out, side = 1) => { const p = R[r]; out.makeRotationFromQuaternion(Q.setFromAxisAngle(p.axis, p.sign * side * angle)); A.set(p.hinge[0] * side, p.hinge[1], p.hinge[2]); if (r === BUMPER) out.multiply(W.makeRotationY(side * angle * 1.7)); T.makeTranslation(-A.x, -A.y, -A.z); out.multiply(T); out.elements[12] += A.x; out.elements[13] += A.y; out.elements[14] += A.z; return out; };
  function put(kind, part, mat, color, bent) { const l = live[kind]; if (!l || l.n >= OPEN) return; l.mesh.setMatrixAt(l.n, mat); l.mesh.setColorAt(l.n, color); l.mesh.geometry.attributes.aPick.array[l.n++] = part + (bent ? BENT : 0); }
  function drop(c, part) { for (let i = marks.length - 1; i >= 0; i--) if (marks[i].car === c && (part == null || marks[i].part === part)) marks.splice(i, 1); }
  const api = {
    marks, thrown, caps: C, region: (kind, x, y, z, ny) => kinds[kind].regions ? find(kinds[kind].regions, x, y, z, ny) : -1,
    take(c) { c.off = 0; c.parts = []; c.flutter = 0; },
    // A hole in the bodywork at a point of the car. The oldest mark goes when the pool is full.
    mark(c, point, normal, big = false) {
      if (c.burnt && c.kind !== 'moto') return;
      const m = marks.length >= C.marks ? marks.splice(markAt = 0, 1)[0] : { m: new THREE.Matrix4() }; A.copy(point).applyMatrix4(c.inv); B.copy(normal).transformDirection(c.inv); m.car = c; m.part = api.region(c.kind, A.x, A.y, A.z, B.y); m.seed = (big ? -1 : 1) * (Math.random() * 40 + 1); const s = (big ? SCORCH : MARK) * rnd(.85, 1.2); A.addScaledVector(B, big ? .02 : .006); m.m.compose(A, Q.setFromUnitVectors(Z, B).multiply(new THREE.Quaternion().setFromAxisAngle(Z, Math.random() * 6.28)), D.set(s, s, s)); marks.push(m);
    },
    // Springs a panel off its lock: 0 bonnet, 1 left door, 2 right door, 3 boot, 4 front bumper.
    open(c, r, limit = r === BONNET ? .16 : r === BUMPER ? HANG : r === REAR ? 1.1 : 1.15, push = 2) { if (!kinds[c.kind].regions || c.off >> r & 1 || (r === BUMPER && c.spec.armor)) return false; c.off |= 1 << r; c.parts.push({ r, side: c.id % 2 ? 1 : -1, a: .02, v: push, limit, m: new THREE.Matrix4(), t: 0 }); if (r === LEFT || r === RIGHT) glass.smash(c, sidePane(c, r)); return true; },
    // Tears a panel off: it breaks up into small bent pieces that leave with the car's speed.
    tear(c, r) {
      if (!kinds[c.kind].regions || (r === BUMPER && c.spec.armor)) return; const i = c.parts.findIndex((p) => p.r === r); if (c.off >> r & 1 && i < 0) return; const R = kinds[c.kind].regions[r]; if (i >= 0) c.parts.splice(i, 1); c.off |= 1 << r; drop(c, r); if (r === LEFT || r === RIGHT) glass.smash(c, sidePane(c, r));
      D.set((R.min[0] + R.max[0]) / 2, (R.min[1] + R.max[1]) / 2, (R.min[2] + R.max[2]) / 2); api.chips(c, D, 2);
    },
    // The wind folds a sprung bonnet back against the windscreen.
    fold(c) { const p = c.parts.find((q) => q.r === BONNET); if (p) { p.back = true; p.limit = FLIP; } },
    chips(c, from = null, n = CHIPS) {
      for (let i = 0; i < n; i++) {
        const o = chips[chipAt = (chipAt + 1) % CHIP_CAP], a = (i + Math.random()) / n * 6.283; if (from) A.copy(from); else A.set(Math.cos(a) * c.spec.W * .45, c.spec.belt * rnd(.5, 1.1), Math.sin(a) * c.spec.L * .4); B.set(A.x, 0, A.z).normalize().multiplyScalar(rnd(2.5, 6)); B.y = rnd(2.2, 5.5); B.applyQuaternion(c.quat);
        o.pos.copy(A).applyMatrix4(c.mat); o.vel.copy(c.vel).multiplyScalar(.9).add(B); if (o.vel.y < 1) o.vel.y = 1.5; o.spin.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); o.rate = rnd(9, 19); o.quat.copy(c.quat); o.t = 0; o.life = CHIP_LIFE * rnd(.75, 1.05); o.size = rnd(.7, 1.1); o.shape = i % 3; o.color.copy(c.tint).multiplyScalar(i % 3 === 1 ? .1 : .3);
      }
    },
    wheel(c, w, spots) { if (c.lost != null) return; c.lost = w; const [x, y, z] = spots[w], o = { r: c.spec.r, w: c.spec.tw, pos: new V3(x, y, z).applyMatrix4(c.mat), quat: c.quat.clone(), vel: new V3().copy(c.vel).multiplyScalar(.9), spin: new V3(1, 0, 0), rate: 14, t: 0, rest: false }; o.vel.addScaledVector(B.set(Math.sign(x), 1, 0).applyQuaternion(c.quat), rnd(3, 5)); fling(o); },
    drop,
    // Hinged panels of one car.
    update(c, dt) {
      if (!c.parts.length) return; const R = kinds[c.kind].regions, ax = c.wr * .6 + c.vx * .2;
      for (let i = c.parts.length - 1; i >= 0; i--) { const p = c.parts[i]; p.t += dt; const wind = Math.min(1, c.v / 26); if (p.r === BONNET) { p.v += (((c.burnt ? .62 : p.back ? FLIP * .9 : .07) + wind * .06 + Math.sin(ctx.time * 31 + c.id) * .03 * wind - p.a) * 160 - p.v * 9) * dt; } else if (p.r === BUMPER) p.v += ((HANG * .8 + rnd(-.6, .6) * HANG * wind - p.a) * 120 - p.v * 8) * dt; else if (p.r === REAR) p.v += ((.5 - wind * .28 - p.a) * 30 - p.v * 3 + rnd(-6, 6) * wind) * dt; else p.v += ((c.burnt ? .95 - wind * .25 : .62 - wind * .42) * 6 - p.a * 6 + (p.r === LEFT ? -1 : 1) * ax * 3 - p.v * 1.4 + rnd(-9, 9) * wind) * dt; p.a += p.v * dt; if (p.a < .01) { p.a = .01; p.v = Math.abs(p.v) * .3; } if (p.a > p.limit) { p.a = p.limit; p.v = -Math.abs(p.v) * .35; } hinge(R, p.r, p.a, p.m, p.r === BUMPER ? p.side : 1); }
    },
    step(dt, behind) {
      for (const o of chips) { if (o.t >= o.life) continue; o.t += dt; o.vel.y -= G * .8 * dt; o.pos.addScaledVector(o.vel, dt); o.quat.premultiply(Q.setFromAxisAngle(o.spin, o.rate * dt)); if (o.pos.y < .06) { o.pos.y = .06; o.vel.y = Math.abs(o.vel.y) * .4; o.vel.x *= .7; o.vel.z *= .7; } }
      for (let i = thrown.length - 1; i >= 0; i--) {
        const o = thrown[i]; o.t += dt; if (o.t > LIFE || behind(o.pos)) { thrown.splice(i, 1); continue; } if (o.rest) continue; o.vel.y -= G * dt; o.pos.addScaledVector(o.vel, dt); o.quat.premultiply(Q.setFromAxisAngle(o.spin, o.rate * dt)); const low = .16;
        if (o.pos.y < low) { o.pos.y = low; const h = -o.vel.y; if (h > 1.4) { o.vel.y = h * .32; o.vel.x *= .78; o.vel.z *= .78; o.rate *= .72; if (h > 3) ctx.events.emit('chase:crash', { car: null, point: o.pos, speed: h * .5 }); } else { o.vel.y = 0; const f = Math.exp(-2.6 * dt); o.vel.x *= f; o.vel.z *= f; o.rate *= Math.exp(-5 * dt); // settles on its flat side
            B.copy(X).applyQuaternion(o.quat); A.set(0, B.y < 0 ? -1 : 1, 0); Q.setFromUnitVectors(B, A); const E = o.quat.clone().premultiply(Q); o.quat.slerp(E, 1 - Math.exp(-7 * dt)); if (Math.hypot(o.vel.x, o.vel.z) < .3 && o.rate < .3) o.rest = true; } }
      }
    },
    begin() { for (const k in live) live[k].n = 0; },
    car(c) { for (const p of c.parts) { W.multiplyMatrices(c.mat, p.m); put(c.kind, p.r, W, c.tint, c.burnt); } },
    end(wheel) {
      for (const o of thrown) { M.compose(o.pos, o.quat, ONE); wheel(M, o.r, o.w); }
      for (const k in live) { const { mesh, n } = live[k]; mesh.count = n; mesh.visible = n > 0; if (n) { mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = mesh.geometry.attributes.aPick.needsUpdate = true; } }
      let k = 0; for (const o of chips) if (o.t < o.life) { const s = o.size * Math.min(1, (o.life - o.t) * 6); ci.setMatrixAt(k, M.compose(o.pos, o.quat, A.set(s, s, s))); ci.setColorAt(k, o.color); cw.array[k++] = o.shape; } ci.count = k; ci.visible = k > 0; if (k) ci.instanceMatrix.needsUpdate = ci.instanceColor.needsUpdate = cw.needsUpdate = true;
      let n = 0; for (const m of marks) { const p = m.part >= 0 && m.car.off >> m.part & 1 ? m.car.parts.find((q) => q.r === m.part) : null; W.copy(m.car.mat); if (p) W.multiply(p.m); mi.setMatrixAt(n, W.multiply(m.m)); seed.array[n++] = m.seed; } mi.count = n; mi.visible = n > 0; if (n) mi.instanceMatrix.needsUpdate = seed.needsUpdate = true;
    },
    clear() { marks.length = thrown.length = 0; for (const o of chips) o.t = 9; ci.count = 0; ci.visible = false; for (const k in live) { live[k].mesh.count = 0; live[k].mesh.visible = false; } mi.count = 0; mi.visible = false; },
    dispose() { for (const m of patched.keys()) m.dispose(); mm.dispose(); cm.dispose(); },
  };
  const sidePane = (c, r) => { let best = 2, d = 1e9; for (const g of kinds[c.kind].panes) for (const p of g.panes) if (p.side && Math.sign(p.x) === (r === LEFT ? -1 : 1) && p.z < d) { d = p.z; best = p.id; } return best; };
  function fling(o) { if (thrown.length >= C.thrown) thrown.shift(); thrown.push(o); }
  return api;
}
