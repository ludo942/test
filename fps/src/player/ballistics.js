import * as THREE from 'three';
import { SURFACES } from '../weapons/defs.js';
const STOP = .06, MAX_STEPS = 6;
// Follows one round through thin cover and bodies. Fills `out` with ordered hits and returns the end point:
// { type: 'enemy' | 'wall' | 'exit', scale, ...hit } where scale is the damage multiplier left by penetration on arrival.
export function createBallistics(ctx) {
  const o = new THREE.Vector3(), a = new THREE.Vector3();
  // Nearest body other than the one the round has just left.
  const body = (dir, max, skip) => { let past = 0; for (let k = 0; k < 4; k++) { const e = (ctx.chase?.active ? ctx.chase : ctx.enemies).raycast(a.copy(o).addScaledVector(dir, past), dir, max - past); if (!e) return null; e.distance += past; if (e.enemy !== skip) return e; past = e.distance + .12; if (past >= max) return null; } return null; };
  return (origin, dir, def, out, range = 400) => {
    out.length = 0; o.copy(origin); let travelled = 0, power = def.pen, scale = 1, skip = null;
    for (let i = 0; i < MAX_STEPS; i++) {
      const left = range - travelled, wall = ctx.physics.raycast(o, dir, left); const en = body(dir, wall ? wall.distance : left, skip);
      if (en) {
        en.distance += travelled; out.push({ type: 'enemy', scale, ...en }); if (en.stop) return en.point; const s = SURFACES.flesh, depth = en.part === 'head' ? .2 : .32, max = s.depth * power; if (depth > max) return en.point;
        scale *= 1 - (1 - s.keep) * depth / max; power *= 1 - depth / max; skip = en.enemy; travelled = en.distance + depth; o.copy(origin).addScaledVector(dir, travelled); if (scale < STOP) return en.point; continue;
      }
      if (!wall) return new THREE.Vector3().copy(origin).addScaledVector(dir, Math.min(range, 200));
      wall.distance += travelled; out.push({ type: 'wall', scale, ...wall }); const s = SURFACES[wall.surface] || SURFACES.concrete, max = s.depth * power; if (max < .002) return wall.point;
      const through = ctx.physics.thickness(wall.collider, wall.point, dir, max); if (!through) return wall.point;
      scale *= 1 - (1 - s.keep) * through.depth / max; power *= 1 - through.depth / max * .8; travelled = wall.distance + through.depth;
      const exit = new THREE.Vector3().copy(origin).addScaledVector(dir, travelled), n = through.normal; if (n.dot(dir) < 0) n.negate();
      out.push({ type: 'exit', scale, point: exit, normal: n, surface: wall.surface, object: wall.object, body: wall.body, distance: travelled }); if (scale < STOP) return exit;
      travelled += .003; o.copy(origin).addScaledVector(dir, travelled);
    }
    return o.clone();
  };
}
