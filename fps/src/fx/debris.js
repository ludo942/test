import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, groups } from '../core/physics.js';

const lump = (rng, detail, amp) => { let g = mergeVertices(new THREE.IcosahedronGeometry(1, detail).deleteAttribute('normal').deleteAttribute('uv')); const p = g.attributes.position; const planes = Array.from({ length: 7 }, () => [new THREE.Vector3(rng() - .5, rng() - .5, rng() - .5).normalize(), rng.range(.45, .8)]); const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [n, d] of planes) { const k = v.dot(n) - d; if (k > 0) v.addScaledVector(n, -k); } v.multiplyScalar(1 + (rng() - .5) * amp); p.setXYZ(i, v.x, v.y, v.z); } g = g.toNonIndexed(); g.computeVertexNormals(); return g; };
const splinter = (rng) => { const g = new THREE.CylinderGeometry(.12, .5, 2, 5, 4, false); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setXYZ(i, p.getX(i) * .55 + Math.sin(y * 2.4) * .09 + (rng() - .5) * .10, y + (rng() - .5) * .22, p.getZ(i) * .3 + (rng() - .5) * .05); } const n = g.toNonIndexed(); n.computeVertexNormals(); return n; };
const shard = () => { const s = new THREE.Shape([new THREE.Vector2(-.9, -.55), new THREE.Vector2(.85, -.35), new THREE.Vector2(.15, .95), new THREE.Vector2(-.35, .5)]); const g = new THREE.ExtrudeGeometry(s, { depth: .1, bevelEnabled: false }); g.deleteAttribute('uv'); return g; };
const casing = () => { const p = [[0, 0], [.0047, 0], [.0047, .0011], [.0040, .0016], [.0040, .0026], [.0047, .0034], [.0046, .034], [.0032, .0385], [.0032, .0446], [.0027, .0446], [.0027, .038], [.0, .036]].map(([x, y]) => new THREE.Vector2(x, y - .021)); return new THREE.LatheGeometry(p, 14); };

// Pieces of car, thin axis along Y so every one of them settles flat. Vertex colour carries rubber, rim and trim; the instance colour is the paint.
const PART_CAP = { low: 4, high: 8 };
const shade = (g, r, k = r, b = r) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([r, k, b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
const bend = (g, f) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + f(p.getX(i), p.getZ(i))); g.computeVertexNormals(); return g; };
const box = (x, y, z, px, py, pz, ry = 0) => new THREE.BoxGeometry(x, y, z).rotateY(ry).translate(px, py, pz);
const PARTS = {
  door: () => mergeGeometries([shade(bend(new THREE.BoxGeometry(1.06, .07, .62, 4, 1, 3), (x, z) => .05 * Math.cos(z * 3) + .06 * Math.sin(x * 2.6 + z)), 1), shade(box(.05, .045, .46, .50, .03, -.52), .8), shade(box(.05, .045, .54, -.34, .03, -.52, .5), .8), shade(box(.70, .045, .05, .16, .03, -.76), .8), shade(box(.9, .05, .4, 0, -.05, .05), .07), shade(box(.16, .03, .05, .36, .10, -.18), .05)]),
  wheel: () => mergeGeometries([shade(new THREE.CylinderGeometry(.335, .335, .2, 16, 1, true), .025), shade(new THREE.RingGeometry(.225, .335, 16).rotateX(-Math.PI / 2).translate(0, .1, 0), .03), shade(new THREE.RingGeometry(.225, .335, 16).rotateX(Math.PI / 2).translate(0, -.1, 0), .03), shade(new THREE.CylinderGeometry(.225, .16, .05, 10).translate(0, .06, 0), .26, .26, .27), shade(new THREE.CylinderGeometry(.225, .225, .03, 10).translate(0, -.06, 0), .12)]),
  panel: () => mergeGeometries([shade(bend(new THREE.BoxGeometry(1.35, .025, .92, 5, 1, 4), (x, z) => .17 * Math.abs(z + .08) - .08 + .07 * Math.sin(x * 4 + z * 3)), 1), shade(box(1.0, .03, .05, 0, -.06, .1), .1)]),
};
const THIN = { door: .06, wheel: .10, panel: .09 }, RIM = { door: .36, wheel: .23, panel: .40 };
const TYPES = ['chunk', 'splinter', 'glass', 'brass', 'door', 'wheel', 'panel'], UP = new THREE.Vector3(0, 1, 0);
export function createDebris(ctx, frame, rng, scale) {
  const { physics, scene } = ctx, R = physics.RAPIER, ray = new R.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }), gr = groups(G.ALL, G.STATIC);
  const caps = { chunk: Math.round(260 * scale), splinter: Math.round(90 * scale), glass: Math.round(90 * scale), brass: Math.round(48 * scale) }; for (const k in PARTS) caps[k] = scale < .5 ? PART_CAP.low : PART_CAP.high;
  const mats = { chunk: new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0 }), splinter: new THREE.MeshStandardMaterial({ roughness: .8 }), glass: new THREE.MeshStandardMaterial({ color: 0x9fb8b0, roughness: .04, metalness: 0, envMapIntensity: 1.6 }), brass: new THREE.MeshStandardMaterial({ color: 0xb9a07c, roughness: .24, metalness: 1 }) }; mats.door = mats.wheel = mats.panel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .25, side: THREE.DoubleSide });
  const geos = { chunk: lump(rng, 0, .34), splinter: splinter(rng), glass: shard(), brass: casing(), door: PARTS.door(), wheel: PARTS.wheel(), panel: PARTS.panel() }, sets = {}, q = new THREE.Quaternion(), dq = new THREE.Quaternion(), ax = new THREE.Vector3(), m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), scl = new THREE.Vector3(), col = new THREE.Color(); let rays = 0;
  for (const t of TYPES) { const mesh = new THREE.InstancedMesh(geos[t], mats[t], caps[t]); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.setColorAt(0, col.set(1, 1, 1)); mesh.frustumCulled = false; mesh.visible = false; mesh.receiveShadow = true; mesh.castShadow = t !== 'splinter' && t !== 'glass' && !(PARTS[t] && scale < .5); mesh.count = 0; scene.add(mesh);
    sets[t] = { mesh, n: 0, items: Array.from({ length: caps[t] }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, q: new THREE.Quaternion(), wx: 0, wy: 0, wz: 0, sx: 1, sy: 1, sz: 1, r: 1, g: 1, b: 1, age: 0, life: 4, floor: -1e9, trace: false, rest: false, bounce: .35, trail: 0, trailT: 0, lx: 0, ly: 0, lz: 0, radius: .01, thin: 0, lie: 0, hits: 0 })) }; }
  return { sets, get live() { let n = 0; for (const t of TYPES) n += sets[t].n; return n; }, onTrail: null, onBounce: null,
    // Rubble on the road: mostly gravel, now and then a lump, in dirty grey-brown, with dust behind it, gone in under a second.
    emit(type, x, y, z, vx, vy, vz, o) { if (type === 'splinter' && ctx.chase?.active && o?.size > .04) { const m = .5 + rng() * .6; return this.put(type, x, y, z, vx, vy, vz, { ...o, size: o.size * .26 + .006, sx: .5 + rng() * .6, r: .15 * m, g: .112 * m, b: .072 * m, life: .6 + rng() * .3 }); }
      if (type !== 'chunk' || !ctx.chase?.active || !(o?.size > .016)) return this.put(type, x, y, z, vx, vy, vz, o);
      for (let i = 0; i < 3; i++) { const big = i === 0 && rng() < .3, m = .55 + rng() * .6, j = i ? 1.6 : 0; this.put(type, x + (rng() - .5) * .25, y + (rng() - .5) * .2, z + (rng() - .5) * .25, vx + (rng() - .5) * j, vy + (rng() - .5) * j, vz + (rng() - .5) * j, { ...o, size: big ? .022 + rng() * .014 : .006 + rng() * .013, sx: .6 + rng() * .8, sy: .45 + rng() * .7, sz: .6 + rng() * .9, r: .17 * m, g: .148 * m, b: .122 * m, life: .55 + rng() * .3, spin: 34, trail: i === 0 ? .16 : 0 }); } },
    put(type, x, y, z, vx, vy, vz, { size = .01, sx = 1, sy = 1, sz = 1, life = 4, r = 1, g = 1, b = 1, floor = -1e9, trace = false, bounce = .35, spin = 20, trail = 0 } = {}) {
      const s = sets[type]; if (s.n >= s.items.length) { const a = s.items; const f = a[0]; for (let i = 1; i < s.n; i++) a[i - 1] = a[i]; a[s.n - 1] = f; s.n--; }
      const p = s.items[s.n++]; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.q.set(rng() - .5, rng() - .5, rng() - .5, rng() - .5).normalize(); p.wx = (rng() - .5) * spin; p.wy = (rng() - .5) * spin; p.wz = (rng() - .5) * spin; p.sx = size * sx; p.sy = size * sy; p.sz = size * sz; p.r = r; p.g = g; p.b = b; p.age = 0; p.hits = 0; p.life = life; p.floor = floor; p.trace = trace; p.rest = false; p.bounce = bounce; p.trail = trail; p.trailT = .02; p.lx = x; p.ly = y; p.lz = z; p.thin = THIN[type] || 0; p.lie = floor; p.radius = p.thin ? p.thin + RIM[type] * .6 : (type === 'brass' ? .0047 * sx : size * Math.min(sx, sy, sz) * .6); return p;
    },
    clear() { for (const t of TYPES) { sets[t].n = 0; sets[t].mesh.count = 0; sets[t].mesh.visible = false; } },
    update(dt) {
      rays = 0;
      for (const t of TYPES) { const s = sets[t], a = s.items; let moved = false;
        for (let i = s.n - 1; i >= 0; i--) { const p = a[i]; p.age += dt; if (p.age > p.life) { s.n--; for (let k = i; k < s.n; k++) a[k] = a[k + 1]; a[s.n] = p; moved = true; continue; }
          if (PARTS[t] && dt > 0) { // tumbles on its rim, then lies down on its flat side
            if (p.hits > 0 && Math.abs(p.vy) < 1.6) { ax.copy(UP).applyQuaternion(p.q); q.setFromUnitVectors(ax, pos.set(0, ax.y < 0 ? -1 : 1, 0)).multiply(p.q); p.q.slerp(q, 1 - Math.exp(-7 * dt)); }
            const c = ax.copy(UP).applyQuaternion(p.q).y; p.radius = p.thin + RIM[t] * Math.sqrt(Math.max(0, 1 - c * c)); if (p.rest) p.y = p.lie + p.radius; }
          if (p.rest || dt === 0) continue; p.vy -= 9.8 * dt; const k = Math.exp(-.25 * dt); p.vx *= k; p.vy *= k; p.vz *= k; let nx = p.x + p.vx * dt, ny = p.y + p.vy * dt, nz = p.z + p.vz * dt;
          let hit = false, sf = 'concrete', hx = 0, hy = 1, hz = 0; const l = Math.hypot(p.vx, p.vy, p.vz);
          if (p.trace && rays < 48 && l > .05) { rays++; ray.origin.x = p.x; ray.origin.y = p.y; ray.origin.z = p.z; ray.dir.x = p.vx / l; ray.dir.y = p.vy / l; ray.dir.z = p.vz / l; const h = physics.world.castRayAndGetNormal(ray, l * dt + p.radius, true, undefined, gr); if (h) { hit = true; sf = physics.info.get(h.collider.handle)?.surface || sf; hx = h.normal.x; hy = h.normal.y; hz = h.normal.z; const d = Math.max(0, h.timeOfImpact - p.radius); nx = p.x + ray.dir.x * d; ny = p.y + ray.dir.y * d; nz = p.z + ray.dir.z * d; } }
          else if (ny < p.floor + p.radius) { ny = p.floor + p.radius; hit = true; }
          p.x = nx; p.y = ny; p.z = nz;
          if (hit) { const vn = p.vx * hx + p.vy * hy + p.vz * hz; if (vn < 0) { const e = p.bounce * (.7 + rng() * .5); p.vx = (p.vx - vn * hx) * .68 - vn * hx * e; p.vy = (p.vy - vn * hy) * .68 - vn * hy * e; p.vz = (p.vz - vn * hz) * .68 - vn * hz * e; if (t === 'brass') { p.vx += (rng() - .5) * .5 * -vn * .3; p.vz += (rng() - .5) * .5 * -vn * .3; } const sw = .55; p.wx = p.wx * sw + (rng() - .5) * -vn * 14; p.wy = p.wy * sw + (rng() - .5) * -vn * 14; p.wz = p.wz * sw + (rng() - .5) * -vn * 14; p.hits++; if (hy > .6) p.lie = p.y - p.radius; this.onBounce?.(t, p, -vn, sf); if (hy > .6 && -vn < (PARTS[t] ? .9 : .45) && Math.hypot(p.vx, p.vz) < (PARTS[t] ? 1.2 : 1e9)) { p.rest = true; p.trail = 0; if (t === 'brass') { ax.set(0, 1, 0).applyQuaternion(p.q); ax.y = 0; if (ax.lengthSq() < .01) ax.set(1, 0, 0); q.setFromUnitVectors(pos.set(0, 1, 0), ax.normalize()); p.q.copy(q); } } } }
          const w = Math.hypot(p.wx, p.wy, p.wz); if (w > .01 && !p.rest) { dq.setFromAxisAngle(ax.set(p.wx / w, p.wy / w, p.wz / w), w * dt); p.q.premultiply(dq); } moved = true;
          if (p.trail > 0 && p.age < p.trail && (p.trailT -= dt) <= 0) { p.trailT = .03; this.onTrail?.(p, p.x - p.lx, p.y - p.ly, p.z - p.lz, t); p.lx = p.x; p.ly = p.y; p.lz = p.z; } }
        s.mesh.visible = s.n > 0; s.mesh.count = s.n; if (!s.n) continue;
        const im = s.mesh.instanceMatrix, ic = s.mesh.instanceColor;
        for (let i = 0; i < s.n; i++) { const p = a[i], f = Math.min(1, (p.life - p.age) * 2); m4.compose(pos.set(p.x, p.y, p.z), p.q, scl.set(p.sx * f, p.sy * f, p.sz * f)); m4.toArray(im.array, i * 16); ic.array[i * 3] = p.r; ic.array[i * 3 + 1] = p.g; ic.array[i * 3 + 2] = p.b; }
        im.clearUpdateRanges(); im.addUpdateRange(0, s.n * 16); im.needsUpdate = true; ic.clearUpdateRanges(); ic.addUpdateRange(0, s.n * 3); ic.needsUpdate = true; }
    },
    dispose() { for (const t of TYPES) { scene.remove(sets[t].mesh); sets[t].mesh.dispose(); geos[t].dispose(); mats[t].dispose(); } } };
}
