import * as THREE from 'three';
import { Builder } from '../builder.js';
import { ground, perimeter, yard, interiors, overhead, groundworks, audioZoneAt, BOUNDS } from '../layout.js';
import { warehouse, office } from '../kit/buildings.js';
import { basin, hullGeo, hullMaterial, hullDressing, scaffold } from '../kit/dock.js';
import { gantry, craneTrolley } from '../kit/crane.js';
import { skyline, hills } from '../skyline.js';
import { createClutter } from '../clutter.js';
import { createDynamics } from '../dynamics.js';
import { createAnimated } from '../animate.js';
import { buildColliders, buildNav, buildCover } from '../collision.js';
import { createKit } from '../common.js';

// Dry Dock 9
export async function createMap(ctx) {
  const { scene, physics, materials } = ctx, root = new THREE.Group(), time = { value: 0 }; root.name = 'level'; scene.add(root);
  const { A, resolve, alias, low, q } = createKit(ctx);
  const b = new Builder(9, { alias, proxy: low });
  ground(b, A); perimeter(b, A); warehouse(b, A); office(b, A); basin(b, A); yard(b, A); interiors(b, A); overhead(b, A); const live = groundworks(b, A); gantry(b, A); craneTrolley(b, 24, -6, 25);
  b.at(0, 0, 0, 0, () => { hullDressing(b, A); scaffold(b, 26.6, -5.5, -18.7, Math.PI, { bays: 4, lifts: 4 }); scaffold(b, 21.5, -5.5, -33.1, 0, { bays: 3, lifts: 3, net: true }); });
  const statics = b.bake(resolve, { noShadow: ['decal', 'glass', 'glass_broken'], ...(low ? { split: 18000, cell: 12000 } : {}) }); for (const m of statics.children) { if (m.name.startsWith('decal')) m.renderOrder = 1; else if (m.name.startsWith('glass')) m.renderOrder = 2; } root.add(statics);
  const hull = new THREE.Mesh(hullGeo(), hullMaterial(q)); hull.name = 'hull'; hull.castShadow = hull.receiveShadow = true; hull.matrixAutoUpdate = false; root.add(hull);

  const far = new Builder(4, { chunk: 260, alias }); skyline(far); const sky = far.bake((n) => resolve(n)); for (const m of sky.children) m.castShadow = false; root.add(sky, hills(low));
  const water = new THREE.Mesh(new THREE.PlaneGeometry(700, 1400, 1, 1).rotateX(-Math.PI / 2), materials.get('water')); water.position.set(400.6, -1.8, 0); water.receiveShadow = true; water.name = 'water'; water.updateMatrixWorld(true); water.matrixAutoUpdate = false; root.add(water);

  const solids = b.solids; root.add(createClutter(solids, time, low));
  buildColliders(physics, solids); hull.updateMatrixWorld(true); physics.staticMesh(hull, 'metal', 'trimesh');
  const navMeshes = [buildNav(solids)], coverPoints = buildCover(solids);
  const dyn = createDynamics(ctx, A, resolve, alias), anim = createAnimated(ctx, A, resolve, time, alias); root.add(dyn.root, anim.root);

  // practicals: five unshadowed lights, dropped on low
  const lamps = low ? [] : [[-31, 6, -9, 0xffd2a4, 15, 16], [-31, 6, 10, 0xffd2a4, 15, 16], [29, -3.7, -19.2, 0xffcf9c, 11, 13], [18.5, 5.7, 23, 0xffe0c0, 5, 9], [-46.2, 4, -7, 0xffc890, 8, 12]];
  for (const [x, y, z, c, i, d] of lamps) { const l = new THREE.PointLight(c, i, d, 2); l.position.set(x, y, z); l.name = 'practical'; root.add(l); }

  const V = (x, y, z) => new THREE.Vector3(x, y, z), look = (x, z, tx, tz, y = 0) => ({ position: V(x, y, z), yaw: Math.atan2(-(tx - x), -(tz - z)) });
  const playerSpawns = [{ position: V(0, 0, 32), yaw: 0 }, look(-5.5, 35.5, -2, 0), look(-18.6, 37, -16, 0), look(4.4, 36, 2, 0), look(20.6, 33, 25, 0), look(37.4, 32, 38, 0), look(-30.6, 33.6, -30, 0), look(-43.4, 24.4, -38, 0)];
  const enemySpawns = [[-15, -34.5], [-31, -29], [-5, -36], [-43.6, -35], [4.6, -30], [20, -38.2], [38, -38.2], [-21, -24.6], [44.6, -8]].map(([x, z]) => V(x, 0, z));
  const zones = [V(-1.4, 0, 7.2), V(-32, 1, 8.6), V(40, 0, 20.5), V(-14, 0, -20.8), V(14.5, -5.5, -23.4)], fxPoints = [{ type: 'smoke', position: V(-96, 34, -14), scale: 3 }, { type: 'steam', position: V(-45.7, 2.6, 9), direction: V(-1, .2, 0) }, { type: 'steam', position: V(41, -4, -32.8), scale: .8 }, { type: 'mist', position: V(20, -5.2, -26), scale: 1.4 }, { type: 'mist', position: V(38, -5.2, -24), scale: 1.4 }, ...live.fires.map((p) => ({ type: 'fire', position: V(...p) })), { type: 'cable', position: V(...live.cable), direction: V(1, 0, 0) }];
  const cam = (f, t, l, l2, fov = 44) => ({ from: V(...f), to: V(...t), look: V(...l), look2: V(...l2), fov }), cameraShots = [cam([-6, 4.4, 26], [-2, 5.2, 21], [14, 5, -20], [16, 6, -22]), cam([4.6, 1.2, -13.6], [6.2, 2.6, -14], [22, 4, -26], [24, 6, -26], 50), cam([47, 2.2, 36], [46, 3.4, 30], [38, 7, -4], [36, 9, -8]), cam([-27, 2.2, 15.4], [-30, 3.2, 14], [-34, 3.4, -10], [-36, 3.6, -10], 50)];
  const api = { root, mood: 'dusk', lamps: [], zones, audioZoneAt, fxPoints, cameraShots, navMeshes, coverPoints, bounds: new THREE.Box3(V(BOUNDS.x0, -6, BOUNDS.z0), V(BOUNDS.x1, 40, BOUNDS.z1)), playerSpawns, enemySpawns, solids, dynamics: dyn, stats: { colliders: solids.length, statics: b.hash, triangles: statics.userData.tris, skyline: sky.userData.tris }, update(dt) { time.value = ctx.time; for (const m of statics.userData.near) { const s = m.geometry.boundingSphere; m.visible = s.center.distanceTo(ctx.camera.position) - s.radius < 16; } dyn.update(dt); anim.update(ctx.time); } };
  anim.update(0); return api;
}
