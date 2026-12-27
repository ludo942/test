import * as THREE from 'three';
import { G, groups } from '../core/physics.js';
import { colors } from './settings.js';
import { clamp } from './anim.js';
// The yard chart is measured from collision geometry: one downward ray per cell. Compass and minimap draw from it.
const GROUND = 0, LOW = 1, TALL = 2, WATER = 3, SUNK = 4, ALPHA = [26, 66, 112, 0, 9];
export function bakeChart(ctx) {
  const b = ctx.level.bounds, w = b.max.x - b.min.x, d = b.max.z - b.min.z, cell = Math.max(.2, Math.sqrt(w * d / 200000)), nx = Math.ceil(w / cell), nz = Math.ceil(d / cell);
  const { RAPIER, world, info } = ctx.physics, ray = new RAPIER.Ray({ x: 0, y: 2.2, z: 0 }, { x: 0, y: -1, z: 0 }), mask = groups(G.ALL, G.STATIC), k = new Uint8Array(nx * nz);
  // Rays start at head height, inside whatever stands there: walls read as solid while roofs and gantries are ignored.
  const base = ctx.level.playerSpawns[0]?.position?.y ?? 0, top = base + 2.2;
  ray.origin.y = top;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    ray.origin.x = b.min.x + (i + .5) * cell; ray.origin.z = b.min.z + (j + .5) * cell;
    const hit = world.castRay(ray, 40, true, undefined, mask); let c = WATER;
    if (hit) { const y = top - hit.timeOfImpact - base; c = info.get(hit.collider.handle)?.surface === 'water' || y < -9 ? WATER : y < -.9 ? SUNK : y < .45 ? GROUND : y < 1.7 ? LOW : TALL; }
    k[j * nx + i] = c;
  }
  const cv = document.createElement('canvas'); cv.width = nx; cv.height = nz; const g = cv.getContext('2d'), im = g.createImageData(nx, nz), a = im.data;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const c = k[j * nx + i], o = (j * nx + i) * 4; let edge = false;
    if (c !== WATER) for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = k[clamp(j + z, 0, nz - 1) * nx + clamp(i + x, 0, nx - 1)]; if (c === TALL ? n !== c : c === LOW ? n < LOW || n === SUNK : n === SUNK && c !== SUNK) edge = true; }
    if (c === WATER) { a[o] = 40; a[o + 1] = 92; a[o + 2] = 104; a[o + 3] = (i + j) % 9 < 2 ? 150 : 96; } else { a[o] = 238; a[o + 1] = 244; a[o + 2] = 240; a[o + 3] = edge ? c === TALL ? 225 : 135 : ALPHA[c]; }
  }
  g.putImageData(im, 0, 0); return { canvas: cv, cell, min: b.min, max: b.max, nx, nz };
}
const TAU = Math.PI * 2, CARD = { 0: ['N', 'N'], 45: ['NE', 'NE'], 90: ['E', 'E'], 135: ['SE', 'SE'], 180: ['S', 'S'], 225: ['SW', 'SO'], 270: ['W', 'O'], 315: ['NW', 'NO'] };
export const bearing = (yaw) => { const d = -yaw * 180 / Math.PI; return ((d % 360) + 360) % 360; };
const sized = (cv) => { const r = Math.min(devicePixelRatio || 1, 2), w = Math.round(cv.clientWidth * r), h = Math.round(cv.clientHeight * r); if (!w || !h) return 0; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; cv._k = ''; } return r; };

export function createRadar(mapCv, compCv) {
  const m = mapCv.getContext('2d'), c = compCv.getContext('2d'); let chart = null, clock = 0;
  const px = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; let em = px(); addEventListener('resize', () => { em = px(); mapCv._k = compCv._k = ''; });
  const api = {
    get chart() { return chart; }, set chart(v) { chart = v; }, rescale() { em = px(); mapCv._k = compCv._k = ''; },
    // state: { player, contacts:[{x,z,a}], zone, crate, sweep (0..1 or -1), lang }
    update(dt, s) { if ((clock += dt) < .03) return; clock = 0; map(s); compass(s); },
  };
  function map(s) {
    const r = sized(mapCv); if (!r || !chart) return; const p = s.player;
    let key = `${p.position.x.toFixed(1)}|${p.position.z.toFixed(1)}|${p.yaw.toFixed(2)}|${s.sweep.toFixed(2)}|${s.zone ? s.zone.state : ''}|${s.crate ? 1 : 0}|${colors.friend}`; for (const q of s.contacts) key += `${q.x.toFixed(1)},${q.z.toFixed(1)},${q.a.toFixed(1)};`;
    if (key === mapCv._k) return; mapCv._k = key;
    const W = mapCv.width, R = W / 2, ppm = W / 58, cx = R, cy = W * .6; m.setTransform(1, 0, 0, 1, 0, 0); m.clearRect(0, 0, W, W);
    m.save(); m.beginPath(); m.arc(R, R, R, 0, TAU); m.clip(); m.fillStyle = 'rgba(7,16,19,.66)'; m.fillRect(0, 0, W, W);
    m.translate(cx, cy); m.rotate(p.yaw); m.scale(ppm, ppm); m.translate(-p.position.x, -p.position.z);
    m.imageSmoothingEnabled = true; m.drawImage(chart.canvas, chart.min.x, chart.min.z, chart.nx * chart.cell, chart.nz * chart.cell);
    if (s.zone) { m.beginPath(); m.arc(s.zone.x, s.zone.z, s.zone.r, 0, TAU); m.fillStyle = m.strokeStyle = zoneColor(s.zone.state); m.globalAlpha = .28; m.fill(); m.globalAlpha = 1; m.lineWidth = 2 * r / ppm; m.stroke(); }
    m.restore();
    if (s.sweep >= 0) { m.save(); m.beginPath(); m.arc(R, R, R, 0, TAU); m.clip(); const a = s.sweep * TAU - Math.PI / 2, g = m.createConicGradient(a - 1.2, cx, cy); g.addColorStop(0, colors.friend + '00'); g.addColorStop(1.2 / TAU, colors.friend + '66'); g.addColorStop(1.2 / TAU + .001, colors.friend + '00'); m.fillStyle = g; m.fillRect(0, 0, W, W); m.restore(); }
    const at = (x, z, f) => { const dx = (x - p.position.x) * ppm, dz = (z - p.position.z) * ppm, cs = Math.cos(p.yaw), sn = Math.sin(p.yaw); let u = cx + dx * cs - dz * sn - R, v = cy + dx * sn + dz * cs - R; const l = Math.hypot(u, v), lim = R - 7 * r; let out = false; if (l > lim) { u *= lim / l; v *= lim / l; out = true; } f(u + R, v + R, out); };
    if (s.zone) at(s.zone.x, s.zone.z, (x, y, out) => { if (out) { m.fillStyle = zoneColor(s.zone.state); diamond(m, x, y, 5 * r); } });
    if (s.crate) at(s.crate.x, s.crate.z, (x, y) => { m.fillStyle = colors.amber; m.fillRect(x - 3.5 * r, y - 3.5 * r, 7 * r, 7 * r); m.fillStyle = colors.ink; m.fillRect(x - .7 * r, y - 2.4 * r, 1.4 * r, 4.8 * r); m.fillRect(x - 2.4 * r, y - .7 * r, 4.8 * r, 1.4 * r); });
    for (const q of s.contacts) at(q.x, q.z, (x, y, out) => { m.globalAlpha = q.a * (out ? .6 : 1); m.fillStyle = 'rgba(7,16,19,.8)'; m.beginPath(); m.arc(x, y, (out ? 3 : 5.2) * r, 0, TAU); m.fill(); m.fillStyle = colors.hostile; m.beginPath(); m.arc(x, y, (out ? 2.2 : 4) * r, 0, TAU); m.fill(); m.globalAlpha = 1; });
    m.save(); m.translate(cx, cy); m.fillStyle = 'rgba(238,244,240,.10)'; const half = 48 * Math.PI / 180; m.beginPath(); m.moveTo(0, 0); m.arc(0, 0, 26 * r, -Math.PI / 2 - half, -Math.PI / 2 + half); m.fill();
    m.fillStyle = colors.ink; arrow(m, 8.6 * r); m.fillStyle = colors.friend; arrow(m, 6.6 * r); m.restore();
    m.save(); m.translate(R, R); m.rotate(p.yaw); m.fillStyle = colors.foam; m.font = `700 ${.72 * em * r}px Saira, sans-serif`; m.textAlign = 'center'; m.textBaseline = 'middle'; m.translate(0, -R + .75 * em * r); m.rotate(-p.yaw); m.fillText('N', 0, 0); m.restore();
  }
  function compass(s) {
    const r = sized(compCv); if (!r) return; const b = bearing(s.player.yaw), W = compCv.width, H = compCv.height, span = 130, ppd = W / span, p = s.player;
    let key = `${b.toFixed(1)}|${s.lang}|${s.zone ? s.zone.state + s.zone.x : ''}|${s.crate ? 1 : 0}|${colors.friend}|${(p.position.x + p.position.z).toFixed(1)}`; for (const q of s.contacts) key += `${q.x.toFixed(0)},${q.z.toFixed(0)},${q.a.toFixed(1)};`;
    if (key === compCv._k) return; compCv._k = key; c.clearRect(0, 0, W, H); c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    const fade = (x) => clamp(2.2 - Math.abs(x - W / 2) / (W / 2) * 2.2), yTop = 1.15 * em * r;
    c.fillStyle = colors.foam; c.shadowColor = 'rgba(3,8,10,.85)'; c.shadowBlur = 3 * r;
    for (let a = Math.ceil((b - span / 2) / 5) * 5; a <= b + span / 2; a += 5) {
      const x = W / 2 + (a - b) * ppd, n = ((a % 360) + 360) % 360, card = CARD[n], big = n % 15 === 0; c.globalAlpha = fade(x) * (big ? 1 : .7); c.fillRect(Math.round(x - .6 * r), yTop, Math.max(1, Math.round(1.2 * r)), (card ? .62 : big ? .44 : .26) * em * r);
      if (card) { c.font = `700 ${1.02 * em * r}px Saira, sans-serif`; c.fillText(card[s.lang === 'fr' ? 1 : 0], x, yTop + 1.62 * em * r); } else if (big) { c.globalAlpha *= .92; c.font = `600 ${.8 * em * r}px Saira, sans-serif`; c.fillText(String(n).padStart(3, '0'), x, yTop + 1.44 * em * r); }
    }
    c.shadowBlur = 0; const ping = (x, z, col, a, shape) => { let rel = bearing(Math.atan2(-(x - p.position.x), -(z - p.position.z))) - b; rel = ((rel + 540) % 360) - 180; const lim = span / 2 - 3, o = clamp(rel, -lim, lim); if (shape !== 'zone' && Math.abs(rel) > lim) return; const X = W / 2 + o * ppd; c.globalAlpha = a; c.fillStyle = col; if (shape === 'zone') diamond(c, X, yTop - .5 * em * r, .36 * em * r); else { c.beginPath(); c.moveTo(X, yTop - .08 * em * r); c.lineTo(X - .3 * em * r, yTop - .62 * em * r); c.lineTo(X + .3 * em * r, yTop - .62 * em * r); c.fill(); } };
    for (const q of s.contacts) ping(q.x, q.z, colors.hostile, q.a, 'foe'); if (s.crate) ping(s.crate.x, s.crate.z, colors.amber, 1, 'zone'); if (s.zone) ping(s.zone.x, s.zone.z, zoneColor(s.zone.state), 1, 'zone'); c.globalAlpha = 1;
  }
  return api;
}
export const zoneColor = (st) => st === 'you' ? colors.friend : st === 'them' ? colors.hostile : st === 'contested' ? colors.foam : colors.amber;
const diamond = (g, x, y, s) => { g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x - s, y); g.fill(); };
const arrow = (g, s) => { g.beginPath(); g.moveTo(0, -s); g.lineTo(s * .78, s * .8); g.lineTo(0, s * .38); g.lineTo(-s * .78, s * .8); g.fill(); };
// Still plan of the whole yard for menus: mode cards and the pause screen.
export function drawPlan(cv, chart, marks) {
  const r = sized(cv); if (!r || !chart) return; const g = cv.getContext('2d'), W = cv.width, H = cv.height, w = chart.nx * chart.cell, d = chart.nz * chart.cell, k = Math.min(W / w, H / d) * .97, ox = W / 2 - (chart.min.x + w / 2) * k, oz = H / 2 - (chart.min.z + d / 2) * k; g.clearRect(0, 0, W, H);
  g.globalAlpha = .9; g.drawImage(chart.canvas, chart.min.x * k + ox, chart.min.z * k + oz, w * k, d * k); g.globalAlpha = 1; marks?.(g, (x, z) => [x * k + ox, z * k + oz], r, k);
}

// The ride on paper: the east of the ring road, the river, and the way into the square. Kilometres east and south of the island, drawn by hand from the gates' real places; at is the position along it, 0 to 1; exit is where the van leaves the ring, which must fall on the gate it leaves by.
const RING = [[-4.4, -3.7], [-2.8, -4.9], [-1.4, -5.2], [.7, -5], [2.6, -5], [3.5, -3.9], [4.2, -2.7], [4.5, -1.2], [4.7, 0], [4.6, .7], [4.2, 2], [3, 2.9], [1.9, 3.8], [.7, 4.1], [-.4, 4.2], [-1.9, 3.6], [-3.2, 3.1], [-4.7, 2.4]], RIVER = [[7, 5.6], [4.4, 4.2], [3.1, 3], [2.2, 1.9], [1.3, .9], [.4, .25], [-.5, -.35], [-1.6, -.9], [-3, -.8]], RIDE = [[1.5, 3.95], [1.9, 3.8], [3, 2.9], [4.2, 2], [4.6, .7], [3.3, .45], [2.3, .1], [1.4, 0]], WAYS = [[[1.4, 0], [1.3, -1.6], [2.6, -5]], [[1.4, 0], [-.5, -.1], [-3, -1.2]], [[1.4, 0], [1.9, -1.6], [4.2, -2.7]], [[3.3, .45], [4.7, 0]], [[1.4, 0], [1, 1.6], [.7, 4.1]], [[3.3, .45], [2.4, 2]]], GATES = [["Porte d'Ivry", 1.9, 3.8, 1], ['Porte de Bercy', 3, 2.9, 1], ['Porte Dorée', 4.2, 2, 1], ['Porte de Vincennes', 4.6, .7, -1], ['Bastille', 1.4, 0, -1]];
export function drawRoute(cv, at, under, exit) {
  const r = sized(cv); if (!r) return; const g = cv.getContext('2d'), W = cv.width, H = cv.height, k = Math.min(W / 6.6, H / 6.4), X = (x) => W / 2 + (x - 2.35) * k, Y = (y) => H / 2 + (y - 1.55) * k, f = Math.max(11, Math.min(15, k * .26 / r)) * r;
  const line = (P, w, c, dash) => { g.beginPath(); P.forEach(([x, y], i) => { if (!i) return g.moveTo(X(x), Y(y)); if (i === P.length - 1) return g.lineTo(X(x), Y(y)); const n = P[i + 1]; g.quadraticCurveTo(X(x), Y(y), X((x + n[0]) / 2), Y((y + n[1]) / 2)); }); g.lineWidth = w * r; g.strokeStyle = c; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); };
  g.clearRect(0, 0, W, H); g.lineJoin = g.lineCap = 'round'; line(RIVER, k * .2 / r, 'rgba(96,150,168,.30)'); for (const w of WAYS) line(w, 1.5, 'rgba(238,244,240,.16)'); line(RING, 7, 'rgba(238,244,240,.20)'); line(RING, 1.2, 'rgba(7,16,19,.8)');
  // the ride itself, cut where we are: driven part quiet, what is left bright
  const P = []; for (let i = 0; i < RIDE.length - 1; i++) for (let j = 0; j < 12; j++) { const a = RIDE[Math.max(0, i - 1)], b = RIDE[i], c = RIDE[i + 1], d = RIDE[Math.min(RIDE.length - 1, i + 2)], u = j / 12, q = (n) => .5 * (2 * b[n] + (c[n] - a[n]) * u + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * u * u + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * u ** 3); P.push([q(0), q(1)]); } P.push(RIDE[RIDE.length - 1]);
  const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const T = L[L.length - 1], cut = (s) => { const i = Math.max(1, L.findIndex((v) => v >= s * T - 1e-9)), u = (s * T - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]); return [i, [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * u, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * u]]; }, part = (a, b, ...o) => { const [i, p] = cut(a), [j, q] = cut(b); line([p, ...P.slice(i, j), q], ...o); };
  const gate = L[48] / T, along = (f) => (f < exit ? f / exit * gate : gate + (f - exit) / (1 - exit) * (1 - gate)), s = along(clamp(at)); under = under.map(along); part(0, 1, 4.5, 'rgba(238,244,240,.42)'); if (s < 1) part(s, 1, 4.5, colors.amber); part(...under, 1.6, '#071013', [3 * r, 4 * r]);
  g.font = `600 ${f}px Saira, sans-serif`; g.textBaseline = 'middle'; for (const [n, x, y, side] of GATES) { const end = n === 'Bastille', up = side < 0 && end; g.beginPath(); g.arc(X(x), Y(y), (end ? 6 : 3.2) * r, 0, 7); g.fillStyle = end ? colors.amber : colors.foam; g.fill(); if (end) { g.lineWidth = 2 * r; g.strokeStyle = colors.foam; g.stroke(); } g.lineWidth = 4 * r; g.strokeStyle = 'rgba(7,16,19,.9)'; g.fillStyle = colors.foam; g.textAlign = side > 0 ? 'left' : 'right'; const w = g.measureText(n).width, tx = side > 0 ? Math.min(X(x) + 10 * r, W - w - 2 * r) : Math.max(X(x) - 11 * r, w + 2 * r), ty = Y(y) + f * (up ? -.95 : side > 0 ? .95 : 1.15); g.strokeText(n, tx, ty); g.fillText(n, tx, ty); }
  const [, p] = cut(s), [, q] = cut(Math.min(1, s + .01)), a = Math.atan2(q[0] - p[0], p[1] - q[1]) || 0; g.save(); g.translate(X(p[0]), Y(p[1])); g.rotate(a); g.fillStyle = colors.friend; g.strokeStyle = '#071013'; g.lineWidth = 3 * r; g.beginPath(); g.moveTo(0, -11 * r); g.lineTo(8 * r, 8 * r); g.lineTo(0, 4 * r); g.lineTo(-8 * r, 8 * r); g.closePath(); g.stroke(); g.fill(); g.restore();
}
