import * as THREE from 'three';
import { G } from '../core/physics.js';
import { T } from './tuning.js';
const DOWN = { x: 0, y: -1, z: 0 }, HEIGHTS = [.25, .6, 1, 1.4, 1.8, 2.05];
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

export function createMantle(physics) {
  const o = new THREE.Vector3(), c = new THREE.Vector3(), R = T.radius, M = T.mantle, S = T.stance;
  const free = (x, y, z, st) => physics.capsuleFree(c.set(x, y + S[st].half + R + T.skin + .01, z), S[st].half, R - .01, G.STATIC | G.PROP | G.CLIP);

  // Looks for a ledge in front of feet along the horizontal unit vector (dx, dz). -> move description or null
  function find(feet, dx, dz, airborne, speed) {
    const lo = airborne ? M.airMin : M.min, hi = airborne ? M.airMax : M.max, reach = R + M.reach + Math.min(.35, speed * .045), dir = { x: dx, y: 0, z: dz }; let wall = null;
    for (const h of HEIGHTS) { if (h > hi) break; o.set(feet.x, feet.y + h, feet.z); const t = physics.raycast(o, dir, reach); if (t && t.normal.y < .5 && (!wall || t.distance < wall.distance)) wall = t; }
    if (!wall || wall.normal.x * dx + wall.normal.z * dz > -.55) return null;
    const wx = wall.point.x, wz = wall.point.z, topAt = (d) => { o.set(wx + dx * d, feet.y + hi + .12, wz + dz * d); const t = physics.raycast(o, DOWN, hi + .1); return t && t.distance > .001 && t.normal.y > .7 ? t.point.y : null; };
    const near = topAt(.03), deep = topAt(.14), top = Math.max(near ?? -1e9, deep ?? -1e9), h = top - feet.y;
    if (h < lo || h > hi || !free(feet.x, top, feet.z, 'crouch')) return null;
    if (h <= M.vaultHeight) {
      let depth = 0; for (let d = .2; d <= M.vaultDepth; d += .15) { o.set(wx + dx * d, top + .3, wz + dz * d); if (physics.rayDistance(o, DOWN, .3 + .35) === Infinity) { depth = d; break; } }
      if (depth) {
        const e = depth + R + .12, x = wx + dx * e, z = wz + dz * e; o.set(x, top + .1, z); const g = physics.rayDistance(o, DOWN, 3), ground = g === Infinity ? -1e9 : top + .1 - g, y = Math.max(ground, top - .4);
        if (free(x, y, z, 'crouch') && free(x, top, z, 'crouch')) return { vault: true, height: h, top, x, y, z, dx, dz, surface: wall.surface, duration: .36 + h * .1 };
      }
    }
    const x = wx + dx * (R + .06), z = wz + dz * (R + .06); if (!free(x, top, z, 'crouch')) return null;
    return { vault: false, height: h, top, x, y: top, z, dx, dz, surface: wall.surface, duration: .24 + h * .27, low: !free(x, top, z, 'stand') };
  }
  // Feet position at normalised time k for move m started at s.
  function sample(m, s, k, out) {
    if (m.vault) { const f = k * (.65 + .35 * k), up = smooth(0, .42, k), dn = smooth(.6, 1, k); out.set(s.x + (m.x - s.x) * f, s.y + (m.top + .04 - s.y) * up + (m.y - m.top - .04) * dn, s.z + (m.z - s.z) * f); }
    else { const f = smooth(.38, 1, k); out.set(s.x + (m.x - s.x) * f, s.y + (m.y - s.y) * smooth(0, .68, k), s.z + (m.z - s.z) * f); }
    return out;
  }
  return { find, sample };
}
