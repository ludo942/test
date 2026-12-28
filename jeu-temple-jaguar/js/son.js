// Bruitages, ambiances, voix et musiques enregistrés (son/*.mp3). Sans fichiers, des sons de synthèse prennent le relais.
const VOIX = {
  'aras': 'Tu entends ? Les aras se sont tus.',
  'quelquun': 'Quelqu’un est passé ici avant nous. Il y a très longtemps.',
  'cenote': 'Un cénote ! Les Mayas y voyaient la porte de l’autre monde.',
  'pyramide': 'Regarde cette pyramide… On y est.',
  'foyer': 'Les torches sont mortes. Il ne reste qu’un foyer.',
  'flamme': 'Une seule flamme pour deux. On va se relayer.',
  'ordre': 'Soleil, serpent, jaguar, lune. Il y a un ordre.',
  'voila': 'La voilà. Pourquoi l’ont-ils cachée si loin ?',
  'chaude': 'L’idole est chaude… Regarde, elle pointe vers le nord.',
  'canopee': 'Une cité, sous la canopée. C’est de là qu’elle vient.',
  'lanternes': 'Des lanternes allumées. Qui les entretient ?',
  'miroirs': 'Des miroirs d’obsidienne. Ils guidaient la lune.',
  'ramene': 'On ne la vole pas. On la ramène chez elle.',
  'boule': 'Derrière toi ! La boule !',
  'accroche': 'Accroche-toi, on y va !',
  'piliers': 'Il est en pierre… Fais-le foncer dans les piliers !',
  'deux': 'Oui ! Encore deux piliers comme celui-là !',
  'dernier': 'Il vacille ! Un dernier !',
  'repose': 'Repose-toi, gardien. On ne te veut aucun mal.',
  'lumiere': 'La lumière a trouvé son chemin. La porte s’ouvre !',
  'eteint': 'Elle s’éteint ! Attends-moi plus loin, je te la lance.'
};
const SEULE = { aras: 0, quelquun: 1, cenote: 1, pyramide: 0, foyer: 0, flamme: 1, ordre: 1, voila: 0, chaude: 1, canopee: 0, lanternes: 1, miroirs: 0, ramene: 1 }, BOUCLES = { theme: 61.141, jungle: 74.578, temple: 70.271, action: 56.362, nuit: 68.778 };
const BRUITS = { pas_p: 4, pas_t: 4, pas_e: 4, sol: 2, saut: 2, piece: 2, clic: [2], dalle: 1, dard: 1, feu: [2], plouf: 1, rugit: 2, impact: 2, tonnerre: 1 }, AMB = { pluie: 11.5, jungle: 13.5, temple: 13.5, boule: 3.3 };
const Son = {
  on: true, c: null,
  demarre() {
    if (this.c) { this.c.resume(); return; }
    try {
      const c = this.c = new (window.AudioContext || window.webkitAudioContext)();
      this.g = c.createGain(); this.g.gain.value = this.on ? .55 : 0; this.g.connect(c.destination);
      // réverbération de temple, commune à tout le jeu
      const ir = c.createBuffer(2, c.sampleRate * 2.6, c.sampleRate); for (let k = 0; k < 2; k++) { const a = ir.getChannelData(k); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / a.length, 3.2); }
      const cv = c.createConvolver(), gv = this.rev = c.createGain(); cv.buffer = ir; gv.gain.value = .22; this.g2 = this.g; this.g = c.createGain(); this.g.connect(this.g2); this.g.connect(cv); cv.connect(gv); gv.connect(this.g2);
      const b = this.b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // vent dans les feuilles, puis grondement de la boule
      this.vent = this.boucle(700, .03); this.gronde = this.boucle(110, 0); this.fil = this.boucle(2400, 0); this.averse = this.boucle(3400, 0);
      // voix et musiques passent par leurs propres pistes ; la musique s'efface sous les voix
      this.gm = c.createGain(); this.gm.gain.value = .62; this.gm.connect(this.g2); this.gvx = c.createGain(); this.gvx.gain.value = 1.5; this.gvx.connect(this.g2); const ec = c.createGain(); ec.gain.value = .16; this.gvx.connect(ec); ec.connect(cv); this.an = c.createAnalyser(); this.an.fftSize = 512; this.gvx.connect(this.an); this.ad = new Uint8Array(512);
      this.v = {}; this.m = {}; for (const k in VOIX) for (const i of [0, 1]) if (SEULE[k] === undefined || SEULE[k] === i) this.lit(`son/v${i}_${k}.mp3`).then(b => { this.v[i + VOIX[k]] = b; });
      this.e = {}; for (const k in BRUITS) { this.e[k] = []; for (const i of Array.isArray(BRUITS[k]) ? BRUITS[k] : Array.from({ length: BRUITS[k] }, (_, i) => i + 1)) this.lit(`son/b_${k}${i}.mp3`).then(b => { if (b) this.e[k].push(b); }); }
      this.amb = {}; for (const k in AMB) this.lit(`son/a_${k}.mp3`).then(b => { if (!b) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopStart = .1; s.loopEnd = .1 + AMB[k]; g.gain.value = 0; s.connect(g).connect(k === 'boule' ? this.g : this.g2); s.start(0, .1); this.amb[k] = g; });
      this.n = 0; setInterval(() => this.musique(), 240); this.musique();
    } catch (e) { this.c = null; }
  },
  lit(u) { return fetch(u).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(a => this.c.decodeAudioData(a)).catch(() => null); },
  suspend(oui) { if (this.c) oui ? this.c.suspend() : this.c.resume(); },
  tais() { if (this.dite) { try { this.dite.stop(); } catch (e) { /* déjà finie */ } this.dite = null; } if (this.gm) this.gm.gain.setTargetAtTime(.62, this.c.currentTime, .3); },
  voix(i, t) {
    const b = this.v && this.v[i + t]; if (!b || !this.on || this.c.state !== 'running') return 0; this.tais(); const s = this.dite = this.c.createBufferSource(); s.buffer = b; s.connect(this.gvx); s.start(); this.gm.gain.setTargetAtTime(.26, this.c.currentTime, .08); s.onended = () => { if (this.dite === s) { this.dite = null; this.gm.gain.setTargetAtTime(.62, this.c.currentTime, .4); } }; return b.duration;
  },
  niveau() { if (!this.dite) return 0; this.an.getByteTimeDomainData(this.ad); let e = 0; for (const x of this.ad) e += (x - 128) ** 2; return Math.min(1, Math.sqrt(e / 512) / 17); },
  zone: 'theme', piste: null,
  // fondu vers le morceau de la zone ; renvoie faux si aucun morceau ne joue
  morceau() {
    const z = this.zone, m = this.m, c = this.c, t = c.currentTime;
    if (m[z] === undefined) { m[z] = 0; this.lit(`son/m_${z}.mp3`).then(b => { m[z] = b; }); }
    if (m[z] && (!this.piste || this.piste.z !== z)) {
      const d = z === 'action' ? .25 : .9, s = c.createBufferSource(), g = c.createGain(); s.buffer = m[z]; s.loop = true; s.loopStart = .1; s.loopEnd = .1 + BOUCLES[z]; g.gain.value = .0001; g.gain.setTargetAtTime(1, t, d); s.connect(g).connect(this.gm); s.start(0, .1);
      if (this.piste) { const a = this.piste; a.g.gain.setTargetAtTime(0, t, d); a.s.stop(t + d * 6); for (const k in m) if (m[k] && k !== z && k !== a.z && k !== 'action') delete m[k]; } this.piste = { z, s, g };
    }
    return !!this.piste;
  },
  // bruitage enregistré, jamais deux fois à la même hauteur ; renvoie faux s'il n'est pas chargé
  ech(k, v = 1, var_ = .08, h = 1) { const L = this.e && this.e[k]; if (!L || !L.length) return false; if (!this.on || this.c.state !== 'running') return true; let i = Math.floor(Math.random() * L.length); if (L.length > 1 && L.der === i) i = (i + 1) % L.length; L.der = i; const s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = L[i]; s.playbackRate.value = h * (1 + (Math.random() * 2 - 1) * var_); g.gain.value = v * (.88 + Math.random() * .24); s.connect(g).connect(this.g); s.start(); return true; },
  ambiance(k, v) { const g = this.amb && this.amb[k]; if (!g) return false; g.gain.setTargetAtTime(v, this.c.currentTime, k === 'boule' ? .08 : .5); return true; },
  meca() { if (!this.ech('clic', .5)) this.clic(); },
  feu() { if (this.ech('feu', .8)) return; this.bruit(700, .7, .4); this.bruit(2600, .35, .14, 'bandpass'); this.note(180, .4, .07, 'triangle', 320); },
  boucle(f, v) {
    const s = this.c.createBufferSource(), l = this.c.createBiquadFilter(), g = this.c.createGain();
    s.buffer = this.b; s.loop = true; l.type = 'lowpass'; l.frequency.value = f; g.gain.value = v; s.connect(l).connect(g).connect(this.g); s.start(); return g;
  },
  coupe(on) { this.on = on; if (this.c) this.g2.gain.value = on ? .55 : 0; },
  note(f, d = .2, v = .2, type = 'sine', f2 = f, w = 0) {
    if (!this.c || !this.on) return; const c = this.c, t = c.currentTime + w, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + d);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(this.g); o.start(t); o.stop(t + d + .02);
  },
  bruit(f, d = .1, v = .2, type = 'lowpass') {
    if (!this.c || !this.on) return; const c = this.c, t = c.currentTime, s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.b; l.type = type; l.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(l).connect(g).connect(this.g); s.start(t, Math.random()); s.stop(t + d);
  },
  surface: 'p',
  pas(v = 1) { if (this.ech('pas_' + this.surface, ({ p: .42, t: .34, e: .22 }[this.surface]) * v, .1)) return; this.bruit(500 + Math.random() * 300, .07, .16); }, saut() { if (this.ech('saut', .3)) return; this.bruit(1200, .12, .08); this.note(210, .14, .06, 'triangle', 330); },
  sol() { if (this.surface === 'e') this.ech('pas_e', .5); if (this.ech('sol', .6)) return; this.bruit(260, .14, .3); }, piece() { if (this.ech('piece', .34, .05)) return; this.note(1175, .1, .12, 'triangle'); this.note(1568, .28, .12, 'triangle', 1568, .07); },
  masque() { [523, 659, 784, 1047, 1319].forEach((f, i) => this.note(f, .5, .14, 'triangle', f, i * .09)); },
  mal() { this.note(220, .3, .25, 'sawtooth', 80); this.bruit(600, .2, .25); }, pierre() { if (this.ech('dalle', .85)) return; this.bruit(170, .9, .6); this.note(60, .7, .3, 'triangle', 38); },
  clic() { this.bruit(900, .06, .3); this.note(160, .12, .2, 'square', 90); }, plouf() { if (this.ech('plouf', .9)) return; this.bruit(900, .6, .4, 'bandpass'); }, dard() { if (this.ech('dard', .4)) return; this.bruit(3200, .09, .06, 'highpass'); },
  tyro(v) { if (this.fil) this.fil.gain.value = v * .22; },
  rugit(k = 1) { if (this.ech('rugit', .55 + k * .5, .06, 1.12 - k * .2)) return; this.note(150, 1.1 * k + .2, .3, 'sawtooth', 52); this.note(97, 1.3 * k + .2, .34, 'sawtooth', 38); this.bruit(420, 1.2 * k + .2, .6); this.bruit(1500, .7 * k, .14, 'bandpass'); },
  tonnerre() { if (this.ech('tonnerre', .9)) return; this.bruit(190, 2.6, .55); this.bruit(70, 3.4, .8); this.note(48, 2.4, .3, 'sine', 26); },
  impact() { if (this.ech('impact', .8)) return; this.note(70, 1.6, .5, 'sine', 30); this.bruit(130, 1.4, .7); },
  accord(f, d, v) { for (const k of f) { this.note(k, d, v, 'triangle', k); this.note(k * 1.004, d, v * .6, 'sawtooth', k * 1.004); } },
  tension: 0, dedans: 0, joue: false,
  musique() {
    if (!this.c || this.c.state !== 'running') return; const enr = this.morceau(); if (!this.on || !this.joue) return; const n = this.n++, g = [220, 261.6, 293.7, 329.6, 392, 440, 523.3], fast = this.tension;
    const pl = this.pluie || 0; this.ambiance('temple', this.dedans ? .55 : 0); const na = this.ambiance('jungle', this.dedans ? 0 : .6 * (1 - pl * .8)); this.vent.gain.value = this.dedans ? .012 : na ? .012 : .035;
    this.rev.gain.value = this.dedans ? .5 : .2;
    if (enr) { if (!na && !this.dedans && !fast && Math.random() < .03) { const f = 1800 + Math.random() * 1500; for (let i = 0; i < 4; i++) this.note(f, .07, .02, 'sine', f * 1.3, i * .11); } return; }
    if (fast) { const b = [55, 55, 65.4, 49][(n >> 4) % 4]; this.bruit(n % 4 ? 170 : 85, .15, n % 4 ? .2 : .6); if (n % 8 === 6 || n % 16 === 11) this.bruit(300, .1, .35); if (n % 2 === 0) this.note(b * (n % 8 === 6 ? 1.5 : 1), .22, .16, 'sawtooth', b); if (n % 16 === 0) { this.accord([b * 2, b * 3, b * 4.76], 3.6, .022); this.bruit(4200, .5, .05, 'highpass'); } if (fast > 1 && n % 32 >= 16 && n % 4 === 0) this.note(b * 8 * [1, 1.189, 1.122, 1.498][(n >> 2) % 4], .8, .05, 'sawtooth'); return; }
    if (n % 32 === 0) this.accord([[110, 164.8, 261.6], [87.3, 130.8, 220], [98, 146.8, 246.9], [110, 164.8, 220]][(n >> 5) % 4], 7.4, this.dedans ? .012 : .017);
    if (n % 8 === 0) this.bruit(110, .25, .3); if (n % 8 === 5 || n % 16 === 14) this.bruit(300, .09, .12);
    if (n % 16 === 0) this.note(this.dedans ? 73 : 110, 3.4, .06, 'triangle');
    // flûte pentatonique, avec des silences
    const m = [4, , 5, , , 3, , 2, , , , , 1, , 2, , 3, , , 4, , 6, , 5, , , , , , , , ][n % 64 < 32 ? n % 32 : 31];
    if (m != null) { this.note(g[m] * (this.dedans ? 1 : 2), .75, .05); this.note(g[m] * (this.dedans ? 1 : 2) * 1.006, .7, .025); }
    if (!this.dedans && Math.random() < .035) { const f = 1800 + Math.random() * 1500; for (let i = 0; i < 4; i++) this.note(f, .07, .025, 'sine', f * 1.3, i * .11); }
  }
};
