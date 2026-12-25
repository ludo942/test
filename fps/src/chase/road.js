import * as THREE from 'three';
import { Builder } from '../world/builder.js';
import { G, groups } from '../core/physics.js';

// The ring road. Everything is placed by distance `s` along one path and lateral offset `x` (metres, right positive, 0 = middle of our carriageway).
export const SEG = 24, HALF = 8.3, START = 360, TUNNEL = [79, 110], RAMP = 179, STREET = 184, STOP = 4588, BEATS = [START, 1740, 2960, 4296];
const BACK = 13, AHEAD = 3, SLOTS = BACK + AHEAD + 1, DS = 4, LEN = 5000, UP = new THREE.Vector3(0, 1, 0);
const hash = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

function createPath() {
  const n = LEN / DS + 1, X = new Float32Array(n), Z = new Float32Array(n), H = new Float32Array(n), bell = (s, a, b) => s > a && s < b ? Math.sin(Math.PI * (s - a) / (b - a)) ** 2 : 0; let x = 1150, z = 2100, h = 0;
  for (let i = 0; i < n; i++) {
    X[i] = x; Z[i] = z; H[i] = h; const s = i * DS;
    h += DS * (bell(s, 380, 1000) / 900 - bell(s, 1040, 1800) / 800 + bell(s, 2700, 3300) / 760 - bell(s, 3350, 4180) / 820 - bell(s, 4296, 4420) / 150); x -= Math.sin(h) * DS; z -= Math.cos(h) * DS;
  }
  const at = (A, s) => { const k = Math.min(n - 1.001, Math.max(0, s / DS)), i = k | 0; return A[i] + (A[i + 1] - A[i]) * (k - i); };
  return { heading: (s) => at(H, s), point(s, lat, y, o) { const a = at(H, s); return o.set(at(X, s) + Math.cos(a) * lat, y, at(Z, s) - Math.sin(a) * lat); } };
}
export const kindAt = (i) => i >= STREET ? 'street' : i >= RAMP ? 'ramp' : i === TUNNEL[0] || i === TUNNEL[1] ? 'portal' : i > TUNNEL[0] && i < TUNNEL[1] ? 'tunnel' : i % 19 === 11 ? 'over' : 'open';
export const inTunnel = (s) => { const a = s / SEG; return THREE.MathUtils.smoothstep(a, TUNNEL[0] + .2, TUNNEL[0] + .9) * (1 - THREE.MathUtils.smoothstep(a, TUNNEL[1] + .1, TUNNEL[1] + .8)); };

// ---- painted sheets ------------------------------------------------------------------------------------------
const FONT = '"Arial Narrow","Liberation Sans Narrow",Arial,sans-serif';
function sheet(size, draw, srgb = true) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
// Window sheet: 8 x 8 bays. Modern slab on the left half, stone street front on the right; the last row is plain wall.
function facadeMaterial(low) {
  const S = low ? 512 : 1024, B = S / 8, lit = []; for (let i = 0; i < 64; i++) lit.push(hash(i * 3.7) < .3 ? 1 + Math.floor(hash(i * 9.1) * 4) : 0);
  const rects = (g, f) => { for (let y = 0; y < 7; y++) for (let x = 0; x < 8; x++) { const st = x > 3; f(g, x * B, y * B, st, lit[y * 8 + x], x, y); } };
  const map = sheet(S, (g) => {
    g.fillStyle = '#77736a'; g.fillRect(0, 0, S / 2, S); g.fillStyle = '#9a8f7a'; g.fillRect(S / 2, 0, S / 2, S);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${hash(i) > .5 ? '20,18,16' : '190,186,176'},.05)`; g.fillRect(hash(i + .3) * S, hash(i + .6) * S, 2 + hash(i + .9) * 20, 2 + hash(i + .2) * 50); }
    rects(g, (c, x, y, st, l) => {
      if (st) { c.fillStyle = '#6f6656'; c.fillRect(x, y + B * .94, B, B * .06); c.fillStyle = '#b3a88f'; c.fillRect(x + B * .25, y + B * .06, B * .5, B * .82); c.fillStyle = '#12161c'; c.fillRect(x + B * .31, y + B * .13, B * .38, B * .75); c.fillStyle = '#2a2b2b'; c.fillRect(x + B * .2, y + B * .66, B * .6, B * .025); for (let k = 0; k < 9; k++) c.fillRect(x + B * (.21 + k * .072), y + B * .66, B * .012, B * .24); }
      else { c.fillStyle = '#4c4a45'; c.fillRect(x, y + B * .9, B, B * .1); c.fillStyle = '#10141a'; c.fillRect(x + B * .1, y + B * .2, B * .8, B * .55); c.fillStyle = '#5d5b55'; c.fillRect(x + B * .48, y + B * .2, B * .04, B * .55); }
      if (l) { c.fillStyle = '#6a4a26'; st ? c.fillRect(x + B * .31, y + B * .13, B * .38, B * .75) : c.fillRect(x + B * .1, y + B * .2, B * .38, B * .55); }
    });
  });
  const glow = sheet(S, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, S, S); rects(g, (c, x, y, st, l) => { if (!l) return; const col = ['255,178,96', '255,206,140', '240,150,70', '150,180,235'][l - 1], w = st ? B * .38 : B * .38, h = st ? B * .75 : B * .55, x0 = st ? x + B * .31 : x + B * .1, y0 = st ? y + B * .13 : y + B * .2, q = c.createLinearGradient(0, y0, 0, y0 + h); q.addColorStop(0, `rgba(${col},.75)`); q.addColorStop(.3, `rgba(${col},1)`); q.addColorStop(1, `rgba(${col},.35)`); c.fillStyle = q; c.fillRect(x0, y0, w, h); c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(x0 + w * .48, y0, w * .05, h); if (l === 2) c.fillRect(x0, y0 + h * .55, w * .3, h * .45); }); });
  return new THREE.MeshStandardMaterial({ name: 'chase_facade', map, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 1.5, roughness: .85 });
}
// u0..u1 in bays inside one half of the sheet. A block is a box whose faces repeat whole bays.
function block(w, d, h, stone, y0 = 0) {
  const p = [], n = [], u = [], ix = [], bay = 3.1, off = stone ? .5 : 0, quad = (a, b, c, e, nx, ny, nz, uv) => { const k = p.length / 3; p.push(...a, ...b, ...c, ...e); for (let i = 0; i < 4; i++) n.push(nx, ny, nz); u.push(...uv); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const face = (ax, az, bx, bz, nx, nz, seed) => { const L = Math.hypot(bx - ax, bz - az), cols = Math.max(1, Math.round(L / bay)), rows = Math.max(1, Math.round(h / 3)); for (let c = 0; c < cols; c += 4) for (let r = 0; r < rows; r += 7) { const cw = Math.min(4, cols - c), rh = Math.min(7, rows - r), t0 = c / cols, t1 = (c + cw) / cols, s = (Math.floor(hash(seed + c * 7 + r * 3) * 5) % (5 - cw || 1)) / 8, v = hash(seed + c + r * 5) * (7 - rh + 1) | 0, y = y0 + r * h / rows, Y = y0 + (r + rh) * h / rows; quad([ax + (bx - ax) * t0, y, az + (bz - az) * t0], [ax + (bx - ax) * t1, y, az + (bz - az) * t1], [ax + (bx - ax) * t1, Y, az + (bz - az) * t1], [ax + (bx - ax) * t0, Y, az + (bz - az) * t0], nx, 0, nz, [off + s, (v + 1) / 8, off + s + cw / 8, (v + 1) / 8, off + s + cw / 8, (v + 1 + rh) / 8, off + s, (v + 1 + rh) / 8]); } };
  const X = w / 2, Z = d / 2; face(-X, Z, X, Z, 0, 1, 1); face(X, -Z, -X, -Z, 0, -1, 2); face(X, Z, X, -Z, 1, 0, 3); face(-X, -Z, -X, Z, -1, 0, 4);
  const t = y0 + h, q = off + .1; if (stone) { const e = 2.6, i = Math.min(3, X * .7); quad([-X, t, Z], [X, t, Z], [X - i, t + e, Z], [-X + i, t + e, Z], 0, .5, .8, [q, .02, q + .1, .02, q + .1, .08, q, .08]); quad([X, t, Z], [X, t, -Z], [X - i, t + e, -Z], [X - i, t + e, Z], .75, .66, 0, [q, .02, q, .02, q, .05, q, .05]); quad([-X, t, -Z], [-X, t, Z], [-X + i, t + e, Z], [-X + i, t + e, -Z], -.75, .66, 0, [q, .02, q, .02, q, .05, q, .05]); } else quad([-X, t, Z], [X, t, Z], [X, t, -Z], [-X, t, -Z], 0, 1, 0, [q, .02, q + .1, .02, q + .1, .1, q, .1]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g;
}
// Eight panels, two per row: four direction signs, then four billboards for brands that do not exist.
const SIGNS = [['Porte de Bercy', '1 km', '→'], ['Porte Dorée', '500 m', '↗'], ['Porte de Vincennes', 'A4  Est', '↑'], ['Bastille', 'Centre', '↗']];
function signMaterial(low) {
  const S = low ? 1024 : 2048, k = S / 1024; const map = sheet(S, (g) => {
    g.scale(k, k); g.fillStyle = '#05070a'; g.fillRect(0, 0, 1024, 1024); g.textBaseline = 'middle';
    SIGNS.forEach(([a, b, r], i) => { const x = i % 2 * 512, y = (i >> 1) * 256; g.fillStyle = '#e8ecef'; g.fillRect(x + 4, y + 4, 504, 248); g.fillStyle = i === 3 ? '#e8ecef' : '#0d3f8f'; g.fillRect(x + 12, y + 12, 488, 232); g.fillStyle = i === 3 ? '#101418' : '#f2f5f7'; g.textAlign = 'left'; g.font = `600 ${a.length > 12 ? 58 : 74}px ${FONT}`; g.fillText(a, x + 34, y + 88, 440); g.font = `500 50px ${FONT}`; g.fillText(b, x + 34, y + 176); g.font = `700 104px ${FONT}`; g.textAlign = 'right'; g.fillText(r, x + 480, y + 176); });
    const ad = (i, bg, f) => { const x = i % 2 * 512, y = 512 + (i >> 1) * 256; g.save(); g.beginPath(); g.rect(x, y, 512, 256); g.clip(); g.translate(x, y); const q = g.createLinearGradient(0, 0, 512, 256); q.addColorStop(0, bg[0]); q.addColorStop(1, bg[1]); g.fillStyle = q; g.fillRect(0, 0, 512, 256); f(); g.restore(); }, word = (s, x, y, z, c, w = 700) => { g.fillStyle = c; g.textAlign = 'left'; g.font = `${w} ${z}px ${FONT}`; g.fillText(s, x, y); };
    ad(0, ['#ff6a1f', '#a8123a'], () => { g.fillStyle = '#ffd9a0'; g.beginPath(); g.arc(400, 130, 74, 0, 7); g.fill(); g.fillStyle = '#d43a24'; g.beginPath(); g.arc(424, 116, 74, 0, 7); g.fill(); word('OSTRA', 36, 104, 104, '#fff4e6', 800); word('le café du soir', 40, 184, 44, '#ffe2c4', 500); });
    ad(1, ['#0b2a52', '#1fb7c8'], () => { g.strokeStyle = '#d9fbff'; g.lineWidth = 9; for (let j = 0; j < 5; j++) { g.beginPath(); g.moveTo(300, 60 + j * 34); g.bezierCurveTo(360, 20 + j * 34, 420, 110 + j * 34, 500, 60 + j * 34); g.stroke(); } word('Lumen', 34, 110, 100, '#f2fdff'); word('électricité libre', 38, 186, 42, '#c9f4fb', 500); });
    ad(2, ['#f1e7d2', '#c8b182'], () => { g.fillStyle = '#23211d'; g.fillRect(340, 0, 172, 256); g.fillStyle = '#e8c15a'; g.fillRect(396, 48, 60, 160); g.fillRect(410, 22, 32, 30); word('Verrier', 30, 104, 96, '#23211d'); word('parfums', 34, 178, 48, '#6b5526', 500); });
    ad(3, ['#3a0d57', '#e3327a'], () => { g.fillStyle = '#ffe44d'; for (let j = 0; j < 6; j++) g.fillRect(356 + j * 24, 190 - j * 24, 15, 24 + j * 24); word('Noctile', 30, 104, 98, '#fff'); word('la radio de nuit', 34, 180, 42, '#ffd0e6', 500); });
  });
  return new THREE.MeshStandardMaterial({ name: 'chase_signs', map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: .85, roughness: .5 });
}

// ---- segment prototypes --------------------------------------------------------------------------------------
const L = SEG + .7, JERSEY = [[-.32, 0], [.32, 0], [.31, .1], [.17, .32], [.1, .86], [-.1, .86], [-.17, .32], [-.31, .1]];
const dash = (b, x, z, len, w = .15) => b.box('car_white', [w, .012, len], [x, 0, z], { c: 0 });
function carriage(b, side = true) {
  b.box('asphalt', [HALF * 2 + 1.6, .3, L], [0, -.3, 0], { c: 0 }); for (const x of [-7.35, 7.35]) dash(b, x, 0, L, .22);
  for (const x of [-3.6, 0, 3.6]) for (const z of [-6, 6]) dash(b, x, z, 3.4);
  if (!side) return; b.box('asphalt', [16.4, .3, L], [-17.6, -.3, 0], { c: 0 }); for (const x of [-10.2, -25]) dash(b, x, 0, L, .22); for (const x of [-13.8, -17.5, -21.2]) for (const z of [-6, 6]) dash(b, x, z, 3.4);
}
function lampPost(b) { b.cyl('metal', .1, 8.6, [-9.05, 0, 0], { seg: 8 }); b.beam('metal', [-11.2, 8.9, 0], [-6.9, 8.9, 0], .09, .09); for (const x of [-11.3, -6.8]) { b.box('metal', [.9, .1, .3], [x, 8.86, 0], { c: 0 }); b.box('lamp_warm', [.7, .04, .22], [x, 8.82, 0], { c: 0 }); } }
function verge(b) {
  b.prism('concrete_barrier', JERSEY, L, [-9.05, 0, 0]); b.prism('concrete_barrier', JERSEY, L, [8.85, 0, 0]); b.prism('concrete_barrier', JERSEY, L, [-26.2, 0, 0]);
  b.box('concrete', [36, .2, L], [27.3, -.35, 0], { c: 0 }); b.box('concrete', [40, .2, L], [-46.6, -.35, 0], { c: 0 });
}
function wall(b, x, h) { b.box('concrete_wall', [.24, h, L], [x, 0, 0], { c: 0 }); for (let i = -1; i < 2; i++) b.box('metal', [.34, h + .15, .22], [x, 0, i * 8], { c: 0 }); b.box('metal', [.4, .1, L], [x, h, 0], { c: 0 }); }
const PROTO = {
  open(b) { carriage(b); verge(b); lampPost(b); wall(b, 11.2, 3.4); },
  over(b) {
    carriage(b); verge(b); wall(b, 11.2, 3.4); b.box('concrete', [70, 1.3, 13], [-8, 6, 0], { c: .05 }); for (const z of [-6.4, 6.4]) { b.box('concrete_wall', [70, 1.1, .3], [-8, 7.3, z], { c: 0 }); b.beam('metal', [-43, 8.8, z], [27, 8.8, z], .07, .07); }
    for (const x of [-9.05, 10.4, -27.6]) for (const z of [-3.6, 3.6]) b.box('concrete', [.9, 6, .9], [x, 0, z], { c: .08 }); for (const x of [-4.5, 4.5]) b.box('lamp_cool', [1.6, .05, .2], [x, 5.94, 0], { c: 0 });
  },
  tunnel(b) {
    carriage(b, false); for (const q of [-1, 1]) { const x = q * 9.35; b.box('concrete_barrier', [.9, .85, L], [q * 9, 0, 0], { c: 0 }); b.box('tile_orange', [.3, 3.1, L], [x, .85, 0], { c: 0 }); b.box('car_white', [.32, .22, L], [x, 2.3, 0], { c: 0 }); b.box('concrete', [.3, 1.7, L], [x, 3.95, 0], { c: 0 }); b.box('metal', [.5, .16, L], [q * 8.5, 5.0, 0], { c: 0 }); for (const z of [-6, 6]) { b.box('metal', [.55, .1, 2.8], [q * 5.2, 5.42, z], { c: 0 }); b.box('lamp_warm', [.4, .05, 2.5], [q * 5.2, 5.38, z], { c: 0 }); } b.box('lamp_green', [.08, .26, .7], [q * 9.14, 3.2, -10], { c: 0 }); }
    b.box('concrete', [19.4, .4, L], [0, 5.65, 0], { c: 0 }); for (const z of [-10, -2, 6]) b.box('concrete', [18.6, .32, .5], [0, 5.36, z + 1], { c: 0 }); b.cyl('metal', .62, 2.6, [0, 4.95, -9], { axis: 'z', seg: 12 });
  },
  portal(b) { carriage(b); verge(b); b.box('concrete_wall', [38, 3.6, 1.2], [0, 5.6, 0], { c: .06 }); for (const x of [-14.4, 14.4]) b.box('concrete_wall', [9.6, 5.6, 1.2], [x, 0, 0], { c: 0 }); b.box('car_white', [18.8, .35, 1.3], [0, 5.55, 0], { c: 0 }); for (const z of [-1, 1]) for (const x of [-6, -2, 2, 6]) b.box('lamp_amber', [.5, .18, .08], [x, 6.3, z * .66], { c: 0 }); b.box('concrete', [50, .4, 4], [0, 9, 0], { c: 0 }); },
  ramp(b) { b.box('asphalt', [HALF * 2 + 1.6, .3, L], [0, -.3, 0], { c: 0 }); for (const x of [-7.35, 7.35]) dash(b, x, 0, L, .22); for (const z of [-6, 6]) dash(b, 0, z, 3.4); for (const q of [-1, 1]) { b.prism('concrete_barrier', JERSEY, L, [q * 8.85, 0, 0]); b.box('concrete_wall', [.5, 4.2, L], [q * 9.7, 0, 0], { c: 0 }); b.box('concrete', [36, .2, L], [q * 28, -.35, 0], { c: 0 }); } b.cyl('metal', .1, 8.6, [-9.05, 0, 0], { seg: 8 }); b.beam('metal', [-9, 8.9, 0], [-6.8, 8.9, 0], .09, .09); b.box('lamp_warm', [.7, .04, .22], [-6.8, 8.82, 0], { c: 0 }); },
  street(b) { b.box('asphalt', [HALF * 2 + 1.6, .3, L], [0, -.3, 0], { c: 0 }); dash(b, 0, -6, 3.4); dash(b, 0, 6, 3.4); for (const q of [-1, 1]) { b.box('kerb', [4.4, .16, L], [q * 9.6, 0, 0], { c: 0 }); for (const z of [-8, 0, 8]) b.cyl('metal', .06, .95, [q * 7.75, .15, z], { seg: 6 }); b.cyl('metal', .09, 6, [q * 8.6, 0, 0], { seg: 8 }); b.box('lamp_warm', [.42, .5, .42], [q * 8.6, 6, 0], { c: 0 }); } },
  gantry(b) { b.box('metal', [.34, 6.6, .34], [-9.05, .8, 0], { c: 0 }); b.box('metal', [.34, 7.4, .34], [-26.2, 0, 0], { c: 0 }); for (const y of [6.7, 7.5]) for (const z of [-.3, .3]) b.beam('metal', [-26.2, y, z], [-9.05, y, z], .09, .09); for (let x = -25; x < -9.5; x += 1.6) for (const z of [-.3, .3]) b.beam('metal', [x, 6.7, z], [x + .8, 7.5, z], .05, .05); for (const x of [-21.4, -13.8]) b.box('metal_dark', [5.9, 2.95, .1], [x, 5.7, .42], { c: 0 }); },
  board(b) { for (const x of [-2.6, 2.6]) b.box('metal_dark', [.3, 7.5, .3], [x, 0, -.3], { c: 0 }); b.box('metal_dark', [9.4, 4.9, .3], [0, 6.4, -.2], { c: 0 }); b.box('metal', [9.2, .08, .7], [0, 6.2, .3], { c: 0 }); },
};

export function createRoad(ctx, K) {
  const { physics } = ctx, { RAPIER, world } = physics, path = createPath(), root = new THREE.Group(), mats = [], kinds = {}, M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), O = new THREE.Vector3(1, 1, 1), HIDE = new THREE.Matrix4().makeScale(0, 0, 0); root.name = 'chase-road';
  const low = K.low, facade = facadeMaterial(low), signs = signMaterial(low); mats.push(facade, signs);
  const inst = (geo, mat, cap, name) => { const m = new THREE.InstancedMesh(geo, mat, cap); m.name = name; m.count = 0; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.matrixAutoUpdate = false; root.add(m); return m; };
  let n = 1; for (const k in PROTO) { const b = new Builder(n++, { chunk: 1e5, alias: K.alias }); PROTO[k](b); const g = b.bake((m) => K.resolve(m), { split: 1e9, cell: 0 }); kinds[k] = { list: g.children.map((c) => inst(c.geometry, c.material, k === 'gantry' || k === 'board' ? 6 : SLOTS, `chase_${k}_${c.name}`)), n: 0 }; }
  const blocks = [block(34, 14, 27, false), block(20, 20, 45, false), block(46, 12, 21, false), block(23.6, 12, 17.5, true)].map((g, i) => ({ list: [inst(g, facade, 40, `chase_block${i}`)], n: 0 }));
  // sign faces share one buffer that is rewritten when the road moves on
  const SG = 24, sp = new Float32Array(SG * 12), sn = new Float32Array(SG * 12), su = new Float32Array(SG * 8), si = []; for (let i = 0; i < SG; i++) si.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('normal', new THREE.BufferAttribute(sn, 3)); sg.setAttribute('uv', new THREE.BufferAttribute(su, 2)); sg.setIndex(si); const signMesh = new THREE.Mesh(sg, signs); signMesh.frustumCulled = false; signMesh.name = 'chase_signs'; root.add(signMesh); let signN = 0;
  const panel = (cell, w, h, m) => { if (signN >= SG) return; const o = signN++, u = cell % 2 * .5, v = 1 - (cell >> 1) * .25; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], i) => { P.set(a * w / 2, b * h / 2, 0).applyMatrix4(m).toArray(sp, o * 12 + i * 3); P.set(0, 0, 1).transformDirection(m).toArray(sn, o * 12 + i * 3); su[o * 8 + i * 2] = u + (a > 0 ? .498 : .002); su[o * 8 + i * 2 + 1] = v - (b > 0 ? .002 : .248); }); };

  // colliders: one set per slot, moved when the slot is recycled
  const off = { x: 0, y: -400, z: 0 }, box = (x, y, z, s) => { const c = world.createCollider(RAPIER.ColliderDesc.cuboid(x, y, z).setTranslation(0, -400, 0).setCollisionGroups(groups(G.STATIC, G.ALL))); return physics.tag(c, { surface: s, kind: 'static', object: null }); };
  const slots = Array.from({ length: SLOTS }, () => ({ i: -1, parts: [[box(26, .5, L / 2, 'concrete'), -9, -.5, 0], [box(.2, .45, L / 2, 'concrete'), 8.85, .43, 0], [box(.2, .45, L / 2, 'concrete'), -9.05, .43, 0], [box(.2, 2.7, L / 2, 'concrete'), -9.4, 2.9, 1], [box(.2, 2.7, L / 2, 'concrete'), 9.4, 2.9, 1], [box(9.6, .2, L / 2, 'concrete'), 0, 5.8, 1]] }));
  const put = (k, m) => { const q = k.n++; for (const e of k.list) if (q < e.instanceMatrix.count) e.setMatrixAt(q, m); };
  const place = (s, x, y, ry, m = M) => { path.point(s, x, y, P); return m.compose(P, Q.setFromAxisAngle(UP, path.heading(s) + ry), O); };
  let first = -1e9;
  const api = {
    root, path, dress: [],            // parked vehicles in view: { s, x, ry, kind, seed }
    // Builds the window of road around distance s. Cheap when nothing changed.
    update(s) {
      const i0 = Math.floor(s / SEG) - BACK; if (i0 === first) return false; first = i0; for (const k in kinds) kinds[k].n = 0; for (const b of blocks) b.n = 0; signN = 0; api.dress.length = 0;
      for (let i = i0; i < i0 + SLOTS; i++) {
        const c = (i + .5) * SEG, kind = kindAt(i); put(kinds[kind], place(c, 0, 0, 0)); const slot = slots[((i % SLOTS) + SLOTS) % SLOTS];
        if (slot.i !== i) { slot.i = i; for (const [col, x, y, t] of slot.parts) { if (t && kind !== 'tunnel') { col.setTranslation(off); continue; } path.point(c, x, y, P); col.setTranslation(P); col.setRotation(Q); } }
        if (kind === 'open' || kind === 'over') {
          if (i % 9 === 4) { put(kinds.gantry, place(c + 6, 0, 0, 0)); for (const [j, x] of [[0, -21.4], [1, -13.8]]) panel((Math.floor(i / 9) + j) % 4, 5.6, 2.7, place(c + 6, x, 7.15, 0, M2).multiply(_shift)); }
          if (i % 7 === 2) { const r = i % 2 ? 1 : -1; put(kinds.board, place(c, r > 0 ? 16.5 : -31, 0, r * .3)); panel(4 + Math.floor(i / 7) % 4, 9, 4.5, place(c, r > 0 ? 16.5 : -31, 8.85, r * .3, M2)); }
          if (i % 5 === 1) api.dress.push({ s: c + 5, x: -12 - Math.floor(hash(i) * 4) * 3.6, ry: Math.PI + (hash(i + 5) - .5) * .5, kind: ['sedan', 'hatch', 'suv'][Math.floor(hash(i + 2) * 3)], seed: i });
        }
        if (kind !== 'tunnel' && kind !== 'street') for (const q of [-1, 1]) { const h = hash(i * 2.3 + q); if (h < .62) { const v = Math.floor(h / .62 * 3), b = blocks[v]; put(b, place(c, q > 0 ? 34 + hash(i + 9) * 16 : -50 - hash(i + 4) * 18, 0, q * .2 * (h - .3) + (v === 1 ? 0 : Math.PI / 2))); } }
        if (kind === 'street') for (const q of [-1, 1]) put(blocks[3], place(c, q * 17.8, 0, Math.PI / 2 * q));
      }
      for (const k in kinds) for (const m of kinds[k].list) { m.count = kinds[k].n; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; } for (const b of blocks) { b.list[0].count = Math.min(40, b.n); b.list[0].visible = b.n > 0; b.list[0].instanceMatrix.needsUpdate = true; }
      sg.setDrawRange(0, signN * 6); signMesh.visible = signN > 0; for (const k of ['position', 'normal', 'uv']) sg.attributes[k].needsUpdate = true; return true;
    },
    park() { first = -1e9; for (const s of slots) { s.i = -1; for (const p of s.parts) p[0].setTranslation(off); } },
    dispose() { for (const s of slots) for (const p of s.parts) { physics.info.delete(p[0].handle); world.removeCollider(p[0], false); } root.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.dispose?.(); } }); for (const m of mats) { m.map?.dispose(); m.emissiveMap?.dispose(); m.dispose(); } root.removeFromParent(); },
  };
  return api;
}
const _shift = new THREE.Matrix4().makeTranslation(0, 0, .5);
