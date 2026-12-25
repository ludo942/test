// Les deux aventuriers : modèles 3D stylisés construits par code, et leurs animations.
const HEROS = [
  { id: 'jaguar', nom: 'Jaguar', atout: 'Rapide et solide', detail: '5 cœurs, pointe de vitesse', coeurs: 5, vitesse: 7.9, sauts: 1 },
  { id: 'quetzal', nom: 'Quetzal', atout: 'Agile et aérienne', detail: '3 cœurs, double saut', coeurs: 3, vitesse: 7.4, sauts: 2 }
];

function creerHeros(id) {
  const J = id === 'jaguar', T = THREE;
  const cm = {}, m = (c, r = .8, o = {}) => cm[c + '/' + r + (o.side || '')] || (cm[c + '/' + r + (o.side || '')] = new T.MeshStandardMaterial({ color: c, roughness: r, ...o }));
  const peau = m(J ? 0x80523a : 0xdba887, .6), poil = m(J ? 0x17100d : 0x4a2c1c, J ? .95 : .55);
  const veste = m(J ? 0x1d1c22 : 0x8fb0c6, .85, { side: T.DoubleSide }), haut = m(J ? 0x8d9096 : 0xf3eee4, .9);
  const pant = m(J ? 0x4b4636 : 0x262a35, .9), cuir = m(0x6b3f22, .7), botte = m(0x3d2516, .75), or = m(0xe0a63a, .35, { metalness: .7 });
  const noir = m(0x0b0808, .2);
  const G = () => new T.Group();
  const add = (p, g, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => {
    const o = new T.Mesh(g, mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; p.add(o); return o;
  };
  const S = new T.SphereGeometry(1, 22, 16), cap = (r, l) => new T.CapsuleGeometry(r, l, 5, 12);
  const k = J ? 1 : .94;                     // carrure
  const racine = G(), corps = G(); racine.add(corps);
  // tissu : plis larges et trame, en relief
  const tis = document.createElement('canvas'); tis.width = tis.height = 128; { const x = tis.getContext('2d'), d = x.createImageData(128, 128); for (let j = 0, i = 0; j < 128; j++) for (let k = 0; k < 128; k++, i += 4) { const u = k / 128 * 6.283, v = j / 128 * 6.283, f = Math.sin(v * 3 + Math.sin(u * 2) * 1.4 + Math.sin(v * 2 + u) * .8) * .5 + Math.sin(u * 3 + v * 2 + Math.sin(v * 3)) * .3, t = ((k + j) % 4 < 2 ? 9 : -9); d.data[i] = d.data[i + 1] = d.data[i + 2] = 128 + f * 88 + t; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); }
  const bump = (mt, k, r) => { const t = new T.CanvasTexture(tis); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(r, r); mt.bumpMap = t; mt.bumpScale = k; return mt; }; bump(veste, J ? 1.6 : 2.2, 2); bump(haut, 1.5, 2); bump(pant, 2, 2);
  // volume de révolution lissé, ovale, avec plis sculptés
  const tour = (pts, sx = 1, sz = 1, plis = 0, a0 = Math.PI, la = Math.PI * 2) => { const c = new T.SplineCurve(pts.map(p => new T.Vector2(p[0], p[1]))), g = new T.LatheGeometry(c.getPoints(Math.max(10, pts.length * 4)).map(p => (p.x = Math.max(0, p.x), p)), 30, a0, la), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), k = 1 + plis * (Math.sin(y * 52 + Math.sin(a * 2) * 2.2) * .5 + Math.sin(a * 3 + y * 21) * .5); p.setXYZ(i, x * k * sx, y, z * k * sz); } g.computeVertexNormals(); if (la > 6.28) { const n = g.attributes.normal, L = n.count / 31; for (let j = 0; j < L; j++) for (const q of 'XYZ') { const e = 30 * L + j, v = (n['get' + q](j) + n['get' + q](e)) / 2; n['set' + q](j, v); n['set' + q](e, v); } } return g; };
  const bassin = G(); bassin.position.y = .93; corps.add(bassin);
  add(bassin, tour(J ? [[0, -.12], [.1, -.115], [.152, -.05], [.158, .03], [.146, .11]] : [[0, -.12], [.1, -.115], [.163, -.05], [.158, .03], [.13, .11]], 1, .74, .008), pant);
  const ceint = add(bassin, new T.TorusGeometry(J ? .15 : .137, .017, 8, 34), cuir, 0, .1, 0, 1, .77, 1.7); ceint.rotation.x = Math.PI / 2;
  add(bassin, new T.BoxGeometry(.055, .05, .018), or, 0, .1, .124); add(bassin, new T.BoxGeometry(.032, .028, .022), cuir, 0, .1, .125);
  for (const s of [-1, 1]) { add(bassin, new T.BoxGeometry(.045, .115, .1), cuir, s * .168, .01, .015).rotation.z = s * .1; add(bassin, new T.BoxGeometry(.05, .04, .105), m(0x4f2d17, .7), s * .17, .058, .015).rotation.z = s * .1; }
  const torse = G(); torse.position.y = .08; bassin.add(torse);
  const prof = J ? [[.14, 0], [.147, .1], [.168, .22], [.19, .33], [.192, .4], [.162, .465], [.09, .505], [.06, .54]] : [[.13, 0], [.116, .09], [.125, .19], [.152, .3], [.152, .37], [.13, .43], [.072, .475], [.046, .52]];
  const mail = tour(prof, 1, .7, .006); if (!J) { const p = mail.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) { const u = (Math.abs(p.getX(i)) - .05) / .062, w = (p.getY(i) - .3) / .075; p.setZ(i, p.getZ(i) + .026 * Math.exp(-u * u - w * w)); } mail.computeVertexNormals(); } add(torse, mail, haut);
  const pv = prof.slice(0, 7).map((p, i) => [p[0] * 1.07 + .011 + (i ? 0 : .014), p[1] - (i ? 0 : .085)]);
  add(torse, tour(pv, 1, J ? .74 : .82, .013, .4, Math.PI * 2 - .8), veste);
  const lis = m(J ? 0x121116 : 0x6f92a9, .8, { side: T.DoubleSide }); // bords de veste et col rabattu
  for (const s of [-1, 1]) { const P2 = pv.map(q => new T.Vector3(s * Math.sin(.4) * q[0], q[1], Math.cos(.4) * q[0] * (J ? .74 : .82) + .003)); add(torse, new T.TubeGeometry(new T.CatmullRomCurve3(P2), 24, .0075, 6), lis); add(torse, new T.BoxGeometry(.07, .06, .012), lis, s * (J ? .115 : .095), J ? .3 : .3, J ? .118 : .115).rotation.set(-.08, s * .62, 0); }
  add(torse, tour(J ? [[.088, .485], [.092, .52], [.082, .56], [.1, .545], [.128, .485]] : [[.066, .455], [.074, .495], [.066, .53], [.086, .512], [.114, .45]], 1, .92, 0, .55, Math.PI * 2 - 1.1), veste);
  // sac à dos sanglé, couverture roulée, lanterne
  add(torse, new T.CapsuleGeometry(.1, .13, 6, 14), cuir, 0, .25, -.185, 1.22, 1, .68); add(torse, new T.CapsuleGeometry(.07, .06, 6, 12), m(0x5a341b, .72), 0, .2, -.258, 1.15, 1, .5);
  const rl = add(torse, cap(.048, .2), m(0xa9794a, .95), 0, .42, -.19); rl.rotation.z = Math.PI / 2; for (const s of [-1, 1]) { add(torse, new T.TorusGeometry(.05, .008, 6, 16), cuir, s * .075, .42, -.19).rotation.y = Math.PI / 2; const x0 = J ? .105 : .088, st = [[x0, .47, -.13], [x0 + .012, J ? .5 : .475, -.02], [x0 + .012, .42, J ? .128 : .118], [x0 + .035, .28, J ? .125 : .115], [x0 + .07, .12, .02], [x0 + .02, .1, -.14]]; add(torse, new T.TubeGeometry(new T.CatmullRomCurve3(st.map(q => new T.Vector3(q[0] * s, q[1], q[2]))), 24, .0115, 6), cuir); }

  // tête
  const cou = G(); cou.position.y = J ? .52 : .49; torse.add(cou);
  add(cou, new T.CylinderGeometry(J ? .058 : .043, J ? .068 : .05, .13, 14), peau, 0, .035, 0);
  const tete = G(); tete.position.y = J ? .2 : .184; tete.scale.setScalar(1.12); cou.add(tete);
  const visage = Visage.creer(J, { peau: J ? 0x80523a : 0xdba887, poil: J ? 0x17100d : 0x43301f, or }); visage.G.position.y = .012; tete.add(visage.G);

  // membres d'un seul tenant, mains articulées
  const bras = [], av = [], cuisse = [], tibia = [];
  for (const s of [-1, 1]) {
    const R1 = J ? .064 : .049, R2 = J ? .049 : .038, b = G(); b.position.set(s * (J ? .198 : .157), J ? .412 : .385, 0); torse.add(b); bras.push(b);
    add(b, tour([[0, .066], [R1 * .75, .05], [R1 * 1.08, 0], [R1 * 1.05, -.07], [R1 * .93, -.16], [R2 * 1.04, -.25], [R2 * .8, -.29], [0, -.305]], 1, 1, .02), veste);
    const f = G(); f.position.y = -.265; b.add(f); av.push(f);
    if (J) add(f, tour([[0, .045], [R2 * .95, .02], [R2 * 1.06, -.04], [R2 * .95, -.12], [.037, -.2], [.041, -.222], [.03, -.224]], 1, 1, .025), veste);
    else { add(f, tour([[0, .04], [R2, .015], [R2 * 1.08, -.03], [R2 * 1.02, -.07]], 1, 1, .02), veste); add(f, new T.TorusGeometry(R2 * .98, .011, 8, 20), veste, 0, -.078, 0).rotation.x = Math.PI / 2; }
    add(f, tour([[.02, -.02], [J ? .038 : .034, -.06], [J ? .036 : .031, -.13], [J ? .026 : .021, -.215], [J ? .027 : .022, -.25]], 1, .86), peau);
    const ma = G(); ma.position.set(0, -.25, 0); f.add(ma); const kh = J ? 1 : .86; ma.scale.setScalar(kh);
    add(ma, S, peau, 0, -.04, .002, .017, .046, .036);
    for (let i = 0; i < 4; i++) { const z = .027 - i * .0175, l = [.03, .034, .032, .025][i], p1 = add(ma, cap(.0088, l), peau, -s * .003, -.088, z), p2 = add(ma, cap(.0078, l * .8), peau, -s * .013, -.088 - l * 1.05, z); p1.rotation.z = -s * .16; p2.rotation.z = -s * .5; }
    const po = add(ma, cap(.0098, .034), peau, -s * .012, -.047, .042); po.rotation.set(-.55, 0, -s * .35);
    if (J) add(f, new T.TorusGeometry(.031, .006, 6, 18), cuir, 0, -.235, 0).rotation.x = Math.PI / 2; else if (s === 1) { add(f, new T.CylinderGeometry(.0265, .0255, .03, 18), m(0xf2b3b8, .5), 0, -.205, 0); add(f, new T.BoxGeometry(.01, .034, .032), noir, .026, -.205, 0); }
    const Q1 = J ? .088 : .084, Q2 = J ? .061 : .053, c = G(); c.position.set(s * .08, -.02, 0); bassin.add(c); cuisse.push(c);
    add(c, tour([[0, .07], [Q1 * .8, .055], [Q1, 0], [Q1 * .97, -.1], [Q1 * .84, -.22], [Q2 * 1.06, -.36], [Q2, -.42], [Q2 * .7, -.455], [0, -.47]], 1, 1.04, .018), pant);
    if (J) add(c, new T.BoxGeometry(.03, .12, .1), pant, s * .074, -.2, .005);
    const t = G(); t.position.y = -.41; c.add(t); tibia.push(t);
    add(t, tour([[0, .06], [Q2 * .9, .035], [Q2 * 1.03, -.02], [Q2 * 1.04, -.12], [Q2 * .98, -.22], [Q2 * .8, -.27]], 1, 1.05, .022), pant);
    add(t, tour([[.05, -.2], [.066, -.21], [.066, -.24], [.058, -.3], [.05, -.38], [.054, -.44], [.05, -.48]], 1, 1.08, .012), botte); add(t, new T.TorusGeometry(.061, .009, 6, 20), cuir, 0, -.213, 0, 1, 1.08).rotation.x = Math.PI / 2;
    add(t, S, botte, 0, -.448, .055, .05, .043, .112); add(t, S, botte, 0, -.452, .125, .046, .035, .046); for (let i = 0; i < 4; i++) add(t, cap(.0045, .045), m(0xd8c39a), 0, -.33 - i * .032, .062 + i * .008).rotation.z = Math.PI / 2 + (i % 2 ? .3 : -.3);
    add(t, new T.BoxGeometry(.1, .026, .245), m(0x1c120b), 0, -.486, .05);
  }
  // un seul maillage par os et par matière
  const compacte = g => { const par = new Map(); for (const o of [...g.children]) { if (o.isGroup) { if (o !== visage.G) compacte(o); } else if (o.isMesh) { const k = o.material.uuid; par.has(k) ? par.get(k).push(o) : par.set(k, [o]); } } for (const l of par.values()) if (l.length > 1) { const P = [], N = [], U = [], v = new T.Vector3(), n3 = new T.Matrix3(); for (const o of l) { o.updateMatrix(); n3.getNormalMatrix(o.matrix); const q = o.geometry, ix = q.index, a = q.attributes; for (let i = 0, L = ix ? ix.count : a.position.count; i < L; i++) { const k = ix ? ix.getX(i) : i; v.fromBufferAttribute(a.position, k).applyMatrix4(o.matrix); P.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, k).applyMatrix3(n3).normalize(); N.push(v.x, v.y, v.z); U.push(a.uv ? a.uv.getX(k) : 0, a.uv ? a.uv.getY(k) : 0); } g.remove(o); } const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); const o = new T.Mesh(q, l[0].material); o.castShadow = o.receiveShadow = true; g.add(o); } }; compacte(racine);
  return { id, racine, corps, bassin, torse, tete, visage, bras, av, cuisse, tibia, phase: 0, p: {}, clin: 2 };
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
  h.tete.rotation.x = P[13]; 
  h.visage.souffle.set(c * .9 * a, a * 2, (etat === 'chute' ? -5 : 0) - a * 3.2 + s * .8 * a);
  h.clin -= dt; if (h.clin < -.16) h.clin = 2 + Math.random() * 3; h.visage.cligne(h.clin < 0 ? Math.sin(Math.min(1, -h.clin / .16) * Math.PI) : 0);
  const g = Math.floor(t * .55); h.visage.regarde(etat === 'repos' ? Math.sin(g * 7.3) * .06 : 0, etat === 'repos' ? Math.sin(g * 3.1) * .025 : 0);
}
