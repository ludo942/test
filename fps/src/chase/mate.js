import * as THREE from 'three';
import { cabinLight } from './cabin.js';
import { fetchModel } from '../vehicles/models.js';
import { Builder, worldGeometry, worldMaterial } from '../weapons/models/world.js';
import { coarsen } from '../weapons/lod.js';
import bittern from '../weapons/models/bittern.js';

// Sarcelle: creased canvas shirt with turned-back cuffs, dark gloves with a pale leather back, black balaclava under a wound teal scarf, plate carrier with a day pack, padded jeans, covered helmet over a headset, teal bands on both arms. Her body is baked (see build/mate.py) for the skeleton of the soldiers and stands in for the mesh of one of them.
// Her life: she scans with the rifle lowered, shoulders it, fires a burst, changes magazine every MAG rounds and ducks when the van takes a blow.
const BELT = 60, MAG = 20, RELOAD = 2.4, HOLD = 1.6, BRACE = 1.1, REACH = 48, LOWER = .42, SCAN = .9;   // rounds, s for a new magazine, s on a target before she may pick another, s spent ducking, m at which she opens fire, how far the rifle is shouldered while she only watches, side to side sweep of her eyes [rad]
const SWAY = .013, TURN = [-.7, .3], SIZE = .89, FACE = .4, KICK = .038, EDGE = .3, RIM = { cool: 0x5f86c4, warm: 0xff9a4a, power: 2.6, gain: .55 };   // EDGE: share of the colour left where a form turns away, so that hand, rifle and sleeve stay apart. RIM: edge light, cool from the inside of the van, warm from the road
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
const SIDE = .985;                                       // metres left of the middle of the van: a part of her stays outside the picture
const HOLD_AT = new THREE.Vector3(0, -.092, .060), MUZZLE = new THREE.Vector3(0, 0, -.676), BURST = { gun: [5, 6, .077, 1.1], rifle: [3, 3, .095, 1] };   // the grip of the machine gun in its own frame; rounds in a burst [least, spread], s between rounds, rest [s]
const CONTACT = [['LeftFoot', .24, .40, .06], ['RightFoot', .24, .40, .06], ['LeftLeg', .30, .30, 0], ['RightLeg', .30, .30, 0]], LOW = .2;   // bone, width, length, shift towards the toes; a joint higher than LOW above the floor casts none
// The player's partner in the van: kneels at the left door post, covers the road, takes the odd shot that keeps heads down and never steals a kill.
export function createMate(ctx) {
  const P = new THREE.Vector3(), D = new THREE.Vector3(), M = new THREE.Vector3(), E = new THREE.Euler(0, 0, 0, 'YXZ'), seat = new THREE.Vector3(SIDE, .755, 3); let e = null, foe = null, foeT = 0, rounds = MAG, load = -1, duck = 0, jolt = 0, up = LOWER, stay = 0, cool = 1, left = 0, next = 0, yaw = 0, pitch = 0, shots = 0, loads = 0, kit = null, kick = 0, t = 0, big = null, armed = true, cross = 0, face = FACE;
  const flat = (x, z, y) => y, gather = () => { const b = new Builder(); bittern(b); return b; };
  function build() {
    e = ctx.enemies.spawn(P.set(0, -50, 0), { frozen: true, kind: 'rifle', pose: { aim: 1, crouch: .8 } }); ctx.enemies.list.splice(ctx.enemies.list.indexOf(e), 1); dress(e.mesh, ctx.carModels.mate);          // out of the list: nothing can aim at her or count her
    big = new THREE.Mesh(coarsen(worldGeometry(gather()), ctx.settings.quality === 'low' ? .004 : .002), cabinLight(worldMaterial().clone(), .8, .55, .75)); big.name = 'companion_gun'; big.matrixAutoUpdate = false; big.frustumCulled = false; big.userData.moving = true; ctx.scene.add(big);
    kit = patches(); e.mesh.frustumCulled = false; ctx.scene.add(kit);
  }
  // Distance along the hold by shape of the picture [width / height, metres], so that she never covers more than about a sixth of it.
  const PLACE = [[1.15, 2.9], [1.32, 2.38], [1.58, 2.36], [1.75, 3]];
  const place = () => { const a = ctx.camera.aspect; let i = 0; while (i < PLACE.length - 2 && a > PLACE[i + 1][0]) i++; const [[x0, z0], [x1, z1]] = [PLACE[i], PLACE[i + 1]]; seat.z = z0 + (z1 - z0) * Math.max(0, Math.min(1, (a - x0) / (x1 - x0))); };
  const F = new THREE.Vector3(), SHOT = new THREE.Vector3(), AIM = new THREE.Vector3(), T = new THREE.Matrix4(), Inv = new THREE.Matrix4();
  function ground(van) { let n = 0; Inv.copy(van.mat).invert(); for (const [b, w, l, s] of CONTACT) { const i = e.rig.sh.ix[b]; F.setFromMatrixPosition(e.rig.skeleton.bones[i].matrixWorld).applyMatrix4(e.mesh.matrix).applyMatrix4(Inv); const h = F.y - seat.y; if (h > LOW) continue; const k = 1 - Math.max(0, h) / LOW * .4; T.makeRotationY(face + Math.PI + yaw); T.scale(D.set(w * k, 1, l * k)); T.setPosition(F.x + Math.sin(face) * s, seat.y + .009, F.z + Math.cos(face) * s); kit.setMatrixAt(n++, M4.multiplyMatrices(van.mat, T)); } kit.count = n; kit.instanceMatrix.needsUpdate = true; }
  const M4 = new THREE.Matrix4(), G4 = new THREE.Matrix4(), OFF = new THREE.Vector3(), UNIT = new THREE.Vector3(1, 1, 1), carry = (r) => { OFF.copy(r.sh.handR).sub(HOLD_AT).applyQuaternion(r.R).add(r.W); big.matrix.multiplyMatrices(e.mesh.matrix, G4.compose(OFF, r.R, UNIT)); big.matrixWorld.copy(big.matrix); }, set = (v) => { if (!e) return; e.mesh.visible = v; e.mesh.castShadow = false; kit.visible = v; big.visible = v && armed; };
  return {
    // side: 0 at the left door post, 1 at the right one. arm: whether the machine gun is in her hands or in the player's.
    side(k) { cross = k; }, arm(v) { armed = v; if (!e) return; e.rig.gun = !v; big.visible = v && e.mesh.visible; left = 0; cool = 1; load = -1; rounds = v ? BELT : MAG; },
    show() { if (!e) build(); armed = true; e.rig.gun = false; set(true); yaw = pitch = 0; cool = 1.6; left = 0; foe = null; foeT = duck = jolt = 0; load = -1; rounds = BELT; up = LOWER; }, hide() { set(false); }, seat, get enemy() { return e; }, get life() { return { yaw, up, load, duck, shots, loads, foe: !!foe }; },
    update(dt, van, marks, flash) {
      if (!e) return; place(); seat.x = SIDE * (1 - 2 * cross); face = FACE * (1 - 2 * cross); const over = Math.sin(Math.PI * cross); seat.z -= over * .15; const lo = TURN[0] + (-TURN[1] - TURN[0]) * cross, hi = TURN[1] + (-TURN[0] - TURN[1]) * cross, r = e.rig, k = (v) => 1 - Math.exp(-v * dt); P.copy(seat).applyMatrix4(van.mat); E.setFromQuaternion(van.quat); const base = E.y + Math.PI + face; t += dt; kick *= Math.exp(-11 * dt);
      if (van.jolt > jolt + .4) { duck = BRACE; left = 0; cool = Math.max(cool, .5); r.chest.v.x += 4; r.chest.v.z += van.wr * 5; r.head.v.x += 5; } jolt = van.jolt; duck = Math.max(0, duck - dt); const low = Math.max(over, Math.min(1, duck / (BRACE * .5)));
      r.chest.v.z += van.wr * 9 * dt; r.chest.v.x += van.wh * 1.6 * dt;                                       // the body gives with the van
      M.set(Math.sin(t * 1.7) * SWAY - van.wr * .03, Math.sin(t * 2.6) * .004 + van.wh * .006 - low * .05, -kick * KICK).applyQuaternion(van.quat); P.add(M); r.place(P, base);
      // ---- whom to watch: the nearest, a man taking aim first, and not a new one every moment
      foeT -= dt; if (foe && !foe.alive) foe = null; if (!foe || foeT < 0) { let bd = 60, was = foe; foe = null; for (const m of marks) { if (!m.alive) continue; const d = m.aim.distanceTo(P) - (m.held ? 6 : 0) - (m === was ? 2 : 0); if (d < bd) { bd = d; foe = m; } } if (foe !== was) stay = .35; foeT = HOLD; }
      const far = foe ? foe.aim.distanceTo(P) : 99; let want = 0, tilt = 0; if (foe) { D.subVectors(foe.aim, P); want = Math.atan2(-D.x, -D.z) - base; want = Math.atan2(Math.sin(want), Math.cos(want)); tilt = Math.atan2(D.y - 1.1, Math.hypot(D.x, D.z)); }
      const busy = load >= 0 || low > .05, scan = foe ? 0 : Math.sin(t * .7) * SCAN * (.5 + .5 * Math.sin(t * .23)); stay = Math.max(0, stay - dt);
      r.gaze = base + (foe ? want : scan - face * .6);                                                         // the eyes go first, then the rifle
      yaw += (Math.max(lo, Math.min(hi, stay > 0 ? yaw : want + (foe ? 0 : scan * .3))) - yaw) * k(busy ? 3 : 7); pitch += (Math.max(-.4, Math.min(.3, tilt)) - pitch) * k(8);
      const aim = busy ? .3 : left || (foe && cool < .45 && far < REACH) ? 1 : LOWER; up += (aim - up) * k(aim > up ? 9 : 5);
      r.aimYaw = base + yaw; r.aimPitch = pitch + kick * .05 + Math.sin(t * 2.1) * .006; r.aim = up; r.crouch = .8 + .2 * Math.max(low, load >= 0 ? .7 : 0); r.tuck = Math.max(low * .55, load >= 0 ? .22 * Math.sin(Math.PI * load) : 0); r.lean = .12 + Math.sin(t * 1.3) * .03 - van.roll * .9 - low * .1; r.vel.set(0, 0, 0);
      if (load >= 0) { load += dt / RELOAD; if (load >= 1) { load = -1; rounds = armed ? BELT : MAG; cool = Math.min(cool, .5); } } r.reload = load; e.root.position.copy(P); e.position.copy(P); r.update(dt, flat);
      e.mesh.matrix.makeScale(SIZE, SIZE, SIZE).setPosition(P.x * (1 - SIZE), P.y * (1 - SIZE), P.z * (1 - SIZE)); e.mesh.matrixWorld.copy(e.mesh.matrix); ground(van); if (armed) carry(r);        // the shared body is that of a tall man
      if (busy) return; cool -= dt; if (!left && cool < 0) { if (rounds <= 0) { load = 0; loads++; ctx.events.emit('enemy:reload', { enemy: e, duration: RELOAD }); return; } if (foe && far < REACH && stay <= 0) { const q = armed ? BURST.gun : BURST.rifle; left = q[0] + Math.floor(Math.random() * q[1]); next = .12; } }
      if (left && up > .85 && (next -= dt) <= 0) { const q = armed ? BURST.gun : BURST.rifle; next = q[2]; rounds--; shots++; if (!--left) cool = q[3] + Math.random() * 1.3; if (!foe) return; r.recoil(2.1); kick = 1; if (armed) M.copy(MUZZLE).applyMatrix4(big.matrixWorld); else r.point('muzzle', M).sub(P).multiplyScalar(SIZE).add(P); flash?.(M, 1.3); D.copy(foe.aim); D.x += (Math.random() - .5) * 2.4; D.y += (Math.random() - .3) * 1.2; ctx.fx.enemyMuzzle?.({ muzzle: SHOT.copy(M), end: AIM.copy(D) }); ctx.audio.play(armed ? 'gun.lmg.shot' : 'gun.rifle.shot', { position: SHOT, volume: armed ? .5 : .42 }); if (Math.random() < .3) { const h = ctx.vehicles?.raycast(M, P.subVectors(D, M).normalize(), 60); if (h) ctx.chase.cars.damage(h.vehicle, h.vehicle.zones[0], 3, { ...h, direction: P.clone(), by: 'mate' }); } foe.wind = Math.max(foe.wind, .2); }
    },
  };
}
