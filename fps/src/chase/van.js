import * as THREE from 'three';
import { Builder } from '../world/builder.js';
import { createCabin } from './cabin.js';
import { CARS, carBody, carGlass, carWheel, wheelSpots } from '../world/kit/cars.js';
// The player's van, the same model as the one waiting at the arrival. Only what the rider can see is animated: the two rear leaves and their panes.
const S = CARS.carrier;
export const VAN = { L: S.L, W: S.W, floor: S.hold.y, back: S.hold.z1, seat: new THREE.Vector3(-.18, S.hold.y, 1.5) };
export function buildVan(K, ctx) {
  const root = new THREE.Group(), alias = K.alias && { ...K.alias, ...K.alias.vehicle, metal_painted_green: [K.alias.vehicle.metal_painted_green[0], K.alias.vehicle.metal_painted_green[1].map((v) => v * .3)] }, paint = 'car_olive'; root.name = 'chase-van'; let open = 1;
  const bake = (seed, f) => { const b = new Builder(seed, { chunk: 1e5, alias }); f(b); const g = b.bake((n) => K.resolve(n), { split: 1e9, cell: 0 }); for (const m of g.children) { m.matrixAutoUpdate = true; m.frustumCulled = false; m.castShadow = false; m.userData.moving = true; } return g; };
  // The model of the arrival carries its own cylinder and crates; here the baked fit-out has better ones.
  const bare = (b, f) => { const { cyl, box } = b; b.cyl = (m, ...a) => m === 'shop_red' ? undefined : cyl.call(b, m, ...a); b.box = (m, s, p, o) => m === 'metal_painted_green' && o?.c === .015 ? undefined : box.call(b, m, s, p, o); f(); b.cyl = cyl; b.box = box; };
  root.add(bake(3, (b) => { bare(b, () => carBody(b, S, paint, {})); carGlass(b, S); for (const [x, y, z, q] of wheelSpots(S)) b.at(x, y, z, 0, () => carWheel(b, S, q)); }));
  const doors = S.doors.map((d) => { const g = bake(6, (b) => d.draw(b, paint)); g.position.set(...d.hinge); g.userData = { d, panes: g.children.filter((m) => /glass/.test(m.name)) }; root.add(g); return g; });
  const cabin = createCabin(ctx, root);
  return { root, doors, cabin, glass(on) { for (const g of doors) for (const p of g.userData.panes) p.visible = on; }, open(k) { open = k; }, swing(a) { for (const g of doors) g.rotation.y = -g.userData.d.side * (g.userData.d.open + a) * open; }, dispose() { cabin.dispose(); root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); root.removeFromParent(); } };
}
