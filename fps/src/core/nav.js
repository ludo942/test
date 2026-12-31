import { init, NavMeshQuery } from '@recast-navigation/core';
import { threeToSoloNavMesh } from '@recast-navigation/three';
import * as THREE from 'three';
// Built from the simplified collision meshes the level exposes as level.navMeshes.
export async function createNav(ctx) {
  await init();
  const cs = .2, ch = .1;
  const { success, navMesh, error } = threeToSoloNavMesh(ctx.level.navMeshes, { cs, ch, walkableSlopeAngle: 48, walkableHeight: Math.ceil(1.8 / ch), walkableClimb: Math.ceil(.4 / ch), walkableRadius: Math.ceil(.4 / cs), maxEdgeLen: 12 / cs, maxSimplificationError: 1.1, minRegionArea: 20, mergeRegionArea: 20 });
  if (!success) console.error('navmesh failed', error);
  const q = success ? new NavMeshQuery(navMesh) : null; const half = { x: 2, y: 3, z: 2 };
  return {
    ok: success, navMesh, query: q,
    closest(p) { const r = q?.findClosestPoint(p, { halfExtents: half }); return r?.success ? new THREE.Vector3().copy(r.point) : null; },
    path(a, b) { const r = q?.computePath(a, b, { halfExtents: half }); return r?.success ? r.path.map((p) => new THREE.Vector3().copy(p)) : []; },
    randomAround(p, r = 8) { const x = q?.findRandomPointAroundCircle(p, r, { halfExtents: half }); return x?.success ? new THREE.Vector3().copy(x.randomPoint) : null; },
  };
}
