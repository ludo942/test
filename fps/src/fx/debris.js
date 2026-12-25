import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, groups } from '../core/physics.js';

const lump = (rng, detail, amp) => { let g = mergeVertices(new THREE.IcosahedronGeometry(1, detail).deleteAttribute('normal').deleteAttribute('uv')); const p = g.attributes.position; const planes = Array.from({ length: 7 }, () => [new THREE.Vector3(rng() - .5, rng() - .5, rng() - .5).normalize(), rng.range(.45, .8)]); const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [n, d] of planes) { const k = v.dot(n) - d; if (k > 0) v.addScaledVector(n, -k); } v.multiplyScalar(1 + (rng() - .5) * amp); p.setXYZ(i, v.x, v.y, v.z); } g = g.toNonIndexed(); g.computeVertexNormals(); return g; };
const splinter = (rng) => { const g = new THREE.CylinderGeometry(.12, .5, 2, 5, 4, false); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setXYZ(i, p.getX(i) * .55 + Math.sin(y * 2.4) * .09 + (rng() - .5) * .10, y + (rng() - .5) * .22, p.getZ(i) * .3 + (rng() - .5) * .05); } const n = g.toNonIndexed(); n.computeVertexNormals(); return n; };
const shard = () => { const s = new THREE.Shape([new THREE.Vector2(-.9, -.55), new THREE.Vector2(.85, -.35), new THREE.Vector2(.15, .95), new THREE.Vector2(-.35, .5)]); const g = new THREE.ExtrudeGeometry(s, { depth: .1, bevelEnabled: false }); g.deleteAttribute('uv'); return g; };
const casing = () => { const p = [[0, 0], [.0047, 0], [.0047, .0011], [.0040, .0016], [.0040, .0026], [.0047, .0034], [.0046, .034], [.0032, .0385], [.0032, .0446], [.0027, .0446], [.0027, .038], [.0, .036]].map(([x, y]) => new THREE.Vector2(x, y - .021)); return new THREE.LatheGeometry(p, 14); };

const TYPES = ['chunk', 'splinter', 'glass', 'brass'];
export function createDebris(ctx, frame, rng, scale) {
  const { physics, scene } = ctx, R = physics.RAPIER, ray = new R.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }), gr = groups(G.ALL, G.STATIC);
  const caps = { chunk: Math.round(260 * scale), splinter: Math.round(90 * scale), glass: Math.round(90 * scale), brass: Math.round(48 * scale) };
  const mats = { chunk: new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0 }), splinter: new THREE.MeshStandardMaterial({ roughness: .8 }), glass: new THREE.MeshStandardMaterial({ color: 0x9fb8b0, roughness: .04, metalness: 0, envMapIntensity: 1.6 }), brass: new THREE.MeshStandardMaterial({ color: 0xb9a07c, roughness: .24, metalness: 1 }) };
  const geos = { chunk: lump(rng, 0, .34), splinter: splinter(rng), glass: shard(), brass: casing() }, sets = {}, q = new THREE.Quaternion(), dq = new THREE.Quaternion(), ax = new THREE.Vector3(), m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), scl = new THREE.Vector3(), col = new THREE.Color(); let rays = 0;
  for (const t of TYPES) { const mesh = new THREE.InstancedMesh(geos[t], mats[t], caps[t]); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.setColorAt(0, col.set(1, 1, 1)); mesh.frustumCulled = false; mesh.visible = false; mesh.receiveShadow = true; mesh.castShadow = t === 'chunk' || t === 'brass'; mesh.count = 0; scene.add(mesh);
    sets[t] = { mesh, n: 0, items: Array.from({ length: caps[t] }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, q: new THREE.Quaternion(), wx: 0, wy: 0, wz: 0, sx: 1, sy: 1, sz: 1, r: 1, g: 1, b: 1, age: 0, life: 4, floor: -1e9, trace: false, rest: false, bounce: .35, trail: 0, trailT: 0, lx: 0, ly: 0, lz: 0, radius: .01, hits: 0 })) }; }
  return { sets, get live() { let n = 0; for (const t of TYPES) n += sets[t].n; return n; }, onTrail: null, onBounce: null,
    emit(type, x, y, z, vx, vy, vz, { size = .01, sx = 1, sy = 1, sz = 1, life = 4, r = 1, g = 1, b = 1, floor = -1e9, trace = false, bounce = .35, spin = 20, trail = 0 } = {}) {
      const s = sets[type]; if (s.n >= s.items.length) { const a = s.items; const f = a[0]; for (let i = 1; i < s.n; i++) a[i - 1] = a[i]; a[s.n - 1] = f; s.n--; }
      const p = s.items[s.n++]; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.q.set(rng() - .5, rng() - .5, rng() - .5, rng() - .5).normalize(); p.wx = (rng() - .5) * spin; p.wy = (rng() - .5) * spin; p.wz = (rng() - .5) * spin; p.sx = size * sx; p.sy = size * sy; p.sz = size * sz; p.r = r; p.g = g; p.b = b; p.age = 0; p.hits = 0; p.life = life; p.floor = floor; p.trace = trace; p.rest = false; p.bounce = bounce; p.trail = trail; p.trailT = .02; p.lx = x; p.ly = y; p.lz = z; p.radius = type === 'brass' ? .0047 * sx : size * Math.min(sx, sy, sz) * .6; return p;
    },
    clear() { for (const t of TYPES) { sets[t].n = 0; sets[t].mesh.count = 0; sets[t].mesh.visible = false; } },
    update(dt) {
      rays = 0;
      for (const t of TYPES) { const s = sets[t], a = s.items; let moved = false;
        for (let i = s.n - 1; i >= 0; i--) { const p = a[i]; p.age += dt; if (p.age > p.life) { s.n--; for (let k = i; k < s.n; k++) a[k] = a[k + 1]; a[s.n] = p; moved = true; continue; }
          if (p.rest || dt === 0) continue; p.vy -= 9.8 * dt; const k = Math.exp(-.25 * dt); p.vx *= k; p.vy *= k; p.vz *= k; let nx = p.x + p.vx * dt, ny = p.y + p.vy * dt, nz = p.z + p.vz * dt;
          let hit = false, sf = 'concrete', hx = 0, hy = 1, hz = 0; const l = Math.hypot(p.vx, p.vy, p.vz);
          if (p.trace && rays < 48 && l > .05) { rays++; ray.origin.x = p.x; ray.origin.y = p.y; ray.origin.z = p.z; ray.dir.x = p.vx / l; ray.dir.y = p.vy / l; ray.dir.z = p.vz / l; const h = physics.world.castRayAndGetNormal(ray, l * dt + p.radius, true, undefined, gr); if (h) { hit = true; sf = physics.info.get(h.collider.handle)?.surface || sf; hx = h.normal.x; hy = h.normal.y; hz = h.normal.z; const d = Math.max(0, h.timeOfImpact - p.radius); nx = p.x + ray.dir.x * d; ny = p.y + ray.dir.y * d; nz = p.z + ray.dir.z * d; } }
          else if (ny < p.floor + p.radius) { ny = p.floor + p.radius; hit = true; }
          p.x = nx; p.y = ny; p.z = nz;
          if (hit) { const vn = p.vx * hx + p.vy * hy + p.vz * hz; if (vn < 0) { const e = p.bounce * (.7 + rng() * .5); p.vx = (p.vx - vn * hx) * .68 - vn * hx * e; p.vy = (p.vy - vn * hy) * .68 - vn * hy * e; p.vz = (p.vz - vn * hz) * .68 - vn * hz * e; if (t === 'brass') { p.vx += (rng() - .5) * .5 * -vn * .3; p.vz += (rng() - .5) * .5 * -vn * .3; } const sw = .55; p.wx = p.wx * sw + (rng() - .5) * -vn * 14; p.wy = p.wy * sw + (rng() - .5) * -vn * 14; p.wz = p.wz * sw + (rng() - .5) * -vn * 14; p.hits++; this.onBounce?.(t, p, -vn, sf); if (hy > .6 && -vn < .45) { p.rest = true; p.trail = 0; if (t === 'brass') { ax.set(0, 1, 0).applyQuaternion(p.q); ax.y = 0; if (ax.lengthSq() < .01) ax.set(1, 0, 0); q.setFromUnitVectors(pos.set(0, 1, 0), ax.normalize()); p.q.copy(q); } } } }
          const w = Math.hypot(p.wx, p.wy, p.wz); if (w > .01 && !p.rest) { dq.setFromAxisAngle(ax.set(p.wx / w, p.wy / w, p.wz / w), w * dt); p.q.premultiply(dq); } moved = true;
          if (p.trail > 0 && p.age < p.trail && (p.trailT -= dt) <= 0) { p.trailT = .03; this.onTrail?.(p, p.x - p.lx, p.y - p.ly, p.z - p.lz); p.lx = p.x; p.ly = p.y; p.lz = p.z; } }
        s.mesh.visible = s.n > 0; s.mesh.count = s.n; if (!s.n) continue;
        const im = s.mesh.instanceMatrix, ic = s.mesh.instanceColor;
        for (let i = 0; i < s.n; i++) { const p = a[i], f = Math.min(1, (p.life - p.age) * 2); m4.compose(pos.set(p.x, p.y, p.z), p.q, scl.set(p.sx * f, p.sy * f, p.sz * f)); m4.toArray(im.array, i * 16); ic.array[i * 3] = p.r; ic.array[i * 3 + 1] = p.g; ic.array[i * 3 + 2] = p.b; }
        im.clearUpdateRanges(); im.addUpdateRange(0, s.n * 16); im.needsUpdate = true; ic.clearUpdateRanges(); ic.addUpdateRange(0, s.n * 3); ic.needsUpdate = true; }
    },
    dispose() { for (const t of TYPES) { scene.remove(sets[t].mesh); sets[t].mesh.dispose(); geos[t].dispose(); mats[t].dispose(); } } };
}
