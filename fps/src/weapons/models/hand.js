import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SDF_GLSL, AO_GLSL, fbmTile, noiseTile, cellTile } from './materials.js';
import { makeRng } from '../../core/rng.js';
// Turns the bare anatomical hand into a tactical glove: subdivided skin, sculpted armour and padding, baked height/colour/roughness.
const { Vector3, Quaternion, Matrix4 } = THREE, F = ['index', 'middle', 'ring', 'pinky'], sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
export const CHAIN = [['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'], ...F.map((f) => ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map((s) => `${f}-finger-${s}`))];

function loop(P, W, T, U) {   // one level of Loop subdivision; P: [x,y,z], W: dense weights, T: triangles, U: per-corner uv
  const n = P.length, E = new Map(), key = (a, b) => (a < b ? a * n + b : b * n + a), nb = Array.from({ length: n }, () => new Set()), bd = Array.from({ length: n }, () => []);
  for (const t of T) for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], c = t[(k + 2) % 3], q = key(a, b); let e = E.get(q); if (!e) E.set(q, e = { a, b, o: [] }); e.o.push(c); nb[a].add(b); nb[b].add(a); }
  for (const e of E.values()) if (e.o.length === 1) { bd[e.a].push(e.b); bd[e.b].push(e.a); }
  const D = W[0].length, comb = (A, list) => { const l = A[0].length, r = new Array(l).fill(0); for (const [i, w] of list) for (let k = 0; k < l; k++) r[k] += A[i][k] * w; return r; }, NP = [], NW = []; void D;
  for (let i = 0; i < n; i++) { let l; if (bd[i].length === 2) l = [[i, .75], [bd[i][0], .125], [bd[i][1], .125]]; else { const k = nb[i].size, be = k === 3 ? 3 / 16 : 3 / (8 * k); l = [[i, 1 - k * be]]; for (const j of nb[i]) l.push([j, be]); } NP.push(comb(P, l)); NW.push(comb(W, l)); }
  for (const e of E.values()) { e.i = NP.length; const l = e.o.length === 2 ? [[e.a, .375], [e.b, .375], [e.o[0], .125], [e.o[1], .125]] : [[e.a, .5], [e.b, .5]]; NP.push(comb(P, l)); NW.push(comb(W, [[e.a, .5], [e.b, .5]])); }
  const NT = [], NU = [], m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; T.forEach((t, i) => { const [a, b, c] = t, ab = E.get(key(a, b)).i, bc = E.get(key(b, c)).i, ca = E.get(key(c, a)).i, [u, v, w] = U[i], uv = m(u, v), vw = m(v, w), wu = m(w, u); NT.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]); NU.push([u, uv, wu], [uv, v, vw], [wu, vw, w], [uv, vw, wu]); });
  return [NP, NW, NT, NU];
}
const normals = (P, T) => { const N = P.map(() => [0, 0, 0]); for (const [a, b, c] of T) { const p = P[a], q = P[b], r = P[c], u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const i of [a, b, c]) for (let k = 0; k < 3; k++) N[i][k] += n[k]; } for (const n of N) { const l = Math.hypot(...n) || 1; n[0] /= l; n[1] /= l; n[2] /= l; } return N; };
function noise3(seed) { const p = new Uint8Array(512), r = makeRng(seed); for (let i = 0; i < 256; i++) p[i] = i; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } p.copyWithin(256, 0, 256); const f = (t) => t * t * (3 - 2 * t); return (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), a = f(x - X), b = f(y - Y), c = f(z - Z), h = (i, j, k) => p[p[p[(X + i) & 255] + ((Y + j) & 255)] + ((Z + k) & 255)] / 255; const L = mix; return L(L(L(h(0, 0, 0), h(1, 0, 0), a), L(h(0, 1, 0), h(1, 1, 0), a), b), L(L(h(0, 0, 1), h(1, 0, 1), a), L(h(0, 1, 1), h(1, 1, 1), a), b), c); }; }
const rbox = (x, y, hx, hy, r) => { const a = Math.abs(x) - hx + r, b = Math.abs(y) - hy + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r; };
const COL = { shell: [.0135, .0135, .0137], cloth: [.0140, .0138, .0134], tan: [.088, .066, .042], palm: [.0205, .0195, .0182], strap: [.021, .021, .0205], stitch: [.072, .062, .048], tag: [.35, .33, .29] };

// Glove design as a function of the rest-pose surface point (millimetres).
function gloveField(J) {
  const nz = noise3(31), nz2 = noise3(57), seg = J.map((c) => { let a = 0; const o = []; for (let i = 0; i < c.length - 1; i++) { const d = c[i + 1].p.clone().sub(c[i].p), l = d.length(); o.push({ p: c[i].p, d: d.divideScalar(l), l, up: c[i].up, a: a }); a += l; } const a1 = o[0].l; for (const s of o) s.a -= a1; return o; });
  const v = new Vector3(), R = { h: 0, macro: 0, col: [0, 0, 0], rough: .8, type: 0 };
  return (x, y, z, nx, ny, nzr, fine = true) => {
    let best = 1e9, fi = 0, S = null, tt = 0; for (let i = 0; i < 5; i++) for (const s of seg[i]) { v.set(x - s.p.x, y - s.p.y, z - s.p.z); const t = Math.min(s.l, Math.max(s === seg[i][0] && i ? -30 : 0, v.dot(s.d))), dx = v.x - s.d.x * t, dy = v.y - s.d.y * t, dz = v.z - s.d.z * t, d = dx * dx + dy * dy + dz * dz; if (d < best) { best = d; fi = i; S = s; tt = t; } }
    const a = S.a + tt, up = S.up, sx = S.d.y * up.z - S.d.z * up.y, sy = S.d.z * up.x - S.d.x * up.z, sz = S.d.x * up.y - S.d.y * up.x, l = (x - S.p.x - S.d.x * tt) * sx + (y - S.p.y - S.d.y * tt) * sy + (z - S.p.z - S.d.z * tt) * sz, dn = nx * up.x + ny * up.y + nzr * up.z, C = seg[fi], L1 = C[1].l, L2 = C[2] ? C[2].l : 0, finger = sm(2, 14, a), thumb = fi === 0, back = nx;
    let h = 0, macro = 0, col = dn > -.18 ? COL.cloth : COL.palm, rough = .82, type = dn > -.18 ? 0 : 1; const wr = nz(x * .11, y * .16, z * .11), w2 = nz2(x * .3, y * .42, z * .3);
    const seam = (d, w = .55) => { h -= .55 * Math.exp(-(d * d) / (w * w)); const e = Math.abs(d) - 1.7; if (fine && Math.abs(e) < .42 && Math.sin((x + y * 1.7 + z) * 2.6) > -.3) { h += .28; col = COL.stitch; } };
    // cloth folds: fine ripples everywhere, tight creases over the knuckle joints
    h += (Math.abs(wr - .5) * 2 - .5) * .7 * (1 - finger * .5) + (w2 - .5) * .35;
    for (const [q, k] of thumb ? [[0, 1], [L1, 1]] : [[L1, 1], [L1 + L2, .8]]) for (const o of [-3.4, 0, 3.4]) h -= .42 * k * Math.exp(-(((a - q - o + (wr - .5) * 2) / .75) ** 2)) * (dn > 0 ? 1 : 1.5);
    macro = .75 + finger * .3;
    if (a < 6 && y < 40) { // loose cloth: directional gathers over the web, thenar and wrist
      const loose = sm(6, -8, a) * (dn > -.18 ? 1 : .5), r1 = 1 - Math.abs(2 * nz(x * .030 + 3, y * .064 + z * .022, z * .030) - 1), r2 = 1 - Math.abs(2 * nz2(x * .05 + y * .03, y * .085 - z * .05, z * .05) - 1), q = nz(x * .03 + 9, y * .03, z * .03 + 4), f = (sm(.60, 1., r1) * 1.7 * sm(.3, .6, q) + sm(.70, 1., r2) * .8 * sm(.62, .35, q) - .5) * loose; macro += f; h += f * .45;
      const sh = sm(19, 25, y) * sm(37, 33, y), g = Math.sin((z * 1.25 + x * .9 + (wr - .5) * 5)) * .24 * sh; macro += g * .5; h += g; }
    const wrist = y > 36;
    if (!wrist) {
      if (dn > -.18) seam((dn + .12) * 9, .5); 
      // fingertip caps
      const tip = C[C.length - 1], ct = a - tip.a - tip.l * .12; if (a > tip.a - 4 && dn > -.18) { if (ct > 0) { col = thumb || fi === 1 ? COL.palm : COL.cloth; type = 1; rough = .74; } seam(ct); }
      if (thumb && a < 4) { const e = rbox(a + 17, l, 15, 8.6, 5), m = sm(.6, -.9, e) * sm(.0, .3, dn); if (m > 0) { macro += .8 * m; h += .8 * m; if (m > .4) { col = [.030, .0287, .0268]; type = 1; rough = .78; const c = (((a + 90) % 5.2) - 2.6) / .8; h -= .85 * Math.exp(-(c * c)); macro -= .3 * Math.exp(-(c * c) * .4); } } else if (e < 3 && dn > .0) seam(e - 1.5, .5); }
      if (!thumb) {
        // knuckle bow: one moulded shell with a dome over each metacarpal head
        const cl = a + 1 - Math.abs(l) * .16, d = Math.min(rbox(cl, l, 11.5, 8.6, 5), rbox(a + 4 + (fi - 2.4) * 0, 0, 5.2, 9, 3)), on = sm(-.05, .22, dn) * sm(.15, .4, back + (dn > .5 ? .3 : 0)), k = sm(.4, -1.3, d) * on;
        if (k > 0) { const dome = Math.max(0, 1 - (cl / 13) ** 2 - (l / 12) ** 2); const sh = 2.0 + 2.3 * dome; macro += sh * k; h += sh * k; if (k > .35) { col = COL.shell; type = 2; rough = .50; h -= .75 * Math.exp(-(((d + 3.1) / .5) ** 2)); if (Math.abs(l) < 4.6) for (const o of [-4.2, 0, 4.2]) h -= .7 * Math.exp(-(((cl - o) / .55) ** 2)); } }
        for (const [q, hl, hw, H] of [[L1 * .53, L1 * .235, 5.6, 1.7], [L1 + L2 * .5, L2 * .27, 5.0, 1.4]]) { const e = rbox(a - q, l, hl, hw, 2.4), m = sm(.5, -.9, e) * sm(.1, .4, dn); if (m > 0) { macro += H * m; h += H * m; if (m > .4) { col = COL.shell; type = 2; rough = .54; const g = (a - q) / (hl * .52); h -= .6 * Math.exp(-((Math.abs(g - Math.round(Math.max(-1, Math.min(1, g)))) * hl * .52 - 0) ** 2 < 0 ? 0 : (((Math.abs(((a - q + hl * 3) % (hl * .62)) - hl * .31)) / .5) ** 2))); } } else if (e < 2.6 && dn > .1) seam(e - 1.3, .45); }
        // back-of-hand pad, set in tan with moulded chevrons
        const u = z - 14, w = y - 9, e = rbox(w + u * .05, u, 17.5, 19.5, 6), m = sm(.7, -1.1, e) * sm(.35, .7, back); if (m > 0 && a < -14) { macro += 1.3 * m; h += 1.3 * m; if (m > .3) { col = COL.tan; type = 0; rough = .86; const c = w + Math.abs(u) * .55, cw = ((c % 7) + 7) % 7; if (Math.abs(u) < 14.5 && w > -13 && w < 6) h += .8 * sm(1.0, 2.0, Math.min(cw, 7 - cw)) - .4; if (rbox(w - 11.5, u, 3.6, 9, 1) < 0) { col = COL.shell; type = 2; rough = .5; h += .35; if (Math.abs(w - 11.5) < 1.5 && Math.abs(u) < 6.5 && Math.sin(u * 2.9) > -.35) { col = COL.tag; h += .25; } } } } if (e < 3.2 && e > -.2 && back > .4 && a < -13) seam(e - 1.5, .5);
      } else { const q = L1 * .02 + 1, e = rbox(a - L1 * .46, l, L1 * .30, 6.4, 3), m = sm(.6, -1, e) * sm(.1, .45, dn); void q; if (m > 0) { macro += 1.6 * m; h += 1.6 * m; if (m > .4) { col = COL.shell; type = 2; rough = .54; h -= .6 * Math.exp(-(((((a + 90) % 6.4) - 3.2) / .55) ** 2)); } } else if (e < 2.8 && dn > .1) seam(e - 1.4, .45); }
      if (dn < -.18) { const g = Math.min(rbox(y + 14, z - 20, 13, 21, 7), thumb && a > -26 ? rbox(a - 8, l, 20, 8, 5) : 9, !thumb && a > 8 ? rbox(l, 0, 5.4, 1, 1) : 9); if (g < 0) { h += .35 * sm(0, -.8, g); const hx = Math.hypot(((y * 1.0 + 200) % 3) - 1.5, ((z + (Math.floor((y + 200) / 3) % 2) * 1.5 + 200) % 3) - 1.5); h += .28 * sm(1.1, .7, hx); rough = .7; col = [.03, .029, .028]; } if (g < 1.6 && g > .2) seam(g - .9, .4); }
    } else {
      const e = Math.abs(y - 52) - 9.5, m = sm(.5, -.6, e); macro += 1.7 * m; h += 1.7 * m; if (m > .4) { col = COL.strap; type = 3; rough = .9; h -= .5 * Math.exp(-(((Math.abs(y - 52) - 8.2) / .45) ** 2)); const t = rbox(y - 52, z - 16, 7.6, 15, 3), tm = sm(.5, -.6, t) * sm(0, .5, nx); if (tm > 0) { macro += 1.3 * tm; h += 1.3 * tm; type = 2; rough = .52; col = COL.shell; if (z > 20 && z < 29) h -= .6 * sm(.7, .2, Math.abs(((z * 1 + 60) % 3) - 1.5)); if (rbox(y - 52, z - 10, 3.2, 6.5, 1) < 0 && fine) { col = COL.tan; h += .3; } } } else seam(e - 1.8, .5);
    }
    R.h = h; R.macro = macro; R.col = col; R.rough = rough; R.type = type; R.dn = dn; R.fi = fi; R.a = a; R.d = Math.sqrt(best); R.x = S.p.x + S.d.x * tt; R.y = S.p.y + S.d.y * tt; R.z = S.p.z + S.d.z * tt; R.L1 = L1; R.L2 = L2; R.end = C[C.length - 1].a + C[C.length - 1].l; return R;
  };
}

function bake(P, N, T, U, field, S) {
  const HH = new Float32Array(S * S), MM = new Float32Array(S * S), C = new Uint8Array(S * S * 4), R = new Uint8Array(S * S * 4), on = new Uint8Array(S * S), grime = noise3(9);
  for (let i = 0; i < T.length; i++) { const [a, b, c] = T[i], uv = U[i], x0 = uv[0][0] * S, y0 = uv[0][1] * S, x1 = uv[1][0] * S, y1 = uv[1][1] * S, x2 = uv[2][0] * S, y2 = uv[2][1] * S, A = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (Math.abs(A) < 1e-6) continue;
    const p = P[a], q = P[b], r = P[c], ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2], ar = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx), mm = Math.sqrt(ar / Math.abs(A)) * 1000, n0 = N[a], n1 = N[b], n2 = N[c];
    for (let y = Math.max(0, Math.floor(Math.min(y0, y1, y2) - 1)); y <= Math.min(S - 1, Math.ceil(Math.max(y0, y1, y2) + 1)); y++) for (let x = Math.max(0, Math.floor(Math.min(x0, x1, x2) - 1)); x <= Math.min(S - 1, Math.ceil(Math.max(x0, x1, x2) + 1)); x++) { const px = x + .5, py = y + .5, w1 = ((px - x0) * (y2 - y0) - (x2 - x0) * (py - y0)) / A, w2 = ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0)) / A, w0 = 1 - w1 - w2, o = x + y * S; if (w0 < -.001 || w1 < -.001 || w2 < -.001 || on[o]) continue;
      const X = (p[0] * w0 + q[0] * w1 + r[0] * w2) * 1000, Y = (p[1] * w0 + q[1] * w1 + r[1] * w2) * 1000, Z = (p[2] * w0 + q[2] * w1 + r[2] * w2) * 1000, f = field(X, Y, Z, n0[0] * w0 + n1[0] * w1 + n2[0] * w2, n0[1] * w0 + n1[1] * w1 + n2[1] * w2, n0[2] * w0 + n1[2] * w1 + n2[2] * w2);
      on[o] = 1; HH[o] = f.h; MM[o] = mm; const g = grime(X * .05, Y * .05, Z * .05), g2 = grime(X * .5 + 9, Y * .5, Z * .5), dirt = sm(.60, .9, g * .75 + g2 * .25) * .22, k = .82 + .36 * g2 * g; for (let j = 0; j < 3; j++) C[o * 4 + j] = Math.sqrt(mix(f.col[j] * k, [.05, .043, .035][j], dirt)) * 255; C[o * 4 + 3] = 255; R[o * 4 + 1] = Math.min(255, mix(f.rough + (g2 - .5) * .16, .92, dirt) * 255); R[o * 4 + 2] = f.type * 85; } }
  // spread past island borders, then cavity and normals from the height field
  for (let k = 0; k < 6; k++) { const src = on.slice(); for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) { const o = x + y * S; if (src[o]) continue; for (const d of [1, -1, S, -S]) if (src[o + d]) { on[o] = 1; HH[o] = HH[o + d]; MM[o] = MM[o + d]; for (let j = 0; j < 4; j++) { C[o * 4 + j] = C[(o + d) * 4 + j]; R[o * 4 + j] = R[(o + d) * 4 + j]; } break; } } }
  const Nm = new Uint8Array(S * S * 4), at = (x, y) => HH[Math.min(S - 1, Math.max(0, x)) + Math.min(S - 1, Math.max(0, y)) * S];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = x + y * S; if (!on[o]) { Nm[o * 4] = Nm[o * 4 + 1] = 128; Nm[o * 4 + 2] = 255; R[o * 4] = 255; continue; } const mm = MM[o] || .2, dx = (at(x + 1, y) - at(x - 1, y)) / (2 * mm), dy = (at(x, y + 1) - at(x, y - 1)) / (2 * mm), q = 1 / Math.hypot(dx, dy, 1), rad = Math.round(1.6 / mm); Nm[o * 4] = (-dx * q * .5 + .5) * 255; Nm[o * 4 + 1] = (-dy * q * .5 + .5) * 255; Nm[o * 4 + 2] = (q * .5 + .5) * 255; Nm[o * 4 + 3] = 255; const av = (at(x + rad, y) + at(x - rad, y) + at(x, y + rad) + at(x, y - rad)) / 4 - HH[o]; R[o * 4] = 255 * Math.min(1, Math.max(.25, 1 - av * .85)); }
  const tex = (D) => { const t = new THREE.DataTexture(D, S, S); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
  return { map: tex(C), normal: tex(Nm), orm: tex(R) };
}
// Fabric micro-detail: 0 twill weave, 1 suede grain, 2 moulded rubber, 3 hook-and-loop
function clothArray() {
  const n = 256, D = new Uint8Array(n * n * 4 * 4), rng = makeRng(404), H = new Float32Array(n * n), w1 = noiseTile(rng, n, 128), f = fbmTile(rng, n, 16, 4), c = cellTile(rng, n, 44, .9), c2 = cellTile(rng, n, 60, .95), wr = (i) => (i + n) % n;
  const fn = [(x, y) => { const k = 16, cx = Math.floor(x / k), cy = Math.floor(y / k), a = Math.sin((x % k + .5) / k * Math.PI), b = Math.sin((y % k + .5) / k * Math.PI), up = (cx + cy) % 2; return (up ? a * (.6 + .4 * b) : b * (.6 + .4 * a)) * .7 + w1(x, y) * .22; }, (x, y) => { const [a, b] = c(x, y); return Math.min(1, (b - a) * 1.5) * .55 + f(x, y) * .3 + w1(x, y) * .2; }, (x, y) => f(x, y) * .3 + w1(x, y) * .12, (x, y) => { const [a] = c2(x, y); return Math.max(0, 1 - a * 1.1) * .8 + w1(x, y) * .35; }], K = [2.0, 2.0, .9, 3.4];
  for (let l = 0; l < 4; l++) { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) H[x + y * n] = fn[l](x, y); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = (H[wr(x + 1) + y * n] - H[wr(x - 1) + y * n]) * K[l], dy = (H[x + wr(y + 1) * n] - H[x + wr(y - 1) * n]) * K[l], m = 1 / Math.hypot(dx, dy, 1), o = (l * n * n + y * n + x) * 4; D[o] = (-dx * m * .5 + .5) * 255; D[o + 1] = (-dy * m * .5 + .5) * 255; D[o + 2] = Math.min(1, H[x + y * n]) * 255; D[o + 3] = 255; } }
  const t = new THREE.DataArrayTexture(D, n, n, 4); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
// Cloth material shared by gloves and sleeves; samples the gun volume for contact occlusion.
export function clothMaterial(tex, cloth, vol, repeat, o = {}) {
  const u = { tCloth: { value: cloth }, tSdf: { value: vol.tex }, uSdfMin: { value: vol.min }, uSdfInv: { value: vol.inv }, uToGun: { value: new Matrix4() }, uRep: { value: new THREE.Vector2(repeat[0], repeat[1]) }, uContact: { value: 1 } };
  const m = new THREE.MeshStandardMaterial({ map: tex.map, normalMap: tex.normal, roughnessMap: tex.orm, aoMap: tex.orm, roughness: 1, metalness: 0, ...o }); m.userData.u = u; m.customProgramCacheKey = () => 'vm-cloth';
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGP; varying vec3 vGN; uniform mat4 uToGun;').replace('#include <project_vertex>', '#include <project_vertex>\n{ mat4 g = uToGun * modelMatrix; vGP = (g * vec4(transformed, 1.)).xyz; vGN = mat3(g) * objectNormal; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vGP, vGN; uniform highp sampler2DArray tCloth; uniform vec2 uRep; uniform float uContact; ${SDF_GLSL} float gAO = 1.; vec4 cD, cE; float cT;`)
      .replace('#include <map_fragment>', `vec4 sm_ = texture2D(map, vMapUv); vec4 or_ = texture2D(roughnessMap, vMapUv); cT = floor(or_.b * 3. + .5); cD = texture(tCloth, vec3(vMapUv * uRep, cT)); cE = texture(tCloth, vec3(vMapUv * uRep * .37 + .13, cT)); diffuseColor.rgb = sm_.rgb * sm_.rgb * (cT == 2. ? 1. : (.42 + 1.05 * cD.b) * (.72 + .55 * cE.b));
  { vec3 gn = normalize(vGN); vec3 ql = (vGP - uSdfMin) * uSdfInv; float in_ = step(0., min(min(ql.x, ql.y), ql.z)) * step(max(max(ql.x, ql.y), ql.z), 1.); gAO = or_.r * mix(1., mix(1., sdfAO(vGP, gn), .92), in_ * uContact); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(or_.g + (.5 - cD.b) * .18, .2, 1.);')
      .replace('#include <normal_fragment_maps>', `vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2. - 1.; mapN.xy *= normalScale; mapN.xy += (cD.xy * 2. - 1.) * (cT == 2. ? .2 : .75) + (cE.xy * 2. - 1.) * (cT == 2. ? .0 : .45); normal = normalize(tbn * mapN);`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nif (cT != 2.) { material.specularColor *= .42; material.specularColorBlended *= .42; material.specularF90 *= .5; } else { material.specularColor *= .6; material.specularColorBlended *= .6; }')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n if (cT != 2.) { float fz = pow(1. - saturate(dot(normal, geometryViewDir)), 3.); reflectedLight.indirectDiffuse += irradiance * RECIPROCAL_PI * fz * .03; }`)
      .replace('#include <aomap_fragment>', AO_GLSL); };
  return m;
}

export async function loadHand(url, sleeveUrl, size = 1024) {
  const sl = await loadSleeve(sleeveUrl);
  const g = await new GLTFLoader().loadAsync(url); let sk; g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (o.isSkinnedMesh) sk = o; });
  const G = sk.geometry, pa = G.attributes.position, ua = G.attributes.uv, ji = G.attributes.skinIndex, jw = G.attributes.skinWeight, ix = G.index, nb = sk.skeleton.bones.length, map = new Map(), id = []; let P = [], W = [];
  for (let i = 0; i < pa.count; i++) { const k = `${pa.getX(i).toFixed(5)},${pa.getY(i).toFixed(5)},${pa.getZ(i).toFixed(5)}`; let j = map.get(k); if (j === undefined) { map.set(k, j = P.length); P.push([pa.getX(i), pa.getY(i), pa.getZ(i)]); const w = new Array(nb).fill(0); for (let q = 0; q < 4; q++) w[ji.getComponent(i, q)] += jw.getComponent(i, q); W.push(w); } id.push(j); }
  let T = [], U = []; for (let i = 0; i < ix.count; i += 3) { const v = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)], uv = v.map((j) => [ua.getX(j), ua.getY(j)]); if (uv.every((q) => q[0] < .3 && q[1] < .23)) continue; const t = v.map((j) => id[j]); if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue; T.push(t); U.push(uv); }
  { const used = new Map(), NP = [], NW = []; T = T.map((t) => t.map((i) => { if (!used.has(i)) { used.set(i, NP.length); NP.push(P[i]); NW.push(W[i]); } return used.get(i); })); P = NP; W = NW; }
  const names = sk.skeleton.bones.map((b) => b.name), rest = {}; sk.skeleton.bones.forEach((b) => { const p = new Vector3(), q = new Quaternion(), s = new Vector3(); b.matrixWorld.decompose(p, q, s); rest[b.name] = { p, q }; });
  const J = CHAIN.map((c) => c.map((n) => ({ p: rest[n].p.clone().multiplyScalar(1000), up: new Vector3(0, 1, 0).applyQuaternion(rest[n].q) }))), field = gloveField(J);
  [P, W, T, U] = loop(P, W, T, U); const N1 = normals(P, T), tex = bake(P, N1, T, U, field, size); [P, W, T, U] = loop(P, W, T, U); const N = normals(P, T);
  // even out the digits: tapered phalanges, bony joints, flat nail side and a full pad instead of the source mesh's beads
  const RAD = [[9.9, 9.3, 8.3], [8.3, 7.7, 7.1], [8.5, 7.9, 7.2], [8.0, 7.4, 6.8], [7.1, 6.5, 6.0]], bump = (x, w) => Math.exp(-((x / w) ** 2));
  P = P.map((p, i) => { const n = N[i], f = field(p[0] * 1000, p[1] * 1000, p[2] * 1000, ...n, false), t = f.fi === 0, a = f.a; if (p[1] > .02) { const k = 1 - .15 * sm(.022, .045, p[1]) * (1 - sm(.062, .075, p[1])); return [p[0] * k + (1 - k) * J[2][0].p.x * .001, p[1], p[2] * k + (1 - k) * .012]; }
    if (a < 3 || f.d < 2) return p; const r = RAD[f.fi], e = f.end, j2 = f.L1 + f.L2, q = a < f.L1 ? mix(r[0], r[1], a / f.L1) : mix(r[1], r[2], Math.min(1, (a - f.L1) / Math.max(1, e - f.L1)));
    let T = q * (1 + .075 * bump(a - f.L1, 5) + (t ? 0 : .05 * bump(a - j2, 4.5)) - .05 * bump(a - f.L1 * .55, 7)); T *= f.dn > .3 ? 1 - .10 * sm(e - 20, e - 8, a) : 1 + (f.dn < -.3 ? .06 * bump(a - (e - 9), 7) : 0); const u = (a - (e - T * 1.05)) / (T * 1.05); if (u > 0) T *= Math.sqrt(Math.max(.02, 1 - Math.min(1, u) ** 2.2));
    const k = mix(1, T / f.d, sm(3, t ? 20 : 15, a) * (1 - sm(e - 5, e - 1, a)) * .85), ax = f.x, ay = f.y, az = f.z; return [(ax + (p[0] * 1000 - ax) * k) / 1000, (ay + (p[1] * 1000 - ay) * k) / 1000, (az + (p[2] * 1000 - az) * k) / 1000]; });
  const NR = normals(P, T); for (let i = 0; i < N.length; i++) N[i] = NR[i];
  const Q = P.map((p, i) => { const n = N[i], m = field(p[0] * 1000, p[1] * 1000, p[2] * 1000, ...n, false).macro * .001; return [p[0] + n[0] * m, p[1] + n[1] * m, p[2] + n[2] * m]; }), N2 = normals(Q, T);
  // split per uv corner
  const vm = new Map(), op = [], on = [], ou = [], os = [], ow = [], oi = []; T.forEach((t, i) => t.forEach((v, k) => { const uv = U[i][k], key = v + ',' + uv[0].toFixed(5) + ',' + uv[1].toFixed(5); let j = vm.get(key); if (j === undefined) { vm.set(key, j = op.length / 3); op.push(...Q[v]); on.push(...[0, 1, 2].map((c) => N[v][c] * .72 + N2[v][c] * .28)); ou.push(...uv); const top = W[v].map((w, b) => [w, b]).sort((a, b) => b[0] - a[0]).slice(0, 4), s = top.reduce((a, b) => a + b[0], 0) || 1; os.push(...top.map((e) => e[1])); ow.push(...top.map((e) => e[0] / s)); } oi.push(j); }));
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(op, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(on, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(ou, 2)); geo.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(os, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(ow, 4)); geo.setIndex(oi);
  geo.normalizeNormals(); const inv = sk.skeleton.boneInverses.map((m) => m.clone()); G.dispose();
  return { geo, tex, cloth: clothArray(), names, rest, inverses: inv, sleeve: sleeveTextures(512, sl.cavity), sleeveGeo: sl.geo };
}

// Posable hand. Local rest frame: fingers -Y, back of the hand +X, thumb -Z, origin moved to the wrist joint. Left hands mirror X.
export const POSE_N = 21;
export class Hand {
  constructor(asset, mat, left) {
    this.left = left; this.group = new THREE.Group(); this.inner = new THREE.Group(); if (left) this.inner.scale.x = -1; this.group.add(this.inner); const w = asset.rest.wrist.p; this.inner.position.set(-w.x * (left ? -1 : 1), -w.y, -w.z);
    const bones = asset.names.map((n) => { const b = new THREE.Bone(); b.name = n; return b; }), by = this.by = Object.fromEntries(bones.map((b) => [b.name, b])), R = asset.rest; const par = { wrist: null }; for (const c of CHAIN) c.forEach((n, i) => { par[n] = i ? c[i - 1] : 'wrist'; });
    const I = new Quaternion(), rel = new Vector3(); this.restQ = {}; for (const n of asset.names) { const p = par[n]; if (!p) { this.inner.add(by[n]); by[n].position.copy(R[n].p); by[n].quaternion.copy(R[n].q); } else { by[p].add(by[n]); I.copy(R[p].q).invert(); by[n].position.copy(rel.copy(R[n].p).sub(R[p].p).applyQuaternion(I)); by[n].quaternion.copy(I).multiply(R[n].q); } this.restQ[n] = by[n].quaternion.clone(); }
    this.mesh = new THREE.SkinnedMesh(asset.geo, mat); this.mesh.bind(new THREE.Skeleton(bones, asset.inverses), new Matrix4()); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.inner.add(this.mesh); this.pose = new Float32Array(POSE_N); this.bendQ = new Quaternion(); this.metaP = CHAIN.map((c) => by[c[0]].position.clone()); this.wristInv = asset.rest.wrist.q.clone().invert();
  }
  // Lean the cuff: d is the forearm direction in the hand's local frame (+Y straight).
  bend(x, y, z, k) { _v.set(this.left ? -x : x, y, z).normalize().lerp(_u, 1 - k).normalize(); _q.setFromUnitVectors(_u, _v); this.bendQ.copy(this.wristInv).multiply(_q).multiply(_k.copy(this.wristInv).invert()); }
  // [thumb: cmcFlex, cmcAbduct, cmcTwist, mcp, ip] then per finger [mcp, spread, pip, dip], radians
  apply(p) {
    const b = this.by, r = this.restQ, C = CHAIN, k = this.bendQ;
    // the wrist bone leans with the forearm while the palm stays put, so the cuff bridges the joint
    b.wrist.quaternion.copy(r.wrist).multiply(k); _k.copy(k).invert(); for (let i = 0; i < 5; i++) { const m = b[C[i][0]]; m.position.copy(this.metaP[i]).applyQuaternion(_k); if (i) m.quaternion.copy(_k).multiply(r[C[i][0]]); } const set = (n, x, y = 0, z = 0) => { _e.set(-x, y, z, 'YXZ'); b[n].quaternion.copy(r[n]).multiply(_q.setFromEuler(_e)); };
    set(C[0][0], p[0], p[1], p[2]); b[C[0][0]].quaternion.premultiply(_k); set(C[0][1], p[3]); set(C[0][2], p[4]); for (let i = 0; i < 4; i++) { const k = 5 + i * 4, c = C[i + 1]; set(c[1], p[k], p[k + 1]); set(c[2], p[k + 2]); set(c[3], p[k + 3]); } if (p !== this.pose) this.pose.set(p);
  }
}
const _e = new THREE.Euler(), _q = new Quaternion(), _k = new Quaternion(), _v = new Vector3(), _u = new Vector3(0, 1, 0);

// Sleeve: a cloth simulation (build/sleeve.py) stored as a cuff-to-elbow grid of positions.
async function loadSleeve(url) {
  const b = await (await fetch(url)).arrayBuffer(), [rows, seg] = new Uint32Array(b, 0, 2), I = new Int16Array(b, 8), n = rows * seg, P = new Float32Array(n * 3), R = new Float32Array(n), C = new Float32Array(n), N = new Float32Array(n * 3), id = (j, i) => Math.min(rows - 1, Math.max(0, j)) * seg + ((i % seg) + seg) % seg;
  for (let i = 0; i < n * 3; i++) P[i] = I[i] / 32767 * .6; for (let i = 0; i < n; i++) R[i] = Math.hypot(P[i * 3], P[i * 3 + 2]) * 1000;
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { let s = 0, w = 0; for (let q = -5; q <= 5; q++) for (let p = -3; p <= 3; p++) { s += R[id(j + q, i + p)]; w++; } C[j * seg + i] = s / w - R[j * seg + i]; const a = id(j - 1, i) * 3, b1 = id(j + 1, i) * 3, c = id(j, i - 1) * 3, d = id(j, i + 1) * 3, ux = P[b1] - P[a], uy = P[b1 + 1] - P[a + 1], uz = P[b1 + 2] - P[a + 2], vx = P[d] - P[c], vy = P[d + 1] - P[c + 1], vz = P[d + 2] - P[c + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1, o = (j * seg + i) * 3; N[o] = x / l; N[o + 1] = y / l; N[o + 2] = z / l; }
  const cavity = (t, g) => { const y = t * (rows - 1), x = g / (Math.PI * 2) * seg, j = Math.floor(y), i = Math.floor(x), a = y - j, c = x - i; return mix(mix(C[id(j, i)], C[id(j, i + 1)], c), mix(C[id(j + 1, i)], C[id(j + 1, i + 1)], c), a); };
  const st = 2, p = [], nn = [], u = [], ix = [], M = Math.floor((rows - 1) / st), K = seg / st, w = K + 1;
  for (let j = -3; j <= M; j++) for (let i = 0; i <= K; i++) { const o = id(Math.max(0, j) * st, i * st) * 3, k = j < 0 ? [.97, .90, .84][-j - 1] : 1, dy = j < 0 ? [-.0006, .001, .016][-j - 1] : 0; p.push(P[o] * k, P[o + 1] + dy, P[o + 2] * k); const f = j < -1 ? -1 : 1; nn.push(N[o] * f, j === -1 ? -.8 : N[o + 1], N[o + 2] * f); u.push(i / K, Math.max(0, j) / M); }
  for (let j = 0; j < M + 3; j++) for (let i = 0; i < K; i++) { const a = j * w + i; ix.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); geo.setIndex(ix); geo.normalizeNormals(); return { geo, cavity };
}
function sleeveTextures(S, cavity) {
  const HH = new Float32Array(S * S), C = new Uint8Array(S * S * 4), R = new Uint8Array(S * S * 4), N = new Uint8Array(S * S * 4), n1 = noise3(81), n2 = noise3(82), n3 = noise3(83), LEN = 360, pal = [[.066, .070, .058], [.040, .044, .040], [.112, .100, .074], [.022, .024, .024]];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = x + y * S, t = (y + .5) / S, g = (x + .5) / S * Math.PI * 2, c = Math.cos(g), s = Math.sin(g), mm = t * LEN, gm = g * 40, wob = n2(c * 4, s * 4, t * 22) * .5 + n3(c * 11, s * 11, t * 60) * .5; let h = (n1(c * 9, s * 9, t * 40) - .5) * .7, col = pal[0], type = 0, rough = .88;
    const p1 = n1(c * 2.2 + 3, s * 2.2, t * 17) * .72 + wob * .28, p2 = n2(c * 2.6 + 7, s * 2.6, t * 21) * .72 + wob * .28, p3 = n3(c * 3.2, s * 3.2 + 5, t * 26) * .75 + wob * .25; if (p1 > .52) col = pal[1]; if (p2 > .60) col = pal[2]; if (p3 > .65) col = pal[3];
    const sg = gm - 3.9 * 40; if (Math.abs(sg) < 6) { h -= .6 * Math.exp(-((sg / .7) ** 2)); if (Math.abs(Math.abs(sg) - 3) < .5 && Math.sin(mm * 2.2) > -.3) { h += .3; col = [.10, .095, .075]; } } for (const q of [15, 17.6]) if (Math.abs(mm - q) < .45 && Math.sin(gm * 2.2) > -.3) { h -= .3; col = [.10, .095, .075]; } h -= .8 * Math.exp(-(((mm - 19.4) / .7) ** 2));
    const tb = rbox(mm - 9.5, ((gm + 125.66 - 20) % 251.3) - 125.66, 6.6, 27, 2.5); if (tb < 0) { h += 1.4 * sm(0, -1.2, tb); col = pal[3]; type = 3; rough = .92; if (tb > -2.2 && tb < -1.6 && Math.sin((mm + gm) * 2.4) > -.3) { h -= .3; col = [.09, .085, .07]; } }
    HH[o] = h; const gr = n2(c * 6, s * 6, t * 26), k = .78 + gr * .44; for (let j = 0; j < 3; j++) C[o * 4 + j] = Math.sqrt(col[j] * k) * 255; C[o * 4 + 3] = 255; R[o * 4] = 255 * (1 - .75 * sm(.2, 4.5, cavity(t, g))); R[o * 4 + 1] = Math.min(255, (rough + (gr - .5) * .12) * 255); R[o * 4 + 2] = type * 85; }
  const W = (i) => (i + S) % S, at = (x, y) => HH[W(x) + Math.min(S - 1, Math.max(0, y)) * S]; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = x + y * S, dx = (at(x + 1, y) - at(x - 1, y)) / (2 * 251 / S), dy = (at(x, y + 1) - at(x, y - 1)) / (2 * LEN / S), q = 1 / Math.hypot(dx, dy, 1), rd = 7, av = (at(x + rd, y) + at(x - rd, y) + at(x, y + rd) + at(x, y - rd)) / 4 - HH[o]; N[o * 4] = (-dx * q * .5 + .5) * 255; N[o * 4 + 1] = (-dy * q * .5 + .5) * 255; N[o * 4 + 2] = (q * .5 + .5) * 255; N[o * 4 + 3] = 255; R[o * 4] *= Math.min(1, Math.max(.4, 1 - av * .4)); }
  const tex = (D) => { const t = new THREE.DataTexture(D, S, S); t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }; return { map: tex(C), normal: tex(N), orm: tex(R) };
}
