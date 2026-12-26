import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fillHold, CROWD } from './clutter.js';

// Inside of the player's van. One mesh holds the whole fit-out (its moving parts are placed in the shader), a second one the soft things: contact shadow and light through the holes.
// cabinLight() gives any material the light that really reaches the hold: street lamps through the rear doorway and the side hatches, and muzzle flashes.
const X = .94, Y0 = .76, TOP = 2.5, Z0 = -.8, Z1 = 2.93, HATCH = [.5, 1.6, 1.38, 2.02], RIB = .45;   // metres, frame of the van
const LAMP = 150, FLASH = .16, FADE = 15, CASES = 10, HOLES = 6, HOLE_EVERY = 14;                       // strength of the lamps and of a shot, how fast a flash dies, rolling cases, bullet holes and seconds between them
const WOOD = 0x44382b, PAINT = 0x2a302e, STEEL = 0x34383b, DARK = 0x0f1113, MAT = 0x17181a, WEB = 0x3a3324, BRASS = 0x8a6630;
const HOLE_AT = [[1, 1.88, 2.38], [-1, 2.2, 2.02], [1, 1.62, 1.92], [-1, 1.7, 2.45], [-1, 1.95, 1.85], [1, 2.24, 2.12]];   // side, height, distance along the hold
const V3 = THREE.Vector3, clamp = THREE.MathUtils.clamp, rnd = (a, b) => a + Math.random() * (b - a);

export const CABIN = { uToVan: { value: new THREE.Matrix4() }, uLampAt: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uLampHue: { value: new THREE.Color(1, .6, .3) }, uMuzzle: { value: new THREE.Vector4() } };
const GLSL = `uniform mat4 uToVan; uniform vec4 uLampAt[2]; uniform vec3 uLampHue; uniform vec4 uMuzzle;
float cBox(vec2 h, vec4 r, float s) { return smoothstep(r.x - s, r.x + s, h.x) * (1. - smoothstep(r.y - s, r.y + s, h.x)) * smoothstep(r.z - s, r.z + s, h.y) * (1. - smoothstep(r.w - s, r.w + s, h.y)); }
vec3 cabinLight(vec3 p, vec3 n) {
  vec3 c = vec3(0.); for (int i = 0; i < 2; i++) { vec3 d = uLampAt[i].xyz - p; float r = length(d); d /= r; float nl = dot(n, d); if (nl <= 0. || uLampAt[i].w <= 0.) continue; float w = step(2.9, p.z);
    if (d.z > .03) { float t = (2.95 - p.z) / d.z; vec3 h = p + d * t; w = max(w, cBox(h.xy, vec4(-.95, .95, .74, 2.46), .03 + .02 * t)); }
    if (abs(d.x) > .03) { float t = (sign(d.x) * 1.05 - p.x) / d.x; vec3 h = p + d * t; if (t > 0.) w = max(w, cBox(h.zy, vec4(.56, 1.54, 1.43, 1.97), .02 + .015 * t)); }
    c += uLampHue * uLampAt[i].w * nl * w / (r * r); }
  if (uMuzzle.w > .001) { vec3 d = uMuzzle.xyz - p; float q = dot(d, d); c += vec3(1., .6, .28) * uMuzzle.w * (.2 + .8 * max(0., dot(n, d) / sqrt(q))) / (.12 + q); } return c; }
`;
// deep: how dark the far end of the hold gets for this material (1 leaves it alone)
export function cabinLight(m, deep = 1) {
  const prev = m.onBeforeCompile, was = m.customProgramCacheKey.call(m);
  m.onBeforeCompile = function (s, r) {
    prev.call(this, s, r); Object.assign(s.uniforms, CABIN); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${GLSL}`)
      .replace('#include <opaque_fragment>', `{ vec3 cp = (uToVan * vec4(-vViewPosition, 1.)).xyz, cn = normalize(mat3(uToVan) * normal); outgoingLight *= mix(${deep.toFixed(2)}, 1., smoothstep(.4, 2.9, cp.z)); outgoingLight += diffuseColor.rgb * cabinLight(cp, cn); }\n#include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => `${was}|cabin${deep}`; return m;
}

export function createCabin(ctx, root) {
  const parts = [], col = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  // kind: 0 plain, 1 plywood, 2 painted steel with rivets, 3 rubber mat, 4 slotted rail, 5 light through a hole, 6 reflecting tape, 7 small lamp, 8 canvas. move: 0 fixed, 1 strap, 10+ case, 30+ bullet hole
  const add = (g, hex, kind, p, r = [0, 0, 0], move = 0, pivot = p) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.applyMatrix4(M.makeRotationFromQuaternion(Q.setFromEuler(E.set(...r))).setPosition(...p)); const n = g.attributes.position.count, c = new Float32Array(n * 3), k = new Float32Array(n * 2), v = new Float32Array(n * 3); col.setHex(hex); for (let i = 0; i < n; i++) { c.set([col.r, col.g, col.b], i * 3); k.set([kind, move], i * 2); v.set(pivot, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aKind', new THREE.BufferAttribute(k, 2)); g.setAttribute('aPivot', new THREE.BufferAttribute(v, 3)); parts.push(g); };
  const box = (hex, kind, s, p, r, move, pivot) => add(new THREE.BoxGeometry(...s), hex, kind, p, r, move, pivot), cyl = (hex, r, h, p, rot, move, pivot, seg = 8) => add(new THREE.CylinderGeometry(r, r, h, seg), hex, 0, p, rot, move, pivot);
  const span = (hex, kind, q, z0, z1, y0, y1, x = X, t = .012) => box(hex, kind, [t, y1 - y0, z1 - z0], [q * x, (y0 + y1) / 2, (z0 + z1) / 2]);
  for (const q of [-1, 1]) {
    for (let z = Z0; z < Z1 - .1; z += 1.245) span(WOOD, 1, q, z + .004, Math.min(z + 1.237, Z1), Y0, 1.34);                      // plywood kick panels
    span(PAINT, 2, q, Z0, HATCH[0], 1.34, TOP); span(PAINT, 2, q, HATCH[1], Z1, 1.34, TOP); span(PAINT, 2, q, HATCH[0], HATCH[1], HATCH[3], TOP); span(PAINT, 2, q, HATCH[0], HATCH[1], 1.34, HATCH[2]);
    for (let z = Z0 + .25; z < Z1; z += RIB) { const cut = z > HATCH[0] - .02 && z < HATCH[1] + .02; for (const [a, b] of cut ? [[Y0, 1.34], [HATCH[3] + .02, TOP]] : [[Y0, TOP]]) { span(STEEL, 2, q, z - .022, z + .022, a, b, X - .026, .04); span(PAINT, 2, q, z - .05, z + .05, a, b, X - .008, .008); } }
    span(STEEL, 4, q, Z0, Z1, 1.335, 1.385, X - .05, .02); span(STEEL, 4, q, HATCH[1] + .05, Z1 - .05, 2.1, 2.14, X - .05, .016);
    for (const z of [HATCH[0], HATCH[1]]) span(DARK, 0, q, z - .015, z + .015, HATCH[2], HATCH[3], X - .012, .04); for (const y of [HATCH[2], HATCH[3]]) span(DARK, 0, q, HATCH[0], HATCH[1], y - .012, y + .012, X - .012, .04);
    box(DARK, 0, [.04, TOP - Y0, .035], [q * .95, (TOP + Y0) / 2, 2.945]); for (const y of [.98, 1.62, 2.24]) { box(STEEL, 0, [.1, .07, .014], [q * .9, y, 2.93]); cyl(STEEL, .017, .1, [q * .955, y, 2.975]); for (const x of [.87, .92]) box(DARK, 0, [.014, .014, .01], [q * x, y, 2.92]); }     // seal, hinges and their bolts
    box(STEEL, 0, [.05, .012, 2.5], [q * .42, Y0 + .006, 1.6]);
  }
  box(PAINT, 2, [1.92, .012, Z1 - Z0], [0, TOP + .008, (Z0 + Z1) / 2]); for (let z = Z0 + .25; z < Z1; z += RIB * 2) box(STEEL, 2, [1.88, .035, .05], [0, TOP - .016, z]); box(DARK, 0, [1.9, .035, .035], [0, 2.47, 2.945]);
  box(MAT, 3, [1.86, .006, Z1 - Z0], [0, Y0, (Z0 + Z1) / 2]); box(STEEL, 4, [1.8, .014, .07], [0, Y0 + .003, 2.9]);
  box(STEEL, 3, [.5, .016, .5], [.78, .744, 3.17]); for (const z of [2.96, 3.4]) box(DARK, 0, [.5, .03, .02], [.78, .738, z]); for (const x of [.55, 1.01]) add(new THREE.CylinderGeometry(.007, .007, .62, 5), DARK, 0, [x, .98, 3.18], [-.75, 0, 0]);     // tread plate folded out of the sill, on its two chains
  // two straps on the grab rail: webbing, buckle, hook
  for (const [x, z, l] of [[-.62, 2.42, .46], [.62, 1.98, .34]]) { const pv = [x, 2.46, z]; box(WEB, 0, [.004, l, .034], [x, 2.46 - l / 2, z], [0, 0, 0], 1, pv); box(WEB, 0, [.006, .1, .038], [x + .006, 2.41, z], [0, 0, 0], 1, pv); box(STEEL, 0, [.012, .04, .05], [x, 2.46 - l * .62, z], [0, 0, 0], 1, pv); add(new THREE.TorusGeometry(.024, .005, 5, 10, 4.6), STEEL, 0, [x, 2.44 - l, z], [0, Math.PI / 2, 0], 1, pv); }
  for (let i = 0; i < CASES; i++) { cyl(BRASS, .0065, .042, [0, 0, 0], [0, 0, Math.PI / 2], 10 + i, [0, 0, 0], 6); cyl(BRASS, .0075, .004, [-.021, 0, 0], [0, 0, Math.PI / 2], 10 + i, [0, 0, 0], 6); }
  HOLE_AT.forEach(([q, y, z], i) => { const p = [q * (X - .009), y, z]; add(new THREE.CircleGeometry(.03, 9), STEEL, 0, p, [0, -q * Math.PI / 2, 0], 30 + i); add(new THREE.CircleGeometry(.0125, 8), 0xffffff, 5, [q * (X - .0105), y, z], [0, -q * Math.PI / 2, 0], 30 + i, p); for (let k = 0; k < 6; k++) { const a = k * 1.047 + i, c = Math.cos(a) * .017, s = Math.sin(a) * .017; add(new THREE.ConeGeometry(.007, .022, 3), 0x3c3f42, 0, [q * (X - .018), y + c, z + s], [s * 30, 0, q * (1.57 - c * 30)], 30 + i, p); } });
  const shades = []; fillHold({ add, box, cyl, shade: (...a) => shades.push(a), Y0, X });
  const geo = mergeGeometries(parts); for (const g of parts) g.dispose();
  const u = { uCase: { value: Array.from({ length: CASES }, () => new THREE.Vector4(0, -9, 0, 0)) }, uStrap: { value: new THREE.Vector2() }, uHoles: { value: 0 }, uFeet: { value: new THREE.Vector2() }, uSun: { value: new THREE.Vector2(.5, 0) } };
  const mat = new THREE.MeshStandardMaterial({ name: 'cabin', vertexColors: true, roughness: .82, metalness: 0 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec2 aKind; attribute vec3 aPivot; uniform vec4 uCase[${CASES}]; uniform vec2 uStrap; uniform float uHoles; varying vec3 vIn; varying vec3 vFace; flat varying float vKind;
mat3 mX(float a) { float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); } mat3 mY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); } mat3 mZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
mat3 mm = mat3(1.); vec3 mo = vec3(0.); if (aKind.y > 29.5) { if (aKind.y - 30. > uHoles - .5) mm = mat3(0.); } else if (aKind.y > 9.5) { vec4 c = uCase[int(aKind.y - 9.5)]; mm = mY(c.z) * mX(c.w); mo = vec3(c.x, ${(Y0 + .011).toFixed(3)}, c.y); } else if (aKind.y > .5) mm = mZ(uStrap.x) * mX(uStrap.y); objectNormal = mm * objectNormal;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = aKind.y > .5 ? aPivot + mm * (position - aPivot) + mo : position; vIn = transformed; vFace = abs(normal); vKind = aKind.x;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vIn; varying vec3 vFace; flat varying float vKind; uniform vec2 uSun; float iH(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float low1(float y) { return .35 + .65 * (1. - smoothstep(1.4, 2.1, y)); } float iN(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3. - 2. * f); return mix(mix(iH(i), iH(i + vec2(1., 0.)), f.x), mix(iH(i + vec2(0., 1.)), iH(i + 1.), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
int kd = int(vKind + .5); vec2 wv = vFace.x > .5 ? vIn.zy : vFace.y > .5 ? vIn.zx : vIn.xy; float rgh = .82, mtl = 0., grime = iN(wv * 5.3 + vIn.x) * .6 + iN(wv * 23.) * .4, low = 1. - smoothstep(.75, 1.25, vIn.y);
if (kd == 1) { float ring = iN(vec2(wv.x * 1.6 + vIn.x * 3., wv.y * 9.)), g = iN(vec2(wv.x * 9., wv.y * 160.)), k = fract(ring * 6.); diffuseColor.rgb *= .62 + .3 * smoothstep(.1, .9, k) + .2 * g; diffuseColor.rgb *= 1. - .55 * low * smoothstep(.35, .75, grime); vec2 sc = vec2(abs(fract(wv.x / .4) - .5) * .4, min(abs(wv.y - .79), abs(wv.y - 1.3))); diffuseColor.rgb *= smoothstep(.004, .008, length(sc)) * .8 + .2; rgh = .74; }
else if (kd == 2) { vec2 r = vec2(wv.x, (fract(wv.y / .11) - .5) * .11); float fz = abs(fract((wv.x - ${(Z0 + .25 - RIB / 2).toFixed(3)}) / ${RIB}) - .5) * ${RIB}, near = length(vec2(fz - .038, r.y)); if (vFace.x > .5) { diffuseColor.rgb *= 1. - .5 * (smoothstep(.0085, .007, near) - smoothstep(.006, .0045, near)); diffuseColor.rgb *= 1. + .3 * smoothstep(.0055, .003, near); } float worn = smoothstep(.7, .86, iN(wv * vec2(7., 61.)) * .6 + iN(wv * vec2(2.3, 3.1)) * .4) * low1(vIn.y); diffuseColor.rgb = mix(diffuseColor.rgb * (.7 + .45 * grime), vec3(.12, .12, .118), worn * .55); rgh = .55 + .25 * grime; }
else if (kd == 3) { float rd = abs(fract(vIn.x / .028) - .5) * 2.; diffuseColor.rgb *= .55 + .6 * smoothstep(.25, .5, rd); diffuseColor.rgb += vec3(.014, .012, .01) * smoothstep(.45, .8, grime); rgh = .6 + .3 * grime; }
else if (kd == 4) { vec2 q = vec2(abs(fract((vFace.y > .5 && vFace.x < .5 && abs(vIn.y - ${Y0.toFixed(3)}) < .05 ? vIn.x : vIn.z) / .1) - .5) * .1, 0.); if (vFace.x > .5) diffuseColor.rgb *= .4 + .6 * smoothstep(.014, .018, q.x + step(.016, abs(vIn.y - 1.36)) * step(vIn.y, 1.5) * .05); mtl = .5; rgh = .42 + .3 * grime; }
else if (kd == 6) { float st = step(.5, fract((wv.x + wv.y) / .11)); diffuseColor.rgb = mix(vec3(.12, .012, .01), vec3(.2, .195, .18), st) * (.25 + .75 * smoothstep(.68, .38, grime)); rgh = .35; }
else if (kd == 8) { diffuseColor.rgb *= (.72 + .5 * grime) * (.75 + .35 * iN(wv * 11.)); rgh = .95; }
else if (kd == 0) { diffuseColor.rgb *= .62 + .7 * grime; rgh = .6 + .3 * grime; }
if (kd < 5) diffuseColor.rgb *= 1. - .5 * smoothstep(2.2, 2.5, vIn.y) * step(.5, vFace.x);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rgh;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mtl;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (kd == 7) { totalEmissiveRadiance += diffuseColor.rgb * 1.1; } if (kd == 6) totalEmissiveRadiance += diffuseColor.rgb * uSun.y * .5; if (kd == 5) { diffuseColor.rgb = vec3(0.); totalEmissiveRadiance += vec3(.55, .62, .8) * uSun.x + vec3(1., .62, .3) * uSun.y * 3.; }');
  };
  mat.customProgramCacheKey = () => 'cabin'; cabinLight(mat, .34);
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'cabin';
  // soft things, premultiplied: colour adds light, alpha takes it away
  const P = [], A = [], C = [], I = [], quad = (pts, uv, k) => { const b = P.length / 3; pts.forEach((p, i) => { P.push(...p); A.push(...uv[i]); C.push(...k); }); I.push(b, b + 1, b + 2, b, b + 2, b + 3); }, UV = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const shade = (x, z, w, l, k) => quad([[x - w, Y0 + .008, z - l], [x - w, Y0 + .008, z + l], [x + w, Y0 + .008, z + l], [x + w, Y0 + .008, z - l]], UV, [0, k]);
  shade(-.02, -.04, .36, .46, .7); for (const [x, z, w, l] of [[-.12, -.12, .13, .18], [-.08, -.4, .1, .18], [.1, .22, .1, .17]]) shade(x, z, w, l, .7);
  for (const [x, z, w, l, k] of shades) quad([[x - w, Y0 + .007, z - l], [x - w, Y0 + .007, z + l], [x + w, Y0 + .007, z + l], [x + w, Y0 + .007, z - l]], UV, [.2, k]);
  HOLE_AT.forEach(([q, y, z], i) => { const L = .85, dx = -q * L, dy = -.62 * L, dz = -.18 * L; for (const [a, b] of [[0, 1], [1, 0]]) quad([[q * X, y - .008 * a, z - .008 * b], [q * X + dx, y + dy - .05 * a, z + dz - .05 * b], [q * X + dx, y + dy + .05 * a, z + dz + .05 * b], [q * X, y + .008 * a, z + .008 * b]], [[0, -1], [1, -1], [1, 1], [0, 1]], [1, i]); });
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.setAttribute('aUv', new THREE.Float32BufferAttribute(A, 2)); sg.setAttribute('aSoft', new THREE.Float32BufferAttribute(C, 2)); sg.setIndex(I);
  const sm = new THREE.ShaderMaterial({ name: 'cabin_soft', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uHoles: u.uHoles, uSun: u.uSun, uFeet: u.uFeet }, vertexShader: 'attribute vec2 aUv, aSoft; varying vec2 vU; varying vec2 vS; uniform float uHoles; uniform vec2 uFeet; void main() { vU = aUv; vS = aSoft; vec3 p = position; if (aSoft.x < .1) p.xz += uFeet; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); if (aSoft.x > .5 && aSoft.y > uHoles - .5) gl_Position = vec4(2., 2., 2., 1.); }',
    fragmentShader: 'varying vec2 vU; varying vec2 vS; uniform vec2 uSun; void main() { if (vS.x < .5) { float a = 1. - clamp(length(vU), 0., 1.); gl_FragColor = vec4(0., 0., 0., a * a * (3. - 2. * a) * vS.y); } else { float k = (1. - vU.y * vU.y) * (1. - vU.x) * (1. - vU.x) * smoothstep(0., .02, vU.x); gl_FragColor = vec4((vec3(.5, .58, .8) * uSun.x * .028 + vec3(1., .6, .28) * uSun.y * .085) * k, 0.); } }' });
  const soft = new THREE.Mesh(sg, sm); soft.name = 'cabin_soft'; soft.renderOrder = 2; for (const m of [mesh, soft]) { m.frustumCulled = false; m.castShadow = false; m.receiveShadow = m === mesh; m.userData.moving = true; root.add(m); }

  const cases = Array.from({ length: CASES }, () => ({ x: 0, z: -9, vx: 0, vz: 0, yaw: 0, roll: 0 })), strap = { a: 0, va: 0, b: 0, vb: 0 }, F = new V3(), inv = new THREE.Matrix4(); let turn = 0, holeAt = 0, active = false, wall = null;
  const flash = (p, k = 1) => { if (!active || !p) return; F.copy(p).applyMatrix4(inv); CABIN.uMuzzle.value.set(F.x, F.y, F.z, FLASH * k); };
  const off = [ctx.events.on('weapon:fire', () => { if (!active) return; ctx.camera.getWorldDirection(F).multiplyScalar(.7).add(ctx.camera.position); flash(F.clone(), 1.5); const c = cases[turn++ % CASES]; F.copy(ctx.camera.position).applyMatrix4(inv); c.x = clamp(F.x - rnd(.1, .45), -.8, .8); c.z = clamp(F.z + rnd(.2, .7), 1.2, 2.7); c.vx = rnd(-.8, .2); c.vz = rnd(-.2, .9); c.yaw = rnd(0, 6.28); }),
    ctx.events.on('enemy:fire', () => { if (active && ctx.time > holeAt && u.uHoles.value < HOLES && Math.random() < .3) api.hole(); })];
  const api = {
    mesh, flash, feet: u.uFeet.value, get holes() { return u.uHoles.value; },
    // A round comes through the side of the van.
    hole() { const i = u.uHoles.value; if (i >= HOLES) return; u.uHoles.value = i + 1; holeAt = ctx.time + HOLE_EVERY; const [q, y, z] = HOLE_AT[i]; wall ||= new V3(); wall.set(q * (X - .03), y, z).applyMatrix4(root.matrixWorld); ctx.fx.impact?.(wall.clone(), new V3(-q, 0, 0).transformDirection(root.matrixWorld), new V3(-q, -.3, 0).transformDirection(root.matrixWorld), 'metal'); },
    start(beat) { active = true; u.uHoles.value = beat * 2; holeAt = ctx.time + 10; for (const c of cases) { c.z = -9; } },
    stop() { active = false; CABIN.uMuzzle.value.w = 0; for (const l of CABIN.uLampAt.value) l.w = 0; },
    // van: pose and motion; row: the two lamp rows in use; phase: metres to the first lamp behind the van
    update(dt, van, rows, phase, gap, gain) {
      inv.copy(van.mat).invert(); CABIN.uToVan.value.multiplyMatrices(inv, ctx.camera.matrixWorld); const m = CABIN.uMuzzle.value; m.w *= Math.exp(-FADE * dt); if (m.w < .002) m.w = 0; let sun = 0;
      for (let i = 0; i < 2; i++) { const z = phase + i * gap, w = rows[0], L = CABIN.uLampAt.value[i]; L.set(w.at - van.x, w.y - .1, z, LAMP * w.intensity / 230 * gain * (i ? 1 : 1)); sun = Math.max(sun, Math.max(0, 1 - Math.abs(z - 4) / 7)); } u.uSun.value.set(.5, sun * gain);
      const ax = -van.wr * 3 - van.roll * 9.8 - van.vx * .4, az = van.pitch * 9.8; for (const [k, v, t] of [['a', 'va', clamp(-van.roll * 1.2 - van.wr * .5, -.6, .6)], ['b', 'vb', clamp(van.pitch * 2 + van.wh * .06, -.4, .4)]]) { strap[v] += ((t - strap[k]) * 24 - strap[v] * 1.3) * dt; strap[k] = clamp(strap[k] + strap[v] * dt, -.7, .7); } u.uStrap.value.set(strap.a, strap.b);
      cases.forEach((c, i) => { if (c.z < -5) return; const across = Math.cos(c.yaw), e = Math.exp(-(1.1 + 2 * Math.abs(across)) * dt); c.vx = (c.vx + ax * dt * .7) * e; c.vz = (c.vz + (az + rnd(-.5, .5)) * dt) * e; c.x += c.vx * dt; c.z += c.vz * dt; if (Math.abs(c.x) > .88) { c.x = Math.sign(c.x) * .88; c.vx *= -.35; } if (c.z > 1.7 && c.x < CROWD) { c.x = CROWD; c.vx = Math.abs(c.vx) * .3; } if (c.z < .5) { c.z = .5; c.vz *= -.3; } c.roll += (c.vx * Math.sin(c.yaw) + c.vz * Math.cos(c.yaw)) * dt / .0065; c.yaw += (c.vx - c.vz) * dt * 1.4; if (c.z > 3) c.z = -9; u.uCase.value[i].set(c.x, c.z, c.yaw, c.roll); });
      for (let i = 0; i < CASES; i++) if (cases[i].z < -5) u.uCase.value[i].y = -9;
    },
    dispose() { for (const f of off) f?.(); geo.dispose(); mat.dispose(); sg.dispose(); sm.dispose(); },
  };
  return api;
}
