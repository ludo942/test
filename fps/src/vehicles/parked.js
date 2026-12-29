import * as THREE from 'three';
import { wheelSpots, CARS } from '../world/kit/cars.js';
import { createPlates } from '../chase/trim.js';

// Vehicles standing at the kerb: the fleet (one closed mesh each, near and far), a moped, and the hatchback and panel van of the chase. One instanced mesh per part.
// parked(ctx, [{ kind, x, y, z, yaw, color }]) → { root, update(), dispose() }. Origin on the road, under the middle; the nose looks along -Z before yaw.
export const PARKED = { hatch: { L: 3.95, W: 1.76, H: 1.53 }, van: { L: 5.31, W: 2.02, H: 2.25 }, moped: { L: 1.84, W: .7, H: 1.29 },
  // like: the car of kit/cars.js whose solid and stand-in shadow are used. plate: [x, y] of the front and rear number plate
  berline: { L: 4.72, W: 1.82, H: 1.47, like: 'sedan', plate: [[0, .5], [0, .82]] }, suv: { L: 4.38, W: 1.88, H: 1.76, like: 'suv', plate: [[0, .565], [0, .99]] }, citadine: { L: 3.62, W: 1.62, H: 1.47, like: 'hatch', plate: [[0, .405], [0, .47]] }, camionnette: { L: 5.1, W: 2, H: 2.52, like: 'van', plate: [[0, .56], [-.35, .96]] },
  break: { L: 4.74, W: 1.86, H: 1.6, like: 'sedan', plate: [[0, .52], [0, .885]] }, monospace: { L: 4.52, W: 1.86, H: 1.76, like: 'suv', plate: [[0, .548], [0, .91]] }, scooter: { L: 1.88, W: .72, H: 1.2, like: 'moped' }, velo: { L: 1.78, W: .6, H: 1.15, like: 'moped' } };
const FLEET = ['berline', 'suv', 'citadine', 'camionnette', 'break', 'monospace', 'scooter', 'velo'], CLOSE = { low: [3, 11], high: [6, 24] };        // number of fleet vehicles in the near model and metres within which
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
  // the fleet: a near and a far mesh per kind; the nearest few of the whole street show the near one
  const F = FLEET.filter((k) => of(k).length).map((k) => { const f = cast.fleet[k], L = of(k), far = inst(f.far, f.material, L.length, `${k}_far`), near = inst(f.near, f.material, L.length, k); bound(far, L); near.boundingSphere = far.boundingSphere.clone(); own.push(f.near, f.far, f.material); return { k, L, near, far, a: [], b: [] }; }), stock = F.flatMap((f) => f.L), close = new Set(), [MANY, REACH] = CLOSE[ctx.settings.quality === 'low' ? 'low' : 'high'];
  if (stock.length) {
    const spec = {}, turn = new THREE.Matrix4().makeRotationY(Math.PI), shift = new THREE.Matrix4();
    // a plate lies on the skin: the furthest vertex around its middle gives the depth
    for (const f of F) PARKED[f.k].plate?.forEach(([x, y], r) => { const p = f.near.geometry.attributes.position; let z = 0; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i) - x) < .3 && Math.abs(p.getY(i) - y) < .1) z = r ? Math.max(z, p.getZ(i)) : Math.max(z, -p.getZ(i)); spec[f.k + r] = { spec: { L: z * 2 + .012 }, plate: [y] }; });
    const tags = createPlates(spec, stock.length * 2); tags.begin(); for (const c of stock) PARKED[c.kind].plate?.forEach(([x], r) => tags.add(c.kind + r, c.m, c.i * 3 + 1, r ? shift.makeTranslation(x, 0, 0).multiply(turn) : null)); tags.end(); tags.mesh.computeBoundingSphere(); tags.mesh.frustumCulled = true; own.push(tags, tags.mesh.geometry, tags.mesh); root.add(tags.mesh);
  }
  let next = -1; const seen = new THREE.Vector3(1e9, 0, 0), rank = (a, b) => a.d - b.d, nearest = [], rest = [];
  const api = {
    root, cars,
    // Which hatchbacks are close enough for the dense model. Cheap: a few times per second.
    update() { if (ctx.time < next && next - ctx.time < 1 && seen.distanceToSquared(ctx.camera.position) < 4) return; next = ctx.time + EVERY; seen.copy(ctx.camera.position); nearest.length = rest.length = 0; for (const c of H) c.d = c.at.distanceToSquared(ctx.camera.position); H.sort(rank); for (const c of H) (nearest.length < DENSE && c.d < NEAR * NEAR ? nearest : rest).push(c); fill(dense, nearest, true); fill(light, rest, true);
      for (const c of stock) c.d = c.at.distanceToSquared(ctx.camera.position); stock.sort(rank); close.clear(); for (const c of stock) if (close.size < MANY && c.d < REACH * REACH) close.add(c); for (const f of F) { f.a.length = f.b.length = 0; for (const c of f.L) (close.has(c) ? f.a : f.b).push(c); fill(f.near, f.a, true); fill(f.far, f.b, true); } },
    dispose() { for (const o of own) o.dispose?.(); root.removeFromParent(); },
  };
  api.update(); return api;
}
