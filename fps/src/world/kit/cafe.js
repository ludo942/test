import * as THREE from 'three';
import { VERTEX, lathePrim, surfPrim, lowDetail } from '../builder.js';
const PI = Math.PI, HP = PI / 2;

// Everything that makes the café at the corner of the square feel lived in: bottles, opal globes, window panes, coats, menus, and the dark that gathers under furniture.
export const ROOM = { x0: 7.4, x1: 18, z0: -10, z1: 8, h: 3.6 };
export const GLOBES = [[9.6, 2.74, 3.4, .16], [12.6, 2.74, -.3, .16], [15.6, 2.74, 6.3, .16], [13.4, 2.74, -4.4, .16], [10.2, 2.74, -.4, .16], [16.4, 2.74, -6, .16], [15.4, 2.5, -1.4, .1], [15.4, 2.5, .3, .1], [15.4, 2.5, 2, .1], [15.4, 2.5, 3.7, .1]];

// One material for glass, opal and matte pieces. Vertex alpha says which: 1 glass, .5 opal globe, 0 matte. Colour is what the glass lets through.
const TINT = { green: 0x587a3a, olive: 0x7c7436, amber: 0x8f4f1e, clear: 0x9c9274, ruby: 0x5a1c16, blue: 0x44585a, dark: 0x3a4e2c, opal: 0xffffff }, MATTE = { foil: 0x8a6a2c, wax: 0x5a1414, cork: 0x7d5c3a, black: 0x17161a, seat: 0x54331a, camel: 0x6e4c2a, navy: 0x1a2233, grey: 0x3b3a3a, bordeaux: 0x3f1218, paper: 0xb8ab8a, felt: 0x211d1c };
{ const c = new THREE.Color(); for (const [T, p, a] of [[TINT, 'cf_', 255], [MATTE, 'cm_', 0]]) for (const n in T) { c.setHex(T[n]); VERTEX[p + n] = ['cafe_v', [...[c.r, c.g, c.b].map((v) => Math.round(v * 255)), n === 'opal' ? 128 : a]]; } }
const matte = (b, g, name, m = null) => b.add(g, 'cm_' + name, m, { detail: true });

// What a ray sees of the room: plaster, red dado, ceiling, tiles, dusk in the windows and the ten globes. Stands in for reflections in mirrors, panes and bottles.
const SEE = `uniform vec4 uGlobe[10];
vec3 cafeSee(vec3 p, vec3 d, float soft) {
  d += step(abs(d), vec3(1e-4)) * 2e-4; vec3 lo = vec3(${ROOM.x0.toFixed(1)}, 0., ${ROOM.z0.toFixed(1)}), hi = vec3(${ROOM.x1.toFixed(1)}, ${ROOM.h.toFixed(1)}, ${ROOM.z1.toFixed(1)}), tt = max((lo - p) / d, (hi - p) / d); float t = min(min(tt.x, tt.y), tt.z); vec3 q = p + d * t, c;
  if (t == tt.y) c = d.y > 0. ? vec3(.33, .24, .13) : vec3(.12, .085, .05) * (.75 + .5 * step(.5, fract((floor(q.x * 2.5) + floor(q.z * 2.5)) * .5)));
  else { bool x = t == tt.x; float s = x ? q.z : q.x; c = q.y < .95 ? vec3(.085, .02, .014) : vec3(.29, .2, .085); if ((x && d.x < 0.) || (!x && d.z < 0.)) c = mix(c, vec3(.026, .03, .036), step(.36, abs(fract(s * .38) - .5) + .12 * step(q.y, .82) + .12 * step(3., q.y)) < .5 ? step(.82, q.y) * step(q.y, 3.) : 0.); c *= .6 + .4 * smoothstep(0., .5, min(q.y, 3.6 - q.y)); }
  // calm the room so that lamps carry the picture; light pools near the ceiling and dies towards the far corners
  c *= vec3(.4, .36, .3) * (.45 + .75 * smoothstep(.2, 3., q.y)) / (1. + t * .05);
  for (int i = 0; i < 10; i++) { vec3 w = uGlobe[i].xyz - p; float b = dot(w, d), r = length(w - d * b); if (b > .05) c += vec3(1., .66, .34) * (smoothstep(uGlobe[i].w + soft, uGlobe[i].w * .7, r) * 1.7 + .006 / (r * r + .02)); }
  return c;
}`;
const seeing = (m, body, at) => { m.onBeforeCompile = (s) => { s.uniforms.uGlobe = { value: GLOBES.map((g) => new THREE.Vector4(...g)) }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vFace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.)).xyz; vFace = mat3(modelMatrix) * normal;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt, vFace;\n${SEE}`).replace(at, at === '#include <map_fragment>' ? body : `${at}\n${body}`); }; m.customProgramCacheKey = () => m.name; return m; };

export function cafeMaterials(low) {
  const goods = seeing(new THREE.MeshStandardMaterial({ name: 'world_cafe', vertexColors: true, roughness: .92 }), `
  { float k = vColor.a; vec3 V = normalize(cameraPosition - vAt), N = normalize(vFace); float nv = clamp(dot(N, V), 0., 1.);
    if (k > .75) { // the wall of a bottle darkens towards its edge; light from the shelf strip fades upwards
      float shelf = step(17.45, vAt.x) * step(vAt.y, 2.7), h = fract((vAt.y - 1.312) / .42) * .42, back = mix(.04, .07 + .5 * exp(-h * 9.), shelf), edge = pow(nv, .8);
      vec3 T = pow(vColor.rgb, vec3(mix(2.6, .95, edge))); totalEmissiveRadiance += T * vec3(1., .74, .44) * back * (.12 + .88 * edge);
      vec3 R = reflect(-V, N); totalEmissiveRadiance += cafeSee(vAt, R, .05) * (.05 + .7 * pow(1. - nv, 4.)); diffuseColor.rgb *= .1; roughnessFactor = .3; }
    else if (k > .25) { // opal: hot in the middle, honey at the rim, a little darker under the cap
      totalEmissiveRadiance += mix(vec3(.62, .2, .045), vec3(1.75, 1.12, .56), pow(nv, 1.15)) * (1. - .35 * smoothstep(.2, 1., N.y)); diffuseColor.rgb = vec3(.02); } }`, '#include <emissivemap_fragment>');
  const mirror = seeing(new THREE.MeshBasicMaterial({ name: 'world_mirror' }), '{ vec3 V = normalize(vAt - cameraPosition), N = normalize(vFace); float n = sin(vAt.x * 7. + vAt.y * 9.) * sin(vAt.z * 8. - vAt.y * 5.) + sin(vAt.y * 31. + vAt.z * 23.) * sin(vAt.x * 27. + vAt.z * 11.); diffuseColor.rgb = cafeSee(vAt + N * .02, reflect(V, N), .02) * vec3(.74, .7, .6) * (1. - .16 * smoothstep(.6, 1.5, n)); }', '#include <map_fragment>');
  // Old panes: a film of dust that thickens in the corners and in wiped arcs, and the room on top of it.
  const pane = seeing(new THREE.MeshBasicMaterial({ name: 'world_cafe_pane', transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexColors: true }), `
  { vec3 V = normalize(vAt - cameraPosition), N = normalize(vFace); if (dot(N, V) > 0.) N = -N; float c = 1. - abs(dot(N, V)), F = .05 + .95 * c * c * c * c * c; bool inside = cameraPosition.x > 7.2 && cameraPosition.x < 18.2 && dot(cameraPosition.xz - vec2(7., -3.), vec2(.537, .844)) > 0. && cameraPosition.z < 8.2;
    vec3 R = reflect(V, N), S = inside ? cafeSee(vAt, R, .012) : mix(vec3(.05, .042, .04), vec3(.025, .04, .1), smoothstep(-.1, .5, R.y));
    float s = vAt.x + vAt.z * .7, a = sin(s * 5. + sin(vAt.y * 4.) * 1.3) * .5 + .5, f = sin(s * 61. + sin(vAt.y * 47.) * 2.) * sin(vAt.y * 53. + s * 19.) * .5 + .5, run = pow(sin(s * 38.) * .5 + .5, 6.) * smoothstep(1.1, 2.6, vAt.y), dust = vColor.r * .34 + .012 + .05 * a * f + .05 * run;
    vec3 film = inside ? vec3(.12, .092, .06) : vec3(.06, .057, .06); float o = clamp(dust + F, 0., .95), g = max(S.r, max(S.g, S.b)) * F * 1.6; o = max(o * .8, min(g, .95)); diffuseColor = vec4((S * F * 1.6 + film * dust) / max(o, .02), o); }`, '#include <map_fragment>');
  pane.onBeforeCompile = ((f) => (s) => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', ''); })(pane.onBeforeCompile);
  return { cafe_v: goods, mirror, cafe_pane: pane };
}

// ---- art for the decal sheet: six labels, the evening menu, the slate and the soft shadows ------------------------------------------
export function cafeArt({ c, R, reg, wear }) {
  const face = (s, x, y, size, col, max, style = 'bold') => { c.fillStyle = col; c.font = `${style} ${size}px Georgia, "Liberation Serif", serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y, max); };
  const L = [['#d9ccA4', '#5a1414', 'Clos', 'DES HUPPES', '#8a6a2c'], ['#1d3324', '#e0c67a', 'Liqueur', 'BORDENAVE', '#e0c67a'], ['#e6dcc0', '#1b2c4a', 'Anis', 'MISTRALET', '#1b2c4a'], ['#7a1c1c', '#efdcae', 'Amer', 'CORVISART', '#efdcae'], ['#16130f', '#d8b45a', 'Fine', 'TOURMALIN', '#d8b45a'], ['#cf9a34', '#33200c', 'Gentiane', 'DU VALLON', '#33200c']];
  L.forEach(([bg, fg, a, d, rim], i) => reg('lab' + i, .08, .09, 92, 104, (w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = rim; c.lineWidth = 3; c.strokeRect(5, 5, w - 10, h - 10); c.lineWidth = 1; c.strokeRect(9, 9, w - 18, h - 18); face(a, w / 2, h * .25, 19, fg, w * .7, 'italic'); face(d, w / 2, h * .5, 17, fg, w * .78); c.fillStyle = rim; if (i % 2) { c.beginPath(); c.arc(w / 2, h * .76, 11, 0, 7); c.fill(); } else for (let k = 0; k < 3; k++) c.fillRect(w * .25 + k * 4, h * .68 + k * 8, w * .5 - k * 8, 3); c.fillStyle = 'rgba(60,40,20,.16)'; for (let k = 0; k < 9; k++) c.fillRect(R() * w, R() * h, R() * 26, R() * 8); }));
  const DISH = [['Soupe à l’oignon', '9'], ['Œuf mayonnaise', '6'], ['Croque-monsieur', '11'], ['Blanquette de veau', '19'], ['Sole meunière', '24'], ['Tarte aux poires', '8']];
  reg('carte', .13, .2, 104, 160, (w, h) => { c.fillStyle = '#d6c9a2'; c.fillRect(0, 0, w, h); c.strokeStyle = '#6a1c1c'; c.lineWidth = 3; c.strokeRect(6, 6, w - 12, h - 12); face('Le Cormoran', w / 2, 24, 15, '#6a1c1c', w * .8, 'italic bold'); c.fillStyle = '#6a1c1c'; c.fillRect(w * .3, 35, w * .4, 1.5); DISH.forEach(([a, p], i) => { c.font = '9px Georgia, "Liberation Serif", serif'; c.fillStyle = '#33261a'; c.textAlign = 'left'; c.fillText(a, 13, 51 + i * 17, w * .68); c.textAlign = 'right'; c.fillText(p, w - 13, 51 + i * 17); }); });
  reg('ardoise', 1.3, 1.1, 250, 212, (w, h) => { c.fillStyle = '#1b1d1b'; c.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { c.strokeStyle = `rgba(200,200,190,${R() * .05})`; c.lineWidth = 4 + R() * 12; c.beginPath(); const y = R() * h; c.moveTo(R() * w * .5, y); c.lineTo(w * (.5 + R() * .5), y + R.range(-20, 20)); c.stroke(); } face('Plat du soir', w / 2, 26, 27, '#e4ddc8', w * .8, 'italic bold'); DISH.slice(2).forEach(([a, p], i) => { c.font = 'italic 20px Georgia, "Liberation Serif", serif'; c.fillStyle = i === 1 ? '#e8c878' : '#d8d2c0'; c.textAlign = 'left'; c.fillText(a, 20, 72 + i * 32, w * .72); c.textAlign = 'right'; c.fillText(p, w - 20, 72 + i * 32); }); wear(w, h, 240, .5); });
  const pool = (x, y, r, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); for (let i = 0; i <= 8; i++) { const t = i / 8; g.addColorStop(t, `rgba(5,3,2,${a * (1 - t) ** 1.7})`); } c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
  reg('ao', 1, 1, 96, 96, (w) => { pool(w / 2, w / 2, w / 2, .8); pool(w / 2, w / 2, w * .34, .85); }); reg('ao4', .7, .7, 96, 96, (w) => { pool(w / 2, w / 2, w / 2, .72); for (const [x, y] of [[.24, .22], [.76, .22], [.28, .77], [.72, .77]]) pool(w * x, w * y, w * .13, .95); });
  reg('aoe', 1, .5, 64, 64, (w, h) => { const g = c.createLinearGradient(0, 0, 0, h); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(5,3,2,${.86 * (1 - i / 8) ** 2})`); c.fillStyle = g; c.fillRect(0, 0, w, h); });
}
const FLOOR = .012, drop = (b, A, n, x, z, w, h = w, ry = 0, y = FLOOR) => A.put(b, n, [x, y, z], { rx: -HP, ry, w, h });
export const shade = drop;
// Dark line where furniture or a wall meets the floor; it fades towards +Z of ry.
export const foot = (b, A, x, z, l, ry, d = .45) => A.put(b, 'aoe', [x + Math.sin(ry) * d / 2, FLOOR - .002, z + Math.cos(ry) * d / 2], { rx: -HP, ry, w: l, h: d });

// ---- bottles: claret, burgundy, sparkling, square liqueur, brandy, tall aperitif ---------------------------------------------------
const SHAPES = [
  { r: .037, p: [[.034, 0], [.037, .01], [.037, .19], [.031, .213], [.0145, .235], [.0135, .29], [.0165, .292], [.0165, .302]], cap: [.0172, .25, .304], lab: [.055, .1], tint: ['green', 'dark', 'olive'], top: ['wax', 'foil', 'black'] },
  { r: .042, p: [[.039, 0], [.042, .01], [.042, .125], [.035, .175], [.02, .218], [.0145, .25], [.0145, .3]], cap: [.0165, .245, .302], lab: [.03, .085], tint: ['olive', 'green', 'ruby'], top: ['wax', 'foil'] },
  { r: .045, p: [[.04, 0], [.045, .012], [.045, .13], [.037, .185], [.021, .23], [.017, .262], [.02, .27], [.018, .312]], cap: [.0215, .215, .316], lab: [.04, .085], tint: ['dark'], top: ['foil'] },
  { r: .054, sq: true, p: [[.054, 0], [.054, .165], [.034, .185], [.015, .197], [.015, .235]], cap: [.021, .228, .262], lab: [.04, .1], tint: ['amber', 'clear', 'blue'], top: ['black', 'cork'] },
  { r: .062, p: [[.03, 0], [.054, .014], [.064, .055], [.058, .1], [.03, .142], [.0145, .175], [.0135, .215], [.018, .22]], cap: [.018, .216, .258], lab: [.045, .062], tint: ['amber', 'amber', 'clear'], top: ['cork', 'foil'] },
  { r: .033, p: [[.03, 0], [.0335, .012], [.031, .2], [.02, .262], [.0135, .3], [.0125, .352], [.0155, .355]], cap: [.0155, .345, .372], lab: [.075, .095], tint: ['clear', 'olive', 'blue', 'ruby'], top: ['black', 'wax'] }];
export function bottle(b, A, x, y, z, i, { ry = 0, tint, label = b.rng.int(0, 5) } = {}) {
  const S = SHAPES[i], low = lowDetail(), n = S.sq ? 4 : low ? 7 : 16, R = b.rng, [cr, c0, c1] = S.cap, [l0, lh] = S.lab;
  b.nearby(() => b.noShadow(() => b.at(x, y, z, ry, () => { b.add(lathePrim(S.p, n, { exact: true }), 'cf_' + (tint || R.pick(S.tint)), b.xf([0, 0, 0], { ry: S.sq ? PI / 4 : 0 }), { uv: 'keep' });
    b.add(lathePrim([[cr, c0 - (low ? .03 : 0)], [cr * .96, c1], [0, c1 + .001]], low ? 6 : 12, { exact: true }), 'cm_' + R.pick(S.top), null, { uv: 'keep' });
    const e = A.entries['lab' + label], w = S.sq ? 1 : low ? 2 : 6, arc = S.sq ? 0 : 1.9, rr = (S.sq ? S.r * Math.SQRT1_2 : S.p.reduce((a, [r, h], k) => k && h >= l0 + lh * .5 && S.p[k - 1][1] <= l0 + lh * .5 ? Math.max(r, S.p[k - 1][0]) : a, 0)) + .0016, g = { p: [], n: [], u: [], i: [] };
    for (let k = 0; k <= w; k++) { const t = k / w, a = (t - .5) * arc, X = S.sq ? (t - .5) * .066 : Math.sin(a) * rr / Math.cos(low ? arc / w / 2 * .5 : 0), Z = S.sq ? rr : Math.cos(a) * rr / Math.cos(low ? arc / w / 2 * .5 : 0), u = e.u0 + (e.u1 - e.u0) * t; for (const v of [0, 1]) { g.p.push(X, l0 + lh * v, Z); g.n.push(S.sq ? 0 : Math.sin(a), 0, S.sq ? 1 : Math.cos(a)); g.u.push(u, v ? e.v1 : e.v0); } if (k) { const q = k * 2; g.i.push(q - 2, q, q + 1, q - 2, q + 1, q - 1); } }
    b.add(g, 'decal', null, { uv: 'keep' }); })));
}

// Opal globe hanging by its brass gallery.
export function opal(b, x, y, z, r = .16) {
  const low = lowDetail(), n = low ? 8 : 16; b.noShadow(() => { b.add(lathePrim(Array.from({ length: n + 1 }, (_, i) => { const a = .1 + i / n * (PI - .1 - .42); return [Math.sin(a) * r, -Math.cos(a) * r]; }), low ? 16 : 32, { exact: true }), 'cf_opal', b.xf([x, y, z], {}));
    b.lathe('brass', [[.40, .905], [.47, .9], [.47, .98], [.3, 1.1], [.14, 1.2], [.1, 1.45], [0, 1.46]].map(([a, c]) => [a * r, c * r]), [x, y, z], { seg: low ? 14 : 24, exact: true }); b.lathe('brass', [[0, -1.1], [.09, -1.06], [.13, -.985]].map(([a, c]) => [a * r, c * r]), [x, y, z], { seg: 6, exact: true }); });
}

// ---- windows ---------------------------------------------------------------------------------------------------------------------
// Joinery and glass for the opening s0..s1, y0..y1 of a wall from a to c; +Z of its frame looks at the street.
export function sash(b, A, a, c, { s0, s1, y0, y1 }, { broken = false, seed = 1, door = false } = {}) {
  const L = Math.hypot(c[0] - a[0], c[1] - a[1]), ry = -Math.atan2(c[1] - a[1], c[0] - a[0]), W = s1 - s0, H = y1 - y0, X = (s0 + s1) / 2 - L / 2, F = 'shop_green', t = .07, mid = y1 - .62;
  b.at((a[0] + c[0]) / 2, 0, (a[1] + c[1]) / 2, ry, () => b.at(X, 0, .13, 0, () => {
    const bar = (w, h, x, y, d = .07) => b.box(F, [w, h, d], [x, y, 0], { c: .012 }); for (const q of [-1, 1]) bar(t, H, q * (W / 2 - t / 2), y0); bar(W - t * 2, t, 0, y1 - t); bar(W - t * 2, t * .85, 0, mid, .085); if (!door) { bar(W - t * 2, t, 0, y0); b.box('marble', [W + .1, .035, .3], [0, y0 - .005, -.16], { c: .01 }); } bar(.045, y1 - t - mid - t * .85, 0, mid + t * .85, .05);
    // each pane is a grid so that dust can lie in its corners
    const pane = (x0, x1, Y0, Y1) => { const k = lowDetail() ? 4 : 8, g = surfPrim(k, k, (u, v) => [x0 + (x1 - x0) * u, Y0 + (Y1 - Y0) * v, 0], { w: 1, h: 1 }); g.d = undefined; g.s = Array.from({ length: g.p.length / 3 }, (_, i) => { const u = i % (k + 1) / k, v = Math.floor(i / (k + 1)) / k, e = Math.min(u, 1 - u) * (x1 - x0), f = Math.min(v * 1.2, 1 - v) * (Y1 - Y0); return Math.max(0, 1 - Math.min(e, f) / .3) ** 1.6; }); b.noShadow(() => b.add(g, 'cf_dust', null, { uv: 'keep' })); };
    const i0 = -W / 2 + t, i1 = W / 2 - t; pane(i0, -.02, mid + t * .8, y1 - t); pane(.02, i1, mid + t * .8, y1 - t); if (door) return;
    if (!broken) { pane(i0, i1, y0 + t, mid); b.solid(W, mid - y0, .05, 0, y0, 0, { surf: 'glass', clip: true, nav: false }); }
    else { // teeth left in the putty
      let r = seed * 7.13; const rnd = () => (r = (r * 16.807 + .371) % 1), out = [], per = [[i0, y0 + t, i1, y0 + t], [i1, y0 + t, i1, mid], [i1, mid, i0, mid], [i0, mid, i0, y0 + t]], cx = 0, cy = (y0 + mid) / 2 + .1, g = { p: [], n: [], u: [], i: [], s: [] }; for (const [xa, ya, xb, yb] of per) { let t = 0; const l = Math.hypot(xb - xa, yb - ya); while (t < l - .05) { out.push([xa + (xb - xa) * t / l, ya + (yb - ya) * t / l]); t += .09 + rnd() ** 2 * .55; } }
      out.forEach(([x, y], k) => { const q = out[(k + 1) % out.length], m = .02 + rnd() ** 2.4 * .62, e = rnd(), px = x + (q[0] - x) * e, py = y + (q[1] - y) * e, v = g.p.length / 3; g.p.push(x, y, 0, q[0], q[1], 0, px + (cx - px) * m, py + (cy - py) * m, 0); for (let j = 0; j < 3; j++) { g.n.push(0, 0, 1); g.u.push(0, 0); g.s.push(j < 2 ? .7 : .1); } g.i.push(v, v + 1, v + 2); }); b.noShadow(() => b.add(g, 'cf_dust', null, { uv: 'keep' }));
      b.noShadow(() => { for (let k = 0; k < 12; k++) { const x = (rnd() - .5) * W, z = -.35 - rnd() * .7, s = .03 + rnd() * .07, a = rnd() * 6; b.add({ p: [0, 0, 0, s, 0, .3 * s, .4 * s, 0, s], n: [0, 1, 0, 0, 1, 0, 0, 1, 0], u: [0, 0, 0, 0, 0, 0], i: [0, 2, 1], s: [1, .6, .8] }, 'cf_dust', b.xf([x, .016, z], { ry: a }), { uv: 'keep' }); } }); }
  }));
}
VERTEX.cf_dust = ['cafe_pane', [255, 255, 255]];

// ---- clothes and paper -------------------------------------------------------------------------------------------------------------
// A coat hanging by its collar from the origin, about .95 long, front toward +Z.
export function coat(b, name, { l = .98, w = 1, scarf = false } = {}) {
  const low = lowDetail(), nu = low ? 12 : 22, nv = low ? 7 : 12, f0 = b.rng() * 6, prof = [[0, .05, .045], [.05, .1, .06], [.1, .19, .075], [.18, .215, .085], [.45, .19, .085], [.75, .22, .1], [1, .25, .12]], at = (v, k) => { let i = 0; while (i < prof.length - 2 && prof[i + 1][0] < v) i++; const p = prof[i], q = prof[i + 1]; return p[k] + (q[k] - p[k]) * (v - p[0]) / (q[0] - p[0]); }, fold = (a, v) => Math.sin(a * 5 + f0) * .55 + Math.sin(a * 8 + f0 * 2 + v * 2) * .45;
  const g = surfPrim(nu, nv, (u, v) => { const a = u * 2 * PI, V = v ** 1.15, k = 1 + fold(a, V) * .16 * V, open = Math.max(0, Math.sin(a)) ** 12; return [Math.cos(a) * at(V, 1) * w * k, -V * l - open * .012, Math.sin(a) * at(V, 2) * k - open * .03 * (1 - V * .5)]; }, { w: 1, h: 1, flip: true }); g.s = Array.from({ length: g.p.length / 3 }, (_, i) => { const a = i % (nu + 1) / nu * 2 * PI, v = (Math.floor(i / (nu + 1)) / nv) ** 1.15; return Math.max(.25, Math.min(1, .74 + fold(a, v) * .3 * v - Math.max(0, Math.sin(a)) ** 12 * .45)); });
  b.noShadow(() => { matte(b, g, name); for (const s of [-1, 1]) { const m = low ? 5 : 8, h = surfPrim(low ? 6 : 10, m, (u, v) => { const a = u * 2 * PI, r = .058 - .014 * v + .004 * Math.sin(v * 17 + s); return [s * (.185 + .05 * Math.sin(v * 2.2)) * w + Math.cos(a) * r, -.12 - v * .62 * l, .012 + v * .035 + Math.sin(a) * r * 1.05]; }, { w: 1, h: 1, flip: true }); h.s = Array.from({ length: h.p.length / 3 }, (_, i) => .72 + .24 * Math.sin(i * 1.7)); matte(b, h, name); }
    if (scarf) matte(b, surfPrim(3, low ? 6 : 10, (u, v) => [.05 + u * .11 + .02 * Math.sin(v * 5), .0 - v * .75, .1 + .05 * Math.min(1, v * 4) + .012 * Math.sin(u * 9)], { w: 1, h: 1, two: true }), 'bordeaux'); });
}
// Turned coat stand with its evening's load.
export function coatStand(b, A, x, z) {
  b.at(x, 0, z, .5, () => { b.lathe('wood', [[.03, .04], [.026, .5], [.034, .9], [.024, 1], [.024, 1.72], [.036, 1.78], [0, 1.86]], [0, 0, 0], { seg: 9 }); for (let i = 0; i < 4; i++) { const a = i * HP, c = Math.cos(a), s = Math.sin(a), q = (r, y) => [c * r, y, s * r]; b.tube('wood', [q(.02, .5), q(.12, .24), q(.3, .02)], .014, { bend: .1, seg: 5 }); b.tube('wood', [q(.02, 1.5), q(.12, 1.52), q(.22, 1.62), q(.19, 1.72)], .012, { bend: .05, seg: 5 }); }
    for (const [i, n, l] of [[0, 'navy', 1], [1, 'camel', .92], [3, 'grey', 1.05]]) { const a = i * HP; b.at(Math.cos(a) * .2, 1.64, Math.sin(a) * .2, HP - a, () => coat(b, n, { l, scarf: i === 1 })); }
    b.at(-.19, 1.7, .02, 0, () => matte(b, lathePrim([[.15, 0], [.152, .012], [.085, .02], [.08, .11], [.05, .13], [0, .115]], lowDetail() ? 12 : 22, { exact: true }), 'felt'), .25); b.solid(.4, 1.8, .4, 0, 0, 0, { surf: 'wood', cover: false }); }); drop(b, A, 'ao', x, z, 1.1);
}
// Folded card standing on a table.
export const carte = (b, A, x, y, z, ry) => b.at(x, y, z, ry, () => { for (const s of [0, PI]) b.at(0, 0, 0, s, () => { b.noShadow(() => b.box('cm_paper', [.12, .185, .004], [0, 0, .035], { rx: -.19, c: 0, uv: 'keep' })); A.put(b, 'carte', [0, .092, .021], { rx: -.19, w: .118, h: .182 }); }); });

// ---- bistro set --------------------------------------------------------------------------------------------------------------------
export function bistro(b, A, x, z, ry, { chairs = 2, set = 1, worn = null, chair } = {}) {
  const R = b.rng, low = lowDetail(); drop(b, A, 'ao', x, z, 1.3); b.blob(x, 0, z, 1.1, chairs ? 2 : 1.1, .4, ry); b.at(x, 0, z, ry, () => { b.lathe('marble', [[.3, .725], [.306, .73], [.306, .748], [.3, .752], [0, .752]], [0, 0, 0], { seg: low ? 28 : 40, exact: true }); b.lathe('brass', [[.31, .722], [.313, .73], [.313, .745], [.307, .75]], [0, 0, 0], { seg: low ? 28 : 40, exact: true }); b.lathe('iron_black', [[.25, 0], [.245, .02], [.16, .035], [.07, .06], [.035, .12], [.03, .5], [.05, .6], [.1, .722]], [0, 0, 0], { seg: low ? 12 : 20, exact: true }); b.solid(.5, .75, .5, 0, 0, 0, { surf: 'metal' });
    b.noShadow(() => { for (let i = 0; i < 2; i++) { const a = i * PI + R.range(-.5, .5), X = Math.cos(a) * .17, Z = Math.sin(a) * .13; b.lathe('plastic_white', [[.062, .002], [.07, .013], [.03, .008]], [X, .752, Z], { seg: low ? 9 : 16, exact: true }); b.lathe('plastic_white', [[.02, .008], [.034, .03], [.039, .062], [.034, .062], [.03, .036]], [X, .752, Z], { seg: low ? 8 : 16, exact: true }); b.add(lathePrim([[.033, .05], [0, .05]], low ? 8 : 14, { exact: true }), 'cm_black', b.xf([X, .752, Z], {})); A.put(b, 'ao', [X, .7545, Z], { rx: -HP, w: .17, h: .17 }); } });
    if (set) { carte(b, A, .06, .752, -.19, R.range(-.6, .6)); A.put(b, 'ao', [-.17, .7545, .05], { rx: -HP, w: .15, h: .15 }); bottle(b, A, -.17, .752, .05, set % 6, { ry: R() * 6, label: set % 6 }); }
    for (let i = 0; i < chairs; i++) { const a = i * PI + R.range(-.25, .25); b.at(Math.sin(a) * .62, 0, Math.cos(a) * .62, a + PI + R.range(-.4, .4), () => { chair(b); drop(b, A, 'ao4', 0, 0, .8); if (worn && !i) b.at(0, .93, -.27, PI, () => coat(b, worn, { l: .72, w: .92 })); }); } });
}
