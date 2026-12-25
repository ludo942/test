// Les deux aventuriers : modèles 3D stylisés construits par code, et leurs animations.
const HEROS = [
  { id: 'jaguar', nom: 'Jaguar', atout: 'Rapide et solide', detail: '5 cœurs, pointe de vitesse', coeurs: 5, vitesse: 7.9, sauts: 1 },
  { id: 'quetzal', nom: 'Quetzal', atout: 'Agile et aérienne', detail: '3 cœurs, double saut', coeurs: 3, vitesse: 7.4, sauts: 2 }
];

function creerHeros(id) {
  const J = id === 'jaguar', T = THREE;
  const m = (c, r = .8, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: r, ...o });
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
  const bassin = G(); bassin.position.y = .93; corps.add(bassin);
  add(bassin, S, pant, 0, .02, 0, J ? .165 : .165, .13, .12);
  const ceint = add(bassin, new T.TorusGeometry(.15, .022, 8, 26), cuir, 0, .1, 0, 1, .74, 1); ceint.rotation.x = Math.PI / 2;
  add(bassin, new T.BoxGeometry(.06, .045, .02), or, 0, .1, .122);
  // sacoches
  add(bassin, new T.BoxGeometry(.05, .13, .1), cuir, .17, 0, .02); add(bassin, new T.BoxGeometry(.05, .13, .1), cuir, -.17, 0, .02);

  const torse = G(); torse.position.y = .08; bassin.add(torse);
  const prof = (J
    ? [[.142, 0], [.15, .1], [.172, .22], [.198, .34], [.196, .43], [.13, .5], [.062, .53]]
    : [[.142, 0], [.122, .1], [.128, .2], [.158, .32], [.158, .41], [.105, .475], [.05, .51]]).map(p => new T.Vector2(...p));
  add(torse, new T.LatheGeometry(prof, 28), haut, 0, 0, 0, 1, 1, .68);
  const pv = prof.slice(0, 6).map((p, i) => new T.Vector2(p.x * 1.1 + .008 + (i === 0 ? .012 : 0), p.y - (i === 0 ? .06 : 0)));
  add(torse, new T.LatheGeometry(pv, 28, .42, Math.PI * 2 - .84), veste, 0, 0, 0, 1, 1, .72);
  const col = add(torse, new T.TorusGeometry(.085, .024, 8, 22, Math.PI * 1.5), veste, 0, J ? .505 : .48, -.004, 1, .85, 1.2);
  col.rotation.set(Math.PI / 2 - .2, 0, -Math.PI * .25 - Math.PI / 1);
  // sac à dos + bandoulière
  add(torse, new T.BoxGeometry(.24, .28, .11), cuir, 0, .27, -.185); add(torse, cap(.05, .16), m(0xb58a55), 0, .44, -.19).rotation.z = Math.PI / 2;
  const sangle = add(torse, new T.TorusGeometry(.215, .013, 6, 30), cuir, 0, .26, .0, .82, 1.15, .72); sangle.rotation.set(0, Math.PI / 2, 0); sangle.rotation.order = 'ZYX'; sangle.rotation.z = J ? .62 : .55; sangle.scale.set(.72, 1.1, .8);

  // tête
  const cou = G(); cou.position.y = J ? .52 : .49; torse.add(cou);
  add(cou, new T.CylinderGeometry(J ? .058 : .043, J ? .068 : .05, .13, 14), peau, 0, .035, 0);
  const tete = G(); tete.position.y = J ? .2 : .184; tete.scale.setScalar(1.12); cou.add(tete);
  const visage = Visage.creer(J, { peau: J ? 0x80523a : 0xdba887, poil: J ? 0x17100d : 0x43301f, or }); visage.G.position.y = .012; tete.add(visage.G);

  // membres
  const bras = [], av = [], cuisse = [], tibia = [];
  for (const s of [-1, 1]) {
    const b = G(); b.position.set(s * (J ? .215 : .17), J ? .435 : .41, 0); torse.add(b); bras.push(b);
    const R1 = J ? .066 : .052, R2 = J ? .05 : .039, fus = (a, b2, l) => new T.CylinderGeometry(a, b2, l, 16, 1, true);
    add(b, S, veste, 0, 0, 0, R1, R1, R1);
    add(b, fus(R1, R2, .26), veste, 0, -.13, 0); add(b, S, veste, 0, -.26, 0, R2, R2, R2);
    const f = G(); f.position.y = -.26; b.add(f); av.push(f);
    add(f, fus(R2, J ? .042 : .04, J ? .22 : .1), veste, 0, J ? -.11 : -.05, 0);
    add(f, cap(J ? .036 : .029, .16), peau, 0, -.13, 0);
    add(f, S, peau, 0, -.265, .008, .032, .05, .024); add(f, cap(.009, .03), peau, -s * .026, -.25, .022);
    if (!J && s === 1) { add(f, new T.CylinderGeometry(.034, .034, .032, 14), m(0xf2b3b8, .5), 0, -.2, 0); add(f, new T.BoxGeometry(.012, .036, .034), noir, .034, -.2, 0); }
    const c = G(); c.position.set(s * .082, -.02, 0); bassin.add(c); cuisse.push(c);
    const Q1 = J ? .09 : .084, Q2 = J ? .066 : .058; add(c, S, pant, 0, 0, 0, Q1, Q1, Q1); add(c, fus(Q1, Q2, .41), pant, 0, -.205, 0); add(c, S, pant, 0, -.41, 0, Q2, Q2, Q2);
    const t = G(); t.position.y = -.41; c.add(t); tibia.push(t);
    add(t, fus(Q2, .058, .28), pant, 0, -.14, 0);
    add(t, new T.CylinderGeometry(.066, .06, .2, 14), botte, 0, -.33, 0);
    add(t, cap(.052, .12), botte, 0, -.445, .045, 1.05, 1, .9).rotation.x = Math.PI / 2;
    add(t, new T.BoxGeometry(.105, .025, .235), m(0x1c120b), 0, -.487, .045);
  }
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
  else if (etat === 'monte') q = [.55, 0, 0, -.7, -.7, -.3, .3, -.9, -.9, -1.5, -.2, 1.8, .4, -.3];
  else if (etat === 'salut') q = [r * .01, 0, r * .004, .05, -2.5, -.12, .5, -.25, -.55 + Math.sin(t * 9) * .28, 0, 0, .02, .02, -.02];
  else if (etat === 'victoire') q = [-.08, 0, Math.abs(Math.sin(t * 4)) * .05, -2.8, -2.8, -.35, .35, -.25, -.25, 0, 0, .04, .04, -.2];
  else q = [r * .012, 0, r * .005, .06 + r * .02, .06 - r * .02, -.13, .13, -.28, -.28, .02, -.03, .04, .06, r * .02];
  const P = h.q || (h.q = q.slice()), e = 1 - Math.exp(-dt * (etat === 'course' ? 22 : 13));
  for (let i = 0; i < q.length; i++) P[i] += (q[i] - P[i]) * e;
  h.torse.rotation.set(P[0], P[1], 0); h.corps.position.y = P[2];
  h.bras[0].rotation.set(P[3], 0, P[5]); h.bras[1].rotation.set(P[4], 0, P[6]);
  h.av[0].rotation.x = P[7]; h.av[1].rotation.x = P[8];
  h.cuisse[0].rotation.x = P[9]; h.cuisse[1].rotation.x = P[10]; h.tibia[0].rotation.x = P[11]; h.tibia[1].rotation.x = P[12];
  h.tete.rotation.x = P[13]; 
  h.visage.souffle.set(c * .9 * a, a * 2, (etat === 'chute' ? -5 : 0) - a * 3.2 + s * .8 * a);
  h.clin -= dt; if (h.clin < -.16) h.clin = 2 + Math.random() * 3; h.visage.cligne(h.clin < 0 ? Math.sin(Math.min(1, -h.clin / .16) * Math.PI) : 0);
  const g = Math.floor(t * .55); h.visage.regarde(etat === 'repos' ? Math.sin(g * 7.3) * .06 : 0, etat === 'repos' ? Math.sin(g * 3.1) * .025 : 0);
}
