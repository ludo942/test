// Décor et niveau. Repère du niveau : x = largeur, y = hauteur, d = avancée (z du monde = -d).
const alea = (() => { let s = 7; return (a = 1, b) => { s = (s * 16807) % 2147483647; const r = s / 2147483647; return b === undefined ? r * a : a + r * (b - a); }; })();

function bruitTuile(n, seed) { // bruit de valeur qui se répète sans couture
  const g = new Float32Array(n * n); let s = seed * 7919 + 13; for (let i = 0; i < g.length; i++) { s = (s * 16807) % 2147483647; g[i] = s / 2147483647; }
  return (x, y) => { x = ((x % 1) + 1) % 1 * n; y = ((y % 1) + 1) % 1 * n; const i = x | 0, j = y | 0; let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = (i % n), b = (i + 1) % n, c = (j % n) * n, d = ((j + 1) % n) * n; return (g[c + a] * (1 - u) + g[c + b] * u) * (1 - v) + (g[d + a] * (1 - u) + g[d + b] * u) * v; };
}
function texture(n, f, relief) { // f(u,v) -> [hauteur, r, g, b] ; la normale se déduit de la hauteur
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = n; return c; }, c1 = mk(), c2 = mk(), x1 = c1.getContext('2d'), x2 = c2.getContext('2d'), a = x1.createImageData(n, n), b = x2.createImageData(n, n), h = new Float32Array(n * n);
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { const p = f(x / n, y / n); h[i] = p[0]; a.data[i * 4] = p[1]; a.data[i * 4 + 1] = p[2]; a.data[i * 4 + 2] = p[3]; a.data[i * 4 + 3] = 255; }
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    const dx = (h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n]) * relief, dy = (h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]) * relief, l = Math.hypot(dx, dy, 1);
    b.data[i * 4] = 127 - dx / l * 127; b.data[i * 4 + 1] = 127 + dy / l * 127; b.data[i * 4 + 2] = 127 + 127 / l; b.data[i * 4 + 3] = 255;
  }
  x1.putImageData(a, 0, 0); x2.putImageData(b, 0, 0);
  return [c1, c2].map((c, i) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (!i) t.colorSpace = THREE.SRGBColorSpace; return t; });
}

// Fusionne toute la géométrie fixe par matériau et par tranche de 40 m : peu d'appels de dessin.
class Lot {
  constructor() { this.m = {}; }
  seau(mat, d) { const k = mat + '|' + Math.floor(d / 40); return this.m[k] || (this.m[k] = { p: [], n: [], u: [], c: [] }); }
  tri(b, pts, n, uv, col) { for (let i = 0; i < pts.length; i++) { b.p.push(...pts[i]); b.n.push(...n); b.u.push(...uv[i]); b.c.push(...col[i]); } }
  boite(mat, x0, x1, y0, y1, d0, d1, teinte = 1, ech = .25) {
    const z0 = -d1, z1 = -d0, b = this.seau(mat, (d0 + d1) / 2), v = teinte * alea(.93, 1.05), bas = (y1 - y0) > .7 ? .58 : .85, T = [v, v, v], B = [v * bas, v * bas, v * bas];
    const f = (a, b2, c, d, n, uv, cols) => this.tri(b, [a, b2, c, a, c, d], n, [uv[0], uv[1], uv[2], uv[0], uv[2], uv[3]], [cols[0], cols[1], cols[2], cols[0], cols[2], cols[3]]);
    const s = ech, U = (p, q) => [p * s, q * s];
    const Y1 = y1; if ((mat === 'pierre' || mat === 'x') && y1 - y0 > .25 && Math.min(x1 - x0, z1 - z0) > .5) y1 -= Math.min(.055, (y1 - y0) * .15);
    f([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], [U(x0, y0), U(x1, y0), U(x1, y1), U(x0, y1)], [B, B, T, T]);
    f([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], [U(-x1, y0), U(-x0, y0), U(-x0, y1), U(-x1, y1)], [B, B, T, T]);
    f([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], [U(-z1, y0), U(-z0, y0), U(-z0, y1), U(-z1, y1)], [B, B, T, T]);
    f([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], [U(z0, y0), U(z1, y0), U(z1, y1), U(z0, y1)], [B, B, T, T]);
    y1 = Y1;
    if ((mat === 'pierre' || mat === 'x') && y1 - y0 > .25 && Math.min(x1 - x0, z1 - z0) > .5) { // arête supérieure usée
      const e = Math.min(.055, (y1 - y0) * .15), q = .7071, C2 = [v * 1.22, v * 1.2, v * 1.14], K = [C2, C2, T, T], ya = y1, yb = y1 - e;
      f([x0, yb, z1 + .002], [x1, yb, z1 + .002], [x1 - e, ya + .003, z1 - e], [x0 + e, ya + .003, z1 - e], [0, q, q], [U(x0, yb), U(x1, yb), U(x1, ya), U(x0, ya)], K); f([x1, yb, z0 - .002], [x0, yb, z0 - .002], [x0 + e, ya + .003, z0 + e], [x1 - e, ya + .003, z0 + e], [0, q, -q], [U(-x1, yb), U(-x0, yb), U(-x0, ya), U(-x1, ya)], K);
      f([x1 + .002, yb, z1], [x1 + .002, yb, z0], [x1 - e, ya + .003, z0 + e], [x1 - e, ya + .003, z1 - e], [q, q, 0], [U(-z1, yb), U(-z0, yb), U(-z0, ya), U(-z1, ya)], K); f([x0 - .002, yb, z0], [x0 - .002, yb, z1], [x0 + e, ya + .003, z1 - e], [x0 + e, ya + .003, z0 + e], [-q, q, 0], [U(z0, yb), U(z1, yb), U(z1, ya), U(z0, ya)], K);
      f([x0 + e, y1, z1 - e], [x1 - e, y1, z1 - e], [x1 - e, y1, z0 + e], [x0 + e, y1, z0 + e], [0, 1, 0], [U(x0 + e, e - z1), U(x1 - e, e - z1), U(x1 - e, -z0 - e), U(x0 + e, -z0 - e)], [T, T, T, T]);
    } else f([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], [U(x0, -z1), U(x1, -z1), U(x1, -z0), U(x0, -z0)], [T, T, T, T]);
    f([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], [U(x0, z0), U(x1, z0), U(x1, z1), U(x0, z1)], [B, B, B, B]);
  }
  geo(mat, g, M, col = [1, 1, 1], uvEch) {
    const b = this.seau(mat, -M.elements[14]), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, N = new THREE.Matrix3().getNormalMatrix(M), v = new THREE.Vector3(), ix = g.index, L = ix ? ix.count : p.count;
    for (let i = 0; i < L; i++) { const k = ix ? ix.getX(i) : i; v.fromBufferAttribute(p, k).applyMatrix4(M); b.p.push(v.x, v.y, v.z); v.fromBufferAttribute(n, k).applyMatrix3(N).normalize(); b.n.push(v.x, v.y, v.z); u ? b.u.push(u.getX(k) * (uvEch || 1), u.getY(k) * (uvEch || 1)) : b.u.push(0, 0); b.c.push(...col); }
  }
  pose(scene, mats) {
    for (const k in this.m) { const b = this.m[k], g = new THREE.BufferGeometry(), nm = k.split('|')[0]; g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); const o = new THREE.Mesh(g, mats[nm]); o.name = nm; o.receiveShadow = true; o.castShadow = nm !== 'herbe'; scene.add(o); }
    this.m = {};
  }
}

function dessineGlyphe(x, k, s) { // soleil, serpent, jaguar, lune
  x.lineWidth = s * .07; x.lineCap = x.lineJoin = 'round'; const c = s / 2; x.beginPath();
  if (k === 0) { x.arc(c, c, s * .17, 0, 7); x.stroke(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; x.beginPath(); x.moveTo(c + Math.cos(a) * s * .25, c + Math.sin(a) * s * .25); x.lineTo(c + Math.cos(a) * s * .36, c + Math.sin(a) * s * .36); x.stroke(); } }
  else if (k === 1) { for (let i = 0; i <= 44; i++) { const t = i / 44, a = t * 11, r = s * (.05 + t * .27); x.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); } x.stroke(); x.beginPath(); x.arc(c + Math.cos(11) * s * .32, c + Math.sin(11) * s * .32, s * .06, 0, 7); x.fill(); }
  else if (k === 2) { x.ellipse(c, c + s * .1, s * .17, s * .14, 0, 0, 7); x.fill(); for (const [a, b] of [[-.25, -.07], [-.09, -.21], [.09, -.21], [.25, -.07]]) { x.beginPath(); x.ellipse(c + a * s, c + b * s, s * .065, s * .09, a, 0, 7); x.fill(); } }
  else { x.arc(c - s * .02, c, s * .28, .75, 5.53); x.quadraticCurveTo(c - s * .1, c, c + s * .185, c + s * .19); x.stroke(); }
}
function texGlyphe(k, cadre = true) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#a9906a'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 1600; i++) { x.fillStyle = `rgba(${alea() < .5 ? '50,35,20' : '235,215,170'},${alea(.12)})`; x.fillRect(alea(256), alea(256), alea(1, 9), alea(1, 5)); }
  if (cadre) { x.strokeStyle = '#4b351f'; x.lineWidth = 9; x.strokeRect(14, 14, 228, 228); }
  x.save(); x.translate(3, 4); x.strokeStyle = x.fillStyle = 'rgba(255,238,200,.55)'; dessineGlyphe(x, k, 256); x.restore(); x.strokeStyle = x.fillStyle = ['#8f3a22', '#1c625a', '#33200f', '#2c4868'][k]; dessineGlyphe(x, k, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function creerMonde(scene) {
  const T = THREE, lot = new Lot(), W = { solides: [], pieges: [], dards: [], pics: [], pendules: [], serpents: [], torches: [], pieces: [], masques: [], effondre: [], temps: { value: 0 }, colonnes: [] };
  // --- matières
  const a = bruitTuile(8, 1), b = bruitTuile(32, 2), c = bruitTuile(96, 3);
  const fin = matchMedia('(pointer:coarse)').matches ? 512 : 1024, c4 = bruitTuile(256, 9), pierre = texture(fin, (u, v) => {
    const r = Math.floor(v * 4), dec = (r % 2) * .5, bx = (u * 2 + dec) % 1, by = (v * 4) % 1, id = Math.floor(u * 2 + dec) % 2 + r * 2, w = (b(u, v) - .5) * .025;
    const e = Math.min(Math.min(bx + w, 1 - bx - w) * 2, Math.min(by + w * 2, 1 - by - w * 2)), j = Math.min(1, Math.max(0, e / .045)), n = a(u, v) * .38 + b(u, v) * .3 + c(u, v) * .2 + c4(u, v) * .12, fis = Math.max(0, 1 - Math.abs(b(u * 1 + .37, v) - .5) * 30) * (a(u + .6, v) > .56 ? 1 : 0), h = j * .7 + n * .5 - fis * .3;
    const mousse = Math.max(0, Math.min(1, (a(u + .3, v + .1) * .7 + b(u, v + .4) * .5 - .68) * 5)) * (1 - j * .35), L = (.5 + n * .62) * (.42 + j * .58) * (1 - fis * .35) * (.88 + ((id * 37) % 7) / 32);
    return [h, L * (205 * (1 - mousse) + 92 * mousse), L * (182 * (1 - mousse) + 122 * mousse), L * (146 * (1 - mousse) + 62 * mousse)];
  }, fin / 512 * 3.4);
  const roche = texture(512, (u, v) => { const n = a(u, v) * .5 + b(u, v) * .3 + c(u, v) * .2, k = Math.abs(a(u + .5, v * 2) - .5) * 2, L = .4 + n * .8; return [n * 1.4 + k * .3, L * 150, L * 136, L * 112]; }, 7);
  const sol = texture(512, (u, v) => { const n = a(u, v) * .4 + b(u, v) * .3 + c(u, v) * .18 + c4(u, v) * .12, h = Math.max(0, Math.min(1, (a(u + .2, v + .6) + b(u, v) * .5 - .7) * 4)), L = .55 + n * .7; return [n, L * (150 * (1 - h) + 84 * h), L * (112 * (1 - h) + 122 * h), L * (72 * (1 - h) + 50 * h)]; }, 5);
  const std = (t, o = {}) => new T.MeshStandardMaterial({ map: t && t[0], normalMap: t && t[1], roughness: .92, vertexColors: true, ...o });
  // bois : fil, nœuds et fentes ; tronc : anneaux de palmier
  const planche = texture(512, (u, v) => { const l = Math.floor(v * 4), y = (v * 4) % 1, f = c(u * .12 + l * .3, v) * .5 + c4(u * .1 + l * .7, v * 1) * .5, k = Math.sin((v * 90 + a(u + l * .2, v) * 14)) * .5 + .5, e = Math.min(1, Math.min(y, 1 - y) / .035), L = (.42 + f * .5 + k * .2) * (.35 + e * .65) * (.85 + ((l * 37) % 5) / 14); return [e * .8 + f * .5 + k * .16, L * 158, L * 128, L * 98]; }, 4);
  const ecorce = texture(256, (u, v) => { const r = (v * 7 + a(u, v) * .35) % 1, e = Math.min(1, r / .18), f = c(u, v * .25) * .5 + b(u, v * .2) * .5, L = (.5 + f * .6) * (.45 + e * .55); return [r * .6 + f * .5, L * 164, L * 143, L * 118]; }, 4);
  const leger = matchMedia('(pointer:coarse)').matches, vegetal = (t, k, cle, r) => Nature.feuillage(new T.MeshStandardMaterial({ map: t, vertexColors: true, side: T.DoubleSide, alphaTest: .42, roughness: r }), k, cle), nF = { normalScale: new T.Vector2(1.25, 1.25) };
  const mats = W.mats = {
    pierre: Nature.mineral(std(pierre, nF), 'pierre'), roche: Nature.mineral(std(roche), 'roche'), sol: Nature.mineral(std(sol), 'sol'), bois: Nature.mineral(std(planche, { color: 0xcfa27c }), 'bois'), tronc: std(ecorce), uni: std(null, { roughness: .8 }), or: std(null, { roughness: .3, metalness: .75 }),
    feuille: vegetal(Nature.texLarge(), 1, 'l', .5), palme: vegetal(Nature.texPalme(), 1.5, 'p', .55), herbe: vegetal(Nature.texHerbe(), .8, 'h', .8)
  };
  for (const k of ['pierre', 'roche', 'sol', 'bois']) Nature.scanne(mats[k], k);
  { const d = new T.DataTexture(new Uint8Array([120, 98, 72, 255]), 1, 1); d.colorSpace = T.SRGBColorSpace; d.needsUpdate = true; mats.sol.userData.map2 = { value: d }; Nature.image('sentier_d', 1, true, t => { mats.sol.userData.map2.value = t; }); Nature.image('tronc_d', 1, true, t => { mats.tronc.map = t; }); Nature.image('tronc_n', 0, true, t => { mats.tronc.normalMap = t; });
    Nature.image('feuille_d', 1, true, t => { t.wrapS = t.wrapT = T.ClampToEdgeWrapping; mats.feuille.map = t; }); Nature.image('brins_d', 1, true, t => { t.wrapS = t.wrapT = T.ClampToEdgeWrapping; mats.herbe.map = t; }); Nature.image('bois_d', 1, true, t => { mats.bois.map = t; mats.bois.color.set(0xffffff); }); }
  // exemplaires photoscannés : une pose par modèle et par tranche de 40 m
  const mod = Nature.modeles(), semis = {}, neutre = c => { const t = new T.DataTexture(new Uint8Array(c), 1, 1); t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; }, plat = new T.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); plat.needsUpdate = true;
  const matScan = (k, h) => { const p = h > 0, x = new T.MeshStandardMaterial({ map: neutre(p ? [70, 100, 45, 255] : [110, 98, 80, 255]), normalMap: plat, roughness: p ? .55 : .95, side: p ? T.DoubleSide : T.FrontSide, alphaTest: p ? .38 : 0 }); Nature.image(k + '_d', 1, false, t => { x.map = t; }); Nature.image(k + '_n', 0, false, t => { x.normalMap = t; }); return p ? Nature.plante(x, h, k) : Nature.mineral(x, 'scan'); };
  const mScan = { fougere: matScan('fougere', .4), anthurium: matScan('anthurium', .5), calathea: matScan('calathea', .4), herbe: matScan('herbe', .22), rocher: matScan('rocher', 0), rocher2: matScan('rocher2', 0) };
  const seme = (k, M, col = [1, 1, 1]) => { const v = alea(mod[k].length) | 0, c = k + '|' + v + '|' + Math.floor(-M.elements[14] / 20); (semis[c] || (semis[c] = [])).push([M, col]); };
  const plante = () => { const q = new T.Color(), nb = {}; for (const c in semis) { const [k, v] = c.split('|'), l = semis[c], o = new T.InstancedMesh(mod[k][v], mScan[k], l.length); l.forEach(([M, col], i) => { o.setMatrixAt(i, M); o.setColorAt(i, q.setRGB(...col)); }); o.computeBoundingSphere(); o.name = k; o.receiveShadow = true; o.castShadow = k !== 'herbe'; scene.add(o); nb[k] = (nb[k] || 0) + l.length; } W.semis = nb; };
  const teinte = h => { const k = new T.Color(h); return [k.r, k.g, k.b]; };
  const mat4 = (x, y, d, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, -d), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
  // --- constructeurs
  const dur = (x0, x1, y0, y1, d0, d1, o = {}) => { const s = { x0, x1, y0, y1, z0: -d1, z1: -d0, ...o }; W.solides.push(s); return s; };
  const bloc = (x0, x1, y0, y1, d0, d1, mat = 'pierre', o) => { lot.boite(mat, x0, x1, y0, y1, d0, d1); return dur(x0, x1, y0, y1, d0, d1, o); };
  const vue = (x0, x1, y0, y1, d0, d1, mat = 'pierre', t = 1) => lot.boite(mat, x0, x1, y0, y1, d0, d1, t);
  const mobile = (x0, x1, y0, y1, d0, d1, mat, o = {}) => { // objet dur qui bouge : son maillage suit le volume
    const w = x1 - x0, h = y1 - y0, p = d1 - d0, L = new Lot(); L.boite('x', -w / 2, w / 2, -h, 0, -p / 2, p / 2); const g = new T.Group(); L.pose(g, { x: mats[mat] }); g.position.set((x0 + x1) / 2, y1, -(d0 + d1) / 2); g.children[0].receiveShadow = true; scene.add(g);
    const s = dur(x0, x1, y0, y1, d0, d1, { ng: true, bouge: true, ...o }); s.g = g; s.base = g.position.clone(); s.vx = s.vz = s.vy = 0;
    s.place = (x, y, z) => { s.vx = x - g.position.x; s.vy = y - g.position.y; s.vz = z - g.position.z; g.position.set(x, y, z); s.x0 = x - w / 2; s.x1 = x + w / 2; s.y1 = y; s.y0 = y - h; s.z0 = z - p / 2; s.z1 = z + p / 2; }; return s;
  };
  // --- végétation
  const gPalme = Nature.lame(.82, 3.3, leger ? 6 : 9, .62, -.42), gLarge = Nature.lame(.27, 1.05, leger ? 4 : 6, .4, .32), gBrin = Nature.brins(), gTronc = new T.CylinderGeometry(.13, .19, 1, 12, 1), gOr = new T.SphereGeometry(1, 14, 10), gRocs = [1, 2, 3, 4, 5].map(k => Nature.rocher(k, leger ? 4 : 7)), gCaill = [6, 7].map(k => Nature.rocher(k, 1)), gRoc = gOr;
  const verts = [0x3d6b2c, 0x4d7a30, 0x2c5a34, 0x6d8636, 0x37633c].map(teinte), choix = () => verts[alea(verts.length) | 0];
  const palmier = (x, y, d, h = alea(5, 9)) => { const pen = alea(-.12, .12); let px = x, py = y; for (let i = 0; i < 4; i++) { const a2 = pen * (i + 1); lot.geo('tronc', gTronc, mat4(px - Math.sin(a2) * h / 8, py + h / 8, d, 1.15 - i * .15, h / 4 * 1.06, 1.15 - i * .15, 0, 0, a2), [.95, .9, .8]); px -= Math.sin(a2) * h / 4; py += Math.cos(a2) * h / 4; }
    const n = leger ? 11 : 17, k = alea(.95, 1.4), col = choix(); for (let i = 0; i < n; i++) { const sec = i > n - 3 && alea() < .6; lot.geo('palme', gPalme, mat4(px, py - .1, d, k, k, k * alea(.85, 1.1), sec ? alea(.7, 1.1) : alea(-.55, .4), i * 2.4 + alea(.4), 0), sec ? [.36, .24, .1] : col.map(v => v * alea(.75, 1.25))); } };
  const vegete = (x, y, d, k) => { const v = alea(), s = v < .5 ? 'fougere' : v < .78 ? 'anthurium' : 'calathea', e = alea(.8, 1.25), n = leger ? 1 : 1 + alea(2.4) | 0; for (let i = 0; i < n; i++) { const q = k * e * alea(1.1, 1.7) * (s === 'calathea' ? 1.5 : 1.25), g = alea(1, 1.7); seme(s, mat4(x + (i ? alea(-.7, .7) * k : 0), y - .03, d + (i ? alea(-.7, .7) * k : 0), q, q, q, alea(-.12, .12), alea(6.28), alea(-.12, .12)), [g * alea(.9, 1.1), g, g * alea(.8, 1)]); } };
  const touffe = (x, y, d, k = alea(.7, 1.6)) => { if (!leger || alea() < .5) vegete(x, y, d, Math.min(k, 1.9)); if (alea() < (leger ? .3 : .45)) return; const col = choix(); if (alea() < .3) { const n = leger ? 8 : 13; for (let i = 0; i < n; i++) lot.geo('palme', gPalme, mat4(x, y, d, k * .34, k * .42, k * .4 * alea(.75, 1.15), -alea(.1, .75), i * 2.4 + alea(.4), 0), col.map(v => v * alea(.8, 1.3))); return; }
    const n = (leger ? 9 : 14) + alea(5) | 0; for (let i = 0; i < n; i++) { const q = k * alea(.6, 1.1); lot.geo('feuille', gLarge, mat4(x + alea(-.2, .2) * k, y + alea(.25) * k, d + alea(-.2, .2) * k, q, q, q, -alea(.1, 1.15), i * 2.4 + alea(.5), alea(-.3, .3)), col.map(v => v * alea(.7, 1.3))); } };
  const herbes = (x0, x1, y, d0, d1, n) => { n *= leger ? 3 : 7.5; for (let i = 0; i < n; i++) { const x = alea(x0, x1), d = alea(d0, d1); if (alea() > .35 + .65 * Math.abs(Math.sin(x * .8 + d * .5) * Math.cos(d * .37))) continue; const k = alea(.22, .6), col = teinte(alea() < .55 ? 0x7f9c45 : alea() < .7 ? 0xa3ab54 : 0xc0a95e); if (!leger && alea() < .3) { const q = alea(1.1, 2.5), g = alea(1.1, 2); seme('herbe', mat4(x, y - .01, d, q, q, q, 0, alea(6.28), 0), [g * alea(.9, 1.3), g, g * .8]); } else lot.geo('herbe', gBrin, mat4(x, y - .02, d, k * alea(1, 1.5), k, k * alea(1, 1.5), 0, alea(6.28), 0), col); } };
  const roc = (x, y, d, k, sy = .7) => k < .4 && !leger ? seme(alea() < .5 ? 'rocher' : 'rocher2', mat4(x, y, d, k * .8, k * sy * .9, k * .8, alea(-.3, .3), alea(6.28), alea(-.3, .3))) : k >= .4 && k < 2.9 ? seme(alea() < .65 ? 'rocher' : 'rocher2', mat4(x, y + k * .1, d, k * .85, k * sy * 1.35, k * .85, alea(-.15, .15), alea(6.28), alea(-.15, .15))) : k < .4 ? lot.geo('roche', gCaill[alea(2) | 0], mat4(x, y, d, k, k * sy, k, alea(3), alea(6), 0)) : lot.geo('roche', gRocs[alea(5) | 0], mat4(x, y, d, k * 1.06, k * sy * 1.06, k * 1.06, alea(-.2, .2), alea(6.28), alea(-.2, .2)));
  const liane = (x, y, d, L) => { const col = choix(); lot.geo('tronc', gTronc, mat4(x, y - L / 2, d, .1, L, .1)); for (let i = 0; i < L * 6; i++) lot.geo('feuille', gLarge, mat4(x + Math.sin(i * .6) * .08, y - i / 6, d + alea(-.05, .05), .3, .3, .3, alea(.2, .9), alea(6.28), 0), col.map(v => v * alea(.7, 1.2))); };
  const fleur = (x, y, d) => { const col = teinte(alea() < .6 ? 0xe5127d : 0xffb02e); for (let j = 0; j < 4; j++) { const fx = x + alea(-.35, .35), fy = y + alea(-.05, .3), fd = d + alea(-.35, .35); for (let i = 0; i < 5; i++) lot.geo('feuille', gLarge, mat4(fx, fy, fd, .24, .2, .15, -.5, i * 1.256, 0), col); } };
  // --- objets du décor
  const torche = (x, y, d, s) => { const o = new T.Group(); o.position.set(x, y, -d); const f = new T.Mesh(W.gFlamme, W.mFlamme); f.position.y = .28; o.add(f); const hl = new T.Sprite(W.mHalo); hl.scale.setScalar(1.15); hl.position.y = .25; o.add(hl); scene.add(o); lot.geo('bois', gTronc, mat4(x, y - .15, d, .35, .55, .35, 0, 0, s * .3)); W.torches.push({ p: new T.Vector3(x - s * .25, y + .4, -d), f, k: alea(6) }); };
  W.gFlamme = new T.SphereGeometry(.13, 10, 8); { const p = W.gFlamme.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0) { const k = 1 - y / .15; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, y * 2.7); } } }
  W.mFlamme = new T.MeshBasicMaterial({ color: 0xffc35a, fog: false });
  { const k = document.createElement('canvas'); k.width = k.height = 64; const x = k.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,190,90,.75)'); g.addColorStop(.35, 'rgba(255,120,40,.25)'); g.addColorStop(1, 'rgba(255,90,20,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); W.tHalo = new T.CanvasTexture(k); W.mHalo = new T.SpriteMaterial({ map: W.tHalo, blending: T.AdditiveBlending, depthWrite: false, fog: false }); W.mHalo.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <logdepthbuf_vertex>', 'vec4 qH=projectionMatrix*vec4(mvPosition.xy,min(mvPosition.z+1.1,-.2),1.);gl_Position.z=qH.z/qH.w*gl_Position.w;\n#include <logdepthbuf_vertex>'); }; }
  // gardien de pierre : volumes sculptés, collerette de plumes au pigment usé, yeux d'ambre qui s'éveillent
  const gSup = (() => { const q = new T.SphereGeometry(.5, leger ? 14 : 22, leger ? 10 : 16), p = q.attributes.position, f = v => Math.sign(v) * Math.pow(Math.abs(v) * 2, .58) / 2; for (let i = 0; i < p.count; i++) p.setXYZ(i, f(p.getX(i)), f(p.getY(i)), f(p.getZ(i))); q.computeVertexNormals(); return q; })();
  const gCroc = (() => { const q = new T.ConeGeometry(.5, 1, 9, 5), p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - Math.pow(p.getY(i) + .5, 2) * .55); q.computeVertexNormals(); return q; })();
  const gPlume = (() => { const q = new T.SphereGeometry(.5, 9, 9), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + .5; p.setX(i, p.getX(i) * (.55 + y * .75)); p.setZ(i, p.getZ(i) + y * y * -.5); } q.computeVertexNormals(); return q; })();
  const gOeil = new T.SphereGeometry(.5, 12, 9); W.gardes = [];
  const teteSerpent = (x, y, d, k, ry) => { const R = new T.Matrix4().makeRotationY(ry).setPosition(x, y, -d), M = (a2, b2, c2, sx, sy, sz, rx = 0, rz = 0, ry2 = 0) => R.clone().multiply(new T.Matrix4().compose(new T.Vector3(a2 * k, b2 * k, c2 * k), new T.Quaternion().setFromEuler(new T.Euler(rx, ry2, rz, 'YZX')), new T.Vector3(sx * k, sy * k, sz * k))), g = [1, .95, .86], o2 = [.42, .36, .3], os = [1.25, 1.12, .9];
    const P2 = (m, c = g, q = gSup, t = 'roche') => lot.geo(t, q, m, c);
    P2(M(0, .3, -.1, 1.25, .75, 1.5)); P2(M(0, .52, .5, .92, .3, 1.15, .1)); P2(M(0, 1.0, -.35, 1.15, 1.0, .95)); P2(M(0, 1.2, .2, 1.05, .52, 1.35, -.1)); P2(M(0, 1.16, .82, .8, .42, .5, -.12)); P2(M(0, 1.46, .72, .5, .3, .42, -.5)); P2(M(0, .78, .25, .7, .3, 1.0), o2); P2(M(0, .72, .62, .26, .07, .75, .16), [.75, .38, .32]);
    for (const s of [-1, 1]) { P2(M(s * .38, 1.5, .18, .42, .2, .62, -.2, s * -.3)); P2(M(s * .5, 1.33, .28, .2, .27, .34), o2); lot.geo('roche', new T.TorusGeometry(.5, .2, 7, 14), M(s * .27, 1.3, 1.02, .2, .2, .2, 0, 0, s * .5), g); lot.geo('roche', new T.TorusGeometry(.5, .13, 7, 18), M(s * .56, .95, -.2, .52, .52, .4, 0, 0, Math.PI / 2), g);
      for (let i = 0; i < 4; i++) P2(M(s * (.34 - (i ? 0 : .06)), i ? .87 : .8, .92 - i * .24, .13, i ? .22 : .42, .15, Math.PI), os, gCroc); for (let i = 0; i < 3; i++) P2(M(s * .33, .73, .8 - i * .26, .1, .17, .11), os, gCroc); }
    for (const [n, l, z, y2, cs] of [[11, .85, -.62, .95, [[.62, .84, .74], [.86, .5, .4]]], [8, .58, -.42, 1.0, [[.95, .74, .42], [.62, .84, .74]]]]) for (let i = 0; i < n; i++) { const a2 = (i / (n - 1) - .5) * 3.5, c2 = cs[i % 2]; P2(M(Math.sin(a2) * (.55 + l * .42), y2 + Math.cos(a2) * (.5 + l * .42), z, .3, l, .16, -.12, -a2), c2, gPlume); }
    const m = new T.MeshStandardMaterial({ color: 0x3a1d08, emissive: 0xff9a26, emissiveIntensity: .05, roughness: .25 }), im = new T.InstancedMesh(gOeil, m, 2); [-1, 1].forEach((s, i) => im.setMatrixAt(i, M(s * .54, 1.34, .32, .13, .16, .2))); im.computeBoundingSphere(); scene.add(im); W.gardes.push({ m, x, y, z: -d }); };
  // médaillon : pierre gravée cerclée de bronze
  const mMed = [0, 1, 2, 3].map(k => new T.MeshStandardMaterial({ map: texGlyphe(k, false), roughness: .9, color: 0xc9b9a4 }));
  const medaillon = (x, y, d, q, k) => { const o = new T.Mesh(new T.CircleGeometry(q, 28), mMed[k]); o.position.set(x, y, -d + .1); o.receiveShadow = true; scene.add(o); lot.geo('pierre', new T.CylinderGeometry(q * 1.12, q * 1.2, .2, 28), mat4(x, y, d, 1, 1, 1, Math.PI / 2), [.6, .5, .4]); lot.geo('or', new T.TorusGeometry(q, .045, 7, 30), mat4(x, y, d - .1)); };
  // dalle de serment : grès gravé, filet doré qui s'allume sous le poids
  const mDal = () => { const paire = [0, 1].map(lum => { const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d'); if (lum) { q.fillStyle = '#000'; q.fillRect(0, 0, 256, 256); } else q.drawImage(texGlyphe(0, false).image, 0, 0); if (!lum) { q.fillStyle = '#9c8564'; q.globalAlpha = .82; q.beginPath(); q.arc(128, 128, 104, 0, 7); q.fill(); q.globalAlpha = 1; }
      const tr = (col, w, d2) => { q.strokeStyle = q.fillStyle = col; q.lineWidth = w; q.strokeRect(17 + d2, 17 + d2, 222, 222); q.beginPath(); q.arc(128 + d2, 128 + d2, 82, 0, 7); q.stroke(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; q.beginPath(); q.moveTo(128 + d2 + Math.cos(a) * 90, 128 + d2 + Math.sin(a) * 90); q.lineTo(128 + d2 + Math.cos(a) * (i % 2 ? 98 : 104), 128 + d2 + Math.sin(a) * (i % 2 ? 98 : 104)); q.stroke(); } for (const e of [-1, 1]) { q.beginPath(); q.ellipse(128 + d2 + e * 23, 118 + d2, 14, 25, e * .12, 0, 7); q.fill(); q.beginPath(); q.ellipse(128 + d2 + e * 22, 160 + d2, 11, 12, 0, 0, 7); q.fill(); } };
      if (lum) tr('#ffb63c', 6, 0); else { tr('rgba(255,236,200,.5)', 7, 2); tr('#5a4024', 7, 0); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }); return new T.MeshStandardMaterial({ map: paire[0], emissiveMap: paire[1], emissive: 0xffffff, emissiveIntensity: .3, roughness: .85 }); };
  const colonne = (x, y, d, h) => { lot.geo('pierre', new T.CylinderGeometry(.6, .68, h, 12, 4), mat4(x, y + h / 2, d), [1, .96, .9], 1.5); vue(x - .85, x + .85, y, y + .45, d - .85, d + .85); vue(x - .85, x + .85, y + h - .5, y + h, d - .85, d + .85); dur(x - .62, x + .62, y, y + h, d - .62, d + .62, { ng: true }); };
  const piques = (x0, x1, y, d0, d1, h, L = lot) => { for (let x = x0 + .3; x < x1; x += .62) for (let d = d0 + .3; d < d1; d += .62) L.geo(L === lot ? 'uni' : 'x', new T.ConeGeometry(.075, h, 8), mat4(x, y + h / 2, d, 1, 1, 1, alea(-.07, .07), alea(3), alea(-.07, .07)), teinte([0x4a3322, 0x5c4128, 0x3a2a1e][alea(3) | 0])); };
  const piece = (x, y, d) => W.pieces.push({ x, y, z: -d }), rangee = (n, x0, y, d0, x1, d1) => { for (let i = 0; i < n; i++) piece(x0 + (x1 - x0) * i / (n - 1 || 1), y, d0 + (d1 - d0) * i / (n - 1 || 1)); };
  const masque = (x, y, d) => W.masques.push({ x, y, z: -d });

  // ===== 1. La jungle (d -12 à 66)
  bloc(-14, 14, -5, 0, -16, 30, 'sol'); bloc(-14, 14, -5, 0, 33.5, 52, 'sol'); vue(-14, 14, -5, -3, 30, 33.5, 'roche'); piques(-10, 10, -3, 30, 33.5, 1.3);
  bloc(-14, 14, -5, 3, 52, 66, 'pierre'); vue(-14, 14, 3, 3.06, 53.2, 65.4, 'sol');
  for (const s of [-1, 1]) dur(s > 0 ? 10 : -13, s > 0 ? 13 : -10, -5, 40, -16, 66, { ng: true });
  dur(-14, 14, 0, 40, -17, -11, { ng: true });
  for (let d = -14; d < 66; d += 3.4) for (const s of [-1, 1]) { roc(s * alea(11.2, 13), (d > 50 ? 3 : 0) + alea(-.4, .5), d, alea(1.7, 3), alea(.7, 1.2)); if (alea() < .85) palmier(s * alea(11.5, 21), 0, d, alea(6, 12)); touffe(s * alea(9.6, 11.2), d > 52 ? 3 : 0, d + alea(2), alea(1.3, 2.6)); touffe(s * alea(11, 14), alea(2, 4), d, alea(2, 3.4)); vue(s > 0 ? 14 : -40, s > 0 ? 40 : -14, -5, 0, d, d + 3.4, 'sol'); if (alea() < .5) fleur(s * alea(8.8, 10), (d > 52 ? 3 : 0) + .3, d); }
  for (let i = 0; i < 9; i++) { palmier(alea(-10, 10), 0, alea(-16, -11.5)); touffe(alea(-10, 10), 0, alea(-14, -11), 2); }
  for (let d = -6; d < 50; d += leger ? 2.6 : 1.3) for (const s of [-1, 1]) touffe(s * alea(7.4, 9.8), 0, d + alea(-.5, .5), alea(.7, 1.5));
  herbes(-9.8, 9.8, 0, -11, 29, 330); herbes(-9.8, 9.8, 0, 34, 51, 130); herbes(-9.8, 9.8, 3.05, 54, 65, 90);
  for (let i = 0; i < 90; i++) { const d = i < 60 ? alea(-10, 29) : alea(34, 51); roc(alea(-9.6, 9.6), .02, d, alea(.06, .24), .7); }
  bloc(-10, -2.6, 0, 1, 11, 12.3); bloc(2.4, 10, 0, 1.2, 10.8, 12.2); bloc(-2.6, 2.4, 0, .4, 11, 12.2); teteSerpent(-3.6, 1, 11.6, .9, 0); teteSerpent(3.4, 1.2, 11.5, .9, 0);
  bloc(-10, 10, 0, 1.05, 19, 20.2); bloc(5.6, 9.8, 0, 2.6, 23.5, 28.5); bloc(6.6, 9.8, 2.6, 3, 25, 28.5); masque(8.3, 4.1, 27); touffe(9.3, 3, 28, 1); liane(5.55, 2.6, 25, 2);
  bloc(-9.6, -7, 0, 1.3, 24, 26.5); bloc(-10, -8, 0, 4.4, 38, 44); liane(-7.9, 4.4, 41, 4); liane(-7.9, 4.4, 39.4, 2.5); colonne(-5.5, 0, 48, 3.4); colonne(5.5, 0, 48, 4.6); bloc(3, 7, 0, .8, 40, 42.4);
  for (const x of [-9, -6.4, 6.6, 9.1]) liane(x, 3, 51.9, alea(1.5, 2.8)); teteSerpent(-8.2, 3, 56, 1.1, .5); teteSerpent(8.2, 3, 56, 1.1, -.5);
  rangee(5, 0, 1, 3, 0, 9); rangee(3, -1.5, 2.1, 19.6, 1.5, 19.6); rangee(3, 0, 1.9, 30.6, 0, 33); rangee(4, -4, 1, 36, 4, 46); rangee(3, -3, 4, 54.5, 3, 54.5);
  W.serpents.push({ y: 0, z: -37.5, x0: -7, x1: 7, v: 2.1 }, { y: 0, z: -45, x0: -7, x1: 7, v: 2.8 }, { y: 3.06, z: -60, x0: -8, x1: 8, v: 3 });

  // ===== 2. Le cénote (d 66 à 110)
  for (const s of [-1, 1]) { for (let d = 64; d < 112; d += 4.2) { roc(s * alea(15.5, 17.5), -1.5, d, alea(3.6, 4.8), 1.5); roc(s * alea(16, 18), 3.2, d, alea(3, 4), .8); liane(s * alea(12.6, 13.6), alea(3, 5), d, alea(3, 6)); palmier(s * alea(16, 25), 4, d, alea(5, 9)); touffe(s * alea(13.5, 15), 4.4, d, alea(2, 3)); } vue(s > 0 ? 17 : -40, s > 0 ? 40 : -17, -8, 3.5, 60, 112, 'sol'); dur(s > 0 ? 14 : -18, s > 0 ? 18 : -14, -10, 40, 66, 110, { ng: true }); }
  vue(-18, 18, -9, -8, 64, 112, 'roche');
  const pilier = (x0, x1, y, d0, d1) => { bloc(x0, x1, y - .6, y, d0, d1); vue(x0 + .25, x1 - .25, -8, y - .6, d0 + .25, d1 - .25, 'pierre', .9); liane((x0 + x1) / 2, y - .5, d0 + .05, 2.6); touffe(x0 + .25, y, d1 - .3, .55); };
  pilier(-1.5, 1.5, 3, 69, 72); pilier(1.5, 4.5, 3.4, 75, 78); pilier(-3, 1, 4.5, 92, 96); pilier(4.3, 6.6, 4.9, 92.6, 95); masque(5.45, 6.1, 93.8);
  for (const [x, y, d] of [[0, 3.2, 81], [-3, 3, 86.4]]) { const s = mobile(x - 1.4, x + 1.4, y - .45, y, d, d + 2.8, 'bois', { effondre: 0 }); s.def = 0; W.effondre.push(s); lot.boite('bois', x - .16, x + .16, -8, y - 1, d + 1.2, d + 1.6, .8); }
  W.radeau = mobile(-1.6, 1.6, 4.05, 4.5, 98, 101, 'pierre', {});
  rangee(2, 0, 4.1, 70.2, .4, 71); rangee(2, 2.6, 4.5, 76, 3.2, 77); piece(0, 4.3, 82.4); piece(-3, 4.1, 87.8); rangee(3, -1, 5.6, 93, -1, 95); rangee(3, 0, 5.7, 101.5, 0, 106);
  const eau = W.eau = new T.Mesh(new T.PlaneGeometry(40, 50, 1, 1), new T.ShaderMaterial({ transparent: true, uniforms: { t: W.temps }, vertexShader: 'varying vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: 'uniform float t;varying vec3 p;float r1(vec2 i){return fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453);}float vn(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(r1(i),r1(i+vec2(1,0)),f.x),mix(r1(i+vec2(0,1)),r1(i+vec2(1,1)),f.x),f.y);}float h(vec2 q){mat2 m=mat2(.8,.6,-.6,.8);float a=vn(q*.9+vec2(t*.35,t*.2));q=m*q;a+=.5*vn(q*2.1-vec2(t*.5,-t*.3));q=m*q;a+=.24*vn(q*4.6+vec2(-t*.7,t*.6));return a;}void main(){vec2 q=p.xz;float e0=.05;float ds=.16/(1.+distance(cameraPosition,p)*.06);vec3 n=normalize(vec3((h(q)-h(q+vec2(e0,0.)))/e0*ds,1.,(h(q)-h(q+vec2(0.,e0)))/e0*ds));vec2 u=q*.55+n.xz*1.6;float a=0.;for(int i=0;i<4;i++){float k=float(i)+1.;u+=vec2(sin(u.y*1.3+t*.5*k),cos(u.x*1.1-t*.4*k))*.42;a+=1./(.05+abs(sin(u.x+u.y*.6))*3.);}a=pow(a*.07,1.7);float e=smoothstep(8.,17.,abs(p.x));vec3 V=normalize(cameraPosition-p);vec3 c=mix(vec3(.004,.07,.085),vec3(.02,.26,.24),e)+vec3(.18,.5,.42)*min(a,1.)*.16*(.35+e);float f=pow(1.-max(dot(n,V),0.),4.);vec3 r=reflect(-V,n);vec3 ciel=mix(vec3(.95,.5,.38),vec3(.36,.22,.42),smoothstep(0.,.5,r.y));c=mix(c,ciel,.06+f*.72);c+=vec3(1.,.72,.42)*pow(max(dot(r,normalize(vec3(-.34,.22,-1.))),0.),220.)*2.4;gl_FragColor=vec4(c,.95);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  eau.rotation.x = -Math.PI / 2; eau.position.set(0, -5, -88); scene.add(eau);
  const chute = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: W.temps }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float t;varying vec2 v;float h(float x){return fract(sin(x*91.7)*437.5);}void main(){float a=0.;for(int i=0;i<3;i++){float k=8.+float(i)*9.,c=floor(v.x*k),y=fract(v.y*1.3+t*(.8+h(c+float(i))*.7)+h(c*3.1));a+=smoothstep(0.,.5,y)*smoothstep(1.,.5,y)*.42;}a*=smoothstep(0.,.12,v.x)*smoothstep(1.,.88,v.x);gl_FragColor=vec4(vec3(.8,.97,.98),a+.12*smoothstep(0.,.1,v.x)*smoothstep(1.,.9,v.x));}' });
  for (const [x, d, r] of [[-12.4, 79, 1.35], [12.6, 88, -1.35], [-12.6, 101, 1.3]]) { const o = new T.Mesh(new T.PlaneGeometry(4, 10.5), chute); o.position.set(x, -.1, -d); o.rotation.y = r; scene.add(o); }

  // ===== 3. Le parvis et la pyramide (d 110 à 128)
  const Y = 4.5; bloc(-24, 24, -8, Y, 110, 128, 'pierre');
  for (const s of [-1, 1]) dur(s > 0 ? 12 : -15, s > 0 ? 15 : -12, 0, 40, 110, 128, { ng: true });
  for (let d = 111; d < 128; d += 3) for (const s of [-1, 1]) { roc(s * alea(13.2, 15), Y, d, alea(1.5, 2.4), 1); palmier(s * alea(14.5, 22), Y, d, alea(5, 9)); touffe(s * alea(11.4, 12.6), Y, d, alea(1.6, 2.6)); fleur(s * 11, Y + .3, d + 1); }
  herbes(-12, -7.5, Y, 111, 127, 45); herbes(7.5, 12, Y, 111, 127, 45); masque(-10.8, Y + 1.1, 113.2); bloc(-10, -8.6, Y, Y + 1.7, 111.6, 115); rangee(4, -4.5, Y + 1, 114, 4.5, 114);
  const gradin = (x, y0, y1, d0, d1) => { vue(-x, x, y0, y1, d0, d1); vue(-x - .25, x + .25, y1 - .45, y1, d0 - .25, d1 + .25, 'pierre', 1.12); for (let i = -Math.floor(x / 2.4); i <= x / 2.4; i++) lot.geo(i % 2 ? 'roche' : 'or', gSup, mat4(i * 2.4, (y0 + y1) / 2 - .1, d0 - .02, .62, .62, .2), [.8, .72, .6]); };
  // façade percée d'une porte
  bloc(-24, -2.2, Y, 10, 128, 131); bloc(2.2, 24, Y, 10, 128, 131); bloc(-2.2, 2.2, 9, 10, 128, 131); vue(-24.3, 24.3, 9.6, 10.05, 127.7, 131, 'pierre', 1.15);
  for (const s of [-1, 1]) { vue(s * 2.9 - .5, s * 2.9 + .5, Y, 9.2, 127.4, 128, 'pierre', 1.15); teteSerpent(s * 4.6, Y, 126.4, 1.25, 0); torche(s * 3.7, 7.6, 127.7, s); for (let i = 0; i < 4; i++) { medaillon(s * (7 + i * 2.6), 7.3, 127.93, .62, i); } }
  vue(-3.4, 3.4, 9, 9.6, 127.3, 128, 'pierre', 1.2);
  gradin(21, 10, 13.5, 132, 268); gradin(17, 13.5, 17, 137, 262); gradin(13, 17, 20.5, 142, 257); gradin(5, 20.5, 25, 150, 170); vue(-6, 6, 25, 26, 149, 171, 'pierre', 1.15); vue(-1.4, 1.4, 20.5, 23.8, 149.9, 150.1, 'uni', .05);
  for (let i = 0; i < 26; i++) vue(-2.6, 2.6, 10 + i * .42 - .42, 10 + i * .42, 131.4 + i * .72, 152, 'pierre', i % 2 ? 1.12 : .98);
  W.porte1 = mobile(-2.2, 2.2, Y, 9, 128.6, 129.4, 'pierre'); W.dalles = [];
  for (const s of [-1, 1]) { const o = new T.Mesh(new T.BoxGeometry(2, .16, 2), [0, 0, 1, 0, 0, 0].map(q => q ? mDal() : mats.pierre)); o.position.set(s * 6.5, Y + .08, -121); o.receiveShadow = true; scene.add(o); vue(s * 6.5 - 1.25, s * 6.5 + 1.25, Y, Y + .05, 119.75, 122.25, 'pierre', .7); W.dalles.push({ o, m: o.material[2], x: s * 6.5, z: -121 }); }

  // ===== 4. L'intérieur (d 128 à 214)
  const couloir = (d0, d1, l, h, noFloor) => { if (!noFloor) bloc(-l - 1, l + 1, 1, Y, d0, d1); bloc(-l - 4, -l, 1, h, d0, d1); bloc(l, l + 4, 1, h, d0, d1); bloc(-l - 4, l + 4, h, h + .4, d0, d1); };
  const mur = (d, l, h, lp, hp) => { bloc(-l, -lp, Y, h, d, d + 1); bloc(lp, l, Y, h, d, d + 1); bloc(-lp, lp, hp, h, d, d + 1); };
  bloc(-3, 3, 1, Y, 128, 131); couloir(131, 156, 3, 10); for (const d of [133, 141.5, 149, 154]) for (const s of [-1, 1]) torche(s * 2.75, 7.3, d, s);
  for (const [d, ph] of [[135, 0], [138.6, 1.2]]) { const L = new Lot(); piques(-3, 3, 0, -.9, .9, 1.15, L); const g = new T.Group(); L.pose(g, { x: mats.uni }); g.position.set(0, Y - 1.2, -d); scene.add(g); vue(-3, 3, Y, Y + .02, d - 1, d + 1, 'sol', .22); W.pics.push({ g, z: -d, ph, y: Y }); }
  for (const [d, ph, s] of [[143.6, 0, 1], [146.4, .5, -1], [151.4, .9, 1]]) { for (const q of [-1, 1]) lot.geo('uni', gRoc, mat4(q * 3, Y + 1.1, d, .1, .4, .4), teinte(0x2a1a12)); const g = new T.Group(), f = new T.Mesh(new T.CylinderGeometry(.03, .03, .8, 6), new T.MeshStandardMaterial({ color: 0xf2dfb0, emissive: 0xff7a30, emissiveIntensity: .5 })), t = new T.Mesh(new T.ConeGeometry(.07, .2, 6), W.mFlamme); f.rotation.z = Math.PI / 2; t.rotation.z = -Math.PI / 2; t.position.x = .45; g.add(f, t); g.scale.x = s; g.position.set(-9, Y + 1.1, -d); scene.add(g); W.dards.push({ g, z: -d, ph, s, y: Y + 1.1 }); }
  rangee(3, 0, Y + 1, 136.8, 0, 141.4); rangee(4, -1.6, Y + 1, 144.8, 1.6, 150);
  // salle des glyphes
  couloir(156, 176, 9, 13); vue(-2.4, 2.4, 9, 9.13, 174.78, 175, 'or', .8); vue(-2.4, 2.4, 10.23, 10.36, 174.78, 175, 'or', .8); mur(156, 9, 13, 2, 9); mur(175, 9, 13, 2, 9); W.porte2 = mobile(-2, 2, Y, 9, 175.2, 175.8, 'pierre');
  const tg = W.tg = [0, 1, 2, 3].map(k => texGlyphe(k)), mg = tg.map(t => new T.MeshStandardMaterial({ map: t, roughness: .85, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .22 })), ph = new T.MeshStandardMaterial({ color: 0x8d7450, roughness: .9 });
  W.solution = [2, 0, 1]; W.steles = [];
  for (let i = 0; i < 3; i++) { const x = (i - 1) * 4.2, g = new T.Mesh(new T.BoxGeometry(1.5, 1.5, 1.5), [mg[1], mg[3], ph, ph, mg[0], mg[2]]); g.castShadow = g.receiveShadow = true; g.position.set(x, Y + 1.75, -168); scene.add(g); bloc(x - .9, x + .9, Y, Y + 1, 167.1, 168.9); vue(x - .55, x + .55, Y + 2.5, Y + 2.8, 167.45, 168.55); dur(x - .75, x + .75, Y + 1, Y + 2.5, 167.25, 168.75, { ng: true });
    const l = new T.Mesh(new T.PlaneGeometry(1.05, 1.05), new T.MeshStandardMaterial({ map: tg[W.solution[i]], emissive: 0xffffff, emissiveMap: tg[W.solution[i]], emissiveIntensity: .1 })); l.position.set((i - 1) * 1.4, 9.68, -174.93); scene.add(l); W.steles.push({ mg: g.material, g, x, z: -168, k: [0, 3, 0][i], rot: 0, l }); // faces : k=0 soleil(+z) 1 serpent 2 jaguar 3 lune
    const f = new T.Mesh(new T.PlaneGeometry(1.5, 1.5), new T.MeshStandardMaterial({ map: tg[W.solution[i]], emissive: 0xffffff, emissiveMap: tg[W.solution[i]], emissiveIntensity: .35 })); f.position.set(-(i - 1) * -2, 10.7, -157.04); f.rotation.y = Math.PI; scene.add(f); }
  vue(-3.4, 3.4, 9.6, 9.85, 157, 157.2, 'or', .8); vue(-3.4, 3.4, 11.55, 11.8, 157, 157.2, 'or', .8);
  for (const [x, d] of [[-8.7, 160], [8.7, 166], [-8.7, 172], [8.7, 173]]) torche(x, 7.8, d, Math.sign(x)); torche(-4.2, 10.4, 157.35, 0); torche(4.2, 10.4, 157.35, 0); colonne(-6.8, Y, 163, 8.5); colonne(-6.8, Y, 171, 8.5); colonne(6.8, Y, 171, 8.5);
  bloc(6.3, 9, Y, Y + 2.9, 158.5, 163); masque(7.8, Y + 4, 160.6); rangee(3, 7.2, Y + 3.9, 159.4, 7.2, 162); rangee(4, -4, Y + 1, 164, 4, 164);
  // couloir des lames
  bloc(-4, 4, 1, Y, 176, 190); bloc(-4, 4, 1, Y, 193.3, 196); vue(-4, 4, .2, 1, 190, 193.3, 'roche'); piques(-3, 3, 1, 190, 193.3, 1.3); couloir(176, 196, 3, 10, true); for (const d of [178, 186, 194.5]) for (const s of [-1, 1]) torche(s * 2.75, 7.3, d, s);
  for (const [d, p] of [[180.5, 0], [184, 1.6], [187.5, 3.1]]) { const g = new T.Group(), ob = new T.MeshStandardMaterial({ color: 0x232833, roughness: .16, metalness: .6 }), t = new T.Mesh(new T.CylinderGeometry(.05, .05, 4, 6), mats.bois), l = new T.Mesh(new T.CylinderGeometry(.95, .95, .09, 26, 1, false, Math.PI, Math.PI), ob), e = new T.Mesh(new T.TorusGeometry(.93, .035, 6, 26, Math.PI), mats.or); t.position.y = -2; l.rotation.set(Math.PI / 2, Math.PI / 2, 0); l.position.y = -3.9; e.rotation.z = Math.PI; e.position.y = -3.9; g.add(t, l, e); g.position.set(0, 9.8, -d); g.traverse(o => o.castShadow = true); scene.add(g); W.pendules.push({ g, z: -d, ph: p }); }
  rangee(3, 0, Y + 1, 182.2, 0, 189); rangee(3, 0, Y + 2, 190.6, 0, 192.8);
  // salle de l'idole
  couloir(196, 214, 9, 13); mur(196, 9, 13, 2, 9); mur(213, 9, 13, 2.8, 9.6); W.porte3 = mobile(-2.8, 2.8, Y, 9.6, 213.2, 213.8, 'pierre');
  for (const s of [-1, 1]) { colonne(s * 6, Y, 200.5, 8.5); colonne(s * 6, Y, 209, 8.5); teteSerpent(s * 2.6, Y, 209.8, .95, -s * .25); for (const d of [199, 204.7, 211]) torche(s * 8.7, 7.8, d, s); }
  bloc(-9, -6.9, Y, Y + 2.8, 202.6, 207); masque(-8, Y + 3.9, 205); bloc(-1.6, 1.6, Y, Y + .4, 204.4, 207.6); bloc(-.6, .6, Y + .4, Y + 1.35, 205.4, 206.6, 'or', { ng: true });
  const ido = W.idole = new T.Group(), mo = new T.MeshStandardMaterial({ color: 0xffc640, roughness: .24, metalness: .85, emissive: 0xc06a00, emissiveIntensity: .35 }), je = new T.MeshStandardMaterial({ color: 0x17b88f, roughness: .2, emissive: 0x0b7a5c, emissiveIntensity: .5 }), pt = (g, m, x, y, z, a2 = 1, b2 = a2, c2 = a2) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.scale.set(a2, b2, c2); o.castShadow = true; ido.add(o); }, SG = new T.SphereGeometry(1, 18, 14);
  pt(SG, mo, 0, .2, 0, .22, .2, .18); pt(SG, mo, 0, .5, .02, .2, .18, .18); pt(SG, mo, 0, .45, .17, .1, .08, .08); for (const s of [-1, 1]) { pt(SG, mo, s * .14, .66, 0, .065, .08, .04); pt(SG, je, s * .08, .54, .17, .035); pt(SG, mo, s * .16, .08, .12, .07, .06, .11); pt(new T.ConeGeometry(.018, .07, 6), new T.MeshStandardMaterial({ color: 0xfff6e0 }), s * .04, .39, .22, 1, -1, 1); } ido.position.set(0, Y + 1.35, -206); scene.add(ido);
  const rai = W.rai = new T.Mesh(new T.CylinderGeometry(.9, 2, 8, 24, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'varying vec2 v;varying vec3 n,q;void main(){v=uv;n=normalMatrix*normal;vec4 m=modelViewMatrix*vec4(position,1.);q=m.xyz;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec2 v;varying vec3 n,q;void main(){float f=abs(dot(normalize(n),normalize(q)));gl_FragColor=vec4(vec3(1.,.72,.35)*pow(f,2.)*(.12+.3*v.y),1.);}' })); rai.position.set(0, Y + 4, -206); scene.add(rai);
  rangee(3, -7.9, Y + 3.8, 203.2, -7.9, 204);

  // ===== 5. La fuite (d 214 à 276)
  const F = [[214, 231], [234, 250], [253, 272]]; for (const [p, q] of F) bloc(-4, 4, 1, Y, p, q); couloir(214, 272, 3.2, 10.4, true); vue(-4, 4, -3, -2, 230, 280, 'roche'); piques(-3, 3, 1, 231, 234, 1); piques(-3, 3, 1, 250, 253, 1); vue(-4, 4, .2, 1, 231, 234); vue(-4, 4, .2, 1, 250, 253);
  W.cassables = []; for (const [x0, x1, d] of [[-3.2, .4, 222], [-.4, 3.2, 226.5], [-3.2, 3.2, 241], [-3.2, .2, 258], [-.2, 3.2, 262.5]]) { const s = mobile(x0, x1, Y, Y + .95, d, d + 1, 'pierre'); W.cassables.push(s); }
  for (let d = 217; d < 271; d += 9) for (const s of [-1, 1]) torche(s * 2.95, 7.3, d, s);
  rangee(4, 1.8, Y + 1, 217, 1.8, 223); rangee(3, 0, Y + 2, 231.4, 0, 233.6); rangee(3, 0, Y + 2, 240.5, 0, 242.5); rangee(3, 0, Y + 2, 250.4, 0, 252.6); rangee(4, 1.7, Y + 1, 256, 1.7, 260); rangee(3, 0, Y + 2, 272.6, 0, 275);
  const bg = new T.IcosahedronGeometry(2.55, 4); { const p = bg.attributes.position, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 2.1) * Math.cos(v.y * 2.4) * Math.sin(v.z * 1.9 + 1); v.multiplyScalar(1 + n * .07); p.setXYZ(i, v.x, v.y, v.z); } bg.computeVertexNormals(); }
  W.boule = new T.Mesh(bg, new T.MeshStandardMaterial({ map: roche[0], normalMap: roche[1], roughness: .95 })); W.boule.castShadow = true; W.boule.visible = false; scene.add(W.boule);

  // ===== 6. La terrasse
  bloc(-15, 15, -8, Y, 276, 300); bloc(-24, -3.2, -8, 10, 268, 272.2); bloc(3.2, 24, -8, 10, 268, 272.2); vue(-3.8, 3.8, 9.2, 9.8, 272, 272.8, 'pierre', 1.2);
  for (const s of [-1, 1]) { bloc(s > 0 ? 14 : -15, s > 0 ? 15 : -14, Y, Y + 1, 276, 300, 'pierre'); dur(s > 0 ? 14 : -17, s > 0 ? 17 : -14, 0, 30, 272, 300, { ng: true }); teteSerpent(s * 9, Y, 297.5, 1.7, Math.PI); torche(s * 6.4, 7, 298.9, 0); colonne(s * 6.4, Y, 299.2, 2.1); touffe(s * 12.8, Y, 284, 2); touffe(s * 12.5, Y, 292, 2.3); fleur(s * 12, Y + .2, 288); for (let d = 270; d < 330; d += 5) { palmier(s * alea(17, 30), -6, d, alea(8, 13)); touffe(s * alea(16, 19), 1, d, 3); } }
  bloc(-14, -2.4, Y, Y + 1, 299, 300); bloc(2.4, 14, Y, Y + 1, 299, 300); dur(-20, 20, 0, 30, 300, 303, { ng: true }); vue(-150, 150, -9, -8, 300, 369, 'sol'); for (let i = 0; i < 90; i++) { const d = alea(306, 400); const x = alea(-60, 60); palmier(Math.abs(x) < 6 ? x + 12 * Math.sign(x || 1) : x, -8, d, alea(7, 12)); }
  for (let i = 0; i < 260; i++) { const x = alea(-45, 45), d = alea(304, 368); touffe(Math.abs(x) < 3 ? x + 5 : x, -8 + alea(1.5), d, alea(3, 5.5)); }

  Cite.construire(W, { scene, lot, mats, dur, bloc, vue, mobile, roc, palmier, touffe, liane, fleur, herbes, colonne, torche, teteSerpent, rangee, masque, piece, teinte, mat4, alea, gOr, gRoc });
  lot.pose(scene, mats);
  plante();
  // portée : la petite végétation n'existe que près de la caméra, ses ombres encore plus près
  { const c = new T.Vector3(), T2 = []; scene.updateMatrixWorld(true); const loin = leger ? .62 : 1; for (const o of scene.children) { if (!o.isMesh) continue; const v = o.isInstancedMesh && mScan[o.name], a = !v && [mats.herbe, mats.feuille, mats.palme].indexOf(o.material); if (!v && a < 0) continue; if (!o.isInstancedMesh && !o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const s = o.isInstancedMesh ? o.boundingSphere : o.geometry.boundingSphere; c.copy(s.center); T2.push({ o, z: c.z, r: o.isInstancedMesh ? 10 : 20, l: (v ? (o.name === 'herbe' ? 26 : o.name.startsWith('rocher') ? 90 : 44) : [48, 80, 400][a]) * loin, omb: o.castShadow }); }
    W.portee = z => { for (const t of T2) { const e = Math.max(0, Math.abs(t.z - z) - t.r); t.o.visible = e < t.l; t.o.castShadow = t.omb && e < (leger ? 14 : 26); } }; }
  Nature.meteo(scene, leger);

  // --- éléments animés
  // pièces frappées : soleil au centre, points sur le pourtour, creux patinés
  const mPiece = () => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); const g = x.createRadialGradient(100, 90, 10, 128, 128, 130); g.addColorStop(0, '#fff'); g.addColorStop(1, '#b8b8b8'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); x.translate(128, 128); x.strokeStyle = '#3c3c3c'; x.lineWidth = 7; for (const r of [112, 88]) { x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); } x.fillStyle = '#4a4a4a'; for (let i = 0; i < 24; i++) { x.save(); x.rotate(i * Math.PI / 12); x.beginPath(); x.arc(0, 100, 4.5, 0, 7); x.fill(); if (i % 2) { x.beginPath(); x.moveTo(-9, 52); x.lineTo(0, 80); x.lineTo(9, 52); x.fill(); } x.restore(); } x.beginPath(); x.arc(0, 0, 44, 0, 7); x.stroke(); x.lineWidth = 6; x.beginPath(); x.moveTo(-20, 18); x.quadraticCurveTo(0, 32, 20, 18); x.moveTo(0, -8); x.lineTo(0, 10); x.stroke(); for (const s of [-15, 15]) { x.beginPath(); x.arc(s, -10, 6, 0, 7); x.fill(); } const t = new T.CanvasTexture(c); t.anisotropy = 4; return new T.MeshStandardMaterial({ color: 0xffcf4a, map: t, bumpMap: t, bumpScale: 3, roughness: .3, metalness: .75, emissive: 0xa85c00, emissiveMap: t, emissiveIntensity: .32 }); };
  const gp = new T.CylinderGeometry(.24, .24, .05, 20); gp.rotateX(Math.PI / 2); const im = W.imPieces = new T.InstancedMesh(gp, mPiece(), W.pieces.length); im.frustumCulled = false; scene.add(im);
  for (const q of W.masques) { const g = new T.Group(), f = new T.Mesh(SG, je); f.scale.set(.24, .32, .1); g.add(f); for (const s of [-1, 1]) { const o = new T.Mesh(SG, mo); o.position.set(s * .09, .06, .09); o.scale.setScalar(.045); g.add(o); const p = new T.Mesh(SG, mo); p.position.set(s * .25, -.02, 0); p.scale.set(.05, .1, .05); g.add(p); } for (let i = -3; i <= 3; i++) { const p = new T.Mesh(new T.ConeGeometry(.05, .28, 6), i % 2 ? mo : je); p.position.set(Math.sin(i * .32) * .36, Math.cos(i * .32) * .36, 0); p.rotation.z = -i * .32; g.add(p); } const n = new T.Mesh(new T.BoxGeometry(.05, .13, .08), mo), l = new T.Mesh(new T.BoxGeometry(.16, .035, .05), mo); n.position.set(0, -.04, .1); l.position.set(0, -.18, .08); const h = new T.Sprite(new T.SpriteMaterial({ map: W.tHalo, color: 0x50ffd0, blending: T.AdditiveBlending, depthWrite: false })); h.scale.setScalar(1.9); g.add(n, l, h); g.position.set(q.x, q.y, q.z); scene.add(g); q.g = g; }
  for (const s of W.serpents) { s.g = new T.Group(); s.seg = []; for (let i = 0; i < 14; i++) { const o = new T.Mesh(SG, new T.MeshStandardMaterial({ color: i % 3 === 1 ? 0xf0c040 : i % 3 ? 0xb3201c : 0x1a1414, roughness: .4 })), r = i ? .13 * (1 - i / 18) : .15; o.scale.set(r * 1.25, r, r * (i ? 1 : .9)); o.castShadow = true; s.g.add(o); s.seg.push(o); } for (const q of [-1, 1]) { const e = new T.Mesh(SG, W.mFlamme); e.scale.setScalar(.2); e.position.set(.55, .5, q * .55); s.seg[0].add(e); } scene.add(s.g); s.x = s.x0; s.dir = 1; }
  // lucioles
  const n = 620, fp = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const d = i < 200 ? alea(-10, 128) : i < 330 ? alea(131, 270) : i < 370 ? alea(276, 300) : alea(370, 525), b2 = d > 369 ? (d > 508 ? 0 : -3) : d > 50 ? 3.5 : 0; fp.set([alea(-13, 13) * (d > 131 && d < 270 ? .6 : 1), alea(.4, 5) + b2 + (d > 131 && d < 276 ? 1 : 0), -d], i * 3); } const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.BufferAttribute(fp, 3)); W.lucioles = new T.Points(fg, new T.PointsMaterial({ map: W.tHalo, color: 0xffe08a, size: .3, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); scene.add(W.lucioles);
  // aras en vol
  W.aras = []; for (let i = 0; i < 9; i++) { const g = new T.Group(), c = [0xe0221c, 0x1c64d8, 0xf2b01c][i % 3], mm = new T.MeshStandardMaterial({ color: c, roughness: .6, side: T.DoubleSide }), co = new T.Mesh(SG, mm); co.scale.set(.07, .07, .26); g.add(co); const qu = new T.Mesh(new T.ConeGeometry(.05, .5, 5), mm); qu.rotation.x = Math.PI / 2; qu.position.z = .45; g.add(qu); const al = [-1, 1].map(s => { const a2 = new T.BufferGeometry(); a2.setAttribute('position', new T.Float32BufferAttribute([0, 0, -.14, 0, 0, .14, s * .34, 0, .1, 0, 0, -.14, s * .34, 0, .1, s * .3, 0, -.12, s * .3, 0, -.12, s * .34, 0, .1, s * .68, 0, .16], 3)); a2.computeVertexNormals(); const o = new T.Mesh(a2, new T.MeshStandardMaterial({ color: i % 3 ? 0xf2b01c : 0x1c64d8, side: T.DoubleSide, roughness: .6 })); g.add(o); return o; }); scene.add(g); W.aras.push({ g, al, k: i }); }
  // ciel : couchant rose mexicain, nuages et crêtes volcaniques
  W.ciel = new T.Mesh(new T.SphereGeometry(400, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { t: W.temps, nuit: W.nuit = { value: 0 } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float t,nuit;varying vec3 d;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p*=2.1;a*=.5;}return s;}
    void main(){vec3 v=normalize(d);float y=v.y;vec3 s=normalize(vec3(-.34,.15,-1.));float g=max(dot(v,s),0.);
    vec3 c=mix(vec3(1.,.52,.22),vec3(.93,.2,.42),smoothstep(-.02,.2,y));c=mix(c,vec3(.36,.16,.5),smoothstep(.16,.48,y));c=mix(c,vec3(.07,.13,.36),smoothstep(.42,.9,y));
    float k=fb(vec2(v.x/(abs(y)+.16)*1.3+t*.006,v.z/(abs(y)+.16)*1.3));c=mix(c,mix(vec3(1.,.62,.38),vec3(1.,.42,.55),y*2.5),smoothstep(.48,.78,k)*.75*smoothstep(0.,.1,y));
    c+=vec3(1.,.6,.25)*pow(g,14.)*.55+vec3(1.,.8,.5)*pow(g,120.)*.7;c=mix(c,vec3(2.2,1.7,1.),smoothstep(.9966,.9974,g));
    if(nuit>0.){vec3 N=mix(vec3(.05,.13,.22),vec3(.012,.03,.085),smoothstep(0.,.6,y));N+=vec3(.05,.1,.14)*smoothstep(.45,.8,k)*smoothstep(0.,.15,y);
    vec2 q=vec2(atan(v.x,-v.z)*60.,asin(clamp(y,-1.,1.))*60.),iq=floor(q);float st=h(iq);vec2 fq=fract(q)-.5-vec2(h(iq+7.)-.5,h(iq+3.)-.5)*.6;N+=vec3(.9,.95,1.1)*step(.93,st)*smoothstep(.13,.0,length(fq))*(1.3+sin(t*2.+st*90.))*smoothstep(.02,.2,y);
    N+=vec3(.16,.17,.28)*pow(fb(vec2(v.x*3.+v.y*2.,v.y*5.-v.x*2.)),3.)*1.4*smoothstep(.1,.4,y);vec3 mo=normalize(vec3(.3,.42,-1.));float mg=max(dot(v,mo),0.);N+=vec3(.25,.42,.6)*pow(mg,60.)*.5;float disc=smoothstep(.9982,.9986,mg);N=mix(N,vec3(2.1,2.35,2.6)*(.72+.4*fb(v.xy*34.)),disc);c=mix(c,N,nuit);}
    float a=atan(v.x,-v.z);for(int i=0;i<3;i++){float f=float(i),r=.085-f*.034+fb(vec2(a*(2.6+f*2.4)+f*9.,f))*.12-.05;if(i==0)r=max(r,.215-abs(a-.42)*.62);c=mix(c,mix(mix(vec3(.72,.24,.4),vec3(.12,.2,.24),(f+.4)/2.4),mix(vec3(.04,.09,.15),vec3(.008,.02,.035),(f+.4)/2.4),nuit),smoothstep(.004,-.002,y-r));}
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    }` })); W.ciel.renderOrder = -1; scene.add(W.ciel);
  return W;
}
