import * as THREE from 'three';
const _v = new THREE.Vector3(), _q = new THREE.Quaternion();

// Clip walls carry kind 'clip': they stop bodies, and raycasts for bullets should skip them.
export function buildColliders(physics, solids) {
  for (const s of solids) { if (!s.collide) continue; const c = physics.staticBox(s.pos, s.half, s.quat, s.surf); if (s.clip) physics.tag(c, { surface: 'concrete', kind: 'clip', clip: true, object: null }); }
}

// One mesh for Recast. Obstacles get a steep roof instead of a flat top, so no stranded islands appear on crates and containers.
export function buildNav(solids) {
  const P = [], I = [], hip = 1.9;
  for (const s of solids) {
    if (!s.nav || s.clip) continue; const { x, y, z } = s.half, base = P.length / 3, c = [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z], [-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z]];
    const roof = !s.walk && Math.min(x, z) > .1; if (roof) { const m = Math.min(x, z), h = y + m * hip; if (x > z) c.push([-x + m, h, 0], [x - m, h, 0]); else c.push([0, h, -z + m], [0, h, z - m]); }
    for (const p of c) { _v.set(...p).applyQuaternion(s.quat).add(s.pos); P.push(_v.x, _v.y, _v.z); }
    const q = (a, b, d, e) => I.push(base + a, base + b, base + d, base + a, base + d, base + e), t = (a, b, d) => I.push(base + a, base + b, base + d);
    q(0, 1, 2, 3); q(4, 5, 1, 0); q(5, 6, 2, 1); q(6, 7, 3, 2); q(7, 4, 0, 3);
    if (!roof) q(4, 7, 6, 5); else if (x > z) { q(5, 4, 8, 9); q(7, 6, 9, 8); t(4, 7, 8); t(6, 5, 9); } else { q(4, 7, 9, 8); q(6, 5, 8, 9); t(5, 4, 8); t(7, 6, 9); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const m = new THREE.Mesh(g); m.name = 'nav'; m.updateMatrixWorld(true); return m;
}

// position: where to stand. normal: from the cover toward that spot, so the protected direction is -normal. height: top of the cover above the floor;
// up to about 1.3 is fired over, taller cover is leaned around at its ends.
export function buildCover(solids, B = { x0: -49, x1: 49, z0: -39.2, z1: 39.2 }) {
  const out = [], flat = solids.filter((s) => s.walk && Math.abs(s.quat.x) < .02 && Math.abs(s.quat.z) < .02), block = solids.filter((s) => !s.walk && !s.clip);
  const hit = (p, y0, y1, r) => block.some((s) => { const R = Math.hypot(s.half.x, s.half.z) + r; if (Math.hypot(p.x - s.pos.x, p.z - s.pos.z) > R || s.pos.y - s.half.y > y1 || s.pos.y + s.half.y < y0) return false; _v.copy(p).sub(s.pos); _v.y = 0; _v.applyQuaternion(_q.copy(s.quat).invert()); return Math.abs(_v.x) < s.half.x + r && Math.abs(_v.z) < s.half.z + r; });
  for (const s of solids) {
    if (!s.cover || Math.abs(s.quat.x) > .02 || Math.abs(s.quat.z) > .02) continue; const by = s.pos.y - s.half.y, h = s.half.y * 2; if (h < .65) continue; const tall = h > 1.45;
    for (const [ax, o] of [['x', 'z'], ['z', 'x']]) for (const sg of [-1, 1]) {
      const L = s.half[ax]; if (L < .3) continue; const n = Math.max(1, Math.round(L * 2 / 1.8)), T = tall ? (L > .7 ? [-L + .3, L - .3] : [0]) : Array.from({ length: n }, (_, i) => -L + (i + .5) * L * 2 / n);
      for (const t of T) { const p = new THREE.Vector3(); p[ax] = t; p[o] = sg * (s.half[o] + .5); p.applyQuaternion(s.quat).add(s.pos); p.y = by; const N = new THREE.Vector3(); N[o] = sg; N.applyQuaternion(s.quat); if (p.x < B.x0 || p.x > B.x1 || p.z < B.z0 || p.z > B.z1) continue; if (!flat.some((f) => Math.abs(p.x - f.pos.x) < f.half.x && Math.abs(p.z - f.pos.z) < f.half.z && Math.abs(f.pos.y + f.half.y - by) < .25)) continue; if (hit(p, by + .35, by + 1.5, .34)) continue; if (out.some((q) => q.position.distanceTo(p) < 1.5 && q.normal.dot(N) > .5)) continue; out.push({ position: p, normal: N, height: +h.toFixed(2) }); }
    }
  }
  return out;
}
