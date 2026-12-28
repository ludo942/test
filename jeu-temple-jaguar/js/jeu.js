// Boucle de jeu : physique, partenaire, pièges, caméra, interface.
{
  const $ = i => document.getElementById(i), T = THREE;
  let R; try { R = new T.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('chargeT').textContent = 'Votre navigateur n’arrive pas à lancer la 3D. Essayez avec Chrome, Safari ou Firefox à jour.'; throw e; }
  const tactile = matchMedia('(pointer:coarse)').matches, calme = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let ratio = Math.min(devicePixelRatio || 1, tactile ? 1.5 : 1.75); R.setPixelRatio(ratio);
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, .1, 900); scene.fog = new T.Fog(0xd8607a, 40, 190);
  const hemi = new T.HemisphereLight(0xffc9c0, 0x4d6b4a, 1.7), soleil = new T.DirectionalLight(0xffc08a, 3.1), face = new T.DirectionalLight(0xffd9c4, 0), lampe = new T.PointLight(0xffb870, 0, 13, 1.4);
  soleil.castShadow = true; soleil.shadow.mapSize.set(tactile ? 1024 : 2048, tactile ? 1024 : 2048); Object.assign(soleil.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 130 }); soleil.shadow.bias = -.0006; soleil.shadow.normalBias = .05;
  scene.add(hemi, soleil, soleil.target, face, face.target, lampe);
  const feux = [0, 1, 2, 3].map(() => { const l = new T.PointLight(0xff8a3c, 0, 15, 1.3); scene.add(l); return l; });
  const W = creerMonde(scene), H = HEROS.map(h => { const m = creerHeros(h.id); scene.add(m.racine); return m; });
  const ombre = new T.Mesh(new T.CircleGeometry(.36, 20), new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: .38, depthWrite: false })); ombre.rotation.x = -Math.PI / 2; scene.add(ombre);
  // éclats (pierre, or, eau)
  const NB = 90, ec = new T.InstancedMesh(new T.TetrahedronGeometry(.13), new T.MeshStandardMaterial({ roughness: .8 }), NB), eP = Array.from({ length: NB }, () => ({ v: 0, p: new T.Vector3(), q: new T.Vector3() })); let eI = 0; ec.frustumCulled = false; scene.add(ec);
  const eclats = (x, y, z, n, col, f = 4) => { for (let i = 0; i < n; i++) { const e = eP[eI = (eI + 1) % NB]; e.v = .9; e.p.set(x, y, z); e.q.set((Math.random() - .5) * f, Math.random() * f, (Math.random() - .5) * f); ec.setColorAt(eI, new T.Color(col)); } ec.instanceColor.needsUpdate = true; };

  const PAS = 1 / 60, HT = 1.72, RY = .32, GR = 23, IMP = 8.8, cle = 'temple-jaguar-v1';
  const CP = [[0, 0, 0], [0, 3.06, 63.5], [-1, 4.5, 94], [0, 4.5, 112], [0, 4.5, 132.5], [0, 4.5, 158.5], [0, 4.5, 177.3], [0, 4.5, 198.5], [0, 4.5, 280], [0, -2.95, 376.5], [0, -3, 406], [0, -3, 432.4], [0, -3, 455.6], [0, 0, 509]];
  const garde = (() => { try { return JSON.parse(localStorage.getItem(cle)) || {}; } catch (e) { return {}; } })(), ecrit = () => { try { localStorage.setItem(cle, JSON.stringify(garde)); } catch (e) { /* mode privé */ } };
  const noms = garde.noms || HEROS.map(h => h.nom);
  const G = { mode: 'menu', chef: 0, t: 0, sim: 0, cp: 0, vies: [5, 3], or: 0, masques: 0, pris: new Set(), temps: 0, chutes: 0, attend: false, ouvert: [0, 0, 0], poursuite: 0, bz: 0, dedans: 0, secousse: 0, fige: 0 };
  G.br = { i: -1, f: 0, fini: false };
  const P = { lien: null, roule: 0, recharge: 0, p: new T.Vector3(), v: new T.Vector3(), cap: Math.PI, sol: true, etat: 'repos', coyote: 0, tampon: 0, sauts: 0, invul: 0, sup: null, sur: new T.Vector3(), grimpe: null, pasT: 0 };
  const A = { p: new T.Vector3(), cap: Math.PI, etat: 'repos', piste: [], v: 0, marge: 0 };
  const E = { x: 0, y: 0, saut: false, marche: false }, C = { yaw: 0, pit: .27, dist: 5.2, main: 9, pos: new T.Vector3(), vis: new T.Vector3(), init: true };

  // --- interface
  const coeur = p => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C4 14.500 2 11.500 2 7.900 2 5 4.200 3 6.900 3 9 3 10.900 4.200 12 6.200 13.100 4.200 15 3 17.100 3 19.800 3 22 5 22 7.900c0 3.600-2 6.600-10 13.100z" fill="${p ? '#e4007c' : '#2a103088'}" stroke="#fff3dc" stroke-width="1.600"/></svg>`;
  const hud = () => { const n = HEROS[G.chef].coeurs; $('vie').innerHTML = Array.from({ length: n }, (_, i) => coeur(i < G.vies[G.chef])).join(''); $('vie').setAttribute('aria-label', G.vies[G.chef] + ' cœurs sur ' + n); $('nP').textContent = G.or; $('nM').textContent = G.masques + '/' + W.masques.length; $('bP').textContent = G.attend ? 'Viens' : 'Attends'; };
  let ditT = 0; const dit = (s, d = 4.2) => { $('dit').textContent = s; $('dit').classList.add('vu'); ditT = d; };
  const cartes = () => { $('choix').replaceChildren(...HEROS.map((h, i) => { const b = document.createElement('button'); b.className = 'carte'; b.id = 'h-' + h.id; b.setAttribute('aria-pressed', i === G.chef); for (const [t, s] of [['b', noms[i]], ['span', h.atout], ['small', h.detail]]) { const e = document.createElement(t); e.textContent = s; b.append(e); } b.onclick = () => choisir(i); return b; })); $('prenom').value = noms[G.chef]; };
  const choisir = i => { G.chef = i; cartes(); Son.demarre(); Son.clic(); };
  $('prenom').oninput = e => { noms[G.chef] = e.target.value.trim() || HEROS[G.chef].nom; $('h-' + HEROS[G.chef].id).firstChild.textContent = noms[G.chef]; garde.noms = noms; ecrit(); };
  $('prenom').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') $('go').click(); };
  const montre = m => { G.mode = m; $('menu').hidden = m !== 'menu'; $('hud').hidden = m === 'menu' || m === 'fin'; $('pauseB').hidden = m !== 'pause'; $('fin').hidden = m !== 'fin'; Son.joue = m === 'jeu' || m === 'fin'; Son.suspend(m === 'pause'); if (m === 'menu') { Son.tais(); file.length = 0; parle = 0; $('sous').classList.remove('vu'); } if (m !== 'jeu' && document.pointerLockElement) document.exitPointerLock(); if (m !== 'jeu') { E.x = E.y = 0; touches.clear(); Son.ambiance('boule', 0); if (Son.gronde) Son.gronde.gain.value = 0; } };

  // --- départs et reprises
  const effacePiste = () => { A.piste.length = 0; };
  function placer(x, y, d) { P.p.set(x, y, -d); P.v.set(0, 0, 0); P.cap = Math.PI; P.sol = true; P.sup = null; P.grimpe = null; P.lien = null; P.roule = 0; P.etat = 'repos'; P.sur.copy(P.p); A.p.set(x + (x > 6 ? -1 : 1), y, -d + .5); A.cap = Math.PI; A.etat = 'repos'; G.attend = false; effacePiste(); C.yaw = 0; C.pit = .27; C.init = true; }
  function remettreFuite() { G.poursuite = 0; W.boule.visible = false; Son.tyro(0); W.idole.position.set(0, 5.85, -206); W.idole.visible = W.rai.visible = G.cp < 8; G.ouvert[2] = G.cp < 8 ? 0 : 1; Cite.remet(W); G.ouvert[3] = G.cp > 11 ? 1 : 0; G.ouvert[4] = G.cp > 12 ? 1 : 0; if (G.cp > 12) W.cite.b.etat = 'mort'; W.cite.miroirs.forEach(m => { m.e = m.e0; }); W.cite.rayon.visible = false; for (const s of W.cassables) { s.casse = false; s.g.visible = true; } Son.tension = 0; }
  function reprise(fatal) { G.fige = .5; $('voile').style.opacity = 1; setTimeout(() => { if (fatal) { G.vies = HEROS.map(h => h.coeurs); remettreFuite(); placer(...CP[G.cp]); } else { const s = P.sur; placer(s.x, s.y, -s.z); } P.invul = 1.5; G.fige = 0; $('voile').style.opacity = 0; hud(); }, 420); }
  function nouvelle(cp = 0) { G.aube = 0; G.cine = null; $('hud').classList.remove('film'); file.length = 0; Object.assign(G, { cp, vies: HEROS.map(h => h.coeurs), or: 0, masques: 0, temps: 0, chutes: 0, attend: false, ouvert: [cp > 3 ? 1 : 0, cp > 5 ? 1 : 0, 0, 0, 0], fige: 0 }); G.pris.clear(); W.masques.forEach(m => m.g.visible = true); W.steles.forEach((s, i) => { s.k = cp > 5 ? W.solution[i] : [0, 3, 0][i]; }); W.effondre.forEach(s => { s.def = 0; }); Son.tais(); salleBraise(cp > 5); remettreFuite(); placer(...CP[cp]); hud(); montre('jeu'); $('aide').hidden = tactile; $('tact').hidden = !tactile; if (!cp) { indices.clear(); vus.clear(); intro(); } }

  const surface = () => { const d = av(), a = Nature.U.uAverse.value; return a > .25 || d > 64 && d < 112 && Math.random() < .4 ? 'e' : d < 64 || d > 112 && d < 129 ? 't' : 'p'; };
  function blesse(brut) { if (P.invul > 0 || G.fige || G.mode !== 'jeu') return; G.vies[G.chef]--; G.chutes++; G.secousse = .35; Son.mal(); $('alerte').style.opacity = .8; setTimeout(() => $('alerte').style.opacity = 0, 160); hud(); if (G.vies[G.chef] <= 0 || brut === 'mort') { dit(brut === 'mort' ? 'Écrasé ! Courez sans vous retourner.' : 'Aïe… On reprend au dernier point de passage.'); reprise(true); } else if (brut) reprise(G.poursuite > 0); else P.invul = 1.3; }

  // --- collisions (volumes alignés sur les axes)
  let pres = []; const chevauche = (s, x, y, z, r = RY) => s.x1 > x - r && s.x0 < x + r && s.z1 > z - r && s.z0 < z + r && s.y1 > y + .02 && s.y0 < y + HT && !s.casse;
  const libre = (x, y, z) => !W.solides.some(s => chevauche(s, x, y, z, .28));
  function pousse(axe, dl) {
    if (!dl) return null; P.p[axe] += dl; let mur = null;
    for (const s of pres) if (chevauche(s, P.p.x, P.p.y, P.p.z)) {
      const h = s.y1 - P.p.y; if (P.sol && h <= .45 && libre(P.p.x, s.y1 + .01, P.p.z)) { P.p.y = s.y1; continue; }
      P.p[axe] = dl > 0 ? s[axe + '0'] - RY - .001 : s[axe + '1'] + RY + .001; P.v[axe] = 0; mur = s;
    }
    return mur;
  }
  function accroche(s, axe, dl) {
    if (!s || s.ng || P.sol || P.v.y > 4) return; const h = s.y1 - P.p.y; if (h < .3 || h > 2.35) return;
    const g = Math.sign(dl), q = P.p.clone(); q[axe] += g * .75; if (!libre(q.x, s.y1 + .02, q.z)) return;
    P.grimpe = { t: 0, a: h > 1.2 ? .34 : 0, de: P.p.clone(), haut: s.y1, fin: q.setY(s.y1), axe }; P.cap = axe === 'x' ? g * Math.PI / 2 : g > 0 ? 0 : Math.PI; P.v.set(0, 0, 0); Son.sol();
  }

  const ang = a => Math.atan2(Math.sin(a), Math.cos(a)), av = () => -P.p.z;
  function tic(dt) {
    G.sim += dt; G.temps += dt; const he = HEROS[G.chef]; P.invul -= dt; pieges(dt);
    if (P.sup) { const s = P.sup; P.p.x += s.vx; P.p.z += s.vz; P.p.y = s.y1; }
    pres = W.solides.filter(s => s.z1 > P.p.z - 3 && s.z0 < P.p.z + 3);
    if (Cite.lien(K, dt)) { /* tyrolienne ou corde */ } else if (P.grimpe) {
      const g = P.grimpe; g.t += dt; P.etat = g.t < g.a ? 'suspendu' : 'monte';
      if (g.t < g.a) P.p.y += (g.haut - 1.98 - P.p.y) * .3; else { if (!g.y) { g.y = 1; g.de.copy(P.p); } const k = Math.min(1, (g.t - g.a) / .42), u = Math.min(1, k * 1.5), w = Math.max(0, k * 2 - 1); P.p.y = g.de.y + (g.haut - g.de.y) * u * (2 - u); P.p[g.axe] = g.de[g.axe] + (g.fin[g.axe] - g.de[g.axe]) * w; if (k >= 1) { P.p.copy(g.fin); P.grimpe = null; P.sol = true; P.sauts = 0; } }
    } else {
      const m = Math.min(1, Math.hypot(E.x, E.y)), dir = Math.atan2(E.x, E.y) , w = C.yaw, sx = Math.sin(-w), sz = -Math.cos(w);   // avant de la caméra
      const vm = m * he.vitesse * (E.marche ? .4 : 1), fx = (sx * E.y - sz * E.x) / (m || 1), fz = (sz * E.y + sx * E.x) / (m || 1), n = Math.hypot(fx, fz) || 1, ac = (P.sol ? 55 : 26) * dt;
      P.recharge -= dt; if (P.veutRoule && P.sol && P.recharge <= 0) { P.roule = .5; P.recharge = .8; P.invul = Math.max(P.invul, .42); if (m > .08) P.cap = Math.atan2(fx, fz); Son.bruit(500, .3, .25); eclats(P.p.x, P.p.y + .05, P.p.z, 5, 0xb59b74, 2); } P.veutRoule = false; P.roule = Math.max(0, P.roule - dt);
      const ro = P.roule > 0, tx = ro ? Math.sin(P.cap) * 10.5 : m > .08 ? fx / n * vm : 0, tz = ro ? Math.cos(P.cap) * 10.5 : m > .08 ? fz / n * vm : 0, ex = tx - P.v.x, ez = tz - P.v.z, el = Math.hypot(ex, ez); if (el > ac) { P.v.x += ex / el * ac; P.v.z += ez / el * ac; } else { P.v.x = tx; P.v.z = tz; }
      if (m > .08 && !ro) P.cap += ang(Math.atan2(tx, tz) - P.cap) * (1 - Math.exp(-dt * 14));
      P.coyote = P.sol ? .1 : P.coyote - dt; P.tampon -= dt;
      if (P.tampon > 0 && (P.coyote > 0 || P.sauts < he.sauts)) { const dbl = P.coyote <= 0; if (dbl && !P.sauts) P.sauts = 1; if (!dbl || P.sauts < he.sauts) { P.v.y = dbl ? IMP * .92 : IMP; P.sol = false; P.sup = null; P.coyote = P.tampon = 0; P.sauts++; Son.saut(); if (dbl) eclats(P.p.x, P.p.y + .1, P.p.z, 7, 0x3fe0c0, 3); } }
      if (!E.saut && P.v.y > 4.2) P.v.y -= 40 * dt;
      P.v.y = Math.max(-22, P.v.y - GR * dt);
      const dx = P.v.x * dt, dz = P.v.z * dt, mx = pousse('x', dx), mz = pousse('z', dz); accroche(mx, 'x', dx); if (!P.grimpe) accroche(mz, 'z', dz);
      if (!P.grimpe) {
        const y0 = P.p.y, etait = P.sol, vy = P.v.y; P.p.y += P.v.y * dt; P.sol = false; const vieux = P.sup; P.sup = null; let haut = -99, sup = null;
        for (const s of pres) { if (s.casse || s.x1 <= P.p.x - RY || s.x0 >= P.p.x + RY || s.z1 <= P.p.z - RY || s.z0 >= P.p.z + RY) continue; if (P.v.y <= 0 && y0 >= s.y1 - .12 && P.p.y <= s.y1 && s.y1 > haut && !P.lien) { haut = s.y1; sup = s; } else if (P.v.y > 0 && s.y0 >= y0 + HT - .1 && P.p.y + HT > s.y0) { P.p.y = s.y0 - HT; P.v.y = 0; } }
        if (sup) { P.p.y = haut; P.v.y = 0; P.sol = true; P.sauts = 0; P.sup = sup.bouge ? sup : null; if (!etait && vy < -4) { Son.surface = surface(); Son.sol(); if (Son.surface === 'e') Nature.gerbe(P.p.x, P.p.y + .05, P.p.z, 26, 2.8); H[G.chef].choc = Math.min(1, -vy / 13); if (vy < -9) eclats(P.p.x, P.p.y + .05, P.p.z, 5, 0xb59b74, 2); } if (sup.def !== undefined && !sup.def) { sup.def = .001; Son.pierre(); }
          if (!sup.bouge && P.p.x - .6 > sup.x0 && P.p.x + .6 < sup.x1 && P.p.z - .7 > sup.z0 && P.p.z + .7 < sup.z1 && Math.min(...W.serpents.map(s => Math.abs(s.z - P.p.z))) > 1.5 && Math.min(...W.pics.map(s => Math.abs(s.z - P.p.z)), ...W.dards.map(s => Math.abs(s.z - P.p.z)), ...W.pendules.map(s => Math.abs(s.z - P.p.z))) > 1.3) P.sur.copy(P.p); }
      }
      const vh = Math.hypot(P.v.x, P.v.z); P.etat = P.roule > 0 && P.sol ? 'roule' : !P.sol && P.coyote <= .02 ? (P.v.y > 0 ? 'saut' : 'chute') : vh > .4 ? 'course' : 'repos';
      if (P.etat === 'course' && P.sol && (P.pasT -= vh * dt) < 0) { P.pasT = 2.1; Son.surface = surface(); Son.pas(); if (Son.surface === 'e') Nature.gerbe(P.p.x, P.p.y + .04, P.p.z, 9, 1.7); }
    }
    const d = av(), tue = d < 66 ? -2 : d < 110 ? -4.9 : d < 300 ? 2.1 : d < 372 ? -99 : -9; if (P.p.y < tue && !G.fige) { if (d > 66 && d < 110) { Son.plouf(); Nature.gerbe(P.p.x, -4.8, P.p.z, 120, 7); Nature.gerbe(P.p.x, -4.8, P.p.z, 30, 3.5); } P.invul = 0; blesse(G.poursuite ? 'mort' : 'chute'); }
    Cite.tic(K, dt); partenaire(dt); ramasse(); progres(d);
  }

  // --- le partenaire suit la trace du chef, sauts compris
  function partenaire(dt) {
    const q = A.piste, der = q[q.length - 1], s = P.sup; const pas = der ? Math.hypot(P.p.x - der.wx, P.p.y - der.wy, P.p.z - der.wz) : 1;
    if (pas > .004 || (der && !der.sol)) q.push({ wx: P.p.x, wy: P.p.y, wz: P.p.z, s, x: P.p.x - (s ? s.g.position.x : 0), y: P.p.y - (s ? s.g.position.y : 0), z: P.p.z - (s ? s.g.position.z : 0), c: P.cap, e: P.etat, sol: P.sol, l: Math.min(pas, 1) });
    let L = 0; for (const e of q) L += e.l; const vise = G.poursuite ? 1.1 : 1.75; let n = G.attend ? 0 : L > 40 ? 6 : L > 7 ? 3 : L > 3.2 ? 2 : 1; const av0 = A.p.clone(); let e = A.cour, bouge = false;
    while (n-- > 0 && q.length && (L > vise || (e && !e.sol))) { e = q.shift(); L -= e.l; bouge = true; }
    A.cour = e; if (e && (bouge || e.s)) { if (e.s && !e.s.g.visible) e.s = null; const b = e.s ? e.s.g.position : { x: 0, y: 0, z: 0 }; if (bouge || e.s) A.p.set(e.x + b.x, e.y + b.y, e.z + b.z); }
    A.v = A.p.distanceTo(av0) / dt; if (bouge) { A.etat = e.sol && e.e !== 'monte' ? (A.v > .5 ? 'course' : 'repos') : e.e; A.cap += ang(e.c - A.cap) * .3; } else A.etat = 'repos';
  }
  function echange() {
    if (G.mode !== 'jeu' || !P.sol || P.grimpe || G.poursuite || (A.cour && !A.cour.sol) || G.fige) return; const p = P.p.clone(), c = P.cap; P.p.copy(A.p); P.cap = A.cap; A.p.copy(p); A.cap = c; P.v.set(0, 0, 0); P.sup = null; P.sauts = 0; P.sur.copy(P.p);
    A.piste.reverse(); A.cour = null; G.chef = 1 - G.chef; P.p.y += .05; Son.clic(); hud(); dit(`${noms[G.chef]} prend la tête.`, 2); passeFlamme();
  }
  function appel() { if (G.mode !== 'jeu' || G.poursuite) return; G.attend = !G.attend; Son.clic(); hud(); dit(G.attend ? `${noms[1 - G.chef]} attend ici.` : `${noms[1 - G.chef]} arrive !`, 2); }

  // --- pièges et mécanismes
  const plaque = (d, p) => Math.abs(p.x - d.x) < 1.15 && Math.abs(p.z - d.z) < 1.15 && Math.abs(p.y - (d.y === undefined ? 4.5 : d.y)) < .4;
  function pieges(dt) {
    const t = G.sim, X = P.p.x, Yy = P.p.y, Z = P.p.z;
    W.radeau.place(0, 4.5, -103.5 + Math.cos(t * .75) * 4);
    for (const s of W.effondre) { if (s.def) { s.def += dt; const lim = s.delai || .85, k = s.def, tr = k < lim ? Math.sin(k * 60) * .035 : 0, y = k < lim ? 0 : -11 * (k - lim) * (k - lim); s.place(s.base.x + tr, s.base.y + Math.max(y, -14), s.base.z); if (tr) s.vx = 0; if (k > 4.2) { s.def = 0; s.place(s.base.x, s.base.y, s.base.z); s.vy = 0; } if (P.sup === s && k > lim + .1) { P.sup = null; } } }
    for (const s of W.serpents) { s.x += s.dir * s.v * dt; if (s.x > s.x1) s.dir = -1; if (s.x < s.x0) s.dir = 1; s.seg.forEach((o, i) => o.position.set(s.x - s.dir * i * .15, s.y + (i ? .1 : .16), s.z + Math.sin(t * 7 - i * .7) * .13 * Math.min(1, i / 3))); s.seg[0].rotation.y = s.dir > 0 ? 0 : Math.PI; if (Math.abs(Z - s.z) < .5 && X > Math.min(s.x, s.x - s.dir * 1.8) - .3 && X < Math.max(s.x, s.x - s.dir * 1.8) + .3 && Yy < s.y + .3 && Yy > s.y - .5) blesse(); }
    for (const s of W.pics) { const c = (t + s.ph) % 2.6, h = c < 1.35 ? 0 : c < 1.65 ? .16 : c < 1.72 ? 1 : c < 2.45 ? 1 : (2.6 - c) / .15; if (c >= 1.65 && c - dt < 1.65 && Math.abs(Z - s.z) < 12) Son.meca(); s.g.position.y = s.y - 1.17 + h * 1.15; if (h > .6 && Math.abs(Z - s.z) < 1.05 && Yy < s.y + .8) blesse(); }
    for (const s of W.dards) { const c = (t + s.ph) % 1.5, x = (-3.3 + c * 11) * s.s; s.g.visible = c < .62; s.g.position.x = x; if (c < dt && Math.abs(Z - s.z) < 10) Son.dard(); if (c < .62 && Math.abs(Z - s.z) < .38 && Math.abs(X - x) < .5 && Yy < s.y && Yy + HT > s.y) blesse(); }
    for (const s of W.pendules) { const a = Math.sin(t * 2.1 + s.ph) * 1.02; s.g.rotation.z = a; const x = Math.sin(a) * 4.4, y = 9.8 - Math.cos(a) * 4.4; if (Math.abs(Z - s.z) < .42 && Math.abs(X - x) < .95 && Yy < y + .5 && Yy + HT > y - .55) blesse(); }
    // portes
    let n = 0; for (const d of W.dalles) { const on = plaque(d, P.p) || plaque(d, A.p); if (on !== !!d.on) { d.on = on; Son.meca(); } n += on; d.o.position.y += ((on || G.ouvert[0] ? 4.52 : 4.58) - d.o.position.y) * .2; d.m.emissiveIntensity += ((on || G.ouvert[0] ? 2.4 : .4 + Math.sin(t * 2.4) * .16) - d.m.emissiveIntensity) * .15; }
    if (n === 2 && !G.ouvert[0]) { G.ouvert[0] = 1; Son.pierre(); G.secousse = .6; dit('La porte s’ouvre ! ' + (G.attend ? (tactile ? 'Touchez « Viens »' : 'Touche F') + ' pour rappeler votre partenaire.' : '')); }
    braise(dt); let bons = 0; W.steles.forEach((s, i) => { const cible = -s.k * Math.PI / 2; s.rot += ang(cible - s.rot) * .16; s.g.rotation.y = s.rot; const ok = s.k === W.solution[i]; bons += ok; s.l.material.emissiveIntensity += ((ok || G.ouvert[1] ? 1.5 : .1) - s.l.material.emissiveIntensity) * .12; if (ok && !s.ok) { Son.piece(); eclats((i - 1) * 1.4, 9.68, -174.6, 12, 0xffc45e, 3); } s.ok = ok; });
    if (bons === 3 && !G.ouvert[1]) { G.ouvert[1] = 1; Son.masque(); Son.pierre(); G.secousse = .6; dit('Les trois glyphes sont alignés. La voie est libre.'); }
    [[W.porte1, 0, 4.6], [W.porte2, 1, 4.6], [W.porte3, 2, 5.2], [W.porte4, 3, 4.7], [W.porte5, 4, 6.1]].forEach(([p, i, h]) => { const c = p.base.y - (G.ouvert[i] ? h : 0), y = p.g.position.y; if (Math.abs(c - y) > .001) p.place(p.base.x, G.ouvert[i] ? Math.max(c, y - dt * (i === 2 ? 5 : 2.6)) : i === 3 ? Math.min(c, y + dt * 9) : c, p.base.z); });
    for (const s of W.cassables) if (!s.casse && s.g.position.y !== s.base.y) s.place(s.base.x, s.base.y, s.base.z);
    // la boule
    if (G.poursuite) {
      const f = G.poursuite += dt, b = W.boule; if (f < 1.1) { G.secousse = Math.max(G.secousse, .25); b.visible = f > .55; b.position.set(0, 7.05 + Math.max(0, 1.1 - f) ** 2 * 18, -199.6); G.bz = -199.6; if (f + dt >= 1.1) { Son.pierre(); G.secousse = .9; eclats(0, 5, -199.6, 30, 0x9a876a, 8); } }
      else { const v = Math.min(6.7, (f - 1.1) * 3.4), bd = -G.bz; G.bz -= v * dt; const trou = bd > 273.4; b.position.z = G.bz; b.position.x = Math.sin(f * 2) * .12; if (trou) { b.position.y -= dt * (6 + f * .2); if (b.position.y < -8) { b.visible = false; G.poursuite = 0; Son.tension = 0; } } else b.position.y = 7.05; b.rotation.x -= v * dt / 2.55; const di = Math.abs(P.p.z - G.bz); if (!trou) G.secousse = Math.max(G.secousse, .32 * Math.max(0, 1 - di / 22));
        for (const s of W.cassables) if (!s.casse && s.z1 > G.bz - 2) { s.casse = true; s.g.visible = false; eclats((s.x0 + s.x1) / 2, 5, s.z1, 14, 0xa8906c, 8); Son.pierre(); }
        if (!trou && P.p.z > G.bz - 2.45 && av() > 199) { P.invul = 0; blesse('mort'); } }
      Son.ambiance('boule', b.visible ? 1.1 * Math.max(.12, 1 - Math.abs(P.p.z - G.bz) / 30) : 0); if (Son.gronde) Son.gronde.gain.value = b.visible ? .55 * Math.max(.1, 1 - Math.abs(P.p.z - G.bz) / 30) : 0;
    } else { Son.ambiance('boule', 0); if (Son.gronde) Son.gronde.gain.value = 0; }
  }
  function ramasse() {
    const x = P.p.x, y = P.p.y + .9, z = P.p.z;
    W.pieces.forEach((c, i) => { if (Math.abs(c.z - z) < .95 && Math.abs(c.x - x) < .95 && Math.abs(c.y - y) < 1.3 && !G.pris.has(i)) { G.pris.add(i); G.or++; Son.piece(); hud(); } });
    W.masques.forEach((c, i) => { if (Math.abs(c.z - z) < 1 && Math.abs(c.x - x) < 1 && Math.abs(c.y - y) < 1.4 && !G.pris.has('m' + i)) { G.pris.add('m' + i); G.masques++; c.g.visible = false; Son.masque(); eclats(c.x, c.y, c.z, 18, 0x20d0a0, 5); hud(); dit(`Masque de jade ${G.masques} sur ${W.masques.length} !`, 2.5); } });
  }
  const cibleAction = () => { const cb = cibleBraise(); if (cb) return cb; if (!G.ouvert[1] && G.br.fini) for (const s of W.steles) if (Math.abs(P.p.x - s.x) < 1.75 && Math.abs(P.p.z - s.z) < 3) return s; if (!G.poursuite && !G.ouvert[2] && Math.hypot(P.p.x, P.p.z + 206) < 2.9) return 'idole'; if (!P.lien && Math.abs(P.p.x) < 2.6 && av() > 294 && av() < 300.2) return 'tyro'; if (!G.ouvert[3]) for (const s of W.cite.miroirs) if (Math.abs(P.p.x - s.x) < 1.9 && Math.abs(av() - s.d) < 1.9) return s; if (Math.abs(P.p.x) < 2.6 && Math.abs(av() - 516) < 3.7) return 'autel'; return null; };
  function agir() { if (G.mode !== 'jeu' || G.fige) return; const c = cibleAction(); if (!c) return; if (c.allume !== undefined) agirBraise(c); else if (c === 'idole') { W.idole.visible = false; W.rai.visible = false; G.ouvert[2] = 1; G.poursuite = .01; G.choc = .6; G.attend = false; Son.tension = 1; Son.masque(); G.vies = HEROS.map(h => h.coeurs); hud(); dit('Le temple tremble… courez !', 3); dire(1 - G.chef, 'Derrière toi ! La boule !'); } else if (c === 'tyro') { P.lien = { type: 'tyro', t: 0, u: .005, v: 3, x: 0 }; G.attend = false; Son.clic(); dire(G.chef, 'Accroche-toi, on y va !'); } else if (c === 'autel') finale(); else if (c.g && c.e !== undefined) { c.e = 1 - c.e; Son.pierre(); } else { c.k = (c.k + 1) % 4; Son.pierre(); G.essais = (G.essais || 0) + 1; if (G.essais === 7) dit('Retournez-vous : la fresque au-dessus de l’entrée donne l’ordre.'); } }

  // --- relais de braise : la flamme faiblit quand on marche, elle se ravive chez celui qui a su l'attendre
  const PORTEE = 9.5, corpsDe = i => i === G.chef ? P.p : A.p, eteint = () => { G.br.i = -1; Son.bruit(1500, .5, .12, 'highpass'); hud(); };
  function salleBraise(fini) { G.br = { i: -1, f: 0, fini, essais: 0, vol: 0, de: new T.Vector3(), der: new T.Vector3() }; W.braseros.forEach(b => { b.allume = b.base || fini; }); }
  const cibleBraise = () => { if (G.br.fini || av() < 156 || av() > 176) return null; for (const b of W.braseros) if (Math.hypot(P.p.x - b.x, P.p.z - b.z) < 1.9) return b.allume ? (G.br.i === G.chef && G.br.f > .9 ? null : b) : G.br.i === G.chef ? b : null; return null; };
  function agirBraise(b) {
    const q = G.br;
    if (b.allume) { q.i = G.chef; q.f = 1; q.vol = 0; q.der.copy(P.p); Son.feu(); Nature.gerbe(b.x, 5.6, b.z, 22, 2, 1); if (!q.dit) { q.dit = 1; dit(`La flamme ne tient qu’une dizaine de pas. Laissez ${noms[1 - G.chef]} à mi-chemin avec « Attends », puis ${touche('touchez « Changer »', 'appuyez sur C')} pour lui passer le feu.`, 8); } return; }
    b.allume = true; q.f = 1; Son.feu(); Son.masque(); Nature.gerbe(b.x, 5.7, b.z, 60, 3, 1); G.secousse = .2;
    if (W.braseros.every(o => o.allume)) { q.fini = true; q.i = -1; Son.pierre(); Son.impact(); G.secousse = .5; dit('La salle s’éveille. Tournez les stèles : la frise au-dessus de la porte donne l’ordre.', 6); dire(1, 'Soleil, serpent, jaguar, lune. Il y a un ordre.'); } else dit('Un foyer rallumé ! Il en reste un, et celui-ci peut aussi vous donner du feu.', 4.5);
  }
  function passeFlamme() { const q = G.br, nv = G.chef, ex = 1 - nv; if (q.i !== ex) return; if (P.p.distanceTo(A.p) > 7) { dit(`Trop loin pour lancer la flamme : ${noms[ex]} la garde.`, 3); return; } q.i = nv; q.vol = .4; q.de.copy(W.flambeau.g.position); q.der.copy(P.p); if (G.attend && G.att > 2.5) { q.f = 1; dit(`${noms[nv]} attendait la flamme : elle repart de plus belle !`, 2.6); } Son.feu(); }
  function braise(dt) {
    const q = G.br; G.att = G.attend ? (G.att || 0) + dt : 0; if (q.i < 0) return; const p = corpsDe(q.i), l = Math.min(1, Math.hypot(p.x - q.der.x, p.z - q.der.z)); q.der.copy(p);
    if (q.vol > 0) { q.vol -= dt; return; } if (q.i !== G.chef && G.attend) q.f = Math.min(1, q.f + dt * .35); else q.f -= l / PORTEE;
    if (-p.z < 150 || -p.z > 176) { eteint(); return; }
    if (q.f <= 0) { const i = q.i; eteint(); if (q.essais++ < 2) dire(i, 'Elle s’éteint ! Attends-moi plus loin, je te la lance.'); else dit('La flamme est morte. Reprenez-en à un foyer, avec votre partenaire posté à mi-chemin.', 4); }
  }

  const indices = new Set(), touche = (a, b) => tactile ? a : b;
  const INDICES = [
    [7, () => touche('Touchez « Sauter » pour franchir les murets.', 'Espace pour sauter les murets.')], [22, () => 'Un masque de jade brille sur la ruine de droite. Sautez vers le rebord pour grimper.'], [34.5, () => 'Attention aux serpents corail : sautez par-dessus.'], [46, () => 'Mur trop haut ? Courez, sautez contre lui : on s’accroche et on grimpe.'],
    [65, () => 'Les plateformes de bois s’effondrent. Ne traînez pas.'], [96, () => 'Attendez que la dalle flottante revienne vers vous.'], [116, () => `Deux dalles, deux aventuriers : montez sur l’une, ${touche('touchez « Attends »', 'appuyez sur F')}, puis allez sur l’autre.`],
    [132, () => 'Les pics sortent en cadence. Observez, puis passez.'], [142, () => 'Des dards ! Traversez entre deux tirs.'], [157, () => 'La pierre dort dans le noir. Portez le feu du premier foyer jusqu’aux deux du fond.'], [178, () => 'Lames d’obsidienne : passez quand elles s’écartent.'], [198, () => 'L’idole du jaguar… Reprenez votre souffle avant d’y toucher.'], [273.5, () => 'La lumière ! Encore un saut !'], [293, () => `Une tyrolienne file vers la cité cachée. ${touche('Touchez « Agir »', 'Appuyez sur E')} pour la saisir.`], [383, () => 'Sautez vers la corde quand elle revient, puis sautez de nouveau pour vous lancer.'], [409, () => 'Les planches cèdent sous vos pas. Ne vous arrêtez pas !'], [434, () => 'La dalle bleue réveille le rayon de lune. Laissez-y votre partenaire, puis tournez les miroirs.'], [508, () => 'Reposez l’idole sur l’autel.']
  ];
  function progres(d) {
    chapitre(d); if (d < 200 || !G.poursuite) for (const [q, f] of INDICES) if (d > q && d < q + 12 && !indices.has(q)) { indices.add(q); dit(f(), 5.5); }
    if (P.sol && !G.poursuite) for (let i = CP.length - 1; i > G.cp; i--) if (d >= CP[i][2] - 1 && (d < 213 || d > 277) && P.p.y > CP[i][1] - .5) { G.cp = i; G.vies = HEROS.map(h => h.coeurs); hud(); Son.piece(); sauver(); if (indices.size && ditT <= 0) dit('Point de passage. Vos cœurs sont pleins.', 2); break; }
  }
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function finir() {
    Son.tension = 0; Son.masque(); G.poursuite = 0; montre('fin'); $('finT').textContent = 'L’idole est rentrée !'; const rec = !garde.record2 || G.temps < garde.record2; if (rec) { garde.record2 = G.temps; ecrit(); }
    $('stats').innerHTML = [[mmss(G.temps), 'temps'], [`${G.or}/${W.pieces.length}`, 'pièces d’or'], [`${G.masques}/${W.masques.length}`, 'masques']].map(([a, b]) => `<div><dt>${b}</dt><dd>${a}</dd></div>`).join('');
    $('finP').textContent = `${noms[0]} et ${noms[1]} ont rendu l’idole à la cité de la lune… et gardé une photo du voyage de retour. ` + (rec ? 'Nouveau record !' : `Record à battre : ${mmss(garde.record2)}.`);
    delete garde.partie; ecrit(); P.p.set(0, 0, -511.6); A.p.copy(P.p); C.init = true;
  }

  // --- mise en scène : cinématiques, dialogues, chapitres, sauvegarde
  const file = []; let parle = 0; const dire = (i, t) => { file.push([i, t]); if (file.length > 3) file.shift(); };
  function sousTitre(dt) { if ((parle -= dt) > 0) return; if (!file.length) { $('sous').classList.remove('vu'); return; } const [i, t] = file.shift(); $('sous').replaceChildren(Object.assign(document.createElement('b'), { textContent: noms[i] }), document.createTextNode(' ' + t.replace(/ ([?!:;])/g, '\u00a0$1'))); $('sous').classList.add('vu'); const dv = Son.voix(i, t); parle = dv ? dv + .4 : 1.6 + t.length * .052; H[i].parle = dv || parle - .9; H[i].voix = !!dv; }
  const vus = new Set(), CHAP = [[-20, 'I', 'La jungle'], [66, 'II', 'Le cénote'], [111, 'III', 'La pyramide'], [277, 'IV', 'L’envol'], [372, 'V', 'La cité de la lune'], [455, 'VI', 'Le gardien'], [507, 'VII', 'L’offrande']], REP = [[8, 0, 'Tu entends ? Les aras se sont tus.'], [9, 1, 'Quelqu’un est passé ici avant nous. Il y a très longtemps.'], [66.5, 1, 'Un cénote ! Les Mayas y voyaient la porte de l’autre monde.'], [113, 0, 'Regarde cette pyramide… On y est.'], [159, 0, 'Les torches sont mortes. Il ne reste qu’un foyer.'], [159.2, 1, 'Une seule flamme pour deux. On va se relayer.'], [201, 0, 'La voilà. Pourquoi l’ont-ils cachée si loin ?'], [279, 1, 'L’idole est chaude… Regarde, elle pointe vers le nord.'], [281, 0, 'Une cité, sous la canopée. C’est de là qu’elle vient.'], [374, 1, 'Des lanternes allumées. Qui les entretient ?'], [433, 0, 'Des miroirs d’obsidienne. Ils guidaient la lune.'], [500, 1, 'On ne la vole pas. On la ramène chez elle.']];
  let chT = 0; function chapitre(d) { for (const c of CHAP) if (d > c[0] && !vus.has(c[1]) && d < c[0] + 60) { vus.add(c[1]); $('chap').replaceChildren(Object.assign(document.createElement('small'), { textContent: 'Chapitre ' + c[1] }), Object.assign(document.createElement('span'), { textContent: c[2] })); $('chap').classList.add('vu'); chT = 3.4; Son.impact(); } for (const q of REP) if (d > q[0] && d < q[0] + 25 && !vus.has(q[0]) && !G.poursuite && !(G.br.fini && (q[0] | 0) === 159)) { vus.add(q[0]); dire(q[1], q[2]); } }
  const sauver = () => { garde.partie = { cp: G.cp, chef: G.chef, temps: G.temps, or: G.or, masques: G.masques, pris: [...G.pris] }; ecrit(); };
  const charger = s => { G.chef = s.chef; nouvelle(s.cp); G.temps = s.temps; G.or = s.or; G.masques = s.masques; s.pris.forEach(p => { G.pris.add(p); if (p[0] === 'm' && W.masques[p.slice(1)]) W.masques[p.slice(1)].g.visible = false; }); hud(); };
  // un plan : [durée, caméra de, caméra à, regard de, regard à] ; sim = le monde continue de vivre
  function cine(plans, fin, sim) { if (document.pointerLockElement) { G.cine = {}; document.exitPointerLock(); } G.cine = { plans, i: 0, t: 0, fin, sim }; E.x = E.y = 0; E.saut = false; touches.clear(); $('hud').classList.add('film'); }
  function passe() { const c = G.cine; if (!c || c.age < .6) return; G.cine = null; $('hud').classList.remove('film'); C.init = true; if (c.fin) c.fin(); }
  function planCine(dt) { const c = G.cine; c.age = (c.age || 0) + dt; c.t += dt; let p = c.plans[c.i]; if (c.t > p[0]) { c.t = 0; if (++c.i >= c.plans.length) { c.age = 9; passe(); return false; } p = c.plans[c.i]; } let u = c.t / p[0]; u = u * u * (3 - 2 * u); const q = (a, b) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * u), o = q(p[1], p[2]), r = q(p[3], p[4]); cam.position.set(o[0], o[1], -o[2]); v1.set(r[0], r[1], -r[2]); cam.lookAt(v1); const f = (cam.aspect < 1 ? 66 : 42); if (Math.abs(cam.fov - f) > .1) { cam.fov = f; } cam.updateProjectionMatrix(); const k = G.secousse * .1; cam.position.x += (Math.random() - .5) * k; cam.position.y += (Math.random() - .5) * k; return true; }
  const intro = () => { if (calme) { dit('L’idole du jaguar dort au fond du temple.'); return; } cine([[4.2, [-3, 15, 76], [3, 12, 92], [0, 8, 118], [0, 13, 140]], [3.4, [9, 5, 60], [7, 3.6, 52], [0, 2, 70], [-3, 2, 40]], [3.6, [2.6, .7, 5.4], [1.1, 1.5, 3.3], [0, 1.2, 0], [0, 1.35, 0]]], () => dit(`En route, ${noms[G.chef]} ! L’idole du jaguar dort au fond du temple.`)); };
  const introBoss = () => { Son.tension = 2; P.cap = Math.PI; A.p.set(P.p.x + 1.4, -3, P.p.z + .6); effacePiste(); cine([[1.5, [6, -2.2, 474], [4, -1.8, 477], [0, -1.8, 486], [0, -1.4, 486]], [2.1, [2.4, -2, 480.4], [1.6, -1.6, 480], [0, -.6, 485], [0, .1, 485]]], () => { dit('Attirez le gardien contre les piliers : placez-vous devant, puis roulez sur le côté.', 6); dire(1 - G.chef, 'Il est en pierre… Fais-le foncer dans les piliers !'); }, true); };
  const finBoss = () => { Son.tension = 0; const b = W.cite.b, d = -b.z; G.vies = HEROS.map(h => h.coeurs); hud(); cine([[2.6, [b.x * .4, 1.2, d - 8], [b.x * .4 + 2, 0, d - 6.5], [b.x, -1.4, d], [b.x, -2.2, d]], [2.6, [4, 0, 482], [2, .4, 485], [0, 0, 494], [0, 0, 494]]], () => { dire(G.chef, 'Repose-toi, gardien. On ne te veut aucun mal.'); }, true); setTimeout(() => { G.ouvert[4] = 1; Son.pierre(); Son.masque(); }, 2500); };
  function finale() { if (G.cine) return; W.idole.position.set(0, 1.3, -516.1); W.idole.visible = true; W.cite.rayon.visible = true; G.aube = 1; Son.masque(); Son.impact(); P.p.set(G.chef ? .5 : -.5, 0, -513.4); A.p.set(G.chef ? -.5 : .5, 0, -513.4); P.cap = A.cap = Math.PI; P.etat = A.etat = 'repos'; effacePiste(); P.v.set(0, 0, 0); cine([[3, [2.4, 2.2, 513.8], [1.2, 1.9, 514.2], [0, 1.5, 516.1], [0, 1.7, 516.1]], [5, [3, 1.8, 509], [0, 6, 503], [0, 2, 517], [0, 9, 540]]], finir); }
  const K = { C, G, P, A, E, W, Son, eclats, dire, dit, blesse: (...a) => blesse(...a), plaque: (d, p) => plaque(d, p), introBoss, finBoss, balance: () => Math.sin(G.sim * 1.35) * .6, vBalance: () => Math.cos(G.sim * 1.35) * .6 * 1.35 };

  // --- commandes
  const touches = new Set(), T_ = { ArrowUp: 'h', KeyW: 'h', ArrowDown: 'b', KeyS: 'b', ArrowLeft: 'g', KeyA: 'g', ArrowRight: 'd', KeyD: 'd' };
  const lit = () => { E.x = (touches.has('d') ? 1 : 0) - (touches.has('g') ? 1 : 0); E.y = (touches.has('h') ? 1 : 0) - (touches.has('b') ? 1 : 0); };
  const saute = on => { if (on && !E.saut) P.tampon = .13; E.saut = on; };
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (G.mode === 'menu' && /Arrow(Left|Right)/.test(e.code)) { choisir(e.code === 'ArrowLeft' ? 0 : 1); return; } if (e.code === 'Escape' || e.code === 'KeyP') { if (G.mode === 'jeu') montre('pause'); else if (G.mode === 'pause') montre('jeu'); return; } if (G.mode !== 'jeu') return; if (G.cine) { if (!e.repeat && /Space|Enter|KeyE/.test(e.code)) passe(); e.preventDefault(); return; }
    if (T_[e.code]) { touches.add(T_[e.code]); lit(); } else if (e.code === 'Space') saute(true); else if (e.repeat) return; else if (e.code === 'KeyE' || e.code === 'Enter') agir(); else if (e.code === 'KeyF') appel(); else if (e.code === 'KeyC') echange(); else if (e.key === 'Shift' || e.code === 'KeyX') P.veutRoule = true; else return; e.preventDefault(); });
  addEventListener('keyup', e => { if (T_[e.code]) { touches.delete(T_[e.code]); lit(); } else if (e.code === 'Space') saute(false); });
  addEventListener('blur', () => { touches.clear(); lit(); saute(false); E.marche = false; }); document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'jeu') montre('pause'); Son.suspend(document.hidden || G.mode === 'pause'); });
  const cv = $('c'), doigts = {}; let manche = null;
  cv.addEventListener('pointerdown', e => { if (G.mode === 'menu') { choisir(e.clientX < innerWidth / 2 ? 0 : 1); return; } if (G.mode !== 'jeu') return; if (G.cine) { passe(); return; } if (e.pointerType === 'mouse' && cv.requestPointerLock) { try { const q = cv.requestPointerLock(); if (q && q.catch) q.catch(() => {}); } catch (x) { /* refusé par le cadre : on glisse */ } } cv.setPointerCapture(e.pointerId); if (e.pointerType !== 'mouse' && e.clientX < innerWidth * .46 && manche === null) { manche = e.pointerId; doigts[manche] = { x: e.clientX, y: e.clientY }; const m = $('manche'); m.hidden = false; m.style.left = e.clientX + 'px'; m.style.top = e.clientY + 'px'; m.firstChild.style.transform = ''; } else doigts[e.pointerId] = { x: e.clientX, y: e.clientY }; });
  cv.addEventListener('pointermove', e => { const d = doigts[e.pointerId]; if (!d || document.pointerLockElement === cv) return; let dx = e.clientX - d.x, dy = e.clientY - d.y; if (e.pointerId === manche) { const l = Math.hypot(dx, dy), k = Math.min(1, 48 / (l || 1)); dx *= k; dy *= k; E.x = dx / 48; E.y = -dy / 48; if (Math.hypot(E.x, E.y) < .16) E.x = E.y = 0; $('manche').firstChild.style.transform = `translate(${dx}px,${dy}px)`; } else { C.yaw -= dx * .0052; C.pit = Math.max(-.25, Math.min(1.1, C.pit + dy * .004)); C.main = 0; d.x = e.clientX; d.y = e.clientY; } });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => { delete doigts[e.pointerId]; if (e.pointerId === manche) { manche = null; E.x = E.y = 0; $('manche').hidden = true; } });
  document.addEventListener('mousemove', e => { if (document.pointerLockElement !== cv || G.mode !== 'jeu' || G.cine) return; C.yaw -= e.movementX * .0026; C.pit = Math.max(-.25, Math.min(1.1, C.pit + e.movementY * .0021)); C.main = 0; });
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && G.mode === 'jeu' && !G.cine) montre('pause'); });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  $('bS').addEventListener('pointerdown', e => { e.preventDefault(); saute(true); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('bS').addEventListener(n, () => saute(false));
  for (const [b, f] of [['bA', agir], ['bP', appel], ['bC', echange], ['bR', () => { P.veutRoule = true; }]]) $(b).addEventListener('pointerdown', e => { e.preventDefault(); f(); });
  $('suite').onclick = () => { $('suite').blur(); Son.demarre(); charger(garde.partie); }; const affS = () => { $('suite').hidden = !garde.partie; if (garde.partie) $('suite').textContent = 'Continuer : ' + [...CHAP].reverse().find(c => CP[garde.partie.cp][2] >= c[0])[2].replace(/^L/, 'l'); }; affS(); $('go').onclick = () => { $('prenom').blur(); $('go').blur(); Son.demarre(); nouvelle(); }; $('pause').onclick = e => { e.currentTarget.blur(); montre('pause'); }; $('reprendre').onclick = () => { $('reprendre').blur(); Son.demarre(); montre('jeu'); }; $('recom').onclick = () => { montre('jeu'); reprise(true); };
  const versMenu = () => { cartes(); affS(); G.aube = 0; if (G.cine) { G.cine = null; $('hud').classList.remove('film'); } C.init = true; Son.tension = 0; montre('menu'); }; $('quitter').onclick = versMenu; $('encore').onclick = versMenu;
  G.aube = 0; const affSon = () => { $('son').textContent = 'Son\u00a0: ' + (Son.on ? 'oui' : 'non'); $('son').setAttribute('aria-pressed', Son.on); }; Son.on = garde.son !== false; affSon();
  $('son').onclick = e => { e.currentTarget.blur(); Son.coupe(!Son.on); garde.son = Son.on; ecrit(); affSon(); }; $('photo').onerror = () => { $('photo').hidden = true; };

  // --- caméra : tourne autour du chef, se rapproche si un mur gêne
  const recul = (o, dir, L) => { let m = L; for (const s of W.solides) { if (s.casse || s.z1 < o.z - 9 || s.z0 > o.z + 9 || (s.y1 > 29 && s.ng)) continue; let a = 0, b = m, ok = true; for (const k of ['x', 'y', 'z']) { const d = dir[k], lo = s[k + '0'] - .18, hi = s[k + '1'] + .18; if (Math.abs(d) < 1e-6) { if (o[k] < lo || o[k] > hi) { ok = false; break; } } else { let u = (lo - o[k]) / d, v = (hi - o[k]) / d; if (u > v) [u, v] = [v, u]; a = Math.max(a, u); b = Math.min(b, v); if (a > b) { ok = false; break; } } } if (ok && a > 0 && a < m) m = a; } return Math.max(.7, m); };
  const v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), v4 = new T.Vector3();
  // hauteur du sol sous chaque pied, en repères du héros
  const sousPieds = (h, p, cap) => { h.sols = [-1, 1].map(s => { const x = p.x + Math.cos(cap) * .085 * s, z = p.z - Math.sin(cap) * .085 * s; let y = -9; for (const q of pres || []) if (!q.casse && q.x0 < x && q.x1 > x && q.z0 < z && q.z1 > z && q.y1 < p.y + .4 && q.y1 > y) y = q.y1; return y < p.y - .34 ? 0 : y - p.y; }); };
  function camera(dt) {
    if (G.cine && G.mode === 'jeu' && planCine(dt)) return;
    const port = cam.aspect < 1;
    if (G.mode === 'menu') { const l = port ? 4.5 : 3.3, o = calme ? 0 : Math.sin(G.t * .25) * .35; cam.fov = port ? 52 : 46; cam.position.set(o, port ? 6.05 : 6, -117 + l); cam.lookAt(o * .3, port ? 5.55 : 5.62, -117); cam.updateProjectionMatrix(); return; }
    if (G.mode === 'fin') { const a = calme ? 2.6 : 2.6 + Math.sin(G.t * .15) * .25; cam.fov = port ? 60 : 50; cam.position.set(Math.sin(a) * 3.8, 1.5, -511.6 - Math.cos(a) * 4.4); cam.lookAt(0, port ? .1 : 1, -511.6); if (!port && cam.aspect > 1.3) cam.rotateY(.42); cam.updateProjectionMatrix(); return; }
    C.main += dt; const vh = Math.hypot(P.v.x, P.v.z);
    if (C.main > 1.3 && vh > 1.5) { const e = ang(P.cap - Math.PI - C.yaw); C.yaw += Math.sin(e) * dt * (G.poursuite ? 2.4 : 1.25) * Math.min(1, vh / 6); C.pit += ((G.dedans > .5 ? .2 : .27) - C.pit) * dt * .7; }
    const cible = v1.set(P.p.x, P.p.y + 1.5, P.p.z); if (C.init) C.vis.copy(cible); C.vis.x += (cible.x - C.vis.x) * (1 - Math.exp(-dt * 10)); C.vis.z += (cible.z - C.vis.z) * (1 - Math.exp(-dt * 10)); C.vis.y += (cible.y - C.vis.y) * (1 - Math.exp(-dt * 8));
    const dir = v2.set(Math.sin(C.yaw) * Math.cos(C.pit), Math.sin(C.pit), Math.cos(C.yaw) * Math.cos(C.pit)), ep = v3.set(Math.cos(C.yaw), 0, -Math.sin(C.yaw)), vEp = (port ? .22 : .62) * (G.poursuite || P.lien ? .3 : 1);
    C.ep = (C.ep === undefined || C.init ? vEp : C.ep) + (Math.min(vEp, Math.max(0, recul(C.vis, ep, vEp + .35) - .35)) - (C.ep || 0)) * (1 - Math.exp(-dt * 7)); const oeil = v4.copy(C.vis).addScaledVector(ep, C.ep); C.lent = (C.lent || 0) + (vh / 8 - (C.lent || 0)) * (1 - Math.exp(-dt * 2.2)); const L = recul(oeil, dir, (port ? 4.7 : 3.75) + (-P.p.z > 459 && -P.p.z < 496 ? 1.4 : 0) + (G.poursuite ? 1.2 : 0) + C.lent * .75 + (P.lien ? 1 : 0)); C.dist = C.init ? L : L < C.dist ? L : C.dist + (L - C.dist) * (1 - Math.exp(-dt * 4)); C.init = false;
    cam.position.copy(oeil).addScaledVector(dir, C.dist); if (!calme) { const q = .012 + C.lent * .016; cam.position.x += (Math.sin(G.t * .9) + Math.sin(G.t * 2.3) * .4) * q; cam.position.y += Math.sin(G.t * 1.3 + 1) * q + Math.abs(Math.sin(H[G.chef].phase)) * .02 * C.lent * (P.sol ? 1 : 0); } const f = (port ? 60 : 47) + (G.poursuite ? 11 : P.lien ? 7 : C.lent * 2.5); cam.fov += (f - cam.fov) * .1; cam.updateProjectionMatrix(); cam.lookAt(oeil);
    G.secousse = Math.max(0, G.secousse - dt); if (!calme && G.secousse) { const k = G.secousse * .13; cam.position.x += (Math.random() - .5) * k; cam.position.y += (Math.random() - .5) * k; }
  }

  // --- rendu
  const M = new T.Matrix4(), Q = new T.Quaternion(), un = new T.Vector3(1, 1, 1), nul = new T.Vector3(0, 0, 0), eu = new T.Euler(), cE = new T.Color(0xd8607a), cI = new T.Color(0x1c0f12);
  const repere = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'); q.lineWidth = 9; q.strokeStyle = '#1c1424'; q.fillStyle = 'rgba(28,20,36,.72)'; q.beginPath(); q.arc(64, 64, 46, 0, 7); q.fill(); q.strokeStyle = '#ffc45e'; q.stroke(); q.fillStyle = '#ffe9bf'; for (const x of [44, 70]) q.fillRect(x, 42, 14, 44); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const o = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, transparent: true, fog: false })); o.scale.setScalar(.36); o.renderOrder = 9; o.visible = false; scene.add(o); return o; })();
  function anime(dt) {
    G.t += dt; W.temps.value = G.t; const menu = G.mode === 'menu', fin = G.mode === 'fin';
    if (menu) { H.forEach((h, i) => { const ch = i === G.chef; h.avance = (h.avance || 0) + ((ch ? 1 : 0) - (h.avance || 0)) * (1 - Math.exp(-dt * 7)); h.racine.position.set(i ? .56 : -.56, 4.5, -117 + h.avance * .42); h.racine.rotation.y = i ? -.12 : .12; animerHeros(h, ch ? 'salut' : 'repos', 0, dt, G.t + i * 1.7); }); }
    else if (fin) H.forEach((h, i) => { h.racine.position.set(i ? .42 : -.42, 0, -511.6); h.racine.rotation.y = i ? .35 : .6; animerHeros(h, i === G.chef ? 'victoire' : 'salut', 0, dt, G.t); });
    else { const h = H[G.chef], a = H[1 - G.chef]; h.racine.position.copy(P.p); h.racine.rotation.y = P.cap; h.racine.visible = !(P.invul > 0 && Math.sin(G.t * 40) > .45) && C.dist > .95; sousPieds(h, P.p, P.cap); sousPieds(a, A.p, A.cap); animerHeros(h, P.etat, Math.hypot(P.v.x, P.v.z), dt, G.t); a.racine.visible = true; a.racine.position.copy(A.p); a.racine.rotation.y = A.cap; animerHeros(a, A.etat === 'repos' && G.attend ? 'repos' : A.etat, Math.min(8, A.v), dt, G.t + 2); }
    if (menu || fin) H.forEach(h => h.racine.visible = true); { const a = H[1 - G.chef].racine.position, v = !menu && !fin && !G.cine && G.attend; repere.visible = v; if (v) { repere.position.set(a.x, a.y + 2.15 + Math.sin(G.t * 2.6) * .05, a.z); } for (const q of W.gardes) { const D = Math.hypot(q.x - P.p.x, q.z - P.p.z), k = menu || G.poursuite ? 1 : Math.max(0, Math.min(1, (11 - D) / 5)); q.m.emissiveIntensity += (.05 + k * 2.6 * (.85 + .15 * Math.sin(G.t * 3 + q.x)) - q.m.emissiveIntensity) * .06; } } H[0].visage.detail(menu || fin);
    const foc = menu ? v1.set(0, 4.5, -117) : fin ? v1.set(0, 0, -511.6) : v1.copy(P.p), d = -foc.z;
    let y = -99; if (!menu && !fin) for (const s of pres) if (!s.casse && s.x1 > foc.x && s.x0 < foc.x && s.z1 > foc.z && s.z0 < foc.z && s.y1 <= foc.y + .1 && s.y1 > y) y = s.y1; ombre.visible = y > -50 && G.mode === 'jeu'; ombre.position.set(foc.x, y + .07, foc.z); ombre.scale.setScalar(Math.max(.5, 1 - (foc.y - y) * .1));
    // lumière : dehors le couchant, dedans les torches
    const din = d > 130 && d < 272 ? 1 : 0; G.dedans += (din - G.dedans) * (1 - Math.exp(-dt * (C.init ? 60 : 2.6))); const g = G.dedans; Son.dedans = din; Son.zone = menu || fin || G.aube ? 'theme' : Son.tension || G.poursuite ? 'action' : din ? 'temple' : d > 372 ? 'nuit' : 'jungle';
    const nc = menu ? 0 : fin || G.aube ? 0 : Math.min(1, Math.max(0, (d - 303) / 55)), dn = G.nuit === undefined || C.saute ? nc : G.nuit + (nc - G.nuit) * (1 - Math.exp(-dt * (G.aube ? .7 : 1.6))); G.nuit = dn; C.saute = false; W.nuit.value = dn; W.ciel.visible = g < .98 || d > 255;
    hemi.intensity = (1.15 - g * .75) * (1 - dn * .42); hemi.color.setRGB(1 - dn * .42, .74 - dn * .06, .72 + dn * .12); hemi.groundColor.setRGB(.16 - dn * .1, .24 - dn * .1, .16 + dn * .06); soleil.color.setRGB(1 - dn * .38, .6 + dn * .14, .33 + dn * .55); soleil.intensity = (3.9 - dn * 1.9) * (1 - g); soleil.castShadow = g < .97; lampe.intensity = Math.max(g * 5, dn * 4); lampe.color.setRGB(1, .72 - dn * .1, .44); lampe.position.set(foc.x, foc.y + 2.4, foc.z + 1); cE.setRGB(.62 - dn * .575, .25 - dn * .185, .26 - dn * .178); scene.fog.color.lerpColors(cE, cI, g); scene.fog.near = 42 - g * 30 - dn * 22; scene.fog.far = 200 - g * 140 - dn * 60; W.ciel.position.copy(cam.position); R.setClearColor(scene.fog.color);
    const am = F.ambiance; am.ombre.setRGB(.86 + g * .05 - dn * .05, .97 - dn * .02, 1.17 - g * .08 - dn * .01); am.clair.setRGB(1.05 - dn * .09, 1.0, .93 + dn * .1); am.cB.setRGB(1 - dn * .75, .45 - dn * .1, .3 + dn * .25); am.sol.set(-.34 + dn * .64, .15 + dn * .27, -1).normalize(); am.brume = (1 - g) * (1 - dn * .55) * (menu ? .3 : 1); am.rayons = (1 - g) * (1 - dn * .5); am.exp = 1.45 + g * .45 + dn * .5; am.sat = .92 - dn * .18 - g * .3; G.choc = Math.max(0, (G.choc || 0) - dt * 1.4); am.choc = G.choc * 3 + (P.invul > .9 && G.mode === 'jeu' ? 1.2 : 0); am.vig = G.cine ? 1.25 : 1;
    const ei = g < .5 ? (1 - g * 1.8) * (dn > .5 ? .55 : .42) : .05 + (g - .5) * .8; if (Math.abs(ei - (W.ei || 0)) > .01) { W.ei = ei; for (const m of W.reflets) m.envMapIntensity = ei; } const ev = g > .5 ? envT : dn > .5 ? envN : envJ; if (scene.environment !== ev) scene.environment = ev;
    for (const a of W.aras) { const u = G.t * .35 + a.k * .7, r = 14 + a.k * 1.3; a.g.position.set(Math.sin(u) * r + foc.x * .3, 13 + Math.sin(u * 1.7 + a.k) * 2 + (d > 60 ? 4 : 0), -Math.min(100, Math.max(20, d + 22)) + Math.cos(u) * r * .7); a.g.rotation.y = u - Math.PI / 2 * -1; const f = Math.sin(G.t * 9 + a.k) * .7; a.al[0].rotation.z = f; a.al[1].rotation.z = -f; a.g.visible = d < 128 && !menu; }
    soleil.position.set(foc.x - 20 + dn * 36, foc.y + 40, foc.z - (menu ? -26 : 26)); soleil.target.position.copy(foc); face.intensity = menu ? .95 : fin ? 2.2 : G.cine ? 1.3 : 0; if (menu || fin || G.cine) { face.position.copy(cam.position); face.position.x -= 2.6; face.position.y += 1.3; face.target.position.copy(foc); }
    { const h = H[G.chef], tv = ang(P.cap - (h.capV || P.cap)) / Math.max(dt, .001); h.capV = P.cap; h.vire = P.sol ? Math.max(-1, Math.min(1, tv * .22)) : 0; }
    // météo : jungle humide, cénote ruisselant, cité sous l'averse, orage face au gardien, éclaircie à l'autel
    const zm = menu ? [.25, 0] : fin || G.aube ? [.9, 0] : d < 64 ? [.22, 0] : d < 112 ? [.62, 0] : d < 129 ? [.3, 0] : d < 274 ? [.5, 0] : d < 330 ? [.15, 0] : d < 452 ? [1, .55] : d < 496 ? [1, 1] : [1, .3], NU = Nature.U, km = G.pl === undefined ? 1 : 1 - Math.exp(-dt * (G.aube ? .8 : .7)); G.pl = 1; NU.uMouille.value += (zm[0] - NU.uMouille.value) * km; NU.uAverse.value += (zm[1] - NU.uAverse.value) * km; Son.pluie = G.mode === 'jeu' ? NU.uAverse.value : 0; if (Son.averse) Son.averse.gain.value = Son.ambiance('pluie', Son.pluie * .95) ? 0 : Son.pluie * .2;
    G.eclair = Math.max(0, (G.eclair || 0) - dt * 2.2); if (!calme && G.mode === 'jeu' && NU.uAverse.value > .8) { G.foudre = (G.foudre === undefined ? 5 : G.foudre) - dt; if (G.foudre < 0) { G.foudre = 9 + Math.random() * 9; G.eclair = 1; setTimeout(() => Son.tonnerre(), 500 + Math.random() * 900); } } const flash = G.eclair * G.eclair; hemi.intensity += flash * 1.6; soleil.intensity += flash * 2.6;
    NU.uT.value = G.t; NU.uCam.value.copy(cam.position); NU.uSol.value.copy(am.sol); NU.uCS.value.copy(soleil.color).multiplyScalar((1 - g) * (1 - dn * .65)); NU.uCF.value.setRGB(1.15 - dn * .6 + flash, .95 - dn * .32 + flash, .85 - dn * .1 + flash); NU.uFeuilles.value = g > .5 || G.mode === 'menu' ? 0 : d < 128 ? .8 : dn > .5 ? .35 : 1; Nature.gouttes.visible = Nature.pluie.visible = NU.uAverse.value > .02 && g < .5; Nature.ySol.value = d > 507 ? 0 : -3;
    W.portee(cam.position.z);
    am.dens = menu ? .004 : (d < 64 ? .0045 : d < 112 ? .009 : .0045) * (1 - g) * (1 - dn) + g * .022 + dn * (.02 + NU.uAverse.value * .012); am.base = menu || (d > 112 && d < 300) ? 4.5 : d > 64 && d <= 112 ? -4 : d > 372 ? -3 : 0; am.chute = g > .5 ? .16 : .34; am.col.setRGB(.52 * (1 - dn) + .058 * dn + flash * .3, .43 * (1 - dn) + .075 * dn + flash * .35, .52 * (1 - dn) + .1 * dn + flash * .45).multiplyScalar(1 - g * .93); am.cS.copy(soleil.color).multiplyScalar((1 - g) * (1 - dn * .8) * 1.1); am.feux = feux; am.flou = calme ? 0 : .5;
    { const q = G.br, F_ = W.flambeau, on = q.i >= 0 && G.mode !== 'menu' && !fin; H.forEach((h, i) => { h.tient = on && q.i === i; }); G.noir = (G.noir === undefined ? 1 : G.noir) + ((q.fini ? 0 : 1) - (G.noir === undefined ? 1 : G.noir)) * (1 - Math.exp(-dt * 1.4)); const loin = Math.max(0, Math.min(1, Math.min((d - 154) / 4, (180 - d) / 4))) * (menu ? 0 : 1) * G.noir;
      for (const t of W.eteintes) { t.off = G.noir > .75; t.f.parent.visible = !t.off; } for (const m of W.glyphes) m.emissiveIntensity = .03 + .55 * (1 - G.noir); for (const m of W.fresque) m.emissiveIntensity = .06 + .32 * (1 - G.noir);
      for (const b of W.braseros) { b.t.off = b.g.visible = false; b.t.off = !b.allume; b.g.visible = b.allume; b.c.material.emissiveIntensity += ((b.allume ? 1.6 : 0) - b.c.material.emissiveIntensity) * .08; b.g.scale.y = 1 + .16 * Math.sin(G.t * 12 + b.x); }
      F_.g.visible = on; F_.t.off = !on; if (on) { const h = H[q.i]; h.racine.updateMatrixWorld(true); h.av[1].localToWorld(v2.set(0, -.30, .02)); if (q.vol > 0) { const u = 1 - q.vol / .4; v2.lerp(q.de, 1 - u); v2.y += Math.sin(u * Math.PI) * .9; } F_.g.position.copy(v2); F_.g.rotation.set(0, 0, q.vol > 0 ? q.vol * 14 : 0); F_.f.scale.setScalar(.2 + .26 * q.f); F_.t.p.set(v2.x, v2.y + .4, v2.z); }
      lampe.intensity *= 1 - .84 * loin; hemi.intensity *= 1 - .55 * loin; $('feu').hidden = !on; if (on) { $('feuB').style.transform = `scaleX(${Math.max(0, q.f).toFixed(3)})`; $('feu').classList.toggle('bas', q.f < .3); } }
    const pr = W.torches.filter(t => !t.off).map(t => [t, t.p.distanceToSquared(foc)]).sort((a, b) => a[1] - b[1]); feux.forEach((l, i) => { const [t, q] = pr[i]; l.position.copy(t.p); l.color.setHex(t.rose ? 0xff9a6a : 0xffa35e); l.intensity = Math.max(0, 1 - q / 500) * (t.rose ? 4 : 9) * (t === W.flambeau.t ? .35 + .65 * G.br.f : 1) * (.86 + .14 * Math.sin(G.t * 11 + t.k * 5) * Math.sin(G.t * 7.3 + i)); });
    for (const t of W.torches) if (!t.rose && Math.abs(t.p.z - foc.z) < 45) t.f.scale.set(1, .9 + .22 * Math.sin(G.t * 13 + t.k), 1);
    W.pieces.forEach((c, i) => { const ok = !G.pris.has(i) && !fin; eu.set(0, G.t * 2.4 + i * .4, 0); M.compose(v2.set(c.x, c.y + Math.sin(G.t * 2 + i * .5) * .08, c.z), Q.setFromEuler(eu), ok ? un : nul); W.imPieces.setMatrixAt(i, M); }); W.imPieces.instanceMatrix.needsUpdate = true;
    for (const m of W.masques) { m.g.rotation.y = Math.sin(G.t) * .7; m.g.position.y = m.y + Math.sin(G.t * 1.7) * .1; } W.idole.rotation.y = Math.sin(G.t * .5) * .3;
    if (!calme) W.lucioles.position.set(Math.sin(G.t * .3) * .6, Math.sin(G.t * .5) * .4, 0);
    eP.forEach((e, i) => { if (e.v > 0) { e.v -= dt; e.q.y -= 14 * dt; e.p.addScaledVector(e.q, dt); } eu.set(e.v * 9, i, e.v * 5); M.compose(e.p, Q.setFromEuler(eu), e.v > 0 ? un : nul); ec.setMatrixAt(i, M); }); ec.instanceMatrix.needsUpdate = true;
    if (ditT > 0 && G.mode === 'jeu' && (ditT -= dt) <= 0) $('dit').classList.remove('vu');
    if (tactile) { const c = cibleAction(), b = $('bA'); if (!!c !== b.classList.contains('actif')) { b.classList.toggle('actif', !!c); if (c) navigator.vibrate && navigator.vibrate(12); } const l = c ? c === 'idole' ? 'Prendre' : c === 'tyro' || c === 'corde' ? 'Saisir' : c.allume !== undefined ? (c.allume ? 'Prendre' : 'Embraser') : 'Tourner' : 'Agir'; if (b.textContent !== l) b.textContent = l; } else if (G.mode === 'jeu' && ditT <= 0) { const c = cibleAction(); if (c) dit(c === 'idole' ? 'E : prendre l’idole' : c.allume !== undefined ? (c.allume ? 'E : prendre la flamme' : 'E : embraser le foyer') : c === 'tyro' ? 'E : saisir la tyrolienne' : c === 'autel' ? 'E : poser l’idole' : c.e !== undefined ? 'E : tourner le miroir' : 'E : tourner la stèle', .6); }
  }
  const F = creerRendu(R, cam); let reglage = garde.qualite || 0; if (!F.ok) F.regle(0); else if (reglage) F.regle(reglage - 1); else if (tactile) F.regle(1);
  R.toneMapping = T.NoToneMapping; const affQ = () => { $('qual').textContent = 'Image\u00a0: ' + ['automatique', 'fluide', 'équilibrée', 'cinéma'][reglage]; }; affQ(); $('qual').onclick = () => { reglage = (reglage + 1) % 4; garde.qualite = reglage; ecrit(); affQ(); F.regle(reglage ? reglage - 1 : tactile ? 1 : 2); ratio = Math.min(devicePixelRatio || 1, tactile ? 1.5 : 1.75); taille(); };
  function manette() { let p = null; try { p = [...navigator.getGamepads()].find(Boolean); } catch (e) { return; } if (!p) return; const b = i => p.buttons[i] && p.buttons[i].pressed, av0 = manette.b || {}, n = {}; const f = (i, g) => { n[i] = b(i); if (n[i] && !av0[i]) { if (G.cine) passe(); else g(); } }; const x = p.axes[0], y = -p.axes[1]; if (Math.hypot(x, y) > .2) { E.x = x; E.y = y; manette.a = 1; } else if (manette.a) { E.x = E.y = 0; manette.a = 0; } if (Math.hypot(p.axes[2], p.axes[3]) > .15) { C.yaw -= p.axes[2] * .045; C.pit = Math.max(-.25, Math.min(1.1, C.pit + p.axes[3] * .03)); C.main = 0; } f(0, () => saute(true)); if (!n[0] && av0[0]) saute(false); f(2, agir); f(1, () => { P.veutRoule = true; }); f(3, echange); f(4, appel); f(9, () => montre('pause')); manette.b = n; }
  const taille = () => { const w = innerWidth, h = innerHeight; R.setPixelRatio(ratio); R.setSize(w, h, false); F.taille(w * ratio, h * ratio); cam.aspect = w / h; cam.updateProjectionMatrix(); }; addEventListener('resize', taille); taille();
  // reflets : le ciel lui-même éclaire la scène
  W.reflets = new Set(); scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) if (m.isMeshStandardMaterial) W.reflets.add(m); }); const pm = new T.PMREMGenerator(R), sce = new T.Scene(), ci = W.ciel.clone(); sce.add(ci); ci.position.set(0, 0, 0); W.nuit.value = 0; const envJ = pm.fromScene(sce, .02, .1, 900).texture; W.nuit.value = 1; const envN = pm.fromScene(sce, .02, .1, 900).texture; W.nuit.value = 0;
  // sous terre, les matières reflètent une salle sombre aux torches, plus le ciel
  const st = new T.Scene(), fb = (c, k) => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide }); st.add(new T.Mesh(new T.BoxGeometry(12, 9, 26), fb(0x2c3442, .34))); for (const s of [-1, 1]) for (const z of [-9, -3, 3, 9]) { const o = new T.Mesh(new T.PlaneGeometry(.9, 1.5), fb(0xffb478, 13)); o.position.set(s * 5.8, 1, z); o.rotation.y = Math.PI / 2; st.add(o); } const envT = pm.fromScene(st, .01, .1, 60).texture;
  let der = 0, acc = 0, lent = 0;
  function image(ms) {
    requestAnimationFrame(image); const dt = Math.min(.1, (ms - der) / 1000 || 0); der = ms;
    if (G.mode === 'pause') return; if (dt > .026) lent++; else lent = Math.max(0, lent - .5); if (lent > 55 && !reglage) { lent = 0; if (F.niveau > 1) F.regle(1); else if (ratio > .85) ratio = Math.max(.75, ratio * .8); else if (F.niveau) F.regle(0); taille(); } // l'image s'allège si l'appareil peine
    if (G.mode === 'jeu') { manette(); sousTitre(dt); if (chT > 0 && (chT -= dt) <= 0) $('chap').classList.remove('vu'); }
    if (G.mode === 'jeu' && !G.fige && (!G.cine || G.cine.sim)) { if (G.cine) { P.invul = Math.max(P.invul, .3); E.x = E.y = 0; } acc += dt; let n = 0; while (acc >= PAS && n++ < 6) { acc -= PAS; tic(PAS); if (G.mode !== 'jeu' || G.fige) break; } if (n > 6) acc = 0; }
    anime(dt); camera(dt); cam.updateMatrixWorld(); F.rend(scene, G.t);
  }
  const demarre = s => { if (s && s.cp !== undefined) { G.chef = s.chef; } cartes(); montre('menu'); pieges(0); $('charge').remove(); if (s && s.cp !== undefined && s.jeu) { charger(s); if (G.cine) { G.cine.age = 9; passe(); } montre('pause'); } requestAnimationFrame(image); };
  const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ jeu: G.mode === 'jeu' || G.mode === 'pause', chef: G.chef, cp: G.cp, temps: G.temps, or: G.or, masques: G.masques, pris: [...G.pris] }));
  window.JEU = { K, F, cam, passe, charger, HEROS, G, P, A, E, C, W, H, tic, nouvelle, agir, appel, echange, saute, choisir, PAS };
  if (hot && hot.ready) hot.ready(demarre); else demarre(hot && hot.data);
}
