import * as THREE from 'three';
import { G } from '../core/physics.js';
// Normalises level.coverPoints to { p, n, tall, sides } where n points from the wall towards the soldier. Samples the navmesh when the level offers none.
export function buildCover(ctx) {
  const { level, nav, physics } = ctx, out = [], o = new THREE.Vector3(), d = new THREE.Vector3(), cell = new Map(), key = (x, z) => `${Math.round(x / 2)},${Math.round(z / 2)}`;
  const wall = (p, y, dx, dz, r) => { o.set(p.x, p.y + y, p.z); d.set(dx, 0, dz); return physics.raycast(o, d, r, G.STATIC); };
  const add = (p, n, h = 0) => {
    if (h && h < .82 || !wall(p, h ? Math.min(.8, h - .05) : .8, -n.x, -n.z, 1.25)) return; const tall = !!wall(p, 1.5, -n.x, -n.z, 1.35), sides = [0, 0]; let any = !tall;
    for (const [i, s] of [[0, -1], [1, 1]]) { const sx = -n.z * s, sz = n.x * s; for (const off of [.75, 1.1]) { if (wall(p, 1.2, sx, sz, off + .3)) break; o.set(p.x + sx * off, p.y + 1.35, p.z + sz * off); d.set(-n.x, 0, -n.z); if (!physics.raycast(o, d, 2.2, G.STATIC)) { sides[i] = off; any = true; break; } } }
    if (any) { const c = { p, n, tall, sides, owner: null, bad: 0 }; out.push(c); }
  };
  for (const c of level.coverPoints || []) { if (!c?.position || !c.normal) continue; const p = nav.closest(c.position); if (!p || p.distanceTo(c.position) > .9) continue; add(p, c.normal.clone().setY(0).normalize(), c.height); }
  if (out.length < 12 && nav.ok) {
    const b = level.bounds, dirs = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]);
    for (let x = b.min.x + 1; x < b.max.x; x += 1.6) for (let z = b.min.z + 1; z < b.max.z; z += 1.6) {
      const p = nav.closest(o.set(x, 0, z).clone()); if (!p || Math.hypot(p.x - x, p.z - z) > .6 || cell.has(key(p.x, p.z))) continue; let best = null; for (const [dx, dz] of dirs) { const h = wall(p, .6, dx, dz, 1.1); if (h && (!best || h.distance < best.distance)) best = h; } if (!best || Math.abs(best.normal.y) > .3) continue; cell.set(key(p.x, p.z), 1); add(p, best.normal.clone().setY(0).normalize()); }
  }
  return out;
}
