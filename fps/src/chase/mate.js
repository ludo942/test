import * as THREE from 'three';
import { cabinLight } from './cabin.js';
import { fetchModel } from '../vehicles/models.js';

// Sarcelle: creased canvas shirt with turned-back cuffs, dark gloves with a pale leather back, grey balaclava and neck roll, plate carrier with a day pack, padded jeans, covered helmet over a headset, teal bands on both arms. Her body is baked (see build/mate.py) for the skeleton of the soldiers and stands in for the mesh of one of them.
const SWAY = .011, TURN = .22, SIZE = .89, FACE = .4, KICK = .02, EDGE = .3, RIM = { cool: 0x5f86c4, warm: 0xff9a4a, power: 2.6, gain: .55 };   // EDGE: share of the colour left where a form turns away, so that hand, rifle and sleeve stay apart. RIM: edge light, cool from the inside of the van, warm from the road
const files = import.meta.glob('./assets/mate*.{bin,webp}', { query: '?url', import: 'default', eager: true });
export async function loadMate(ctx) {
  const tl = new THREE.TextureLoader(), aniso = Math.min(ctx.settings.quality === 'low' ? 2 : 8, ctx.renderer.capabilities.getMaxAnisotropy()), tex = async (k, srgb) => { const t = await tl.loadAsync(files[`./assets/mate_${k}.webp`]); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };
  const [buf, map, normalMap, orm] = await Promise.all([fetchModel(files['./assets/mate.bin']), tex('c', true), tex('n'), tex('m')]);
  const n = new DataView(buf).getUint32(0, true), l = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))).lods[0]; let o = 4 + n + l.o; const take = (T, c) => { const a = new T(buf.slice(o, o + c * T.BYTES_PER_ELEMENT)); o += Math.ceil(c * T.BYTES_PER_ELEMENT / 4) * 4; return a; };
  const g = new THREE.BufferGeometry(), q = take(Uint16Array, l.v * 3), pos = new Float32Array(l.v * 3), put = (k, a, s, norm) => g.setAttribute(k, new THREE.BufferAttribute(a, s, norm)); for (let i = 0; i < pos.length; i++) { const a = i % 3; pos[i] = l.lo[a] + q[i] / 65535 * (l.hi[a] - l.lo[a]); }
  put('position', pos, 3, false); put('normal', take(Int8Array, l.v * 4), 4, true); put('tangent', take(Int8Array, l.v * 4), 4, true); put('uv', take(Uint16Array, l.v * 2), 2, true); put('skinWeight', take(Uint8Array, l.v * 4), 4, true); put('skinIndex', take(Uint8Array, l.v * 4), 4, false); g.setIndex(new THREE.BufferAttribute(take(l.v < 65536 ? Uint16Array : Uint32Array, l.i), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.3);
  return { geometry: g, map, normalMap, orm };
}
function dress(mesh, k) {
  const m = mesh.material, keep = m.userData; m.userData = {}; const c = m.clone(); m.userData = keep; c.userData = {}; c.name = 'companion'; c.defines = { ...m.defines }; c.map = k.map; c.normalMap = k.normalMap; c.aoMap = c.roughnessMap = c.metalnessMap = k.orm; const prev = m.onBeforeCompile, was = m.customProgramCacheKey.call(m), u = { uCool: { value: new THREE.Color(RIM.cool) }, uWarm: { value: new THREE.Color(RIM.warm) } };
  c.onBeforeCompile = function (s, r) { prev.call(this, s, r); Object.assign(s.uniforms, u, { uFade: { value: 1 } }); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uCool, uWarm;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
diffuseColor.rgb *= mix(${EDGE}, 1., smoothstep(.04, .5, abs(dot(normal, normalize(vViewPosition)))));
{ float e = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), ${RIM.power.toFixed(1)}), ao = texture2D(aoMap, vAoMapUv).r; totalEmissiveRadiance += (uCool * smoothstep(.1, -.8, normal.x) + uWarm * smoothstep(-.1, .8, normal.x)) * e * ao * (.12 + diffuseColor.rgb) * ${RIM.gain.toFixed(2)}; }`); };
  c.customProgramCacheKey = () => `${was}|companion`; mesh.material = cabinLight(c, .8, .55, .75); mesh.geometry = k.geometry;
}
// Dark patch where a boot or a knee meets the floor.
const patches = () => { const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec2 q; void main(){ q = uv * 2. - 1.; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 q; void main(){ float a = 1. - smoothstep(.1, 1., length(q)); gl_FragColor = vec4(0., 0., 0., a * .8); }' }), 4); m.name = 'companion_contact'; m.frustumCulled = false; m.matrixAutoUpdate = false; m.userData.moving = true; return m; };
const CONTACT = [['LeftFoot', .24, .40, .06], ['RightFoot', .24, .40, .06], ['LeftLeg', .30, .30, 0], ['RightLeg', .30, .30, 0]], LOW = .2;   // bone, width, length, shift towards the toes; a joint higher than LOW above the floor casts none
// The player's partner in the van: kneels at the left door post, covers the road, takes the odd shot that keeps heads down and never steals a kill.
export function createMate(ctx) {
  const P = new THREE.Vector3(), D = new THREE.Vector3(), M = new THREE.Vector3(), E = new THREE.Euler(0, 0, 0, 'YXZ'), seat = new THREE.Vector3(.88, .755, 3); let e = null, cool = 1, left = 0, next = 0, yaw = 0, kit = null, kick = 0, t = 0;
  const flat = (x, z, y) => y;
  function build() {
    e = ctx.enemies.spawn(P.set(0, -50, 0), { frozen: true, kind: 'rifle', pose: { aim: 1, crouch: .8 } }); ctx.enemies.list.splice(ctx.enemies.list.indexOf(e), 1); dress(e.mesh, ctx.carModels.mate);          // out of the list: nothing can aim at her or count her
    kit = patches(); e.mesh.frustumCulled = false; ctx.scene.add(kit);
  }
  // Distance along the hold by shape of the picture [width / height, metres], so that she never covers more than about a sixth of it.
  const PLACE = [[1.15, 2.9], [1.32, 2.38], [1.58, 2.36], [1.75, 3]];
  const place = () => { const a = ctx.camera.aspect; let i = 0; while (i < PLACE.length - 2 && a > PLACE[i + 1][0]) i++; const [[x0, z0], [x1, z1]] = [PLACE[i], PLACE[i + 1]]; seat.z = z0 + (z1 - z0) * Math.max(0, Math.min(1, (a - x0) / (x1 - x0))); };
  const F = new THREE.Vector3(), T = new THREE.Matrix4(), Inv = new THREE.Matrix4();
  function ground(van) { let n = 0; Inv.copy(van.mat).invert(); for (const [b, w, l, s] of CONTACT) { const i = e.rig.sh.ix[b]; F.setFromMatrixPosition(e.rig.skeleton.bones[i].matrixWorld).applyMatrix4(e.mesh.matrix).applyMatrix4(Inv); const h = F.y - seat.y; if (h > LOW) continue; const k = 1 - Math.max(0, h) / LOW * .4; T.makeRotationY(FACE + Math.PI + yaw); T.scale(D.set(w * k, 1, l * k)); T.setPosition(F.x + Math.sin(FACE) * s, seat.y + .009, F.z + Math.cos(FACE) * s); kit.setMatrixAt(n++, M4.multiplyMatrices(van.mat, T)); } kit.count = n; kit.instanceMatrix.needsUpdate = true; }
  const M4 = new THREE.Matrix4(), set = (v) => { if (!e) return; e.mesh.visible = v; e.mesh.castShadow = false; kit.visible = v; };
  return {
    show() { if (!e) build(); set(true); yaw = 0; cool = 1.6; left = 0; }, hide() { set(false); }, seat, get enemy() { return e; },
    update(dt, van, marks, flash) {
      if (!e) return; place(); const r = e.rig; P.copy(seat).applyMatrix4(van.mat); E.setFromQuaternion(van.quat); const base = E.y + Math.PI + FACE; t += dt; kick *= Math.exp(-11 * dt); M.set(Math.sin(t * 1.7) * SWAY - van.wr * .03, Math.sin(t * 2.6) * .004 + van.wh * .004, -kick * KICK).applyQuaternion(van.quat); P.add(M); r.place(P, base); let best = null, bd = 60; for (const m of marks) { const d = m.aim.distanceTo(P); if (m.alive && d < bd) { bd = d; best = m; } }
      let want = 0; if (best) { D.subVectors(best.aim, P); want = Math.atan2(-D.x, -D.z) - base; want = Math.atan2(Math.sin(want), Math.cos(want)); r.aimPitch = Math.max(-.4, Math.min(.3, Math.atan2(D.y - 1.1, Math.hypot(D.x, D.z)))); } r.aimPitch += kick * .035 + Math.sin(t * 2.1) * .006; yaw += (Math.max(-TURN, Math.min(TURN, want)) - yaw) * (1 - Math.exp(-6 * dt)); r.aimYaw = base + yaw; r.aim = 1; r.crouch = .8; r.lean = .12 + Math.sin(t * 1.3) * .02 - van.roll * .6; r.vel.set(0, 0, 0); e.root.position.copy(P); e.position.copy(P); r.update(dt, flat);
      e.mesh.matrix.makeScale(SIZE, SIZE, SIZE).setPosition(P.x * (1 - SIZE), P.y * (1 - SIZE), P.z * (1 - SIZE)); e.mesh.matrixWorld.copy(e.mesh.matrix); ground(van);        // the shared body is that of a tall man
      cool -= dt; if (!left && cool < 0 && best && bd < 40) { left = 3 + Math.floor(Math.random() * 3); next = 0; }
      if (left && (next -= dt) <= 0) { next = .1; if (!--left) cool = 1.4 + Math.random() * 1.8; if (!best) return; r.recoil(1.5); kick = 1; r.point('muzzle', M); flash?.(M); D.copy(best.aim); D.x += (Math.random() - .5) * 2.4; D.y += (Math.random() - .3) * 1.2; ctx.fx.enemyMuzzle?.({ origin: M.clone(), end: D.clone() }); ctx.audio.play('weapon.marten', { position: M.clone(), volume: .7 }); if (Math.random() < .3) { const h = ctx.vehicles?.raycast(M, P.subVectors(D, M).normalize(), 60); if (h) ctx.chase.cars.damage(h.vehicle, h.vehicle.zones[0], 3, { ...h, direction: P.clone(), by: 'mate' }); } best.wind = Math.max(best.wind, .2); }
    },
  };
}
