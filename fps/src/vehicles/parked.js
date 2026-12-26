import * as THREE from 'three';
import { wheelSpots, CARS } from '../world/kit/cars.js';
import { createPlates } from '../chase/trim.js';

// Vehicles standing at the kerb: the hatchback of the pursuers, a panel van and a moped. Two texture sets for all of them, one instanced mesh per part.
// parked(ctx, [{ kind, x, y, z, yaw, color }]) → { root, update(), dispose() }. Origin on the road, under the middle; the nose looks along -Z before yaw.
export const PARKED = { hatch: { L: 3.95, W: 1.76, H: 1.53 }, van: { L: 5.31, W: 2.02, H: 2.25 }, moped: { L: 1.84, W: .7, H: 1.29 } };        // metres, mirrors not counted
const NEAR = 16, DENSE = 2, EVERY = .25, PAINT = 1.5;                             // metres within which and number of hatchbacks that show the dense model, seconds between two looks, gain of a paint colour
const COLORS = { hatch: [0x6b1a1c, 0x1f3c5c, 0x8d8f8c, 0x20262a], van: [0xa6a69c, 0x39505a], moped: [0x2f6a78, 0x7a2a20, 0xb0a588] };
const VAN = { axle: [-1.75, 1.5], r: .35, tw: .24, x: .88 };
export function parked(ctx, list) {
  const cast = ctx.carModels, root = new THREE.Group(), W = new THREE.Matrix4(), T = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), own = []; root.name = 'parked'; cast.hatch.shared = cast.street.shared = true;
  const tint = new THREE.MeshStandardMaterial({ name: 'parked_glass', color: 0x06090b, roughness: .06, metalness: 0, envMapIntensity: 1.6, transparent: true, opacity: .78, depthWrite: false }); own.push(tint);
  const inst = (g, m, n, name) => { const q = new THREE.InstancedMesh(g.clone(), m, Math.max(1, n)); q.name = `parked_${name}`; q.count = 0; q.castShadow = ctx.settings.quality !== 'low' && m !== tint; q.receiveShadow = m !== tint; own.push(q.geometry, q); root.add(q); return q; };
  const cars = list.map((c, i) => { const m = new THREE.Matrix4().compose(P.set(c.x, c.y || 0, c.z), Q.setFromEuler(E.set(0, c.yaw || 0, 0)), ONE); return { ...c, i, m, d: 0, at: new THREE.Vector3(c.x, c.y || 0, c.z), hue: new THREE.Color(c.color ?? COLORS[c.kind][i % COLORS[c.kind].length]).multiplyScalar(PAINT) }; }), of = (k) => cars.filter((c) => c.kind === k), H = of('hatch'), V = of('van'), B = of('moped');
  const s = cast.street, h = cast.hatch, fill = (mesh, L, paint) => { L.forEach((c, i) => { mesh.setMatrixAt(i, c.m); if (paint) mesh.setColorAt(i, c.hue); }); mesh.count = L.length; mesh.visible = L.length > 0; mesh.instanceMatrix.needsUpdate = true; if (paint && mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }, bound = (mesh, L) => { fill(mesh, L); if (L.length) mesh.computeBoundingSphere(); };
  const dense = inst(h.meshes.near, h.material, DENSE, 'hatch'), light = inst(h.meshes.far, h.material, H.length, 'hatch_far'), panes = [[inst(h.meshes.glass, tint, H.length, 'hatch_glass'), H], [inst(s.meshes.van_glass, tint, V.length, 'van_glass'), V]], bodies = [[inst(s.meshes.van, s.material, V.length, 'van'), V], [inst(s.meshes.moped, s.material, B.length, 'moped'), B]];
  bound(light, H); dense.boundingSphere = light.boundingSphere?.clone() || null; for (const [m, L] of panes) { bound(m, L); m.renderOrder = 1; } for (const [m, L] of bodies) { fill(m, L, true); if (L.length) m.computeBoundingSphere(); }
  const wheel = inst(s.meshes.wheel_far, s.material, (H.length + V.length) * 4, 'wheel'); let n = 0; for (const c of [...H, ...V]) { const van = c.kind === 'van', w = van ? VAN : CARS.hatch, spots = van ? w.axle.flatMap((z, i) => [-1, 1].map((q) => [q * w.x, w.r, z, q, i === 0])) : wheelSpots(w), steer = ((c.i * 7) % 5 - 2) * .06; for (const [x, y, z, q, front] of spots) { T.compose(P.set(x, y, z), Q.setFromEuler(E.set(c.i + z, (q < 0 ? Math.PI : 0) + (front ? steer : 0), 0, 'YXZ')), new THREE.Vector3(w.tw / .24, w.r / .35, w.r / .35)); wheel.setMatrixAt(n++, W.multiplyMatrices(c.m, T)); } } wheel.count = n; wheel.visible = n > 0; if (n) wheel.computeBoundingSphere();
  const plates = createPlates({ hatch: { spec: CARS.hatch, plate: h.plate }, van: { spec: { L: 5.2 }, plate: s.plate } }, H.length + V.length + 1); plates.begin(); for (const c of [...H, ...V]) plates.add(c.kind, c.m, c.i * 3 + 1); plates.end(); if (H.length + V.length) { plates.mesh.computeBoundingSphere(); plates.mesh.frustumCulled = true; } own.push(plates, plates.mesh.geometry, plates.mesh); root.add(plates.mesh);
  let next = -1; const rank = (a, b) => a.d - b.d, nearest = [], rest = [];
  const api = {
    root, cars,
    // Which hatchbacks are close enough for the dense model. Cheap: a few times per second.
    update() { if (ctx.time < next && next - ctx.time < 1) return; next = ctx.time + EVERY; nearest.length = rest.length = 0; for (const c of H) c.d = c.at.distanceToSquared(ctx.camera.position); H.sort(rank); for (const c of H) (nearest.length < DENSE && c.d < NEAR * NEAR ? nearest : rest).push(c); fill(dense, nearest, true); fill(light, rest, true); },
    dispose() { for (const o of own) o.dispose?.(); root.removeFromParent(); },
  };
  api.update(); return api;
}
