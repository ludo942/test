import * as THREE from 'three';
import { makeRng } from '../core/rng.js';
import { MATERIALS } from '../materials/manifest.js';

// Collects thousands of small modelled parts and bakes them into one mesh per material and map cell.
// Every primitive carries UVs in metres. Boxes are chamfered with face-weighted normals, so edges catch light for 32 extra triangles.
// Low tier: same parts in the same places, built from fewer triangles. Collision and random draws never depend on it.
let low = false; export const setLowDetail = (v) => { low = v; }, lowDetail = () => low;
const lowSeg = (seg, r) => !low ? seg : Math.min(seg, r < .03 ? 4 : r < .07 ? 5 : r < .16 ? 7 : r < .5 ? 10 : r < 1.2 ? 14 : 20);
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(1, 1, 1), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
const WOOD = /wood/;
// Wood textures run their grain along V: turn any face whose long side lies along U.
function grain(g) { for (let f = 0; f < 24; f += 4) { const u = [0, 1, 2, 3].map((k) => g.u[(f + k) * 2]), v = [0, 1, 2, 3].map((k) => g.u[(f + k) * 2 + 1]); if (Math.max(...u) - Math.min(...u) > Math.max(...v) - Math.min(...v)) for (let k = 0; k < 4; k++) { g.u[(f + k) * 2] = v[k]; g.u[(f + k) * 2 + 1] = u[k]; } } }
const UP = new THREE.Vector3(0, 1, 0);
// Stone carries a per-vertex tone on every tier: Builder.tone colours the building, a primitive's `s` darkens recesses and undersides.
const STONE = { limestone: ['stone_v', [255, 255, 255]] };
// Car paint too: colour on the vertices, a primitive's `d` lays road dirt (alpha) over it.
export const VERTEX = { ...STONE }; { const c = new THREE.Color(); for (const n in MATERIALS) if (n.startsWith('car_')) { c.setHex(MATERIALS[n].color); VERTEX[n] = ['car_v', [c.r * 255, c.g * 255, c.b * 255].map(Math.round)]; } }

class Buf {
  constructor(tint) { this.c = tint ? new Uint8Array(4096 * 4) : null; this.v = new Float32Array(4096 * 8); this.i = new Uint32Array(8192); this.nv = 0; this.ni = 0; }
  need(nv, ni) {
    if ((this.nv + nv) * 8 > this.v.length) { const a = new Float32Array(Math.max(this.v.length * 2, (this.nv + nv) * 8)); a.set(this.v); this.v = a; if (this.c) { const c = new Uint8Array(a.length / 2); c.set(this.c); this.c = c; } }
    if (this.ni + ni > this.i.length) { const a = new Uint32Array(Math.max(this.i.length * 2, this.ni + ni)); a.set(this.i); this.i = a; }
  }
}
const shadowCell = (x, z) => [x, z].map((v) => Math.min(1, Math.max(0, Math.floor((v + 50) / 50)))).join();
const prim = () => ({ p: [], n: [], u: [], i: [] });
const vert = (g, x, y, z, nx, ny, nz, u, v) => { g.p.push(x, y, z); g.n.push(nx, ny, nz); g.u.push(u, v); return g.p.length / 3 - 1; };
const quadI = (g, a, b, c, d) => g.i.push(a, b, c, a, c, d);

// Bolts, clips and short thin rods: too small to throw a readable shadow.
const _ext = { hi: 0, mid: 0 }, extents = (g) => { let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; const p = g.p; for (let i = 0; i < p.length; i += 3) { if (p[i] < x0) x0 = p[i]; if (p[i] > x1) x1 = p[i]; if (p[i + 1] < y0) y0 = p[i + 1]; if (p[i + 1] > y1) y1 = p[i + 1]; if (p[i + 2] < z0) z0 = p[i + 2]; if (p[i + 2] > z1) z1 = p[i + 2]; } const a = x1 - x0, b = y1 - y0, c = z1 - z0, hi = Math.max(a, b, c), mid = a + b + c - hi - Math.min(a, b, c); _ext.hi = hi; _ext.mid = mid; return _ext; }, sliver = (e) => e.hi < .16 || (e.mid < .036 && e.hi < 1.3);

export function boxPrim(w, h, d, c = 0) {
  if (low && (Math.min(w, h, d) < .2 || Math.max(w, h, d) < .8)) c = 0; const g = prim(), X = w / 2, Y = h / 2, Z = d / 2; c = Math.min(c, X * .45, Y * .45, Z * .45);
  const F = [[0, 1, X, 2, Z, 1, Y], [0, -1, X, 2, Z, 1, Y], [1, 1, Y, 0, X, 2, Z], [1, -1, Y, 0, X, 2, Z], [2, 1, Z, 0, X, 1, Y], [2, -1, Z, 0, X, 1, Y]];
  const id = {};
  for (const [ax, s, A, ua, U, va, V] of F) {
    const ids = [], n = [0, 0, 0]; n[ax] = s;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = [0, 0, 0]; p[ax] = s * A; p[ua] = a * (U - c); p[va] = b * (V - c);
      const flip = (ax === 0 && s > 0) || (ax === 2 && s < 0) ? -1 : 1;
      const k = vert(g, ...p, ...n, p[ua] * flip, p[va]); ids.push(k); const sg = [0, 0, 0]; sg[ax] = s; sg[ua] = a; sg[va] = b; id[`${ax}:${sg}`] = k;
    }
    const tri = new THREE.Vector3(g.p[ids[1] * 3] - g.p[ids[0] * 3], g.p[ids[1] * 3 + 1] - g.p[ids[0] * 3 + 1], g.p[ids[1] * 3 + 2] - g.p[ids[0] * 3 + 2]).cross(new THREE.Vector3(g.p[ids[2] * 3] - g.p[ids[0] * 3], g.p[ids[2] * 3 + 1] - g.p[ids[0] * 3 + 1], g.p[ids[2] * 3 + 2] - g.p[ids[0] * 3 + 2]));
    if (tri.getComponent(ax) * s < 0) ids.reverse();
    quadI(g, ...ids);
  }
  if (c > 0) {
    const outward = (ids) => { const P = ids.map((k) => new THREE.Vector3(g.p[k * 3], g.p[k * 3 + 1], g.p[k * 3 + 2])), n = P[1].clone().sub(P[0]).cross(P[2].clone().sub(P[0])); return n.dot(P[0]) >= 0 ? ids : ids.reverse(); };
    for (const [a, b, e] of [[0, 1, 2], [1, 2, 0], [0, 2, 1]]) for (const sa of [-1, 1]) for (const sb of [-1, 1]) {
      const s1 = [0, 0, 0], s2 = [0, 0, 0]; s1[a] = s2[a] = sa; s1[b] = s2[b] = sb; s1[e] = -1; s2[e] = 1;
      quadI(g, ...outward([id[`${a}:${s1}`], id[`${a}:${s2}`], id[`${b}:${s2}`], id[`${b}:${s1}`]]));
    }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) g.i.push(...outward([id[`0:${[x, y, z]}`], id[`1:${[x, y, z]}`], id[`2:${[x, y, z]}`]]));
  }
  if (c > 0) g.plain = [w, h, d]; return g;
}

// profile: [[r, y], ...] from bottom to top, outward facing. Creases sharper than ~35 degrees stay hard.
export function lathePrim(profile, seg = 12, o = {}) {
  if (low && !o.exact) seg = lowSeg(seg, Math.max(...profile.map((p) => p[0])));
  const g = prim(), a0 = o.start ?? 0, a1 = a0 + (o.sweep ?? Math.PI * 2), N = [];
  for (let k = 0; k < profile.length - 1; k++) { const dr = profile[k + 1][0] - profile[k][0], dy = profile[k + 1][1] - profile[k][1], l = Math.hypot(dr, dy) || 1; N.push([dy / l, -dr / l, l]); }
  let vv = 0;
  for (let k = 0; k < N.length; k++) {
    const [r0, y0] = profile[k], [r1, y1] = profile[k + 1], n = N[k], mix = (q) => { if (!q || q[0] * n[0] + q[1] * n[1] < .8) return n; const x = q[0] + n[0], y = q[1] + n[1], l = Math.hypot(x, y); return [x / l, y / l]; }, nA = mix(N[k - 1]), nB = mix(N[k + 1]), base = g.p.length / 3, R = Math.max(r0, r1), flat = Math.abs(n[1]) > .9;
    for (let j = 0; j <= seg; j++) { const a = a0 + (a1 - a0) * j / seg, c = Math.cos(a), s = Math.sin(a); vert(g, r0 * c, y0, r0 * s, nA[0] * c, nA[1], nA[0] * s, flat ? r0 * c : a * R, flat ? r0 * s : vv); vert(g, r1 * c, y1, r1 * s, nB[0] * c, nB[1], nB[0] * s, flat ? r1 * c : a * R, flat ? r1 * s : vv + n[2]); }
    for (let j = 0; j < seg; j++) { const q = base + j * 2; if (r0 > 1e-5) g.i.push(q, q + 1, q + 2); if (r1 > 1e-5) g.i.push(q + 1, q + 3, q + 2); }
    vv += n[2];
  }
  return g;
}

// Closed 2D profile (counter-clockwise, XY) extruded along Z and centred on it.
export function prismPrim(pts, depth, o = {}) {
  const g = prim(), Z = depth / 2, n = pts.length; let u = 0; const N = pts.map((p, i) => { const q = pts[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l, l]; }), hard = o.smooth ?? .85;
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n], m = N[i], mix = (w) => { if (w[0] * m[0] + w[1] * m[1] < hard) return m; const x = w[0] + m[0], y = w[1] + m[1], l = Math.hypot(x, y); return [x / l, y / l]; }, a = mix(N[(i + n - 1) % n]), b = mix(N[(i + 1) % n]);
    const k = vert(g, p[0], p[1], Z, a[0], a[1], 0, u, Z); vert(g, p[0], p[1], -Z, a[0], a[1], 0, u, -Z); vert(g, q[0], q[1], -Z, b[0], b[1], 0, u + m[2], -Z); vert(g, q[0], q[1], Z, b[0], b[1], 0, u + m[2], Z); quadI(g, k, k + 1, k + 2, k + 3); u += m[2];
  }
  if (o.caps !== false) { const tris = THREE.ShapeUtils.triangulateShape(pts.map((p) => new THREE.Vector2(p[0], p[1])), []); for (const s of [1, -1]) { const base = g.p.length / 3; for (const p of pts) vert(g, p[0], p[1], s * Z, 0, 0, s, p[0] * s, p[1]); for (const t of tris) s > 0 ? g.i.push(base + t[0], base + t[1], base + t[2]) : g.i.push(base + t[0], base + t[2], base + t[1]); } }
  return g;
}

// Sweeps a circle along a polyline; corners are rounded by `bend` metres.
export function tubePrim(points, r, seg = 8, bend = 0, closed = false) {
  let P = points.map((p) => new THREE.Vector3(...(p.isVector3 ? p.toArray() : p)));
  if (bend > 0 && P.length > 2) { const Q = [P[0]]; for (let i = 1; i < P.length - 1; i++) { const a = P[i - 1], b = P[i], c = P[i + 1], la = Math.min(bend, a.distanceTo(b) * .49), lc = Math.min(bend, c.distanceTo(b) * .49), s = b.clone().lerp(a, la / a.distanceTo(b)), e = b.clone().lerp(c, lc / c.distanceTo(b)); for (let k = 0, m = low ? 2 : 4; k <= m; k++) { const t = k / m; Q.push(s.clone().multiplyScalar((1 - t) * (1 - t)).addScaledVector(b, 2 * t * (1 - t)).addScaledVector(e, t * t)); } } Q.push(P.at(-1)); P = Q; }
  if (low) seg = Math.min(seg, r < .02 ? 3 : r < .05 ? 4 : r < .12 ? 6 : 8); const g = prim(), T = new THREE.Vector3(), Nn = new THREE.Vector3(), B = new THREE.Vector3(); let len = 0;
  T.subVectors(P[1], P[0]).normalize(); Nn.crossVectors(Math.abs(T.y) > .9 ? _x.set(1, 0, 0) : UP, T).normalize();
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; T.subVectors(b, a).normalize(); Nn.addScaledVector(T, -Nn.dot(T)).normalize(); B.crossVectors(T, Nn); if (i) len += P[i].distanceTo(P[i - 1]);
    for (let j = 0; j <= seg; j++) { const an = j / seg * Math.PI * 2, c = Math.cos(an), s = Math.sin(an), nx = Nn.x * c + B.x * s, ny = Nn.y * c + B.y * s, nz = Nn.z * c + B.z * s; vert(g, P[i].x + nx * r, P[i].y + ny * r, P[i].z + nz * r, nx, ny, nz, an * r, len); }
  }
  for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; g.i.push(a, a + 1, b, b, a + 1, b + 1); }
  if (!closed && r > (low ? .05 : .012)) for (const [i, s] of [[0, -1], [P.length - 1, 1]]) { const a = P[i], b = P[i ? i - 1 : 1]; T.subVectors(a, b).normalize(); const c = vert(g, a.x, a.y, a.z, T.x, T.y, T.z, 0, 0), o = i * (seg + 1), base = g.p.length / 3; for (let j = 0; j <= seg; j++) vert(g, g.p[(o + j) * 3], g.p[(o + j) * 3 + 1], g.p[(o + j) * 3 + 2], T.x, T.y, T.z, r * Math.cos(j / seg * 6.283), r * Math.sin(j / seg * 6.283)); for (let j = 0; j < seg; j++) s > 0 ? g.i.push(c, base + j, base + j + 1) : g.i.push(c, base + j + 1, base + j); }
  return g;
}

// Trapezoidal pressed-steel sheet in the XY plane facing +Z, ribs running along Y.
export function corrugatedPrim(w, h, { pitch = .278, depth = .036, flat = .25, slope = .25, twoSided = false, thick = 0 } = {}) {
  const g = prim(), n = Math.max(1, Math.round(w / pitch)), p = w / n, P = []; let d = 0;
  for (let i = 0; i < n; i++) { const x = -w / 2 + i * p; P.push([x, 0], [x + p * flat, 0], [x + p * (flat + slope), -depth], [x + p * (1 - slope), -depth]); } P.push([w / 2, 0]);
  const side = (sgn, off) => { d = 0; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), nx = -dz / l * sgn, nz = dx / l * sgn, k = vert(g, a[0], -h / 2, a[1] + off, nx, 0, nz, d, 0); vert(g, b[0], -h / 2, b[1] + off, nx, 0, nz, d + l, 0); vert(g, b[0], h / 2, b[1] + off, nx, 0, nz, d + l, h); vert(g, a[0], h / 2, a[1] + off, nx, 0, nz, d, h); sgn > 0 ? quadI(g, k, k + 1, k + 2, k + 3) : quadI(g, k + 3, k + 2, k + 1, k); d += l; } };
  side(1, 0); if (twoSided) side(-1, -thick); return g;
}
export function planePrim(w, h, two = false) { const g = prim(); vert(g, -w / 2, -h / 2, 0, 0, 0, 1, 0, 0); vert(g, w / 2, -h / 2, 0, 0, 0, 1, w, 0); vert(g, w / 2, h / 2, 0, 0, 0, 1, w, h); vert(g, -w / 2, h / 2, 0, 0, 0, 1, 0, h); quadI(g, 0, 1, 2, 3); if (two) { for (let k = 0; k < 4; k++) vert(g, g.p[k * 3], g.p[k * 3 + 1], 0, 0, 0, -1, g.u[k * 2], g.u[k * 2 + 1]); quadI(g, 7, 6, 5, 4); } return g; }
// f(u, v) -> [x, y, z] over [0,1]^2 with area-averaged normals; uv in metres is supplied by g2(u, v) or measured.
export function surfPrim(nu, nv, f, o = {}) {
  if (low && o.low) [nu, nv] = o.low; const g = prim(), W = o.w ?? 1, H = o.h ?? 1; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = f(i / nu, j / nv); vert(g, p[0], p[1], p[2], 0, 0, 0, i / nu * W, j / nv * H); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { if (o.skip?.(i, j)) continue; const a = j * (nu + 1) + i; o.flip ? quadI(g, a, a + nu + 1, a + nu + 2, a + 1) : quadI(g, a, a + 1, a + nu + 2, a + nu + 1); }
  normals(g); if (o.two) { const n = g.p.length / 3, m = g.i.length; for (let k = 0; k < n; k++) vert(g, g.p[k * 3], g.p[k * 3 + 1], g.p[k * 3 + 2], -g.n[k * 3], -g.n[k * 3 + 1], -g.n[k * 3 + 2], g.u[k * 2], g.u[k * 2 + 1]); for (let k = 0; k < m; k += 3) g.i.push(g.i[k] + n, g.i[k + 2] + n, g.i[k + 1] + n); }
  return g;
}
function normals(g) { const n = g.n.fill(0), p = g.p; for (let k = 0; k < g.i.length; k += 3) { const [a, b, c] = [g.i[k] * 3, g.i[k + 1] * 3, g.i[k + 2] * 3], ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const i of [a, b, c]) { n[i] += x; n[i + 1] += y; n[i + 2] += z; } } for (let k = 0; k < n.length; k += 3) { const l = Math.hypot(n[k], n[k + 1], n[k + 2]) || 1; n[k] /= l; n[k + 1] /= l; n[k + 2] /= l; } }

export class Builder {
  constructor(seed = 1, { chunk = 25, alias = null, proxy = false } = {}) { // alias: low tier material table
    this.alias = alias; this.proxy = proxy; this.hash = 0; this.bufs = new Map(); this.mat = new THREE.Matrix4(); this.solids = []; this.blobs = []; this.rng = makeRng(seed); this.chunk = chunk; this.detail = false; this.close = false; this.flat = false; this.tone = null; }
  // Runs fn in a local frame. Rotation order is yaw, then pitch, then roll.
  at(x, y, z, ry, fn, rx = 0, rz = 0) { const old = this.mat; this.mat = old.clone().multiply(_m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s)); fn(this); this.mat = old; return this; }
  mirrorX(fn) { const old = this.mat; this.mat = old.clone().multiply(_m.makeScale(-1, 1, 1)); fn(this); this.mat = old; return this; }
  // small things that only matter within a few steps: on the low tier they go into meshes that are switched off further away
  // Soft contact shadow under a prop, for level.blobs: centre on the ground, w along local x, l along local z.
  blob(x, y, z, w, l, dark = .6, ry = 0) { const e = this.mat.elements, r = (v) => Math.round(v * 1e3) / 1e3; this.blobs.push({ x: r(e[0] * x + e[8] * z + e[12]), y: r(e[13] + y), z: r(e[2] * x + e[10] * z + e[14]), w: r(w), l: r(l), yaw: r(Math.atan2(e[8], e[10]) + ry), dark }); return this; }
  nearby(fn) { const o = this.close; this.close = true; fn(this); this.close = o; return this; }
  noShadow(fn) { const o = this.detail; this.detail = true; fn(this); this.detail = o; return this; }
  // o.uv: 'world' projects from world position (seamless across parts), 'keep' leaves the authored values, default offsets each part randomly. o.rot swaps U and V.
  add(g, name, matrix = null, o = {}) {
    const M = matrix ? _m2.multiplyMatrices(this.mat, matrix) : _m2.copy(this.mat), e = M.elements, nv = g.p.length / 3, cx = Math.floor((e[12] + 50) / this.chunk), cz = Math.floor((e[14] + 50) / this.chunk);
    const ext = extents(g), det = this.detail || o.detail || sliver(ext), tiny = this.proxy && (this.close ? this.alias.close?.[name] || VERTEX[name] : ext.hi < .6 && ext.mid < .12 && this.alias.tiny[name]), cell = tiny ? `${Math.floor((e[12] + 50) / 12.5)},${Math.floor((e[14] + 50) / 12.5)}` : o.chunk ?? `${cx},${cz}`, al = tiny || this.alias?.[name] || VERTEX[name], mode = o.uv, ou = mode === 'keep' ? 0 : this.rng() * 7, ov = mode === 'keep' ? 0 : this.rng() * 7;
    this.hash = (Math.imul(this.hash ^ Math.round(e[12] * 97 + e[13] * 61 + e[14] * 31 + name.length * 7), 16777619) >>> 0) % 1e7; if (low && ext.hi < .075) return this;
    // low tier: every caster of a cell shares one depth-only mesh, whatever its material
    if (this.proxy && !det && ext.mid > .07 && !/^(decal|glass|lamp|puddle|water)/.test(name)) this.caster(g.plain ? boxPrim(...g.plain, 0) : g, M);
    const b = this.buf(`${al ? al[0] : name}|${cell}|${tiny ? 2 : (this.alias ? this.proxy : det) ? 1 : 0}`, !!al?.[1]); b.need(nv, g.i.length); if (al?.[1]) for (let i = 0, k = b.nv * 4; i < nv; i++, k += 4) { const t = STONE[name] ? this.tone : null, f = g.s ? g.s[i] : 1; b.c[k] = al[1][0] * f * (t ? t[0] : 1); b.c[k + 1] = al[1][1] * f * (t ? t[1] : 1); b.c[k + 2] = al[1][2] * f * (t ? t[2] : 1); b.c[k + 3] = g.d ? 255 - g.d[i] * 255 : al[1][3] ?? 255; }
    const v = b.v, flip = M.determinant() < 0; let k = b.nv * 8;
    for (let i = 0; i < nv; i++, k += 8) {
      const x = g.p[i * 3], y = g.p[i * 3 + 1], z = g.p[i * 3 + 2], a = g.n[i * 3], c = g.n[i * 3 + 1], d = g.n[i * 3 + 2];
      const X = v[k] = e[0] * x + e[4] * y + e[8] * z + e[12], Y = v[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13], Z = v[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      let nx = e[0] * a + e[4] * c + e[8] * d, ny = e[1] * a + e[5] * c + e[9] * d, nz = e[2] * a + e[6] * c + e[10] * d; const l = Math.hypot(nx, ny, nz) || 1; v[k + 3] = nx /= l; v[k + 4] = ny /= l; v[k + 5] = nz /= l;
      if (mode === 'world') { const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz); if (ay >= ax && ay >= az) { v[k + 6] = X; v[k + 7] = -Z; } else if (ax > az) { v[k + 6] = nx > 0 ? -Z : Z; v[k + 7] = Y; } else { v[k + 6] = nz > 0 ? X : -X; v[k + 7] = Y; } }
      else { const uu = g.u[i * 2], vv = g.u[i * 2 + 1]; v[k + 6] = (o.rot ? vv : uu) + ou; v[k + 7] = (o.rot ? uu : vv) + ov; }
    }
    const I = b.i, base = b.nv; let q = b.ni; for (let i = 0; i < g.i.length; i += 3) { I[q++] = g.i[i] + base; I[q++] = g.i[i + (flip ? 2 : 1)] + base; I[q++] = g.i[i + (flip ? 1 : 2)] + base; }
    b.nv += nv; b.ni = q; return this;
  }
  // Low tier stand-in for a pile of small parts that no longer cast one by one.
  shadowBox(w, h, d, p, o = {}) { return this.proxy ? this.caster(boxPrim(w, h, d, 0), _m2.multiplyMatrices(this.mat, this.xf([p[0], p[1] + h / 2, p[2]], o))) : this; }
  shadowBar(a, b, w) { if (!this.proxy) return this; const A = _x.set(...a), z = _z.set(...b).sub(A), l = z.length(), M = new THREE.Matrix4().compose(A.addScaledVector(z, .5), new THREE.Quaternion().setFromUnitVectors(UP, z.normalize()), new THREE.Vector3(1, 1, 1)), g = boxPrim(w, l, w, 0); g.i = g.i.filter((_, k) => k < 12 || k >= 24); return this.caster(g, M.premultiply(this.mat)); }
  // Draws fn without shadows on the low tier and lets stand(b) add plain stand-ins; elsewhere fn casts by itself.
  cast(fn, stand) { if (!this.proxy) { fn(this); return this; } this.noShadow(fn); stand?.(this); return this; }
  caster(g, M) { const e = M.elements, nv = g.p.length / 3, P = this.buf(`shadow|${shadowCell(e[12], e[14])}|0`), flip = M.determinant() < 0; P.need(nv, g.i.length); for (let i = 0, k = P.nv * 8; i < nv; i++, k += 8) { const x = g.p[i * 3], y = g.p[i * 3 + 1], z = g.p[i * 3 + 2]; P.v[k] = e[0] * x + e[4] * y + e[8] * z + e[12]; P.v[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P.v[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; } for (let i = 0; i < g.i.length; i += 3) { P.i[P.ni++] = g.i[i] + P.nv; P.i[P.ni++] = g.i[i + (flip ? 2 : 1)] + P.nv; P.i[P.ni++] = g.i[i + (flip ? 1 : 2)] + P.nv; } P.nv += nv; return this; }
  buf(key, tint) { let b = this.bufs.get(key); if (!b) this.bufs.set(key, b = new Buf(tint)); return b; }
  xf(p, o) { return _m.compose(_v.set(...p), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), _s); }
  // p is the centre of the base, or of the volume with o.mid
  box(name, [w, h, d], [x, y, z], o = {}) { const c = o.c ?? Math.min(.02, Math.min(w, h, d) * .18); const g = boxPrim(w, h, d, this.flat ? 0 : c); if (WOOD.test(name) && o.uv !== 'world') grain(g); return this.add(g, name, this.xf([x, o.mid ? y : y + h / 2, z], o), o); }
  // axis 'y': p is the base centre; 'x'/'z': p is the centre
  cyl(name, r, h, p, o = {}) {
    const c = low && r < .25 ? 0 : o.c ?? Math.min(.012, r * .2, h * .2), r2 = o.r2 ?? r, seg = o.seg ?? Math.max(6, Math.min(20, Math.round(8 + r * 16))), prof = o.open ? [[r, -h / 2], [r2, h / 2]] : c > 0 ? [[0, -h / 2], [r - c, -h / 2], [r, -h / 2 + c], [r2, h / 2 - c], [r2 - c, h / 2], [0, h / 2]] : [[0, -h / 2], [r, -h / 2], [r2, h / 2], [0, h / 2]], ax = o.axis || 'y';
    return this.add(lathePrim(prof, seg), name, this.xf([p[0], ax === 'y' && !o.mid ? p[1] + h / 2 : p[1], p[2]], ax === 'x' ? { rz: -Math.PI / 2, ry: o.ry || 0 } : ax === 'z' ? { rx: Math.PI / 2, ry: o.ry || 0 } : o), o);
  }
  lathe(name, prof, p, o = {}) { return this.add(lathePrim(prof, o.seg ?? 14, o), name, this.xf(p, o), o); }
  prism(name, pts, depth, p, o = {}) { return this.add(prismPrim(pts, depth, o), name, this.xf(p, o), o); }
  tube(name, pts, r, o = {}) { return this.add(tubePrim(pts, r, o.seg ?? (r > .06 ? 10 : r > .025 ? 7 : 5), o.bend ?? 0), name, null, o); }
  plane(name, w, h, p, o = {}) { return this.add(planePrim(w, h, o.two), name, this.xf(p, o), o); }
  corr(name, w, h, p, o = {}) { return this.add(corrugatedPrim(w, h, o), name, this.xf(p, o), o); }
  // Structural member between two points. profile: 'box' | 'I' | 'L' | 'C' | 'tube'
  beam(name, a, b, w, h = w, o = {}) {
    const A = _x.set(...a), B = _y.set(...b), len = A.distanceTo(B), dir = _z.subVectors(B, A).normalize(), up = Math.abs(dir.y) > .98 ? new THREE.Vector3(0, 0, 1) : UP, side = new THREE.Vector3().crossVectors(up, dir).normalize(), u2 = new THREE.Vector3().crossVectors(dir, side), M = new THREE.Matrix4().makeBasis(side, u2, dir.clone()).setPosition((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
    if (o.roll) M.multiply(new THREE.Matrix4().makeRotationZ(o.roll));
    const t = o.t ?? Math.max(.01, Math.min(w, h) * .12), W = w / 2, H = h / 2, pf = o.profile || 'box'; let g;
    if (pf === 'I') g = prismPrim([[-W, -H], [W, -H], [W, -H + t], [t / 2, -H + t], [t / 2, H - t], [W, H - t], [W, H], [-W, H], [-W, H - t], [-t / 2, H - t], [-t / 2, -H + t], [-W, -H + t]], len);
    else if (pf === 'L') g = prismPrim([[-W, -H], [W, -H], [W, -H + t], [-W + t, -H + t], [-W + t, H], [-W, H]], len);
    else if (pf === 'C') g = prismPrim([[-W, -H], [W, -H], [W, -H + t], [-W + t, -H + t], [-W + t, H - t], [W, H - t], [W, H], [-W, H]], len);
    else if (pf === 'tube') { g = lathePrim(o.open || (low && W < .06) ? [[W, -len / 2], [W, len / 2]] : [[0, -len / 2], [W, -len / 2], [W, len / 2], [0, len / 2]], o.seg ?? 8); M.multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)); }
    else g = boxPrim(w, h, len, o.c ?? (this.flat ? 0 : Math.min(.015, Math.min(w, h) * .15))); if (pf === 'box' && WOOD.test(name)) grain(g);
    return this.add(g, name, M, o);
  }
  // Collision box in the current frame. walk: its top is a nav floor; otherwise nav treats it as an unwalkable block.
  solid(w, h, d, x, y, z, o = {}) {
    const M = _m2.multiplyMatrices(this.mat, this.xf([x, o.mid ? y : y + h / 2, z], o)), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), sc = new THREE.Vector3(); M.decompose(pos, quat, sc);
    const s = { pos, quat, half: new THREE.Vector3(w / 2, h / 2, d / 2), surf: o.surf || 'concrete', walk: !!o.walk, nav: o.nav !== false, collide: o.collide !== false, cover: o.cover, clip: !!o.clip }; this.solids.push(s); return s;
  }
  // Sloped floor from the low edge a to the high edge b, `w` wide; also used under stairs so feet glide.
  ramp(a, b, w, o = {}) { const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), th = o.th ?? .2, yaw = Math.atan2(b[0] - a[0], b[2] - a[2]), pitch = -Math.asin((b[1] - a[1]) / L); const n = [Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), Math.cos(yaw) * Math.sin(pitch)]; return this.solid(w, th, L, (a[0] + b[0]) / 2 - n[0] * th / 2, (a[1] + b[1]) / 2 - n[1] * th / 2, (a[2] + b[2]) / 2 - n[2] * th / 2, { mid: true, ry: yaw, rx: pitch, walk: true, surf: o.surf }); }
  // resolve(name) -> material
  bake(resolve, { noShadow = [], split = 26000, cell = 15000 } = {}) {
    const group = new THREE.Group(), near = group.userData.near = []; let tris = 0;
    // materials with little geometry are not worth splitting by cell
    const fold = (id, limit) => { const total = new Map(); for (const [k, b] of this.bufs) if (!k.endsWith('|2')) total.set(id(k), (total.get(id(k)) || 0) + b.ni / 3); for (const [k, b] of [...this.bufs]) { const t = id(k); if (k.endsWith('|2') || k.startsWith('shadow') || k === t || total.get(t) > limit) continue; let a = this.bufs.get(t); if (!a) a = this.buf(t, !!b.c); a.need(b.nv, b.ni); if (b.c) a.c.set(b.c.subarray(0, b.nv * 4), a.nv * 4); a.v.set(b.v.subarray(0, b.nv * 8), a.nv * 8); for (let i = 0; i < b.ni; i++) a.i[a.ni + i] = b.i[i] + a.nv; a.nv += b.nv; a.ni += b.ni; this.bufs.delete(k); } };
    fold((k) => { const [n, , d] = k.split('|'); return `${n}|all|${d}`; }, split); fold((k) => { const [n, c, d] = k.split('|'), q = c.split(',').map(Number); return q.length < 2 ? k : `${n}|${q.map((v) => Math.floor(v / 2) + .5)}|${d}`; }, cell);
    for (const [key, b] of this.bufs) {
      const [name, , det] = key.split('|'), pos = new Float32Array(b.nv * 3), nor = new Float32Array(b.nv * 3), uv = new Float32Array(b.nv * 2), v = b.v;
      for (let i = 0; i < b.nv; i++) { pos.set([v[i * 8], v[i * 8 + 1], v[i * 8 + 2]], i * 3); nor.set([v[i * 8 + 3], v[i * 8 + 4], v[i * 8 + 5]], i * 3); uv.set([v[i * 8 + 6], v[i * 8 + 7]], i * 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(b.nv > 65535 ? b.i.slice(0, b.ni) : Uint16Array.from(b.i.subarray(0, b.ni)), 1)); g.computeBoundingSphere(); g.computeBoundingBox();
      if (b.c) g.setAttribute('color', new THREE.BufferAttribute(b.c.slice(0, b.nv * 4), 4, true));
      if (name === 'shadow') { group.add(shadowProxy(g, key)); continue; }
      const m = new THREE.Mesh(g, resolve(name)); m.name = key; if (det === '2') near.push(m); m.castShadow = !this.proxy && det === '0' && !noShadow.includes(name); m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m); tris += b.ni / 3;
    }
    group.userData.tris = tris; this.bufs.clear(); return group;
  }
}

// Drawn by the shadow passes only: an empty draw range everywhere else costs no draw call.
const PROXY = new THREE.MeshBasicMaterial({ name: 'world_shadow', color: 0x6a665e });
export function shadowProxy(g, name, m = new THREE.Mesh(g, PROXY)) {
  g.deleteAttribute('normal'); g.deleteAttribute('uv'); m.material = PROXY; m.name = name; m.castShadow = true; m.matrixAutoUpdate = false; g.drawRange.count = -1;
  m.onBeforeShadow = () => { g.drawRange.count = Infinity; }; m.onAfterShadow = () => { g.drawRange.count = -1; };
  m.onBeforeRender = (r, s, cam) => { g.drawRange.count = cam.isOrthographicCamera ? Infinity : -1; }; m.onAfterRender = () => { g.drawRange.count = -1; }; return m;
}
