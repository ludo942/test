import { surfPrim, boxPrim, lathePrim, lowDetail, VERTEX } from '../builder.js';
const FEET = [[1.06, .17], [.36, .17], [-.3, .17], [-.62, .15], [-1.1, .3]];
const PI = Math.PI, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;

// The hatter's window in the arcade: tailor's busts, hats on two shelves, coats on a rail, boxes and a price card under three small lamps.
// Light is worked out per vertex here. The colour alpha tells the display material which surfaces carry it: 0 cloth, 127 plain.
const COL = { felt_black: 0x2f2e31, felt_grey: 0x77736e, felt_brown: 0x64472f, felt_green: 0x3c4d3f, felt_wine: 0x5e3036, straw: 0xc4a672, ribbon: 0x18161a, ribbon_red: 0x702a2c, ribbon_cream: 0xd2c6a8, linen: 0xb9a988, shirt: 0xd4cebf, wool_navy: 0x333c4c, wool_char: 0x4d4a48, wool_camel: 0x8c6f4c, wool_plum: 0x4c3640, wood: 0x523522, wood_dark: 0x33231a, panel: 0x31483e, panel_lip: 0x3a5349, brass: 0x8f6d38, box_a: 0xc9bb9a, box_b: 0x643538, card: 0xf0e6cc, lamp: 0xffe2ac };
for (const n in COL) { const c = COL[n], l = (s) => { const v = (c >> s & 255) / 255; return Math.round((v < .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4) ** .5 * 255); }; VERTEX['ht_' + n] = ['display_v', [l(16), l(8), l(0)]]; }
const LAMPS = [-.95, 0, .95], LY = 2.86, LZ = -.14, EDGES = [1.75, 2.21]; // shelf fronts, which shade what stands under them
// bodies that stand between the lamps and what is behind them: x, y, z, half width, half height, half depth
const BODY = [...[[1.06, .26], [.36, .3], [-.3, .26]].flatMap(([x, l]) => [[x, .64 + l + .47, -.285, .2, .16, .13], [x, .64 + l + .2, -.285, .17, .26, .12]]), ...[1.12, .42, -.3, -.98].map((x) => [x, 1.85, -.31, .15, .06, .16]), ...[.8, .06, -.74].map((x) => [x, 2.33, -.31, .15, .07, .16]), [-1.12, 1.2, -.27, .27, .44, .11], [-.62, .8, -.24, .115, .16, .115]];
function clear(l, x, y, z) { let k = 1; for (const [a, b, c, u, v, w] of BODY) { if (b > 1.7 && y < 1.7) continue; const X = (x - a) / u, Y = (y - b) / v, Z = (z - c) / w; if (X * X + Y * Y + Z * Z < 1.35) continue; const dx = (l - x) / u, dy = (LY - y) / v, dz = (LZ - z) / w, t = -(X * dx + Y * dy + Z * dz) / (dx * dx + dy * dy + dz * dz); if (t <= .01 || t >= 1) continue; k *= .3 + .7 * clamp((Math.hypot(X + dx * t, Y + dy * t, Z + dz * t) - .72) * 1.7); } return k; }
function light(x, y, z, nx, ny, nz) { let s = (.07 + .04 * ny) * (.45 + .55 * clamp(nz + .35)); for (const l of LAMPS) { const dx = l - x, dy = LY - y, dz = .1 - z, d = Math.hypot(dx, dy, dz) || 1, c = dy / d; s += clamp((nx * dx + ny * dy + nz * dz) / d * .92 + .08) * (.08 + .92 * clamp((c - .45) * 2.6)) * 1.75 / (.5 + d * d) * clear(l, x, y, z); } for (const e of EDGES) if (y < e - .02) { const q = z - (.1 - .3 * (LY - y) / (LY - e)); s *= .34 + .66 * clamp(q * 7 + .5); } return clamp(s * (.62 + .38 * clamp((y - .64) * 5)) * .8); }

// f(angle 0 at the front, v) over a closed ring
const ring = (nu, nv, f) => surfPrim(nu, nv, (u, v) => f(u * 2 * PI, v));
const HATS = {
  fedora: { r: .098, h: .125, top: .84, brim: .07, dip: .022, curl: .02, dent: .034, pinch: .24 }, trilby: { r: .096, h: .115, top: .78, brim: .043, dip: .024, curl: .026, dent: .03, pinch: .3 },
  bowler: { r: .098, h: .12, top: .7, brim: .045, dip: -.004, curl: .03, round: 1 }, topper: { r: .096, h: .165, top: 1.05, brim: .052, dip: .004, curl: .026 },
  boater: { r: .1, h: .082, top: .98, brim: .072, dip: 0, curl: 0 }, cloche: { r: .1, h: .14, top: .74, brim: .05, dip: .05, curl: -.03, round: 1 },
};
function hat(k, nu, nv) {
  const H = HATS[k], nb = 3, N = nb + nv, crown = (a, t) => { // t 0 at the band, 1 at the centre of the top
    let r, y; if (H.round) { const q = t * PI / 2; r = H.r * mix(1, H.top, t * (1 - t) * 1.2) * Math.cos(q) ** .62; y = H.h * Math.sin(q); } else if (t < .62) { const q = t / .62; r = H.r * mix(1, H.top, q); y = (H.h - .008) * q; } else { const q = (t - .62) / .38; r = H.r * H.top * (1 - q) * (q < .2 ? .985 : 1); y = H.h; }
    const c = Math.cos(a), s = Math.sin(a), f = clamp((y / H.h - .35) * 1.7), side = Math.exp(-(((Math.abs(a > PI ? a - 2 * PI : a) - .62) / .34) ** 2)); if (H.pinch) r *= 1 - H.pinch * f * side * (t < .8 ? 1 : .5);
    const x = s * r * .93, z = c * r * 1.1; if (H.dent) y -= H.dent * Math.exp(-((x / .036) ** 2)) * clamp((y / H.h - .75) * 4) * (.75 + .25 * c) - (H.dent * .25) * clamp((y / H.h - .75) * 4) * Math.exp(-(((Math.abs(x) - .052) / .02) ** 2)); return [x, y + .006, z]; };
  return ring(nu, N, (a, v) => { const j = Math.round(v * N); if (j > nb) return crown(a, (j - nb) / nv); const q = [0, 1, .96, 0][j], w = H.r + H.brim * q, c = Math.cos(a), s = Math.sin(a), up = H.curl * q * q * s * s - H.dip * q * q * (c > 0 ? c * c : c * c * -.35); return [s * w * .95, up + (j > 1 ? .006 : 0), c * w * 1.09]; });
}
const band = (k, nu) => { const H = HATS[k]; return ring(nu, 1, (a, v) => { const r = H.r * (1.012 - .02 * v) + .0015; return [Math.sin(a) * r * .935, .008 + v * .03, Math.cos(a) * r * 1.105]; }); };

// half width, half depth and forward offset of a tailor's bust, by height
const MAN = [[0, .15, .108, 0], [.1, .163, .116, .002], [.2, .15, .108, .006], [.28, .142, .104, .01], [.36, .155, .113, .016], [.44, .178, .122, .02], [.51, .196, .118, .014], [.56, .198, .1, .004], [.6, .17, .082, -.004], [.63, .115, .068, -.008], [.65, .068, .06, -.006], [.7, .058, .055, 0], [.72, .05, .048, .002], [.725, 0, 0, .002]];
const LADY = [[0, .152, .118, 0], [.08, .168, .125, 0], [.17, .15, .108, .002], [.26, .112, .085, .004], [.33, .122, .092, .012], [.41, .146, .122, .03], [.46, .148, .118, .026], [.53, .164, .09, .002], [.58, .15, .07, -.006], [.61, .085, .058, -.008], [.635, .052, .05, -.004], [.7, .046, .045, .002], [.715, .04, .038, .003], [.72, 0, 0, .003]];
function torso(P, a, h, g = 0) { let i = 0; while (i < P.length - 2 && h > P[i + 1][0]) i++; const t = clamp((h - P[i][0]) / (P[i + 1][0] - P[i][0])), k = [1, 2, 3].map((q) => mix(P[i][q], P[i + 1][q], t)), s = Math.sin(a), c = Math.cos(a), e = .84; return [Math.sign(s) * Math.abs(s) ** e * (k[0] + g), h, Math.sign(c) * Math.abs(c) ** e * (k[1] + g) + k[2]]; }

export function hatter(b, K, X, y0, w, ht) {
  const low = lowDetail(), Y = .64, back = -.44;
  const put = (name, g, x, y, z, { ry = 0, rx = 0, rz = 0, cloth = false, dim = 1, cast = null } = {}) => { // lit where it stands
    const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz), rot = (p, q, r) => { let a = p * cz - q * sz, d = p * sz + q * cz, e = r; [d, e] = [d * cx - e * sx, d * sx + e * cx]; return [a * cy + e * sy, d, -a * sy + e * cy]; }, n = g.p.length / 3; g.s = []; g.d = [];
    for (let i = 0; i < n; i++) { const p = rot(g.p[i * 3], g.p[i * 3 + 1], g.p[i * 3 + 2]), m = rot(g.n[i * 3], g.n[i * 3 + 1], g.n[i * 3 + 2]); let f = dim; if (p[1] + y < Y + .02 && m[1] > .9) for (const [q, r] of FEET) f *= 1 - .6 * clamp(1.3 - Math.hypot(p[0] + x - q, (p[2] + z + .28) * 1.2) / r); if (cast) f *= cast(p[0] + x, p[1] + y); g.s.push(Math.sqrt(light(p[0] + x, p[1] + y, p[2] + z, ...m) * f)); g.d.push(cloth ? 1 : .5); }
    delete g.plain; b.add(g, 'ht_' + name, b.xf([X + x, y0 + y, z], { ry, rx, rz }), { uv: cloth ? 'keep' : undefined });
  }, box = (name, s, p, o) => put(name, boxPrim(...s, 0), p[0], p[1] + s[1] / 2, p[2], o), turn = (name, prof, p, seg, o) => put(name, lathePrim(prof, seg, { exact: true }), ...p, o), nu = low ? 18 : 28;
  b.noShadow(() => {
    // lined back and ends, two shelves on brass rods, the floor board
    put('panel', surfPrim(low ? 32 : 60, low ? 8 : 12, (u, v) => [(u - .5) * w, Y + v * 1.03, 0]), 0, 0, back, { cast: (x, y) => { let k = 1; for (const [a, c, u, v] of [[1.06, 1.12, .21, .42], [.36, 1.16, .2, .42], [-.3, 1.12, .21, .42], [-1.1, .98, .3, .5], [-.62, .74, .14, .2], [1.06, .72, .05, .3], [.36, .72, .05, .3], [-.3, .72, .05, .3]]) k *= .3 + .7 * clamp((Math.hypot((x - a - .05) / u, (y - c + .05) / v) - .8) * 2); return k; } }); box('panel_lip', [w, .03, .035], [0, Y + 1.03, back + .01]); for (let i = 0; i < 7; i++) box('panel_lip', [.028, 1.02, .014], [(i / 6 - .5) * (w - .05), Y + .01, back + .006]);
    for (const q of [-1, 1]) { put('panel', surfPrim(2, 8, (u, v) => [q * (w / 2 - .055), Y + v * (ht - Y), q > 0 ? back + (1 - u) * .34 : back + u * .34], { flip: true }), 0, 0, 0); }
    { const g = surfPrim(36, 4, (u, v) => [(u - .5) * w, Y + .012, mix(-.09, back, v)]); put('wood', g, 0, 0, 0); } for (const y of [1.74, 2.2]) { put('wood', surfPrim(12, 1, (u, v) => [(u - .5) * (w - .12), y + .02, mix(-.2, back, v)]), 0, 0, 0); box('wood_dark', [w - .12, .024, .012], [0, y - .004, -.2]); put('wood', surfPrim(6, 1, (u, v) => [(u - .5) * (w - .12), y, mix(back, -.2, v)]), 0, 0, 0, { dim: .5 }); }
    for (const x of [-1.28, -.02, 1.28]) box('brass', [.014, 1.2, .014], [x, 1.66, -.215]);
    box('brass', [w - .1, .02, .02], [0, LY + .1, LZ]); for (const x of LAMPS) { turn('brass', [[.012, .1], [.016, .06], [.05, -.01], [.046, -.012]], [x, LY, LZ], 8); b.lathe('lamp_window', [[0, -.02], [.026, -.012], [.03, 0]], [X + x, y0 + LY, LZ], { seg: 6, exact: true }); }
  });
  b.nearby(() => b.noShadow(() => {
    const bust = (x, ry, P, name, o = {}) => {
      const at = Y + (o.lift ?? .3), z = -.285, seams = o.linen; turn('wood_dark', [[0, .02], [.105, .015], [.12, .002], [.12, 0]].reverse(), [x, Y + .014, z], low ? 12 : 20); turn('wood_dark', [[.014, 0], [.02, .06], [.012, .1], [.012, .32]], [x, Y + .03, z], 6);
      put(name, surfPrim(low ? 20 : 30, 18, (u, v) => torso(P, u * 2 * PI, v < .8 ? v / .8 * .64 : P[P.length - 5 + Math.round((v - .8) / .2 * 3.6)]?.[0] ?? P.at(-1)[0]), { w: .95, h: .74 }), x, at, z, { ry, cloth: true }); turn('wood_dark', [[.046, 0], [.05, .012], [.03, .024], [.016, .03], [.024, .05], [.014, .068], [0, .072]], [x, at + .712, z], 8);
      const patch = (nm, a0, a1, h0, h1, g, nv = 5, o2 = {}) => put(nm, surfPrim(2, nv, (u, v) => { const h = mix(h0, h1, v); return torso(P, mix(a0(v), a1(v), u), h, g); }, { w: .1, h: h1 - h0 }), x, at, z, { ry, cloth: true, ...o2 });
      if (seams) for (const q of [-1, 1]) patch('wood', () => q * .5 - .012, () => q * .5 + .012, .02, .57, .0025, 9); else {
        const V = (v) => .03 + .4 * v ** .8; patch('shirt', (v) => -V(v), V, .3, .66, .003, 7); patch(o.tie || 'ribbon_red', (v) => -.05 - .1 * (1 - v) * v * 2.4 - .02, (v) => .07 + .1 * (1 - v) * v * 2.4, .33, .655, .008, 7);
        for (const q of [-1, 1]) { const f = (e) => (v) => q * (V(v) + e * (v < .72 ? .1 + v * .42 : .42 - (v - .72) * .5)); patch(name, q > 0 ? f(-.06) : f(1), q > 0 ? f(1) : f(-.06), .3, .645, .012, 8, { dim: .62 }); }
        patch('shirt', () => .5, () => .74, .4, .43, .008, 1); for (const h of [.12, .2, .28]) turn('ribbon', [[0, .006], [.011, .004], [.012, 0]].reverse(), torso(P, .03, h, .004).map((q, i) => q + [x, at, z][i]), 6, { rx: PI / 2 });
      }
    };
    bust(1.06, .22, MAN, 'wool_char', { lift: .26 }); bust(.36, -.12, LADY, 'linen', { linen: true, lift: .3 }); bust(-.3, .1, MAN, 'wool_plum', { lift: .26, tie: 'ribbon' });
    const cap = (k, col, rib, x, y, z, ry, tilt = 0, stand = .05) => { put(col, hat(k, nu, low ? 9 : 14), x, y + stand, z, { ry, rx: tilt, cloth: true }); put(rib, band(k, nu), x, y + stand, z, { ry, rx: tilt }); if (stand) turn('wood_dark', [[.055, 0], [.055, .01], [.014, .018], [.014, stand + .05]], [x, y, z], 7); };
    cap('fedora', 'felt_brown', 'ribbon', 1.12, 1.76, -.31, .5); cap('bowler', 'felt_black', 'ribbon', .42, 1.76, -.31, .3); cap('cloche', 'felt_wine', 'ribbon_cream', -.3, 1.76, -.31, .4); cap('trilby', 'felt_green', 'ribbon', -.98, 1.76, -.31, .7);
    cap('boater', 'straw', 'ribbon_red', .8, 2.22, -.31, .2, .12, .07); cap('topper', 'felt_black', 'ribbon', .06, 2.22, -.31, .3); cap('fedora', 'felt_grey', 'ribbon', -.74, 2.22, -.31, .6, .1, .06);
    // rail with three coats
    box('brass', [.62, .018, .018], [-1.08, 1.62, -.27]); for (const [i, x] of [-1.28, -1.12, -.95].entries()) { const c = ['wool_navy', 'wool_camel', 'wool_char'][i], ry = -.95 + i * .1; put(c, surfPrim(low ? 16 : 24, 7, (u, v) => { const a = -u * 2 * PI, e = 1 - v, f = Math.sin(a * 6 + i) * .021 * (1 - e * .8), W = e > .96 ? .05 : mix(.17, .2, 1 - e) * (e > .85 ? .92 : 1), D = e > .96 ? .035 : mix(.05, .068, 1 - e); return [Math.sin(-a) * (W + f), Y + .12 + e * .84, Math.cos(-a) * (D + f)]; }, { w: .9, h: .84, flip: true }), x, 0, -.27, { ry, cloth: true }); for (const q of [-1, 1]) put(c, surfPrim(low ? 7 : 10, 3, (u, v) => { const a = u * 2 * PI; return [q * (.165 + (1 - v) * .035) + Math.sin(a) * .036, Y + .4 + v * .5, Math.cos(a) * .042 + .008]; }, { w: .25, h: .5 }), x, 0, -.27, { ry, cloth: true }); box('brass', [.006, .06, .006], [x, 1.585, -.27]); }
    // hat boxes and the price card on its easel
    for (const [x, y, r, c, l] of [[-.62, 0, .115, 'box_a', 'box_b'], [-.62, .17, .098, 'box_b', 'box_a']]) { turn(c, [[r, 0], [r, .13]], [x, Y + .013 + y, -.24], 14); turn(l, [[r + .006, .1], [r + .006, .15], [r, .155], [0, .156]], [x, Y + .013 + y, -.24], 14); }
    box('wood_dark', [.01, .3, .01], [.71, Y + .01, -.2], { rx: .22 }); b.at(X + .71, y0 + Y + .2, -.165, .3, () => K.A.put(b, 'price', [0, 0, 0], { s: 1.5 }), -.22);
  }));
}
