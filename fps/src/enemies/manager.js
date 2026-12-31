import * as THREE from 'three';
import { G } from '../core/physics.js';
import { loadSoldiers } from './soldier.js';
import { Rig, SEATS, prepare, clamp, ss } from './rig.js';
import { Ragdoll, boneOwners, bulk } from './ragdoll.js';
import { Brain, Squad, KINDS } from './brain.js';
import { buildCover } from './cover.js';
import { buildArmour } from './armour.js';
import { createAim } from './aim.js';
// jacket and trouser dyes: men of one kind share maps, not wardrobes
const DYE = [[1, 1, 1], [1.16, 1.04, .9], [.88, .93, 1.07], [1.26, 1.25, 1.22], [.96, 1, .9], [.8, .78, .78]], DYE2 = [[1, 1, 1], [1.32, 1.22, 1.06], [.82, .84, .9], [1.08, 1.1, 1]];
const DIFF = { recruit: { id: 'recruit', aim: .7, react: 1.4 }, regular: { id: 'regular', aim: 1, react: 1 }, hardened: { id: 'hardened', aim: 1.25, react: .8 }, blacktide: { id: 'blacktide', aim: 1.5, react: .6 } };
// [part, bone, end bone, radius, extension past the end bone]
const CAPS = [['head', 'Head', null, .118, 0], ['torso', 'Spine1', 'Neck', .185, -.06], ['torso', 'Hips', 'Spine1', .17, 0], ['arms', 'LeftArm', 'LeftForeArm', .068, 0], ['arms', 'LeftForeArm', 'LeftHand', .055, .1], ['arms', 'RightArm', 'RightForeArm', .068, 0], ['arms', 'RightForeArm', 'RightHand', .055, .1], ['legs', 'LeftUpLeg', 'LeftLeg', .098, 0], ['legs', 'LeftLeg', 'LeftFoot', .075, .05], ['legs', 'RightUpLeg', 'RightLeg', .098, 0], ['legs', 'RightLeg', 'RightFoot', .075, .05]];
// Detail level counted back from the shadow hull (4: 9.2k triangles, 3: 4.4k, 2: 2.6k), and how far it reaches. Only the few nearest get the first one.
const LOD = { low: [[4, 5], [3, 6.5], [2, 1e9]], medium: [[5, 8], [4, 15], [3, 30], [2, 1e9]], high: [[6, 7], [5, 14], [4, 26], [3, 45], [2, 1e9]], ultra: [[6, 13], [5, 28], [4, 48], [3, 1e9]] }, SHADOW = { low: 1, medium: 1, high: 2, ultra: 3 };
export async function createEnemies(ctx) {
  const { scene, events, player, physics, nav } = ctx, { RAPIER } = physics, models = await loadSoldiers(ctx), kinds = Object.keys(models), list = [], pool = {}, blasts = []; let ids = 0, cover = null, squad = null;
  for (const k of kinds) { const md = models[k]; md.shared = prepare(md); md.shared.owners = boneOwners(md.shared); md.shared.bulk = bulk(md); pool[k] = []; md.shared.caps = CAPS.map(([part, a, b, r, x]) => ({ part, a: md.shared.ix[a], b: b ? md.shared.ix[b] : -1, r, x })); }
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), N = new THREE.Vector3(), P0 = new THREE.Vector3(), Q0 = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0), I4 = new THREE.Matrix4(), frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), sph = new THREE.Sphere(); let nadeGeo = null, nadeMat = null;
  const ground = (x, z, y) => { A.set(x, y + .55, z); const h = physics.raycast(A, down, 1.5, G.STATIC); return h && h.normal.y > .6 ? h.point.y : y; };

  function body(kind) {
    const b = pool[kind].pop(); if (b) { b.rig.reset(); return b; } const md = models[kind], rig = new Rig(md.shared), root = new THREE.Group(); root.name = `enemy_${kind}`;
    const g = md.geometry, m = new THREE.SkinnedMesh(g, md.material), n = md.lods.length, { uFade: uni, uDye, uDye2 } = md.material.userData.uni, use = (k) => { const l = md.lods[Math.max(0, n - k)]; g.setDrawRange(l.start, l.count); }; m.name = `enemy_${kind}`; m.bindMode = 'detached'; m.bind(rig.skeleton, I4); m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.35); m.castShadow = m.receiveShadow = true; m.userData.lod = 4;
    m.onBeforeRender = () => { use(m.userData.lod); uni.value = root.userData.fade; uDye.value.fromArray(DYE[(root.userData.dye | 0) % 6]); uDye2.value.fromArray(DYE2[(root.userData.dye | 0) % 4]); md.material.uniformsNeedUpdate = true; };
    m.onAfterRender = () => { uni.value = 1; uDye.value.set(1, 1, 1); uDye2.value.set(1, 1, 1); };   // other modules draw with copies of this material m.onBeforeShadow = (...a) => { THREE.Object3D.prototype.onBeforeShadow.apply(m, a); use(SHADOW[ctx.settings.quality] || 2); };
    return { rig, root, mesh: m };
  }
  // plates over the heavy: made once, one mesh per man alive, sharing his skeleton
  let plates = null; const racks = [];
  function dress(e) { plates ||= buildArmour(models.rifle.bones); const m = racks.pop() || new THREE.SkinnedMesh(plates.geometry, plates.material); m.name = 'armour'; m.bindMode = 'detached'; m.bind(e.rig.skeleton, I4); m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.boundingSphere = e.mesh.boundingSphere; m.castShadow = ctx.settings.quality !== 'low'; m.receiveShadow = true; m.visible = true; e.plates = m; scene.add(m); }
  const aims = createAim(ctx);
  function drop(e) { e.doll?.free(); e.doll = null; scene.remove(e.root); scene.remove(e.mesh); if (e.plates) { scene.remove(e.plates); racks.push(e.plates); e.plates = null; } if (e.brain?.cov) e.brain.cov.owner = null; pool[e.kind].push({ rig: e.rig, root: e.root, mesh: e.mesh }); }
  function newSquad() { cover ||= buildCover(ctx); squad = new Squad(ctx, cover); for (const c of cover) { c.owner = null; c.bad = 0; } }
  const base = new THREE.Matrix4(), inv = new THREE.Matrix4(), local = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
  // vehicle crews: see "Seated soldiers" in ARCHITECTURE.md
  function seated(e) {
    const r = e.rig;
    e.setSeat = (name, anchor = e.anchor, o = {}) => { if (!name) return e.dismount(e.position.clone(), e.yaw); r.seat = SEATS[name]; if (!r.seat) throw new Error(`unknown seat ${name}`); e.seat = name; e.frozen = e.posed = true; e.anchor = anchor; r.gun = r.seat.hands ? 0 : 1; if (o.position || o.yaw != null || !e.offset) { const p = o.position || [0, 0, 0]; (e.offset ||= new THREE.Matrix4()).makeRotationY(o.yaw || 0).setPosition(p.x ?? p[0], p.y ?? p[1], p.z ?? p[2]); } e.last = null; ride(e, 0); return e; };
    e.aimAt = (p) => { if (p) (e.target ||= new THREE.Vector3()).copy(p); e.aiming = !!p; return e; };
    e.steer = (x) => { r.steer += (clamp(x, -1, 1) - r.steer) * .2; };
    // one shot at `end` (default: where the rifle points). hit: true also wounds the player. Returns false while the rifle is not up.
    e.fire = (end, hit = false, dmg) => { if (!e.alive || r.seat?.hands || r.aim < .8 || r.reload >= 0) return false; const k = KINDS[e.type], origin = r.point('muzzle', new THREE.Vector3()), to = end ? end.clone() : origin.clone().addScaledVector(r.forward(C), 90); r.recoil(e.kind === 'rifle' ? 1 : 2.1); events.emit('enemy:fire', { enemy: e, origin, muzzle: origin, end: to, hit, weapon: k.weapon, direction: to.clone().sub(origin).normalize() }); if (hit) player.damage(dmg ?? k.dmg, origin); return true; };
    e.reload = () => { if (r.reload < 0) { r.reload = 0; events.emit('enemy:reload', { enemy: e, duration: KINDS[e.type].reload }); } };
    e.eject = (v) => { if (e.doll) return; e.damage(1e9, { part: 'torso', ragdoll: true, velocity: v }); if (!e.doll) fall(e, null, v); };
    e.remove = () => { const i = list.indexOf(e); if (i >= 0) { drop(e); list.splice(i, 1); } };
    e.dismount = (pos, yaw = e.yaw) => { r.seat = null; r.gun = 1; r.bq = r.bp = undefined; e.seat = null; e.anchor = null; e.aiming = false; e.position.copy(pos); r.vel.set(0, 0, 0); r.place(e.position, yaw); r.steer = 0; e.homeYaw = yaw; e.frozen = e.posed = false; if (!squad) { newSquad(); squad.diff = e.diff; } e.brain ||= new Brain(ctx, squad, e, e.diff); e.brain.last.copy(e.position); squad.report(player.position, false, 4); return e; };
    return e;
  }
  function fall(e, hit, v) { const r = e.rig; r.seat && (r.seat = null); r.gun = 1; if (v) r.vel.copy(v); e.doll = new Ragdoll(ctx, r, r.vel, hit); e.anchor = null; }
  function ride(e, dt) {
    const r = e.rig, a = e.anchor; if (a) { a.updateWorldMatrix(true, false); base.copy(a.matrixWorld).multiply(e.offset); r.setBase(base); } else if (!r.bq) r.setBase(base.copy(e.offset).setPosition(e.position));
    if (e.last && dt > 0) A.subVectors(r.bp, e.last).divideScalar(dt), A.lengthSq() < 1e4 && r.vel.lerp(A, Math.min(1, dt * 8)); (e.last ||= new THREE.Vector3()).copy(r.bp); e.position.copy(r.bp); e.position.y -= .72; A.set(0, 0, -1).applyQuaternion(r.bq); e.yaw = Math.atan2(-A.x, -A.z);
    const k = 1 - Math.exp(-7 * dt), aim = e.alive && e.aiming && !r.seat.hands; r.aim += ((aim ? 1 : 0) - r.aim) * k; if (!e.alive) r.slump += (1 - r.slump) * (1 - Math.exp(-6 * dt)); if (r.reload >= 0 && (r.reload += dt / KINDS[e.type].reload) >= 1) r.reload = -1;
    let y = r.steer * .25, p = 0; if (e.target && e.aiming) { inv.compose(r.bp, r.bq, N.set(1, 1, 1)).invert(); A.copy(e.target).applyMatrix4(inv); A.y -= .55; y = Math.atan2(-A.x, -A.z); p = Math.atan2(A.y, Math.hypot(A.x, A.z)); } if (r.seat.hands) { y = clamp(y, -.9, .9); p = clamp(p, -.2, .2); }
    r.aimYaw = Math.atan2(Math.sin(r.aimYaw), Math.cos(r.aimYaw)); y = clamp(y, -2.5, 2.5); r.aimYaw += (y - r.aimYaw) * (1 - Math.exp(-11 * dt)); r.aimPitch += (clamp(p, -.7, .8) - r.aimPitch) * (1 - Math.exp(-11 * dt)); const v = B.copy(r.vel); r.vel.set(0, 0, 0); r.yaw = 0; r.update(dt || 1 / 60, null); r.vel.copy(v);
  }
  const api = { list, models, usesDifficulty: false, difficulty: DIFF.regular, get alive() { return list.filter((e) => e.alive); }, get squad() { return squad; }, get cover() { return (cover ||= buildCover(ctx)); },
    // opts: { frozen, yaw, kind: 'rifle' | 'breach' | 'marks' | 'runner' | 'heavy', difficulty, pose: { aim, crouch, carry, lean, velocity } }
    spawn(pos, opts = {}) {
      const n = ids++, w = opts.wave || ctx.match?.wave || 1, type = KINDS[opts.kind] ? opts.kind : n % 5 === 3 ? 'breach' : n % 7 === 5 && w > 1 || n % 7 === 6 ? 'marks' : 'rifle', kind = KINDS[type].body || type, base = typeof opts.difficulty === 'string' ? DIFF[opts.difficulty] : opts.difficulty?.aim ? opts.difficulty : api.difficulty, ease = opts.ease || 1, diff = ease === 1 ? base : { id: base.id, aim: base.aim * ease, react: base.react / ease }; if (!opts.rides) { if (!squad) newSquad(); squad.diff = diff; } const { rig, root, mesh } = body(kind);
      root.position.copy(pos); root.userData.fade = 1; root.userData.dye = KINDS[type].dye ?? n; scene.add(root); const yaw = opts.yaw ?? Math.atan2(pos.x - player.position.x, pos.z - player.position.z); rig.place(pos, yaw); root.rotation.y = yaw; mesh.castShadow = true; scene.add(mesh);
      const e = { id: ids, isEnemy: true, kind, type, root, rig, mesh, health: KINDS[type].hp, maxHealth: KINDS[type].hp, weapon: KINDS[type].weapon, plates: null, alive: true, position: root.position, yaw, homeYaw: yaw, frozen: !!opts.frozen, deadAt: 0, lod: 0, skip: 0, doll: null, brain: null, acc: 0, fallen: new THREE.Vector3(),
        eye(o) { return rig.local(rig.sh.ix.Head, 0, .09, -.11, o); }, muzzle(o = new THREE.Vector3()) { return rig.point('muzzle', o); },
        damage(amount, hit) {
          if (!e.alive || !(amount > 0)) return; const pl = KINDS[type].plate; let armor = false, weak = false; if (pl && amount < 1e4) { const d = hit?.direction, blast = hit?.kind === 'explosion', f = d ? -Math.sin(rig.aimYaw) * d.x - Math.cos(rig.aimYaw) * d.z : -1; if (blast) amount *= pl.blast; else if (hit?.part === 'legs' || hit?.part === 'arms') amount *= pl.limb; else if (f > .3) { weak = hit?.part === 'torso'; amount *= weak ? pl.back : 1; } else { armor = true; amount *= pl.front; } } e.health -= amount; const dead = e.health <= 0; events.emit('enemy:hit', { enemy: e, amount, part: hit?.part, point: hit?.point, direction: hit?.direction, killed: dead, armor, weak });
          if (!dead) { if (hit?.direction) rig.flinch(hit.part, hit.direction, clamp(amount / 34, pl ? .12 : .4, pl ? .5 : 1.6)); e.brain?.hurt(hit?.direction); return; }
          e.alive = false; e.deadAt = ctx.time; { let n = 0, old = null; for (const o of list) if (!o.alive && !o.rig.seat && ctx.time - o.deadAt < 11) { n++; if (!old || o.deadAt < old.deadAt) old = o; } if (n > 6) old.deadAt = ctx.time - 11; } if (e.brain?.cov) e.brain.cov.owner = null; squad?.release(e.brain); if (rig.toss > 0 && rig.toss < .5) toss(e, true); if (rig.seat && !rig.seat.falls && !hit?.ragdoll) { rig.toss = rig.reload = -1; } else fall(e, hit, hit?.velocity); for (const b of squad?.members || []) if (b !== e.brain && b.e.alive && !b.e.frozen && b.e.position.distanceTo(e.position) < 14) { b.aware = 1; if (hit?.direction) squad.report(player.position, false, 4); }
          events.emit('enemy:death', { enemy: e, part: hit?.part, point: hit?.point, direction: hit?.direction, weapon: hit?.weapon, kind: hit?.kind });
        } };
      if (opts.pose) { const p = opts.pose; Object.assign(rig, { aim: p.aim ?? 0, crouch: p.crouch ?? 0, tuck: p.tuck ?? 0, carry: p.carry ?? 0, lean: p.lean ?? 0 }); if (p.velocity) rig.vel.copy(p.velocity); if (p.reload != null) rig.reload = p.reload; if (p.aimYaw != null) rig.aimYaw = p.aimYaw; e.posed = true; } else if (e.frozen) rig.aim = .0;
      e.diff = diff; if (KINDS[type].plate) dress(e); seated(e); if (opts.rides) { list.push(e); return e; }
      e.brain = new Brain(ctx, squad, e, diff); if (!e.frozen && ctx.time - squad.knownAt > 20) squad.report(player.position, false, 9); list.push(e); rig.update(1 / 60, ground); return e;
    },
    // one soldier for a vehicle: { kind, seat, anchor: Object3D, position: [x,y,z] | Vector3, yaw, difficulty }
    createSoldier(o = {}) { const e = api.spawn(A.set(0, -50, 0).clone(), { kind: o.kind || 'rifle', difficulty: o.difficulty, frozen: true, pose: {}, rides: true }); return e.setSeat(o.seat || 'passenger', o.anchor, o); },
    clear() { for (const e of list) drop(e); list.length = 0; for (const b of blasts) { scene.remove(b.object); physics.remove(b.rec); } blasts.length = 0; squad = null; },
    raycast(o, d, max = 500) {
      let best = null, bt = max; for (const e of list) {
        if (!e.alive) continue; A.copy(e.position).sub(o); A.y += .95; const t0 = A.dot(d); if (t0 < -1.3 || t0 > bt + 1.3 || A.lengthSq() - t0 * t0 > 1.7) continue; const { P, Q } = e.rig;
        for (const c of e.rig.sh.caps) {
          if (c.b < 0) { P0.set(0, .055, -.02).applyQuaternion(Q[c.a]).add(P[c.a]); Q0.set(0, .115, -.02).applyQuaternion(Q[c.a]).add(P[c.a]); } else { P0.copy(P[c.a]); Q0.copy(P[c.b]); if (c.x) { C.subVectors(Q0, P0).normalize(); Q0.addScaledVector(C, c.x); } }
          const t = rayCapsule(o, d, P0, Q0, c.r); if (t < 0 || t >= bt) continue; bt = t; best ||= { enemy: null, part: '', distance: 0, point: new THREE.Vector3(), normal: new THREE.Vector3(), surface: 'flesh' }; best.enemy = e; best.part = c.part; best.distance = t; best.point.copy(o).addScaledVector(d, t); C.subVectors(Q0, P0); const u = clamp(D.subVectors(best.point, P0).dot(C) / Math.max(C.lengthSq(), 1e-6), 0, 1); best.normal.copy(best.point).sub(P0).addScaledVector(C, -u).normalize();
        }
      } return best;
    },
    update(dt) {
      ctx.frame & 1 || (pm.multiplyMatrices(ctx.camera.projectionMatrix, ctx.camera.matrixWorldInverse), frustum.setFromProjectionMatrix(pm)); squad?.update(); const lim = LOD[ctx.settings.quality] || LOD.high, near = ctx.settings.quality === 'low' ? 1 : 2, cam = ctx.camera.position, zoom = 65 / ctx.camera.fov;
      for (let i = list.length - 1; i >= 0; i--) {
        const e = list[i], r = e.rig, dist = cam.distanceTo(e.position) / zoom; sph.center.copy(e.alive ? e.position : r.P[0]); if (e.alive) sph.center.y += .95; sph.radius = 1.5; const seen = frustum.intersectsSphere(sph), rank = nearer(e), mesh = e.mesh; let l = 0; while (dist > lim[l][1] - (e.lod > l ? .8 : 0) || l === 0 && rank > near) l++; e.lod = l; mesh.userData.lod = lim[l][0]; mesh.boundingSphere.center.copy(sph.center);
        if (r.seat) { ride(e, dt); continue; }            // riding, or slumped in the seat until the vehicle goes
        if (!e.alive) {
          const age = ctx.time - e.deadAt; if (e.doll) e.doll.update(dt); e.position.copy(r.P[0]).setY(Math.min(e.position.y, r.P[0].y)); const f = 1 - ss(11, 13, age); e.root.userData.fade = f; if (f < .5) { e.mesh.castShadow = false; if (e.plates) e.plates.visible = false; } if (age > 13) { drop(e); list.splice(i, 1); } continue;
        }
        if (!e.frozen) e.brain.update(dt); else if (!e.posed) { r.vel.set(0, 0, 0); const w = wrapTo(e, player.position); r.aimYaw = e.homeYaw + clamp(w, -.5, .5); r.yaw = e.homeYaw; r.aim += (.0 - r.aim) * .1; }
        e.position.x += r.vel.x * dt; e.position.z += r.vel.z * dt;
        if (!e.frozen) for (const o of list) { if (o === e || !o.alive) continue; const dx = e.position.x - o.position.x, dz = e.position.z - o.position.z, l = Math.hypot(dx, dz); if (l < .62 && l > .001) { const k = (.62 - l) / l * .5; e.position.x += dx * k; e.position.z += dz * k; } }
        if (!e.frozen && (e.snap = (e.snap || 0) - dt) < 0) { e.snap = r.speed > .2 ? .1 : .5; const g = nav.closest(e.position); if (g) { const dx = g.x - e.position.x, dz = g.z - e.position.z; if (dx * dx + dz * dz > .0025) { e.position.x = g.x; e.position.z = g.z; } e.gy = ground(e.position.x, e.position.z, g.y); } }
        if (e.gy != null) e.position.y += (e.gy - e.position.y) * Math.min(1, dt * 12); r.pos.copy(e.position); e.yaw = r.yaw; e.root.rotation.y = r.yaw;
        if (r.toss >= 0) { const was = r.toss; r.toss += dt / 1.15; if (was < .56 && r.toss >= .56) toss(e, false); if (r.toss >= 1) r.toss = -1; }
        { const alert = e.frozen ? e.posed : e.brain.aware > .7; r.gaze = alert && dist < 30 ? Math.atan2(e.position.x - player.position.x, e.position.z - player.position.z) : null; }
        // far or unseen soldiers solve their pose less often; the AI above always runs
        e.acc += dt; const every = !seen ? 6 : dist < 26 ? 1 : dist < 45 ? 2 : 3; if (++e.skip >= every) { e.skip = 0; r.big = 1 + .13 * ss(9, 22, dist); r.update(e.acc, ground, e.step ||= (p, sp) => { if (sp > .6) events.emit('enemy:footstep', { enemy: e, position: p, surface: under(p), sprinting: sp > 3.5 }); }); e.acc = 0; }
      }
      aims.update(dt, list); for (let i = blasts.length - 1; i >= 0; i--) { const b = blasts[i]; if ((b.fuse -= dt) > 0) continue; blasts.splice(i, 1); scene.remove(b.object); physics.remove(b.rec); boom(b.object.position.clone()); }
    } };
  const wrapTo = (e, p) => { const y = Math.atan2(e.position.x - p.x, e.position.z - p.z) - e.homeYaw; return Math.atan2(Math.sin(y), Math.cos(y)); };
  const nearer = (e) => { const c = ctx.camera.position, d = c.distanceToSquared(e.position); let n = 0; for (const o of list) if (o !== e && c.distanceToSquared(o.position) < d) n++; return n; };
  const under = (p) => { A.copy(p); A.y += .3; return physics.raycast(A, down, 1, G.STATIC)?.surface || 'concrete'; };
  function rayCapsule(o, d, p, q, r) {                  // nearest entry distance or -1
    const bx = q.x - p.x, by = q.y - p.y, bz = q.z - p.z, ox = o.x - p.x, oy = o.y - p.y, oz = o.z - p.z, bb = bx * bx + by * by + bz * bz, bd = bx * d.x + by * d.y + bz * d.z, bo = bx * ox + by * oy + bz * oz, od = d.x * ox + d.y * oy + d.z * oz, oo = ox * ox + oy * oy + oz * oz, a = bb - bd * bd, b = bb * od - bo * bd, c = bb * oo - bo * bo - r * r * bb; let h = b * b - a * c; if (h >= 0 && a > 1e-9) { const t = (-b - Math.sqrt(h)) / a, y = bo + t * bd; if (y > 0 && y < bb) return t >= 0 ? t : -1; const e = y <= 0; const x = e ? ox : o.x - q.x, yy = e ? oy : o.y - q.y, z = e ? oz : o.z - q.z, b2 = d.x * x + d.y * yy + d.z * z, c2 = x * x + yy * yy + z * z - r * r; h = b2 * b2 - c2; return h > 0 ? -b2 - Math.sqrt(h) : -1; } return -1;
  }
  function toss(e, dropped) {
    const r = e.rig; if (!nadeGeo) { nadeGeo = new THREE.LatheGeometry([[0, -.045], [.018, -.043], [.029, -.026], [.032, 0], [.028, .022], [.015, .036], [.012, .05], [.012, .062], [0, .063]].map((p) => new THREE.Vector2(...p)), 16); nadeMat = new THREE.MeshStandardMaterial({ color: 0x3a3f2c, roughness: .6, metalness: .2 }); } const m = new THREE.Mesh(nadeGeo, nadeMat); m.castShadow = true; m.position.copy(r.P[r.sh.ix.LeftHand]); if (!dropped) m.position.y = Math.max(m.position.y, e.position.y + 1.65); scene.add(m); const g = -physics.world.gravity.y, t = clamp(m.position.distanceTo(e.throwAt || m.position) / 13, .75, 1.6);
    A.copy(e.throwAt || m.position).sub(m.position).multiplyScalar(dropped ? 0 : .93); const rec = physics.dynamic(m, RAPIER.ColliderDesc.ball(.034).setRestitution(.38).setFriction(.8), { surface: 'metal', mass: .4, member: G.DEBRIS, filter: G.STATIC | G.PROP, kind: 'grenade' }); rec.body.setAngularDamping(1.8); rec.body.setLinvel(dropped ? { x: 0, y: 0, z: 0 } : { x: A.x / t, y: A.y / t + .5 * g * t, z: A.z / t }, true); rec.body.setAngvel({ x: 7, y: 2, z: 5 }, true); blasts.push({ object: m, rec, fuse: t + 1.5 }); if (!dropped) events.emit('enemy:grenade', { enemy: e, object: m, position: m.position, fuse: t + 1.5 });
  }
  function boom(p) {
    const R = 6.5; ctx.fx?.explosion?.(p, R); events.emit('explosion', { point: p, radius: R, source: 'enemy', kind: 'frag' }); C.copy(p); C.y += .15; const fall = (d) => 115 * Math.pow(clamp(1 - (d - 1.3) / (R - 1.3), 0, 1), 1.4);
    player.eyePosition(B); B.y -= .4; const d = B.distanceTo(C); if (player.alive && d < R && physics.lineOfSight(C, B)) player.damage(fall(d), p.clone()); for (const e of [...list]) { if (!e.alive) continue; B.copy(e.position); B.y += 1; const q = B.distanceTo(C); if (q < R && physics.lineOfSight(C, B)) e.damage(fall(q), { part: 'torso', point: B.clone(), direction: N.subVectors(B, C).normalize().clone(), kind: 'explosion' }); }
  }
  const hear = (p, r) => { if (squad) for (const b of squad.members) if (b.e.alive && !b.e.frozen) b.hear(p, r); };
  events.on('weapon:fire', (e) => hear(player.position, e.weapon?.suppressed ? 18 : 60)); events.on('player:footstep', (e) => hear(player.position, player.crouching ? 2 : e.sprinting ? 15 : 7)); events.on('explosion', (e) => { if (e.source !== 'enemy') hear(e.point, 40); }); events.on('player:spawn', () => { if (squad) { squad.knownAt = Math.min(squad.knownAt, ctx.time - 12); squad.stillAt = ctx.time; } });
  events.on('match:quit', () => api.clear());
  // draw every soldier once, far below the map, so the first wave does not hitch on shader and texture uploads
  const warm = kinds.map((k) => { const b = body(k); b.rig.place(new THREE.Vector3(0, -80, 0), 0); b.rig.update(1 / 60); b.root.userData.fade = 1; b.mesh.frustumCulled = false; scene.add(b.mesh); return b; }); let warmed = 0; dress(warm[kinds.indexOf('rifle')]); warm.plates = warm[kinds.indexOf('rifle')].plates; warm.plates.frustumCulled = false; warm[kinds.indexOf('rifle')].plates = null; aims.warm(true); const tick = api.update;
  api.update = (dt) => { if (warmed++ > 1) { scene.remove(warm.plates); warm.plates.frustumCulled = true; racks.push(warm.plates); aims.warm(false); warm.forEach((b, i) => { scene.remove(b.mesh); b.mesh.frustumCulled = true; pool[kinds[i]].push(b); }); api.update = tick; } tick(dt); };
 return api;
}
