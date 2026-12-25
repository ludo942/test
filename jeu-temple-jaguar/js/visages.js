// Têtes sculptées par code. Unités : centimètres, origine au milieu de la ligne des yeux, +z vers l'avant.
// Une grille (phi = tour de tête, s = du crâne au cou) porte le relief ; une texture peinte dans la même grille porte les couleurs.
const Visage = (() => {
  const { exp, abs, sin, cos, min, max, pow, sqrt, PI, floor } = Math, ss = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const gs = (x, y, a, b) => exp(-(x * x) / (a * a) - (y * y) / (b * b)), melange = (a, b, k) => a + (b - a) * k;
  const interp = (t, x) => { if (x <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (x <= t[i][0]) { const k = (x - t[i - 1][0]) / (t[i][0] - t[i - 1][0]); return melange(t[i - 1][1], t[i][1], k * k * (3 - 2 * k)); } return t[t.length - 1][1]; };
  const hs = (i, j) => { const q = sin(i * 127.1 + j * 311.7) * 43758.5453; return q - floor(q); };
  const bruit = (x, y) => { const i = floor(x), j = floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return melange(melange(hs(i, j), hs(i + 1, j), u), melange(hs(i, j + 1), hs(i + 1, j + 1), u), v); };
  const rgb = h => [h >> 16 & 255, h >> 8 & 255, h & 255];

  function creer(J, m) {
    const T = THREE, couches = [], G = new T.Group(), K = .0118; G.scale.setScalar(K);
    // profil : y, demi-largeur, centre z, avancée, recul
    const PR = J
      ? [[11.7, 0, -1, 0, 0], [11.3, 3.3, -1, 3.8, 4.2], [9.7, 6, -1, 7.4, 7.5], [6.5, 7.35, -1, 9.4, 9.3], [3, 7.6, -1, 10, 9.7], [0, 7.4, -1, 9.8, 9.2], [-3, 7.15, -.5, 9.4, 7.8], [-5.6, 6.75, 0, 9, 6], [-8, 5.9, .8, 8.2, 4.2], [-10, 4.4, 1.6, 7, 2.6], [-11.2, 2.4, 2.4, 4.8, 1.6], [-11.6, 0, 3, 0, 0]]
      : [[12.3, 0, -1, 0, 0], [11.7, 3, -1, 3.7, 4], [9.9, 5.6, -1, 7.3, 7.3], [6.5, 7, -1, 9.2, 9.1], [3, 7.15, -1, 9.8, 9.5], [0, 6.95, -1, 9.6, 9], [-3, 6.8, -.5, 9.2, 7.6], [-5.6, 6.2, 0, 8.7, 5.6], [-8, 5.05, .8, 7.8, 3.6], [-10, 3, 1.6, 6.7, 2.2], [-10.9, 1.6, 2.6, 4.2, 1.4], [-11.2, 0, 3, 0, 0]];
    const NP = PR.length - 1, prof = (s, k) => { const i = min(NP - 1, floor(s)), t = s - i, a = PR[max(0, i - 1)][k], b = PR[i][k], c = PR[i + 1][k], d = PR[min(NP, i + 2)][k]; return b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); };
    const sDeY = y => { let a = 0, b = NP; for (let i = 0; i < 22; i++) { const c = (a + b) / 2; prof(c, 0) > y ? a = c : b = c; } return (a + b) / 2; };
    // --- repères du visage
    const LB = J ? 2.55 : 2.6, ym = x => (J ? -6.45 : -6.35) + (J ? .5 : .72) * min(1.3, (x / LB) ** 2) - (J ? .06 : .16), el = x => max(0, 1 - (x / LB) ** 2);
    const lh = x => ym(x) + (J ? .74 : .72) * pow(el(x), .8) - .2 * gs(x, 0, .38, 1), lb = x => ym(x) - (J ? 1.05 : .98) * pow(el(x), .62);
    const sy = x => { const a = abs(x); return J ? 2.05 + .42 * sin(min(1, max(0, (a - 1.2) / 4.2)) * PI * .78) : 2.1 + .62 * sin(min(1, max(0, (a - 1.2) / 4.1)) * PI * .8); };
    const naissance = J ? [[0, 7.4], [34, 7.3], [50, 6.6], [57, 4.6], [78, 3.6], [90, 2.8], [104, 1], [125, -3], [180, -4.6]] : [[0, 7.3], [28, 6.9], [48, 5.2], [64, 2.6], [84, 1], [100, -1], [130, -6], [180, -7]];
    const cheveu = (a, y) => ss(-.1, .55, y - interp(naissance, a) + (bruit(a * .5, y * 2) - .5) * .5);
    const joue = [[0, -5.6], [22, -5.5], [34, -5.7], [50, -5], [66, -3.7], [78, -1.6], [86, .8], [100, 1]];
    const barbe = (a, x, y) => { if (!J) return 0; const n = (bruit(a * .7, y * 3) - .5) * .35, ax = abs(x);
      let b = ss(.25, -.3, y - interp(joue, a) + n) * ss(104, 96, a); if (y > -9 && a < 40) b *= max(ss(2.35, 3, ax + n), ss(-7.75, -8.15, y + n * .5), .9 * gs(x, y + 7.9, .5, .7));
      b = max(b, ss(3.25, 2.7, ax) * ss(-4.72 - ax * .14, -4.98 - ax * .14, y + n * .4) * ss(-.02, .14, y - lh(x)) * .96); b = max(b, ss(78, 81, a) * ss(94, 90, a) * ss(4.4, 3.4, y) * ss(-4, -2, y)); return b * (y < -11.3 ? .8 : 1); };
    // --- relief (avancée en z)
    function relief(x, y) {
      const a = abs(x); let d = 0; const F = (cx, cy, sx, s2, h) => { d += h * gs(a - cx, y - cy, sx, s2); };
      F(3.15, .1, 1.95, 1.2, J ? -1.1 : -.9); F(1.5, .55, .7, 1, J ? -.4 : -.2); F(3, 2.05, 2.3, .75, J ? .5 : .2); F(0, 2.3, 1.1, .8, J ? .15 : -.05); F(0, 5.6, 4, 2, .18);
      const t = min(1, max(0, (1.7 - y) / 5)), l = J ? .82 + .3 * t : .6 + .2 * t; d += (.45 + (J ? 1.75 : 1.65) * pow(t, 1.15)) * exp(-pow(a / l, 2)) * ss(-4.35, -3.75, y) * ss(3, 1.3, y);
      F(0, -3.2, J ? 1.05 : .8, .8, J ? .85 : .75); F(J ? 1.5 : 1.12, -3.55, J ? .66 : .5, .56, J ? 1.05 : .85); F(J ? .72 : .55, -4.12, .32, .2, -.5);
      F(4.7, -1.9, 1.9, 1.3, .5); F(3.9, -3.2, 1.6, 1.2, J ? .3 : .42); F(5.2, -5.2, 1.5, 1.5, J ? -.1 : -.1); F(0, -5.1, .32, .5, -.16); F(1.6, -5.4, 2, 1, .22);
      const e = pow(el(x), .5); d += e * ((J ? .62 : .58) * exp(-pow((y - ym(x) - .4) / .4, 2)) + (J ? .8 : .72) * exp(-pow((y - ym(x) + .52) / .44, 2)) - .5 * exp(-pow((y - ym(x)) / .13, 2)));
      F(LB + .3, -6, .42, .4, -.32); F(0, -8.05, 1.6, .5, -.4); F(0, -9.5, J ? 1.9 : 1.35, 1.1, J ? .75 : .55); return d;
    }
    const pt = (phi, s) => { // phi 0 = devant
      const y = prof(s, 0), w = max(0, prof(s, 1)), c = cos(phi), a = abs(phi) * 180 / PI; let x = w * sin(phi), z = prof(s, 2) + (c > 0 ? max(0, prof(s, 3)) * pow(c, .82) : max(0, prof(s, 4)) * c);
      if (c > 0) z += relief(x, y) * ss(.05, .5, c); const b = barbe(a, x, y) * .3 + (J ? 0 : ss(0, 2.6, y - interp(naissance, a)) * .85), r = Math.hypot(x, z) || 1; return [x * (1 + b / r), y - (y < -9 ? b * .8 : 0), z * (1 + b / r)]; };
    // --- grille serrée sur le visage
    const lig = [0]; { let s = 0; while (s < NP) { const y = prof(s, 0), pas = y < 3 && y > -8.6 ? .15 : .5; let ds = .015; while (s + ds < NP && Math.hypot(y - prof(s + ds, 0), (prof(s, 1) - prof(s + ds, 1)) * .6) < pas) ds += .008; s = min(NP, s + ds); lig.push(s); } }
    const NL = lig.length, NC = 129, phiDe = u => { const w = (u - .5) * 2 * PI; return w - .6 * sin(w); };
    const pos = [], uv = [], idx = []; for (let j = 0; j < NL; j++) for (let i = 0; i < NC; i++) { pos.push(...pt(phiDe(i / (NC - 1)), lig[j])); uv.push(i / (NC - 1), 1 - j / (NL - 1)); if (i && j) { const b = j * NC + i; idx.push(b - NC - 1, b - 1, b, b - NC - 1, b, b - NC); } }
    const geo = (p, u, ix) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; };
    const gt = geo(pos, uv, idx), N = gt.attributes.normal; for (let j = 0; j < NL; j++) { const a = j * NC, b = a + NC - 1, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); }
    // --- peinture
    const TW = 896, TH = 768, cv = () => { const c = document.createElement('canvas'); c.width = TW; c.height = TH; return c; }, c1 = cv(), c2 = cv(), x1 = c1.getContext('2d'), x2 = c2.getContext('2d'), d1 = x1.createImageData(TW, TH), d2 = x2.createImageData(TW, TH);
    const PEAU = rgb(m.peau), POIL = rgb(m.poil), LEV = rgb(J ? 0x8a4a40 : 0xc4646a), ROUGE = rgb(J ? 0x8f4630 : 0xe88672), OMB = rgb(J ? 0x432317 : 0x9c5f47);
    for (let j = 0, q = 0; j < TH; j++) { const f = j / (TH - 1) * (NL - 1), jj = min(NL - 2, floor(f)), s = melange(lig[jj], lig[jj + 1], f - jj), y = prof(s, 0), w = max(0, prof(s, 1));
      for (let i = 0; i < TW; i++, q += 4) { const phi = phiDe(i / (TW - 1)), a = abs(phi) * 180 / PI, x = w * sin(phi), ax = abs(x), dev = a < 88, C = PEAU.slice(), mx = (D, k) => { k = min(1, max(0, k)); for (let e = 0; e < 3; e++) C[e] += (D[e] - C[e]) * k; };
        const gr = 1 + (bruit(phi * 60, y * 9) - .5) * .05 + (bruit(phi * 9, y * 1.1) - .5) * .07; for (let e = 0; e < 3; e++) C[e] *= gr;
        if (dev) {
          mx(ROUGE, (J ? .22 : .42) * gs(ax - 4.5, y + 2.7, 1.8, 1.3)); mx(ROUGE, .28 * gs(x, y + 3.3, 1.3, .8)); mx(OMB, (J ? .26 : .16) * gs(ax - 3.1, y - .9, 1.9, .75) + .16 * gs(ax - 3.1, y + 1.35, 1.6, .45)); mx(OMB, (J ? .24 : .12) * gs(ax - 1.5, y - .5, .5, 1));
          mx(OMB, (J ? .5 : .25) * gs(x, y + 4.35, 1.5, .22)); mx([70, 30, 22], (J ? .85 : .6) * gs(ax - (J ? .75 : .55), y + 4.14, .3, .16)); mx(OMB, .22 * exp(-pow((ax - 2.1 - (-3.9 - y) * .5) / .22, 2)) * ss(-6, -5.2, y) * ss(-3.6, -4.2, y)); mx(OMB, .3 * gs(x, y + 7.95, 1.5, .35));
          // lèvres
          if (ax < LB + .4) { const h = lh(x), b = lb(x), k = ss(.07, -.07, y - h) * ss(-.07, .07, y - b) * ss(LB + .06, LB - .1, ax); mx(LEV, k * (J ? .75 : .85)); if (y > ym(x)) mx(OMB, k * .22); mx([255, 225, 215], k * (J ? .1 : .2) * gs(ax - .5, y - ym(x) + .5, .8, .16)); mx([48, 16, 14], .85 * exp(-pow((y - ym(x)) / .075, 2)) * ss(LB + .25, LB - .15, ax)); }
          // sourcils, poil à poil
          if (ax > .9 && ax < 6) { const u = (ax - 1.25) / (J ? 4.3 : 4.1), e = (J ? .52 : .33) * pow(max(0, sin(min(1, max(0, u * .82 + .16)) * PI)), .6) * (u < 0 || u > 1 ? 0 : 1), dy = abs(y - sy(x)), h = bruit(ax * 9 - y * 7, y * 2.2 + ax * 1.5); if (e) mx(POIL.map(v => v * .75), ss(e, e * .35, dy + (h - .5) * .3) * (.72 + h * .28)); }
        }
        const ch = cheveu(a, y), bb = barbe(a, x, y), dg = J ? .5 + .5 * ss(3.2, 7.2, y) : 1; mx(POIL, ch * dg * (J ? .95 : 1)); mx(POIL, bb * .93);
        d1.data[q] = C[0]; d1.data[q + 1] = C[1]; d1.data[q + 2] = C[2]; d1.data[q + 3] = 255;
        if (J) { const X = phi * 7, n = bruit(X * 4.6, y * 4.6) * .62 + bruit(X * 9 + 5, y * 9) * .38, k = max(bb, ch * ss(3, 6.5, y) * .75) * ss(.12, .8, n) ; d2.data[q] = 40 + n * 38; d2.data[q + 1] = 28 + n * 26; d2.data[q + 2] = 22 + n * 20; d2.data[q + 3] = k * 255; } } }
    x1.putImageData(d1, 0, 0); const tex = c => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
    const mp = new T.MeshStandardMaterial({ map: tex(c1), roughness: J ? .5 : .54 }), tete = new T.Mesh(gt, mp); tete.castShadow = tete.receiveShadow = true; G.add(tete);
    // barbe et tempes : couches fines dont les poils s'éclaircissent vers la pointe
    if (J) { x2.putImageData(d2, 0, 0); const t2 = tex(c2), ut = [], w = (k) => { const jj = floor(k / NC), i = k % NC, phi = phiDe(i / (NC - 1)), a = abs(phi) * 180 / PI, y = prof(lig[jj], 0), x = prof(lig[jj], 1) * sin(phi); return max(barbe(a, x, y), cheveu(a, y) * .5 * ss(9, 7, y)); }, pd = Float32Array.from({ length: NC * NL }, (_, k) => w(k));
      for (let i = 0; i < idx.length; i += 3) if (pd[idx[i]] + pd[idx[i + 1]] + pd[idx[i + 2]] > .02) ut.push(idx[i], idx[i + 1], idx[i + 2]);
      for (let c = 1; c <= 6; c++) { const p = pos.slice(), e = c * .125; for (let k = 0; k < NC * NL; k++) { const L = e * (.35 + pd[k] * .65); p[k * 3] += N.getX(k) * L; p[k * 3 + 1] += N.getY(k) * L - e * .12; p[k * 3 + 2] += N.getZ(k) * L; } const g = geo(p, uv, ut); g.setAttribute('normal', N); const o = new T.Mesh(g, new T.MeshStandardMaterial({ map: t2, alphaTest: .12 + c * .115, roughness: .9, color: new T.Color().setScalar(.55 + c * .13) })); o.fin = c % 3 !== 0; couches.push(o); G.add(o); } }
    // --- yeux : globe, paupières en coque, cils
    const co = document.createElement('canvas'); co.width = 1024; co.height = 512; { const x = co.getContext('2d'), g = x.createRadialGradient(256, 256, 70, 256, 256, 210); g.addColorStop(0, '#f6f0ea'); g.addColorStop(1, '#d9b9ae'); x.fillStyle = g; x.fillRect(0, 0, 1024, 512); const R = 86, [a, b, c] = J ? ['#1a0d07', '#5a331b', '#7d4a26'] : ['#2f4038', '#6f8a6c', '#b0a56a'];
      const f = x.createRadialGradient(256, 256, 20, 256, 256, R); f.addColorStop(0, c); f.addColorStop(.45, b); f.addColorStop(.86, b); f.addColorStop(1, a); x.fillStyle = f; x.beginPath(); x.arc(256, 256, R, 0, 7); x.fill(); for (let i = 0; i < 130; i++) { const t = i / 130 * 6.283, r = R * (.6 + hs(i, 3) * .35); x.strokeStyle = i % 2 ? 'rgba(255,235,190,.16)' : 'rgba(20,10,5,.25)'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(256 + cos(t) * 32, 256 + sin(t) * 32); x.lineTo(256 + cos(t) * r, 256 + sin(t) * r); x.stroke(); }
      x.strokeStyle = a; x.lineWidth = 7; x.beginPath(); x.arc(256, 256, R - 2, 0, 7); x.stroke(); x.fillStyle = '#070505'; x.beginPath(); x.arc(256, 256, 35, 0, 7); x.fill(); const o = x.createLinearGradient(0, 150, 0, 262); o.addColorStop(0, 'rgba(25,10,8,.75)'); o.addColorStop(1, 'rgba(25,10,8,0)'); x.fillStyle = o; x.fillRect(0, 100, 520, 165); x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.arc(230, 226, 13, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.arc(284, 288, 9, 0, 7); x.fill(); }
    const mo = new T.MeshStandardMaterial({ map: tex(co), roughness: .18 }), mc = new T.MeshStandardMaterial({ color: 0x0d0705, roughness: .7 }), globes = [], hauts = [], RO = 1.42, D = PI / 180, uvDe = (x, y) => { const s = sDeY(y); let k = 0; while (k < NL - 1 && lig[k] < s) k++; const phi = Math.asin(x / prof(s, 1)); let a = 0, b = 1; for (let i = 0; i < 20; i++) { const c = (a + b) / 2; phiDe(c) < phi ? a = c : b = c; } return [a, 1 - k / (NL - 1)]; };
    for (const s of [-1, 1]) {
      const ex = 3.15, z0 = pt(Math.asin(ex / prof(sDeY(0), 1)), sDeY(0))[2] - .96, o = new T.Group(); o.position.set(s * ex, .05, z0); G.add(o); const g = new T.Mesh(new T.SphereGeometry(RO, 32, 24), mo); o.add(g); globes.push(g);
      // azimut : + vers la tempe ; le coin externe remonte un peu
      const coin = J ? 60 : 62, haut = a => { const u = a / coin; return ((J ? 20 : 20.5) * pow(max(0, 1 - pow(abs(u), 2.3)), .75) + u * (J ? 2 : 5)) * D; }, bas = a => { const u = a / coin; return (-(J ? 18 : 16) * pow(max(0, 1 - pow(abs(u), 2.2)), .8) + u * (J ? 2 : 5)) * D; };
      const sph = (r, a, e) => [s * r * sin(a * D) * cos(e), r * sin(e), r * cos(a * D) * cos(e)], coque = (bord, fin, ty) => { const p = [], u = [], ix = [], A = 28, B = 9; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const a = -88 + 176 * i / A, k = j / B, e = melange(abs(a) < coin ? bord(a) : a / coin * (J ? 2 : 5) * D, fin * D, pow(k, 1.2)), r = RO + (j ? .15 : .03) + .07 * sin(min(1, k * 2.5) * PI); p.push(...sph(r, a, e)); u.push(...uvDe(s * (ex + a / 88 * 1.2), ty)); if (i && j) { const b = j * (A + 1) + i, q = b - A - 1; s * (fin > 0 ? 1 : -1) > 0 ? ix.push(q - 1, q, b, q - 1, b, b - 1) : ix.push(q - 1, b, q, q - 1, b - 1, b); } } const me = new T.Mesh(geo(p, u, ix), mp); me.receiveShadow = true; return me; };
      const h = new T.Group(); h.add(coque(haut, 80, 1.15)); o.add(h, coque(bas, -80, -1.3)); hauts.push(h);
      const L = []; for (let i = 0; i <= 14; i++) { const a = -coin * .93 + (coin * (J ? 1.86 : 2.02)) * i / 14; L.push(new T.Vector3(...sph(RO + .1, a, (abs(a) < coin ? haut(a) : 5 * D) + (J ? 0 : ss(30, 70, a) * .05)))); } h.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(L), 26, J ? .055 : .085, 5), mc));
      if (!J) for (let i = 0; i < 13; i++) { const a = -38 + i * 8, e = abs(a) < coin ? haut(a) : 5 * D, p = new T.Vector3(...sph(RO + .1, a, e)), q = new T.Vector3(...sph(RO + .62, a + 7 + i * .5, e + .17)), c = new T.Mesh(new T.ConeGeometry(.034, p.distanceTo(q), 4), mc); c.position.copy(p).lerp(q, .5); c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), q.clone().sub(p).normalize()); h.add(c); }
      // oreille : pavillon en relief
      const p = [], u = [], ix = [], A = 26, B = 9; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const t = i / A * 2 * PI, k = j / B, ow = 1.75 + .3 * sin(t), oh = 3 - .35 * sin(t) * -1, X = -cos(t) * ow * k - (sin(t) < 0 ? -.35 * -sin(t) * k : 0), Y = sin(t) * oh * k, H = .55 * exp(-pow((k - .86) / .13, 2)) * (sin(t) > -.75 ? 1 : .5) + .3 * gs(X + .2, Y - .2, .9, 1.3) * 0 - .5 * gs(X - .3, Y + .3, .75, 1.05) + .28 * exp(-pow((k - .55) / .13, 2)) + (k === 1 ? -.45 : 0); p.push(s * (H + .35 + (X < 0 ? -X * .32 : -X * .12)), Y, X); u.push(...uvDe(s * 5.4, -3.2)); if (i && j) { const b = j * (A + 1) + i, q = b - A - 1; s > 0 ? ix.push(q - 1, q, b, q - 1, b, b - 1) : ix.push(q - 1, b, q, q - 1, b - 1, b); } }
      const om = mp.clone(); om.side = T.DoubleSide; const or = new T.Mesh(geo(p, u, ix), om); or.position.set(s * (J ? 7.25 : 6.8), -1.1, -1.3); or.rotation.set(-.12, 0, 0); or.scale.setScalar(J ? 1 : .88); or.castShadow = true; G.add(or);
      if (!J) { const b = new T.Mesh(new T.TorusGeometry(.75, .12, 8, 20), m.or); b.position.set(s * 7.3, -4.5, -.9); b.rotation.y = PI / 2 - .4 * s; G.add(b); }
    }
    // --- chevelure
    const U = { value: new T.Vector3() };
    if (J) { // boucles serrées sur le dessus, dégradé sur les côtés
      const n = 660, im = new T.InstancedMesh(new T.TorusGeometry(.47, .22, 4, 7), new T.MeshStandardMaterial({ color: 0xffffff, roughness: .82 }), n), M = new T.Matrix4(), e = new T.Euler(), Q = new T.Quaternion(); let k = 0, i = 0;
      while (k < n && i < 4000) { i++; const y = 6.4 + 5.3 * pow(hs(i, 1), .8), phi = (hs(i, 2) - .5) * 2 * PI, a = abs(phi) * 180 / PI, s = sDeY(y), bord = interp(naissance, a), v = max(ss(6.4, 9, y), a < 50 ? .55 : 0); if (y < max(bord + .25, a < 50 ? 0 : 7)) continue; const p = pt(phi, s), r = Math.hypot(p[0], p[2]) || 1, H = v * (.35 + hs(i, 4) * 1.15); e.set(hs(i, 5) * 6, hs(i, 6) * 6, 0); const ht = (y - 4) / 8; M.compose(new T.Vector3(p[0] + p[0] / r * H * .8, y + H * ht, p[2] + p[2] / r * H * .8), Q.setFromEuler(e), new T.Vector3().setScalar(.75 + hs(i, 7) * .5)); im.setMatrixAt(k, M); im.setColorAt(k, new T.Color(0x1d130e).multiplyScalar(.6 + hs(i, 8) * 1.1)); k++; }
      im.count = k; im.frustumCulled = false; G.add(im);
    } else { // longues mèches : raie au milieu, puis chute derrière l'épaule ou devant
      const c = document.createElement('canvas'); c.width = 128; c.height = 32; const x = c.getContext('2d'); for (let i = 0; i < 128; i++) { const l = .62 + hs(i, 9) * .6; x.fillStyle = `rgb(${104 * l | 0},${74 * l | 0},${54 * l | 0})`; x.fillRect(i, 0, 1, 32); } const th = tex(c);
      const mh = new T.MeshStandardMaterial({ map: th, roughness: .46, side: T.DoubleSide, vertexColors: true }); mh.onBeforeCompile = s => { s.uniforms.uB = U; s.vertexShader = 'uniform vec3 uB;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position;float k=smoothstep(-2.,-26.,position.y);transformed+=uB*k*k;'); };
      const P = [], UV = [], CO = [], IX = [], nm = 74; for (let l = 0; l < nm; l++) {
        const s = l % 2 ? 1 : -1, b = floor(l / 2) / (nm / 2 - 1), couche = [.15, .45, .8][l % 3], p0 = melange(2, 168, ss(.22, 1, b)) * D, y0 = melange(8.2, 12, ss(0, .34, b)), p1 = melange(74, 178, pow(b, .85)) * D, devant = b < .2, long = (devant ? (s > 0 ? 27 : 24) : 27) - hs(l, 1) * 5, lar = (devant ? 2.1 : 2.6) + hs(l, 2) * .7, on = hs(l, 3) * 6, S = 26, axe = [];
        for (let k = 0; k <= S; k++) { const t = k / S, tc = .4; if (t <= tc) { const u = t / tc, y = melange(y0, -.5, pow(u, 1.3)), phi = melange(p0, p1, 1 - pow(1 - min(1, u / .8), 2)), p = pt(s * phi, sDeY(y)), r = Math.hypot(p[0], p[2]) || 1, o = couche * ss(0, .3, u) + .15 + .3 * sin(u * PI); axe.push(new T.Vector3(p[0] + p[0] / r * o, y + o * (1 - u) * .6, p[2] + p[2] / r * o)); } else { const u = (t - tc) / (1 - tc), d = axe.d || (axe.d = axe[axe.length - 1].clone()), y = d.y - u * long, ond = sin(u * 8 + on) * .55 * ss(0, .4, u); const tx = devant ? s * (7.9 + hs(l, 4) * 2.1) : s * melange(9.2, .8, ss(.12, 1, b)), tz = devant ? 8.2 + hs(l, 5) * 1.2 : melange(-4.5, -9.8, ss(.15, .6, b)); axe.push(new T.Vector3(melange(d.x, tx, ss(0, .75, u)) + ond * .7, y, melange(d.z, tz, ss(.1, .85, u)) + ond * .5)); } }
        const ton = .72 + hs(l, 6) * .55, b0 = P.length / 3, W = 4; for (let k = 0; k <= S; k++) { const t = k / S, tan = axe[min(S, k + 1)].clone().sub(axe[max(0, k - 1)]).normalize(), c0 = axe[k], ext = new T.Vector3(c0.x, 0, c0.z - (c0.y < -6 && !devant ? 0 : -1)).normalize(); if (devant && c0.y < -8) ext.set(s * .35, 0, 1).normalize(); const cote = new T.Vector3().crossVectors(tan, ext).normalize(), w = lar * (.35 + .65 * ss(0, .22, t)) * (1 - ss(.8, 1, t) * .6); for (let i = 0; i <= W; i++) { const v = i / W * 2 - 1, q = c0.clone().addScaledVector(cote, v * w * .5).addScaledVector(ext, -v * v * w * .16); P.push(q.x, q.y, q.z); UV.push(hs(l, 7) + i / W * .3, t); const co2 = ton * (.8 + .5 * ss(.35, 1, t)) * (1 - v * v * .22); CO.push(co2, co2, co2); if (i && k) { const z = b0 + k * (W + 1) + i, o = z - W - 1; IX.push(o - 1, o, z, o - 1, z, z - 1); } } } }
      th.wrapS = T.RepeatWrapping; const g = geo(P, UV, IX); g.setAttribute('color', new T.Float32BufferAttribute(CO, 3)); const me = new T.Mesh(g, mh); me.castShadow = true; me.receiveShadow = true; me.frustumCulled = false; G.add(me);
    }
    return { G, souffle: U.value, detail(oui) { for (const o of couches) o.visible = oui || !o.fin; }, cligne(k) { for (const h of hauts) h.rotation.x = k * .72; }, regarde(a, b) { globes.forEach((g, i) => g.rotation.set(b, a + (i ? -.075 : .075), 0)); } };
  }
  return { creer };
})();
