import * as THREE from 'three';
import { createGunMaterials } from './models/materials.js';
import { createPlace } from './place.js';
import { buildVolume } from './models/volume.js';
import { buildDecals } from './models/decals.js';
import { reflexGlass, scopeGlass, objectiveGlass } from './models/glass.js';
import { loadHand, Hand, clothMaterial, CHAIN } from './models/hand.js';
import { buildWatch, buildGrenade, buildC4, buildDetonator } from './models/props.js';
import kestrel from './models/kestrel.js';
import { RIGS, HELD, phoneFrame } from './viewmodel-rigs.js';
import { FEED } from './models/bittern.js';
import GRIPS from './viewmodel-grips.js';
import { Spring, sampleTrack, wrist, solveGrip, smooth, smoother, clamp01, damp } from './viewmodel-anim.js';

const { Vector3, Quaternion, Matrix4, Euler, MathUtils } = THREE;
import { coarsen, shadowLod } from './lod.js';

const MODELS = { kestrel };
const MOD = import.meta.glob('./models/{marten,swift,heron,pelican,bittern,tern,bollard,longline}.js', { eager: true, import: 'default' }); for (const k in MOD) MODELS[k.match(/(\w+)\.js$/)[1]] = MOD[k];

// Owns everything visual about the first-person weapon. Lives in ctx.viewScene; ctx.viewCamera sits at the origin looking down -Z.
export async function createViewmodel(ctx) {
  const root = new THREE.Group(), rig = new THREE.Group(); root.name = 'viewmodel'; ctx.viewScene.add(root); root.add(rig);
  const base = (import.meta.env?.BASE_URL || './') + 'assets/models/'; const mats = createGunMaterials(), place = createPlace(ctx, mats.shared), hands = await loadHand(`${base}hand.glb`, `${base}sleeve.bin`, ctx.settings.quality === 'low' && !ctx.pipeline.rich.textures ? 512 : 1024), guns = {}, inv = new Matrix4(), low = ctx.settings.quality === 'low'; if (low) { hands.geo = coarsen(hands.geo, .003); hands.sleeveGeo = coarsen(hands.sleeveGeo, .003); }
  const empty = buildVolume([new THREE.BoxGeometry(.004, .004, .004).translate(0, 50, 0)]);
  const skin = clothMaterial(hands.tex, hands.cloth, empty, [38, 38]), cloth = clothMaterial(hands.sleeve, hands.cloth, empty, [26, 38]), sleeve = hands.sleeveGeo;
  const arm = (left) => { const h = new Hand(hands, skin, left); h.chain = CHAIN; const s = new THREE.Mesh(sleeve, cloth); s.castShadow = s.receiveShadow = true; s.frustumCulled = false; const a = { h, s, m: new Matrix4(), pose: new Float32Array(21) }; h.group.matrixAutoUpdate = s.matrixAutoUpdate = false; root.add(h.group, s); return a; };
  const R = arm(false), L = arm(true); const watch = new THREE.Mesh(buildWatch(), mats.make(empty, { dust: .4 })); watch.castShadow = watch.receiveShadow = true; watch.position.y = .026; L.s.add(watch); if (low) { for (const a of [R, L]) { shadowLod(a.h.mesh, .007); shadowLod(a.s, .008); } shadowLod(watch); }
  // Things held in the left hand. seat: the object in the hand's frame; grip: the hand in the object's frame.
  const RED = new THREE.Color(14, .5, .3), GREEN = new THREE.Color(.25, 5.5, .8), lamp = (r) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 16), new THREE.MeshBasicMaterial({ color: RED.clone() })); m.visible = false; return m; }, item = (geos, seat) => { const o = new THREE.Group(); for (const g of geos) { const m = new THREE.Mesh(g, mats.make(empty)); m.castShadow = m.receiveShadow = true; o.add(m); } o.visible = false; o.matrixAutoUpdate = false; root.add(o); return { o, seat }; }, held = {}, HG = {};
  for (const n in HELD) { const q = HELD[n], B = GRIPS[n]?.mag, M = B ? new Matrix4().fromArray(B.m) : wrist(q.p, q.f, q.d, true), geos = n === 'c4' ? [buildC4()] : Object.values(buildDetonator()); HG[n] = { m: M, pose: B ? Float32Array.from(B.pose) : solveGrip(L.h, M, buildVolume(geos).dist, q.solve) }; const p = held[n] = item(geos, M.clone().invert()), l = p.lamp = lamp(n === 'c4' ? .0042 : .0023); if (n === 'c4') l.position.set(.018, .012, .0326); else { l.position.set(-.0104, .0533, .007); l.rotation.x = -Math.PI / 2; } p.o.add(l); }
  held.nade = item([buildGrenade()], new Matrix4().makeRotationFromEuler(new THREE.Euler(-Math.PI, 0, -.5)).setPosition(.040, -.082, -.004));

  function build(id) {
    const d = MODELS[id](), K = RIGS[id], geos = {}, group = new THREE.Group(), parts = {}; for (const k in d.parts) geos[k] = d.parts[k].build();
    const vol = buildVolume(Object.values(geos)), o = { camo: d.camo, seed: d.seed || 0, wear: d.wear }, main = mats.make(vol, o), loose = mats.make(vol, o), dec = buildDecals(d.decals), tri = Object.values(d.parts).reduce((a, b) => a + b.tris, 0);
    for (const k in geos) { const p = parts[k] = new THREE.Group(), m = new THREE.Mesh(low ? coarsen(geos[k], .001) : geos[k], k === 'mag' ? loose : main); m.castShadow = m.receiveShadow = true; if (low) shadowLod(m); const pv = d.pivots?.[k]; if (pv) { p.position.set(...pv).multiplyScalar(.001); m.position.copy(p.position).negate(); } p.userData.home = p.position.clone(); p.add(m); if (dec[k]) { dec[k].position.copy(m.position); p.add(dec[k]); } group.add(p); }
    const spare = parts.mag.clone(); spare.visible = false; group.add(spare); const glass = d.glass.map((s) => { const q = (s.kind === 'scope' ? scopeGlass : reflexGlass)(s, s.style); (s.part ? parts[s.part] : group).add(q.group); if (s.kind === 'scope') group.add(objectiveGlass({ r: s.rf, y: s.y, uFront: s.uFront })); return q; });
    // grips are baked by build/grips.mjs; unbaked ones are solved here
    const G = {}; for (const n in K.grips) { const q = K.grips[n], left = n !== 'right', H = left ? L.h : R.h, B = GRIPS[id]?.[n], M = B ? new Matrix4().fromArray(B.m) : wrist(q.p, q.f, q.d, left); G[n] = { m: M, pose: B ? Float32Array.from(B.pose) : q.pose ? Float32Array.from(q.pose) : solveGrip(H, M, vol.dist, q.solve) }; } Object.assign(G, HG);
    group.visible = false; rig.add(group); const s = d.sight, ads = new Vector3(-(s.x || 0) * .001, -s.y * .001, s.u * .001 - s.eye * .001); return { id, d, K, group, parts, spare, glass, G, vol, main, loose, ads, tri, lastRound: 1 };
  }
  for (const id in MODELS) if (RIGS[id]) guns[id] = build(id);

  let gun = guns.kestrel, pending = null, def = null, time = 0, equipT = 1, equipDur = .42, holster = 0, act = null, heat = 0, boltT = 9, shots = 0, soot = 0, blink = 0, dirty = 1, lastAmmo = 1, phase = 0, wasGround = true, swayX = 0, swayY = 0, trig = 0, empty_ = false;
  const sway = new Spring(6, 2.1, .52), kick = new Spring(6, 5.2, .42), jolt = new Spring(6, 2.6, .40), w = { sprint: 0, tac: 0, slide: 0, crouch: 0, air: 0, mantle: 0 };
  const P = new Vector3(), E = new Euler(0, 0, 0, 'YXZ'), Q = new Quaternion(), GM = new Matrix4(), GI = new Matrix4(), t3 = new Float32Array(6), v = new Vector3(), v2 = new Vector3(), v3 = new Vector3(), q1 = new Quaternion(), q2 = new Quaternion(), s1 = new Vector3(), m1 = new Matrix4(), m2 = new Matrix4(), m3 = new Matrix4(), IDM = new Matrix4(), pA = new Float32Array(21), grab = new Matrix4(), X = new Vector3(), Y = new Vector3(), Z = new Vector3(), one = [0];
  const show = (g) => { for (const k in guns) guns[k].group.visible = guns[k] === g; gun = g; for (const m of [skin, cloth]) { m.userData.u.tSdf.value = g.vol.tex; m.userData.u.uSdfMin.value = g.vol.min; m.userData.u.uSdfInv.value = g.vol.inv; } act = null; boltT = 9; dirty = 1; };
  const add = (k, a) => { P.x += a[0] * k; P.y += a[1] * k; P.z += a[2] * k; E.x += a[3] * k; E.y += a[4] * k; E.z += a[5] * k; };
  const phone = [0, 0, 0, 0, 0, 0, 0, 0];
  const mixM = (out, a, b, k) => { a.decompose(v, q1, s1); b.decompose(v2, q2, s1); return out.compose(v.lerp(v2, k), q1.slerp(q2, k), s1.set(1, 1, 1)); };

  const vm = {
    root, guns, hands: { left: L.h, right: R.h }, eject: { position: new Vector3(), velocity: new Vector3(), length: .045, radius: .0048 }, throwAt: .56,
    get weapon() { return gun.id; }, get action() { return act?.name || null; }, get busy() { return !!act; }, get boltTime() { return boltT; },
    setWeapon(d) { def = d; const g = guns[d.id] || guns.kestrel; if (!root.userData.ready) { root.userData.ready = true; show(g); equipT = 1; return; } if (g === gun && !pending) { equipT = 0; return; } pending = g; holster = Math.max(holster, .001); act = null; },
    fire() { const K = gun.K, a = lastAds, r = K.recoil, s = shots++ % 2 ? 1 : -1, j = .75 + Math.random() * .5; kick.hit(s * r.x * j * (1 - .6 * a), r.y * (1 - .75 * a), r.z * (1 - .25 * a), r.pitch * (1 - .72 * a) * j, s * r.yaw * j * (1 - .7 * a), s * r.roll * j * (1 - .4 * a)); boltT = 0; if (K.single) { soot = 1; blink = 1; } heat = Math.min(1, heat + .035); trig = 1; if (act?.name === 'inspect') act = null; if (!K.single) vm.ejectWorld(vm.eject); },
    reload(duration, e) { play(e ? 'reloadEmpty' : 'reload', duration); empty_ = e; },
    inspect() { if (!act) play('inspect'); }, melee() { play('melee'); }, mantle(d) { play('mantle', d); }, throwGrenade() { play('grenade'); },
    // Charge and detonator. play holds at the action's `hold` until release() (throw) or lower() (put away).
    hold: { led: false, pressing: false, play(n, d) { play(n, d); act.held = true; vm.hold.pressing = false; }, release() { if (act?.held) { act.held = false; act.t = act.ev = Math.max(act.t, act.A.hold); } }, lower() { vm.hold.release(); }, press() { vm.hold.pressing = true; push = 1; jolt.hit(0, -.06, .03, -.4, .1, .1); }, stop() { if (act?.A.hold) { act = null; if (!pending) equipT = Math.min(equipT, .3); } vm.hold.pressing = false; } }, cancel() { act = null; },
    // Screen-accurate world position: same NDC as seen through the view camera, same depth.
    toWorld(o) { const c = ctx.camera, k = Math.tan(MathUtils.degToRad(c.fov) / 2) / c.zoom / (Math.tan(MathUtils.degToRad(ctx.viewCamera.fov) / 2) / ctx.viewCamera.zoom); o.x *= k; o.y *= k; return o.applyMatrix4(c.matrixWorld); },
    muzzleWorld(o = new Vector3()) { return vm.toWorld(vm.muzzleView(o)); },
    muzzleView(o = new Vector3()) { return o.set(...gun.d.muzzle).multiplyScalar(.001).applyMatrix4(GM); },
    ejectWorld(e) { const d = gun.d; vm.toWorld(e.position.set(...d.eject).multiplyScalar(.001).applyMatrix4(GM)); e.velocity.set(...d.ejectDir).normalize().multiplyScalar(2.6 + Math.random() * .9); turn(turn(e.velocity, GM), ctx.camera.matrixWorld); e.length = d.caseMm * .001; e.radius = d.caseR * .001; return e; },
    update, dispose() { mats.dispose(); root.removeFromParent(); },
  };
  let lastAds = 0, push = 0;
  function play(name, dur) { const A = gun.K.actions[name]; if (!A) return; act = { name, t: 0, dur: dur || A.dur, A, ev: 0, stage: 0 }; gun.spare.visible = false; }
  function turn(o, m) { const l = o.length(); return o.transformDirection(m).multiplyScalar(l); }

  function update(dt, s = {}) { place(dt);
    if (!(dt > 0)) return; time += dt; const K = gun.K, ads = s.ads || 0, speed = s.speed || 0, grounded = s.grounded !== false; lastAds = ads;
    const ammo = s.ammo ?? 1; if (act?.name.startsWith('reload') !== true) empty_ = ammo === 0;
    // weapon swap
    if (pending) { holster += dt / .16; if (holster >= 1) { show(pending); pending = null; holster = 0; equipT = 0; } } else if (equipT < 1) equipT = Math.min(1, equipT + dt / equipDur);
    if (act) { act.t += dt / act.dur; for (const e of act.A.events || []) if (act.t >= e.t && act.ev < e.t) { if (e.jolt) jolt.hit(...e.jolt); if (e.shake) kick.hit(...e.shake); } act.ev = act.t; if (act.t >= 1) { act = null; gun.spare.visible = false; dirty = 1; } }
    if (s.cooking && !act) play('grenade'); if (act?.name === 'grenade' && s.cooking && act.t > .40) act.t = act.ev = .40;
    if (act?.held && act.t > act.A.hold) act.t = act.ev = act.A.hold; push = damp(push, vm.hold.pressing && act ? 1 : 0, 30, dt); if (!act) vm.hold.pressing = false;
    const A = act?.A, at = act ? act.t : 0, calm = 1 - ads;
    w.sprint = damp(w.sprint, s.sprinting && !act && ads < .1 && !(s.firing) ? 1 : 0, s.sprinting ? 9 : 13, dt); w.tac = damp(w.tac, s.tacSprint && s.sprinting && !act ? 1 : 0, 8, dt); w.slide = damp(w.slide, s.sliding ? 1 : 0, 10, dt); w.crouch = damp(w.crouch, s.crouching ? 1 : 0, 9, dt); w.air = damp(w.air, grounded ? 0 : 1, 7, dt); w.mantle = damp(w.mantle, s.mantling ? 1 : 0, 12, dt);
    if (!wasGround && grounded) { const k = MathUtils.clamp((s.landSpeed ?? 5) / 6, .3, 1.8) * (1 - .55 * ads); jolt.hit(0, -.34 * k, .05 * k, -1.5 * k, .1, .5 * k); } if (wasGround && !grounded) jolt.hit(0, -.12 * (1 - .6 * ads), 0, .5 * (1 - .6 * ads), 0, -.4 * (1 - .6 * ads)); wasGround = grounded;
    // mouse inertia: weapon trails the view, then overshoots
    const rx = MathUtils.clamp((s.dx || 0) / Math.max(dt, .004) * .00006, -.11, .11), ry = MathUtils.clamp((s.dy || 0) / Math.max(dt, .004) * .00006, -.09, .09); swayX = damp(swayX, rx, 18, dt); swayY = damp(swayY, ry, 18, dt); const sk = K.weight * (1 - .80 * ads);
    sway.t[0] = -swayX * .22 * sk; sway.t[1] = swayY * .16 * sk; sway.t[2] = 0; sway.t[3] = swayY * .75 * sk; sway.t[4] = swayX * .95 * sk; sway.t[5] = swayX * 1.1 * sk + (s.strafe || 0) * -.03 * calm;
    for (let n = Math.ceil(dt * 240), h = dt / n; n > 0; n--) { sway.step(h); kick.step(h); jolt.step(h); }

    // base pose
    const e = smooth(ads); P.set(...K.hip.p).lerp(gun.ads, e); E.set(K.hip.r[0] * (1 - e), K.hip.r[1] * (1 - e), K.hip.r[2] * (1 - e)); const arc = Math.sin(Math.PI * e); P.y -= arc * .010; P.z += arc * .012; E.z -= arc * .10; E.x += arc * .03; if (ctx.input?.useTouch) { const T = phoneFrame(gun.id, ctx.viewCamera.aspect, phone), h = 1 - e, in_ = act && /^(reload|inspect)/.test(act.name) ? 1 - smooth(clamp01(Math.min(at / .14, (1 - at) / .16))) : 1; P.x += T[0] * h * in_; P.y += T[1] * h * (.4 + .6 * in_); P.z += T[2] * h + T[5] * e; E.y += T[3] * h * in_; E.x += T[4] * h * in_; }   // a reload is staged in mid-screen already
    const live = 1 - (act ? .7 : 0); add(smoother(w.sprint) * (1 - w.tac), K.sprint); add(smoother(w.tac), K.tac); add(smoother(w.slide) * calm, K.slide); add(w.crouch * calm, [-.004, .006, .008, .01, .02, -.05]); add(w.air * calm, [.004, .010, .004, .05, 0, -.03]); add(smoother(w.mantle), K.mantle);
    // locomotion bob: figure of eight with a heel-strike accent
    const mv = clamp01(speed / 4.6) * (grounded ? 1 : .15), run = w.sprint; phase += dt * (speed > .1 ? MathUtils.lerp(5.2, 8.6, clamp01((speed - 2) / 5)) : 0); const bs = mv * (1 - .88 * ads) * live * (1 + run * 1.9), c = Math.cos(phase), sn = Math.sin(phase), s2 = Math.sin(phase * 2), st = Math.max(0, -Math.cos(phase * 2 + .5)) ** 3;
    P.x += c * .0062 * bs; P.y += (-Math.abs(sn) * .0068 + .0034 - st * .0016) * bs; P.z += s2 * .0022 * bs; E.x += (s2 * .0085 + st * .006) * bs; E.y += c * .0105 * bs; E.z += (c * .016 + sn * .004) * bs;
    const br = (1 - .82 * ads) * (1 - mv * .6); P.y += Math.sin(time * 1.65) * .0013 * br; P.x += Math.sin(time * .83 + 1) * .0010 * br; E.x += Math.sin(time * 1.65 + .7) * .0042 * br; E.y += Math.sin(time * .71) * .0038 * br; E.z += Math.sin(time * .93 + 2) * .005 * br;
    if (pending) add(smooth(holster), K.stow); else if (equipT < 1) { const k = 1 - smoother(equipT); add(k, K.stow); E.z += Math.sin(equipT * Math.PI) * .10; }
    if (A?.gun) add(1, sampleTrack(A.gun, at, t3)); add(1, sway.x); add(1, kick.x); add(1, jolt.x);
    rig.position.copy(P); rig.quaternion.setFromEuler(E); rig.updateMatrix(); GM.copy(rig.matrix); GI.copy(GM).invert();

    // moving parts
    boltT += dt; heat = Math.max(0, heat - dt * .10); gun.main.userData.u.uHeat.value = heat > .45 ? (heat - .45) * 1.4 : 0; trig = damp(trig, 0, 16, dt); const cyc = K.cycle, bk = boltT < cyc ? (boltT < cyc * .22 ? smooth(boltT / (cyc * .22)) : boltT < cyc * .52 ? 1 : 1 - smooth((boltT - cyc * .52) / (cyc * .48))) : 0; let rack = A?.bolt ? sampleTrack(A.bolt, at, one)[0] : 0; const lock = K.locks && empty_ && (!A?.bolt || at < (A.lockUntil ?? 1)) ? 1 : 0, back = Math.max(bk, rack, lock && boltT > cyc * .38 ? 1 : 0), tr = gun.d.travel, pt = gun.parts;
    if (pt.bolt) pt.bolt.position.z = pt.bolt.userData.home.z + back * tr.bolt * .001; if (pt.slide) pt.slide.position.z = pt.slide.userData.home.z + back * tr.slide * .001; if (pt.charge) pt.charge.position.z = pt.charge.userData.home.z + (tr.chargeRecip ? back : rack) * tr.charge * .001; if (pt.belt) { const u = clamp01(boltT / cyc), q = u * u * (3 - 2 * u) % 1; pt.belt.position.set(FEED[0] * q, FEED[1] * q, 0); heat = s.barrel || 0; } if (pt.trigger) pt.trigger.rotation.x = -(trig > .05 ? .22 * Math.min(1, trig * 1.5) : 0); if (pt.hammer) pt.hammer.rotation.x = back * -.7;

    // right hand rides the weapon; the left follows its own keys
    R.m.multiplyMatrices(GM, gun.G.right.m); R.pose.set(gun.G.right.pose); R.pose[7] += trig * .10; R.pose[5] += trig * .03;
    const F0 = gun.G.fore; if (A?.left) leftKeys(A.left, at); else { m1.copy(F0.m); L.m.multiplyMatrices(GM, m1); L.pose.set(F0.pose); if (w.tac > .01) { m2.compose(v3.set(-.20 + c * .02, -.27 + Math.abs(sn) * .03, -.34 - sn * .10), q1.setFromEuler(E.set(-.5 - sn * .3, .35, .5, 'YXZ')), s1.set(1, 1, 1)); mixM(m3, L.m, m2, smoother(w.tac)); L.m.copy(m3); } }
    if (A?.mag) magazine(A, at); else if (dirty) { pt.mag.matrixAutoUpdate = true; pt.mag.position.copy(pt.mag.userData.home); pt.mag.quaternion.identity(); pt.mag.visible = true; gun.loose.userData.u.uAO.value = 1; dirty = 0; } if (K.single && !A?.mag) pt.mag.visible = ammo > 0;
    let have = null; if (A?.prop) for (const [k, n] of A.prop) if (at >= k) have = n; for (const n in held) { const p = held[n]; p.o.visible = n === have; if (n !== have) continue; p.o.matrix.multiplyMatrices(L.m, p.seat); p.o.matrixWorldNeedsUpdate = true; if (p.lamp) p.lamp.visible = n !== 'c4' || (time * 3.2) % 1 < .35; if (n === 'det') { p.lamp.material.color.copy(vm.hold.pressing ? RED : GREEN); p.o.children[1].position.y = -.004 * push; L.pose[1] += .27 * (1 - push); L.pose[0] -= .08 * (1 - push); L.pose[3] += .08 * push; } }
    // behind a sidearm the wrists drop out of the sight picture, pivoting about the grip
    if (K.adsDrop && e > 0 && !act) { m1.makeTranslation(0, -.075, .035).multiply(m2.makeRotationX(K.adsDrop * e)).multiply(m2.makeTranslation(0, .075, -.035)); m2.multiplyMatrices(GM, m1).multiply(GI); R.m.premultiply(m2); L.m.premultiply(m2); }
    for (const a of [R, L]) limb(a, a === L);
    for (const m of [skin, cloth]) m.userData.u.uToGun.value.copy(GI); for (const q of gun.glass) q.setAds(e);
    // one shot blackens the mouth for good; the aiming mark goes dark while the tube is still jumping
    if (K.single) { soot = damp(soot, soot > .01 ? .62 : 0, .8, dt); blink = Math.max(0, blink - dt / .34); gun.main.userData.u.uSoot.value = soot; for (const q of gun.glass) q.uniforms.uBright.value = 7 * smooth(clamp01(1.25 - blink * 1.7)); }
  }
  function limb(a, left) {
    a.h.group.matrix.copy(a.m); a.h.group.matrixWorldNeedsUpdate = true; a.m.extractBasis(X, Y, Z); v.setFromMatrixPosition(a.m); const el = gun.K.elbow[left ? 1 : 0]; v2.set(el[0] + (v.x) * .35, el[1] + (v.y + .16) * .55, el[2] + (v.z + .4) * .35).sub(v).normalize();
    // forearm leaves the wrist between the hand axis and the elbow line so the joint never folds
    { const an = Math.acos(MathUtils.clamp(Y.dot(v2), -1, 1)); Y.lerp(v2, an > .01 ? Math.min(.86, .72 / an) : 0).normalize(); } v3.copy(Y).applyQuaternion(q1.setFromRotationMatrix(a.m).invert()); a.h.bend(v3.x, v3.y, v3.z, .72); a.h.apply(a.pose); X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y); a.s.matrix.makeBasis(X, Y, Z).setPosition(v.x + Y.x * .009, v.y + Y.y * .009, v.z + Y.z * .009); a.s.matrixWorldNeedsUpdate = true;
  }
  const frame = (k, out) => { if (k.cam) { out.compose(v.set(k.cam[0] + phone[6], k.cam[1], k.cam[2] + phone[7]), q1.setFromEuler(E.set(...k.rot, 'YXZ')), s1.set(1, 1, 1)); if (k.o) out.multiply(gun.G[k.o].m); return; } const g = gun.G[k.g]; m1.copy(g.m); if (k.p) { m1.elements[12] += k.p[0] * .001; m1.elements[13] += k.p[1] * .001; m1.elements[14] += k.p[2] * .001; } if (k.r) { m3.makeRotationFromEuler(E.set(...k.r, 'YXZ')); m1.multiply(m3); } out.multiplyMatrices(GM, m1); };
  function leftKeys(keys, t) {
    let k = 0; while (k < keys.length - 2 && t > keys[k + 1].t) k++; const a = keys[k], b = keys[k + 1], u = clamp01((t - a.t) / (b.t - a.t)), h = b.ease === 'in' ? u * u : b.ease === 'out' ? 1 - (1 - u) ** 2.4 : b.ease === 'lin' ? u : smooth(u); frame(a, m2); grab.copy(m2); frame(b, m2); mixM(L.m, grab, m2, h);
    if (b.arc) { const q = Math.sin(Math.PI * h); L.m.elements[12] += b.arc[0] * q; L.m.elements[13] += b.arc[1] * q; L.m.elements[14] += b.arc[2] * q; }
    const pa = gun.G[a.pose || a.g].pose, pb = gun.G[b.pose || b.g].pose, f = smooth(b.late ? clamp01((h - .55) / .45) : h); for (let i = 0; i < 21; i++) L.pose[i] = pa[i] + (pb[i] - pa[i]) * f;
  }
  // The magazine is parented to the grasp: seated, in hand (old then new), or falling free.
  function magazine(A, t) {
    const M = A.mag, m = gun.parts.mag, G = gun.G.mag.m; m.matrixAutoUpdate = true; let state = 'well'; for (const [a, st] of M) if (t >= a) state = st; gun.loose.userData.u.uAO.value = state === 'well' ? 1 : .55; gun.spare.visible = false;
    if (state === 'well') { m.visible = true; m.position.copy(m.userData.home); m.quaternion.identity(); } else if (state === 'hand') { m.visible = true; m1.multiplyMatrices(GI, L.m).multiply(m2.copy(G).invert()); m1.decompose(m.position, m.quaternion, s1); } else if (state === 'none') m.visible = false; else if (state === 'drop' || state === 'dropnew') { const T0 = M.find((x) => x[1] === 'drop')[0], q = (t - T0) * act.dur, o = state === 'dropnew' ? gun.spare : m; o.visible = q < .8; m1.makeRotationX(q * 1.1); o.quaternion.setFromRotationMatrix(m1); v.set(-.05 * q, -.5 * q - 4.9 * q * q, .02 * q); o.position.copy(v); if (state === 'dropnew') { m.visible = true; m1.multiplyMatrices(GI, L.m).multiply(m2.copy(G).invert()); m1.decompose(m.position, m.quaternion, s1); } }
    dirty = 1;
  }
  ctx.events?.on?.('grenade:throw', () => { if (act?.name !== 'grenade') play('grenade'); if (act && act.t < .50) act.t = act.ev = .50; });
  vm.setWeapon({ id: 'kestrel' }); update(1 / 60, {}); root.userData.ready = false; return vm;
}
