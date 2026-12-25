// Les deux aventuriers : corps réalistes (js/corps.js), pilosité, équipement et animations.
const HEROS = [
  { id: 'jaguar', nom: 'Jaguar', atout: 'Rapide et solide', detail: '5 cœurs, pointe de vitesse', coeurs: 5, vitesse: 7.9, sauts: 1 },
  { id: 'quetzal', nom: 'Quetzal', atout: 'Agile et aérienne', detail: '3 cœurs, double saut', coeurs: 3, vitesse: 7.4, sauts: 2 }
];

// Décodage des corps (js/corps.js) : positions, peau animée, expressions
const Corps = {
  t(s, C) { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new C(a.buffer); },
  pos(s) { const q = this.t(s, Int16Array), a = new Float32Array(q.length); for (let i = 0; i < q.length; i += 3) { a[i] = q[i] / 30000; a[i + 1] = q[i + 1] / 30000 + .9; a[i + 2] = q[i + 2] / 30000; } return a; },
  geo(d) {
    const T = THREE, g = new T.BufferGeometry(), u = this.t(d.u, Uint16Array), p = this.pos(d.p);
    g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(this.t(d.o, Int8Array), 3, true));
    g.setAttribute('uv', new T.BufferAttribute(u, 2, true)); g.setAttribute('skinIndex', new T.BufferAttribute(this.t(d.b, Uint8Array), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(this.t(d.w, Uint8Array), 4, true));
    g.setIndex(new T.BufferAttribute(this.t(d.i, Uint16Array), 1));
    if (d.m) { g.morphTargetsRelative = true; g.morphAttributes.position = Object.keys(d.m).map(k => { const q = this.t(d.m[k], Int16Array), a = new Float32Array(q.length); for (let i = 0; i < a.length; i++) a[i] = q[i] / 30000; const b = new T.BufferAttribute(a, 3); b.name = k; return b; }); }
    return g;
  },
  // pilosité : couches superposées qui suivent la peau, percées par une carte de boucles
  poils(d, n) {
    const T = THREE, b = this.geo(d), l = this.t(d.l, Uint8Array), e = this.t(d.d, Uint8Array), N = d.n, g = new T.BufferGeometry(), rep = (a, k) => { const C = a.array.constructor, r = new C(a.array.length * n); for (let i = 0; i < n; i++) r.set(a.array, i * a.array.length); return new T.BufferAttribute(r, k, a.normalized); };
    for (const k in b.attributes) g.setAttribute(k, rep(b.attributes[k], b.attributes[k].itemSize));
    const c = new Float32Array(N * n * 3); for (let i = 0; i < n; i++) for (let j = 0; j < N; j++) { const o = (i * N + j) * 3; c[o] = i / (n - 1); c[o + 1] = l[j] / 255 * .05; c[o + 2] = e[j] / 255; }
    g.setAttribute('couche', new T.BufferAttribute(c, 3)); const I = b.index.array, r = new Uint32Array(I.length * n); for (let i = 0; i < n; i++) for (let j = 0; j < I.length; j++) r[i * I.length + j] = I[j] + i * N; g.setIndex(new T.BufferAttribute(r, 1));
    if (d.m) { g.morphTargetsRelative = true; g.morphAttributes.position = b.morphAttributes.position.map(a => rep(a, 3)); } return g;
  },
  // relief de boucles serrées : pelotes de spirales, de densités différentes
  boucles() {
    if (this._b) return this._b; const S = 256, n = 260, h = new Float32Array(S * S), al = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(4242), P = Array.from({ length: n }, () => [al() * S, al() * S, 7 + al() * 6, al() * 6.28, .72 + al() * .28, al() < .5 ? 1 : -1]);
    for (const [x, y, r, f, k, s] of P) for (let j = -r | 0; j <= r; j++) for (let i = -r | 0; i <= r; i++) { const d = Math.hypot(i, j) / r; if (d > 1) continue; const a = Math.atan2(j, i) * s, sp = .5 + .5 * Math.cos(a + d * 9 + f), v = k * Math.sqrt(1 - d * d) * (.62 + .38 * sp), X = (x + i + S) % S | 0, Y = (y + j + S) % S | 0; if (v > h[Y * S + X]) h[Y * S + X] = v; }
    const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), D = x.createImageData(S, S); for (let i = 0; i < S * S; i++) { const v = Math.min(255, h[i] * 255); D.data.set([v, v, v, 255], i * 4); } x.putImageData(D, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return this._b = t;
  },
  grain() { if (this._g) return this._g; const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.fillStyle = '#999'; x.fillRect(0, 0, S, S); for (let i = 0; i < 5200; i++) { const a = Math.random() * S, b = Math.random() * S, r = .6 + Math.random() * 1.3; x.fillStyle = Math.random() < .7 ? 'rgba(40,40,40,.35)' : 'rgba(235,235,235,.28)'; x.beginPath(); x.ellipse(a, b, r, r * .7, Math.random() * 3, 0, 7); x.fill(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return this._g = t; }
};

// Texture de mèches : cheveux dessinés un à un, plus clairsemés vers les pointes
function brins() {
  const c = document.createElement('canvas'), W = 512, H = 1024; c.width = W; c.height = H; const x = c.getContext('2d'); let g = 97; const al = () => (g = g * 16807 % 2147483647) / 2147483647, coul = ['#4d3c30', '#594638', '#655041', '#705a49', '#7e6653'];
  for (let k = 0; k < 4; k++) for (let i = 0; i < 95; i++) { const e = (al() + al() - 1) * 1.45, u = 64 + e * 38, d = al() * 150, f = H * (.99 - Math.abs(e) * .2 - al() * .16), p = al() * 6; x.strokeStyle = coul[Math.min(4, al() * 5 | 0)]; x.lineWidth = .9 + al() * 1.3; x.beginPath(); for (let y = d; y <= f; y += 16) { const t = y / H, z = k * 128 + 64 + (u - 64) * (1 - .6 * t * t) + Math.sin(t * 7 + p) * 2.5; y === d ? x.moveTo(z, y) : x.lineTo(z, y); } x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

function creerHeros(id) {
  const J = id === 'jaguar', T = THREE, D = CORPS[id], leger = matchMedia('(pointer:coarse)').matches, V3 = a => new T.Vector3(...a);
  const G = () => new T.Group(), racine = G(), corps = G(); racine.add(corps);
  const R = {}, pv = k => V3(D.pivots[k]), os = (k, par) => { const g = R[k] = G(); g.position.copy(pv(k)); if (par) g.position.sub(pv(par)); (par ? R[par] : corps).add(g); return g; };
  os('bassin'); os('torse', 'bassin'); os('cou', 'torse'); os('tete', 'cou');
  for (const i of [0, 1]) { os('bras' + i, 'torse'); os('ep' + i, 'torse'); os('av' + i, 'bras' + i); os('cuisse' + i, 'bassin'); os('ha' + i, 'bassin'); os('tibia' + i, 'cuisse' + i); }
  const RIG = ['bassin', 'torse', 'tete', 'bras0', 'bras1', 'av0', 'av1', 'cuisse0', 'cuisse1', 'tibia0', 'tibia1', 'ep0', 'ep1', 'ha0', 'ha1', 'cou'];
  corps.updateMatrixWorld(true); const sq = new T.Skeleton(RIG.map(k => R[k]), RIG.map(k => new T.Matrix4().makeTranslation(...D.pivots[k].map(v => -v))));
  const tx = (n, c, r = 1) => { const t = Nature.image('h_' + id + '_' + n, c, r); t.wrapS = t.wrapT = T.ClampToEdgeWrapping; return t; };
  const S = {}, peaux = [], vent = { value: new T.Vector3() }, tps = { value: 0 };
  const pose = (n, geo, mat, ombre = true) => { const o = new T.SkinnedMesh(geo, mat); o.bind(sq, new T.Matrix4()); o.frustumCulled = false; o.castShadow = ombre; o.receiveShadow = true; corps.add(o); S[n] = o; if (geo.morphAttributes.position) { o.updateMorphTargets(); peaux.push(o); } return o; };
  const std = o => new T.MeshStandardMaterial(o), grain = (k, b) => { const t = Corps.grain().clone(); t.repeat.set(k, k); t.needsUpdate = true; return { bumpMap: t, bumpScale: b }; };
  // peau : la lumière rasante rougit légèrement, comme à travers la chair
  const chair = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float bo = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.6); outgoingLight += diffuseColor.rgb * (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) * bo * vec3(.55, .16, .10);\n#include <opaque_fragment>`); }; return m; };
  const tete = pose('tete', Corps.geo(D.parts.tete), chair(std({ map: tx('tete', 1), roughness: J ? .52 : .56, ...grain(9, J ? .7 : .5) })));
  pose('corps', Corps.geo(D.parts.corps), chair(std({ map: tx('corps', 1), roughness: .6, ...grain(26, .6) })));
  pose('tenue', Corps.geo(D.parts.tenue), std({ map: tx('tenue', 1), normalMap: tx('tenue_n', 0), normalScale: new T.Vector2(1.3, 1.3), roughness: .86, side: T.DoubleSide }));
  pose('bottes', Corps.geo(D.parts.bottes), std({ map: tx('bottes', 1), roughness: .62 }));
  const fin = (n, c, a, o) => pose(n, Corps.geo(D.parts[n]), std({ ...(c ? { map: tx(n, 1) } : { map: Nature.image('h_cils', 1) }), transparent: true, depthWrite: false, alphaTest: a, side: T.DoubleSide, roughness: .75, opacity: o }), false);
  fin('sourcils', 1, .04, 1); fin('cils', 0, .06, J ? .5 : .7);
  // yeux mobiles, avec un reflet humide
  { const g = Corps.geo(D.parts.yeux), p = g.attributes.position, m = std({ map: tx('yeux', 1), roughness: .06, envMapIntensity: 1.4 }), I = g.index.array; m.color.setScalar(.92); S.yeux = [0, 1].map(k => { const c = D.yeux[k], h = g.clone(), q = h.attributes.position; h.deleteAttribute('skinIndex'); h.deleteAttribute('skinWeight'); const L = []; for (let i = 0; i < I.length; i += 3) if (p.getX(I[i]) < 0 === c[0] < 0) L.push(I[i], I[i + 1], I[i + 2]); h.setIndex(L); for (let i = 0; i < q.count; i++) q.setXYZ(i, q.getX(i) - c[0], q.getY(i) - c[1], q.getZ(i) - c[2]); const o = new T.Mesh(h, m); o.position.copy(V3(c)).sub(pv('tete')); o.receiveShadow = true; R.tete.add(o); return o; }); }
  // barbe et cheveux courts en couches
  const mousse = (n, k, col, clair, rep) => { const m = std({ color: 0xffffff, roughness: .92, side: T.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.boucle = { value: Corps.boucles() }; s.vertexShader = 'attribute vec3 couche; varying vec3 vC; varying vec2 vB;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvC = couche; vB = uv * vec2(${rep}, ${(rep * 1.87).toFixed(2)}); vec3 dp = normalize(normal + ${n === 'poil_cheveux' ? 'vec3(0., .55, .05) * smoothstep(.004, .02, couche.y)' : 'vec3(0., -.45, .12)'}); transformed += dp * couche.x * couche.y;`);
      s.fragmentShader = 'uniform sampler2D boucle; varying vec3 vC; varying vec2 vB;\n' + s.fragmentShader.replace('#include <map_fragment>', `vec2 sp = vec2(cos(vC.x * 9.), sin(vC.x * 9.)) * min(1., vC.y / .012); vec2 v2 = vB + sp * .030; float h = texture2D(boucle, v2).r * .72 + texture2D(boucle, vB * 2.3 + sp * .05 + .37).r * .34; if (h < vC.x * .92 + (1. - vC.z) * .8 + .06) discard; diffuseColor.rgb = mix(vec3(${col}), vec3(${clair}), vC.x * vC.x) * (.35 + .75 * h);`).replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\nvec2 gb = vec2(dFdx(h), dFdy(h)); normal = normalize(normal - vec3(gb, 0.) * 1.6);`); }; m.customProgramCacheKey = () => n; return pose(n, Corps.poils(D.parts[n], k), m, false); };
  if (D.parts.poil_cheveux) { mousse('poil_cheveux', leger ? 11 : 18, '.012,.009,.008', '.052,.040,.034', '3.4'); mousse('poil_barbe', leger ? 8 : 13, '.012,.009,.008', '.045,.034,.029', '5.2'); }
  if (D.parts.cheveux) { // longues mèches qui prennent le vent
    const m = std({ map: tx('cheveux', 1), bumpMap: tx('cheveux', 0), bumpScale: .8, alphaTest: .38, side: T.DoubleSide, roughness: .5 }); const souple = m => { m.onBeforeCompile = s => { s.uniforms.vent = vent; s.uniforms.tps = tps; s.vertexShader = 'uniform vec3 vent; uniform float tps;\n' + s.vertexShader.replace('#include <skinning_vertex>', `#include <skinning_vertex>\nfloat lb = smoothstep(${(D.pivots.cou[1] + .05).toFixed(3)}, ${(D.pivots.cou[1] - .33).toFixed(3)}, position.y); transformed += lb * lb * (vent * .032 + .010 * vec3(sin(tps * 1.7 + position.y * 9. + position.x * 14.), 0., cos(tps * 1.3 + position.x * 20.))) ;`); } }; souple(m); const o = pose('cheveux', Corps.geo(D.parts.cheveux), m); o.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: m.map, alphaTest: .4 });
    if (D.parts.meches) { const mm = std({ map: brins(), alphaTest: .3, side: T.DoubleSide, roughness: .46 }); souple(mm); pose('meches', Corps.geo(D.parts.meches), mm, false); }
  }
  accessoires(J, D, R, tx);
  const inf = Object.fromEntries((tete.geometry.morphAttributes.position || []).map((a, i) => [a.name, i])), regl = (k, v) => { for (const o of peaux) o.morphTargetInfluences[inf[k]] = v; };
  const centre = G(); centre.position.copy(V3(D.yeux[0]).add(V3(D.yeux[1])).multiplyScalar(.5)).sub(pv('tete')); R.tete.add(centre);
  const visage = { G: centre, souffle: vent.value, tps, detail() {}, cligne(k) { regl('clin', k); }, sourit(k) { regl('sourire', k); }, parle(k) { regl('ouvre', k); }, regarde(a, b) { for (const o of S.yeux) o.rotation.set(-b * 1.6, a * 1.6, 0); } };
  return { id, racine, corps, bassin: R.bassin, torse: R.torse, tete: R.tete, cou: R.cou, visage, bras: [R.bras0, R.bras1], av: [R.av0, R.av1], cuisse: [R.cuisse0, R.cuisse1], tibia: [R.tibia0, R.tibia1], ep: [R.ep0, R.ep1], ha: [R.ha0, R.ha1], y0: D.pivots.bassin[1], S, phase: 0, p: {}, clin: 2 };
}

// Équipement : sac à dos sanglé, montre, boucles d'oreilles, revers de manches
function accessoires(J, D, R, tx) {
  const T = THREE, m = (c, r, o) => new T.MeshStandardMaterial({ color: c, roughness: r, ...o }), pt = D.pivots.torse;
  const add = (p, g, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new T.Mesh(g, mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const surf = (x, y, av) => { let a = 0, b = 0; for (const [u, v, f, d] of D.surf) { const w = 1 / (1e-5 + (Math.abs(x) - u) ** 2 + (y - v) ** 2); a += w * w; b += w * w * (av ? f : d); } return b / a; };
  const cuir = m(0xd9b08c, .8), cuirS = m(0xa07a5c, .85), toile = m(0xb9a67c, .97), laiton = m(0xb08a4a, .38, { metalness: .8 }); Nature.scanne(cuir, 'cuir', false); Nature.scanne(cuirS, 'cuir', false); Nature.scanne(toile, 'toile', false);
  const t = R.torse, cou = D.pivots.cou[1], yb = cou - (J ? .27 : .335), dos = surf(.03, yb, 0) - pt[2], Y = yb - pt[1];
  const boite = (w, h, d, r, bi = 1) => { const s = new T.Shape(), a = w / 2 - r, b = h / 2 - r; s.absarc(a, b, r, 0, Math.PI / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); s.absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2); const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: .018 * bi, bevelSize: .014 * bi, bevelSegments: 4, curveSegments: 6 }); g.translate(0, 0, -d); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 3, u.getY(i) * 3); return g; };
  const k = J ? 1 : .88; add(t, boite(.25 * k, .33 * k, .085, .05), toile, 0, Y, dos + .004); add(t, boite(.24 * k, .13 * k, .096, .045), cuir, 0, Y + .115 * k, dos + .002); add(t, boite(.17 * k, .12 * k, .035, .03), toile, 0, Y - .075 * k, dos - .095);
  for (const s of [-1, 1]) { add(t, new T.BoxGeometry(.018, .2 * k, .006), cuirS, s * .065 * k, Y + .02, dos - .118); add(t, new T.BoxGeometry(.026, .022, .009), laiton, s * .065 * k, Y - .035, dos - .121); }
  if (J) { const g = new T.CapsuleGeometry(.047, .25 * k, 6, 18); g.rotateZ(Math.PI / 2); const r = add(t, g, toile, 0, Y + .225 * k, dos - .045); r.material = m(0xb58a66, .98); Nature.scanne(r.material, 'toile', false); for (const s of [-1, 1]) add(t, new T.TorusGeometry(.049, .006, 6, 20), cuirS, s * .08, Y + .225 * k, dos - .045).rotation.y = Math.PI / 2; }
  // bretelles plates posées sur les épaules
  for (const s of [-1, 1]) { const x = J ? .105 : .083, pts = [[x * .8, cou - .10, 0, .012], [x * .92, cou + (J ? -.018 : -.022), null], [x, cou - .075, 1], [x * 1.04, cou - .16, 1], [x * 1.18, cou - .27, 1], [x * 1.45, cou - .36, null], [x * .95, cou - .40, 0, .01]].map(q => new T.Vector3(s * q[0], q[1] - pt[1], (q[2] === null ? (surf(q[0], q[1], 1) + surf(q[0], q[1], 0)) / 2 : surf(q[0], q[1], q[2]) + (q[2] ? .010 : -.010)) - pt[2])); 
    const c = new T.CatmullRomCurve3(pts), n = 40, P = [], U = [], I = []; for (let i = 0; i <= n; i++) { const p = c.getPoint(i / n), tg = c.getTangent(i / n), ex = p.clone().sub(new T.Vector3(p.x * .55, p.y > cou - pt[1] - .06 ? p.y - .1 : p.y, .0)).normalize(), lat = tg.clone().cross(ex).normalize(), nn = lat.clone().cross(tg).normalize(); for (const [a, b] of [[-.0155, 0], [-.013, .005], [.013, .005], [.0155, 0]]) { const q = p.clone().addScaledVector(lat, a).addScaledVector(nn, -b); P.push(q.x, q.y, q.z); U.push(a * 12, i * .12); } if (i < n) for (let j = 0; j < 3; j++) { const o = i * 4 + j; I.push(o, o + 1, o + 4, o + 1, o + 5, o + 4); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const mt = cuirS; mt.side = T.DoubleSide; add(t, g, mt, 0, 0, 0); }
  if (!J) {
    const rose = m(0xe9b4ae, .8), noir = m(0x08080a, .12), arg = m(0xd9d4cc, .25, { metalness: .9 });
    // revers de manche roulés
    const den = m(0xffffff, .9, { side: T.DoubleSide }); den.map = tx('denim', 1); den.map.wrapS = den.map.wrapT = T.RepeatWrapping;
    (D.manches || []).forEach((q, i) => { const pr = [[.95, .034], [.99, .022], [1.03, .016], [1.1, .006], [1.09, -.006], [1.04, -.012], [1.1, -.016], [1.13, -.026], [1.1, -.038], [1.0, -.042], [.9, -.03]].map(a => new T.Vector2(a[0], a[1])), g = new T.LatheGeometry(pr, 40), a = g.attributes.position; for (let k = 0; k < a.count; k++) { const x = a.getX(k), z = a.getZ(k), an = Math.atan2(z, x), f = 1 + .018 * Math.sin(an * 5 + i) + .012 * Math.sin(an * 11 + a.getY(k) * 90); a.setXYZ(k, x * q.r[0] * f, a.getY(k) + .003 * Math.sin(an * 3), z * q.r[1] * f); } g.computeVertexNormals(); add(R['av' + i], g, den, ...q.c); });
    const p = D.poignet; if (p) { const o = new T.Group(); o.position.set(...p.c); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...p.d)); R.av1.add(o); const b = add(o, new T.CylinderGeometry(p.r[0], p.r[0], .022, 24, 1, true), rose, 0, 0, 0, 1, 1, p.r[1] / p.r[0]); rose.side = T.DoubleSide; add(o, boite(.026, .031, .005, .007, .12).rotateY(Math.PI / 2), noir, p.r[0] - .001, 0, 0); }
    for (const o of D.oreilles || []) { const g = new T.Group(); g.position.set(...o); R.tete.add(g); add(g, new T.SphereGeometry(.0026, 8, 6), arg, 0, 0, 0); add(g, new T.CylinderGeometry(.0007, .0007, .018, 5), arg, 0, -.010, 0); add(g, new T.SphereGeometry(.0024, 8, 6), arg, 0, -.02, 0, 1, 1.8, 1); }
  }
}

// etat : 'repos' | 'course' | 'saut' | 'chute' | 'suspendu' | 'monte' | 'salut' | 'victoire'
function animerHeros(h, etat, v, dt, t) {
  h.phase += dt * (3.2 + v * 1.25);
  const s = Math.sin(h.phase), c = Math.cos(h.phase), a = Math.min(1, v / 6.5), r = Math.sin(t * 1.8);
  // [incl torse, tordu, bas, brasG x, brasD x, brasG z, brasD z, avG, avD, cuisseG, cuisseD, tibiaG, tibiaD, tete]
  let q;
  if (etat === 'course') q = [.08 + .2 * a, s * .16 * a, Math.abs(c) * .055 * a - .03 * a, s * 1.05 * a, -s * 1.05 * a, -.14, .14, -.5 - .9 * a, -.5 - .9 * a,
    -s * .95 * a - .12, s * .95 * a - .12, .18 + Math.max(0, c) * 1.5 * a, .18 + Math.max(0, -c) * 1.5 * a, -.12 * a];
  else if (etat === 'saut') q = [.12, 0, 0, -2.1, -.9, -.35, .5, -.5, -.9, -1.15, .3, 1.35, .7, -.15];
  else if (etat === 'chute') q = [.05, 0, 0, -1.4, -1.5, -1.1, 1.1, -.5, -.5, -.55, .2, .8, .45, .15];
  else if (etat === 'suspendu') q = [-.05, 0, 0, -2.95, -2.95, -.12, .12, -.15, -.15, -.35 + r * .05, -.1 - r * .05, .55, .35, -.35];
  else if (etat === 'tyro') q = [-.12, 0, 0, -2.95, -2.95, .1, -.1, -.12, -.12, -.75 + r * .12, -.55 - r * .12, .5, .75, .2];
  else if (etat === 'corde') q = [.02, 0, 0, -2.95, -2.75, .16, -.16, -.2, -.45, -.9, -.6, 1.3, 1.1, -.1];
  else if (etat === 'roule') q = [1.1, 0, -.42, -1.3, -1.3, -.2, .2, -1.7, -1.7, -1.9, -1.9, 2.3, 2.3, .6];
  else if (etat === 'monte') q = [.55, 0, 0, -.7, -.7, -.3, .3, -.9, -.9, -1.5, -.2, 1.8, .4, -.3];
  else if (etat === 'salut') q = [r * .01, 0, r * .004, .05, -2.5, -.12, .5, -.25, -.55 + Math.sin(t * 9) * .28, 0, 0, .02, .02, -.02];
  else if (etat === 'victoire') q = [-.08, 0, Math.abs(Math.sin(t * 4)) * .05, -2.8, -2.8, -.35, .35, -.25, -.25, 0, 0, .04, .04, -.2];
  else q = [r * .012, 0, r * .005, .06 + r * .02, .06 - r * .02, -.13, .13, -.28, -.28, .02, -.03, .04, .06, r * .02];
  if (h.tient && etat !== 'roule') { q[4] = -1.5 + (etat === 'course' ? s * .08 : 0); q[6] = .22; q[8] = -.75; }
  const P = h.q || (h.q = q.slice()), e = 1 - Math.exp(-dt * (etat === 'course' ? 22 : 13));
  for (let i = 0; i < q.length; i++) P[i] += (q[i] - P[i]) * e;
  const pen = h.pench = (h.pench || 0) + ((h.vire || 0) - (h.pench || 0)) * (1 - Math.exp(-dt * 8)); h.choc = Math.max(0, (h.choc || 0) - dt * 3.4); const cq = Math.sin(h.choc * Math.PI) * .12;
  h.torse.rotation.set(P[0] + cq * 1.6, P[1], -pen * .3); h.bassin.rotation.set(0, -P[1] * .7, -pen * .35 + s * .035 * a * (etat === 'course' ? 1 : 0)); h.corps.position.y = P[2] - cq;
  if (etat === 'roule') { h.tr = (h.tr || 0) + dt / .5; h.corps.rotation.x = Math.min(1, h.tr) * Math.PI * 2; const th = h.corps.rotation.x; h.corps.position.y = .55 - .55 * Math.cos(th) - .28 * Math.sin(Math.min(1, h.tr) * Math.PI); h.corps.position.z = -.55 * Math.sin(th); } else { h.tr = 0; h.corps.rotation.x = 0; h.corps.position.z = 0; }
  h.bras[0].rotation.set(P[3], 0, P[5]); h.bras[1].rotation.set(P[4], 0, P[6]);
  h.av[0].rotation.x = P[7]; h.av[1].rotation.x = P[8];
  h.cuisse[0].rotation.x = P[9]; h.cuisse[1].rotation.x = P[10]; h.tibia[0].rotation.x = P[11] + cq * 5; h.tibia[1].rotation.x = P[12] + cq * 5; h.cuisse[0].rotation.x -= cq * 2.6; h.cuisse[1].rotation.x -= cq * 2.6;
  // pieds posés sur le relief : le bassin descend, le genou du côté haut se plie
  { const f = h.sols && etat === 'repos' ? h.sols : null, k = 1 - Math.exp(-dt * 12), z = h.pied || (h.pied = [0, 0]), bas = f ? Math.min(f[0], f[1], 0) : 0; h.creux = (h.creux || 0) + (bas - (h.creux || 0)) * k; h.corps.position.y += h.creux; for (let i = 0; i < 2; i++) { z[i] += ((f ? f[i] - bas : 0) - z[i]) * k; if (z[i] > .004) { const g = 2 * Math.acos(Math.max(.4, 1 - z[i] / .86)); h.tibia[i].rotation.x += g; h.cuisse[i].rotation.x -= g / 2; } } }
  h.cou.rotation.x = P[13] * .4; h.tete.rotation.x = P[13] * .6;
  for (const i of [0, 1]) { h.ep[i].quaternion.identity().slerp(h.bras[i].quaternion, .45); h.ha[i].quaternion.identity().slerp(h.cuisse[i].quaternion, .5); }
  h.visage.tps.value = t;
  { const v = h.visage, k = 1 - Math.exp(-dt * 7), but = h.humeur !== undefined ? h.humeur : etat === 'victoire' || etat === 'salut' ? 1 : etat === 'repos' ? .25 : 0; h.sou = (h.sou || 0) + (but - (h.sou || 0)) * k; v.sourit(h.sou); h.bou = (h.bou || 0) + ((h.parle > 0 ? h.voix && Son.dite ? Son.niveau() : .25 + .75 * Math.abs(Math.sin(t * 11.3) * Math.sin(t * 6.1 + 1)) : 0) - (h.bou || 0)) * (1 - Math.exp(-dt * 22)); v.parle(h.bou); h.parle = Math.max(0, (h.parle || 0) - dt); }
  h.visage.souffle.set(c * .9 * a, a * 2, (etat === 'chute' ? -5 : 0) - a * 3.2 + s * .8 * a);
  h.clin -= dt; if (h.clin < -.16) h.clin = 2 + Math.random() * 3; h.visage.cligne(h.clin < 0 ? Math.sin(Math.min(1, -h.clin / .16) * Math.PI) : 0);
  const g = Math.floor(t * .55); h.visage.regarde(etat === 'repos' ? Math.sin(g * 7.3) * .06 : 0, etat === 'repos' ? Math.sin(g * 3.1) * .025 : 0);
}
