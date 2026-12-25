// Tout le son est synthétisé : pas, trésors, grondements, jungle et musique.
const Son = {
  on: true, c: null,
  demarre() {
    if (this.c) { this.c.resume(); return; }
    try {
      const c = this.c = new (window.AudioContext || window.webkitAudioContext)();
      this.g = c.createGain(); this.g.gain.value = this.on ? .5 : 0; this.g.connect(c.destination);
      const b = this.b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // vent dans les feuilles, puis grondement de la boule
      this.vent = this.boucle(700, .03); this.gronde = this.boucle(110, 0);
      this.n = 0; setInterval(() => this.musique(), 240);
    } catch (e) { this.c = null; }
  },
  boucle(f, v) {
    const s = this.c.createBufferSource(), l = this.c.createBiquadFilter(), g = this.c.createGain();
    s.buffer = this.b; s.loop = true; l.type = 'lowpass'; l.frequency.value = f; g.gain.value = v; s.connect(l).connect(g).connect(this.g); s.start(); return g;
  },
  coupe(on) { this.on = on; if (this.c) this.g.gain.value = on ? .5 : 0; },
  note(f, d = .2, v = .2, type = 'sine', f2 = f, w = 0) {
    if (!this.c || !this.on) return; const c = this.c, t = c.currentTime + w, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + d);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(this.g); o.start(t); o.stop(t + d + .02);
  },
  bruit(f, d = .1, v = .2, type = 'lowpass') {
    if (!this.c || !this.on) return; const c = this.c, t = c.currentTime, s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.b; l.type = type; l.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(l).connect(g).connect(this.g); s.start(t, Math.random()); s.stop(t + d);
  },
  pas() { this.bruit(500 + Math.random() * 300, .07, .16); }, saut() { this.bruit(1200, .12, .08); this.note(210, .14, .06, 'triangle', 330); },
  sol() { this.bruit(260, .14, .3); }, piece() { this.note(1175, .1, .12, 'triangle'); this.note(1568, .28, .12, 'triangle', 1568, .07); },
  masque() { [523, 659, 784, 1047, 1319].forEach((f, i) => this.note(f, .5, .14, 'triangle', f, i * .09)); },
  mal() { this.note(220, .3, .25, 'sawtooth', 80); this.bruit(600, .2, .25); }, pierre() { this.bruit(170, .9, .6); this.note(60, .7, .3, 'triangle', 38); },
  clic() { this.bruit(900, .06, .3); this.note(160, .12, .2, 'square', 90); }, plouf() { this.bruit(900, .6, .4, 'bandpass'); }, dard() { this.bruit(3200, .09, .06, 'highpass'); },
  tension: 0, dedans: 0, joue: false,
  musique() {
    if (!this.c || !this.on || !this.joue) return; const n = this.n++, g = [220, 261.6, 293.7, 329.6, 392, 440, 523.3], fast = this.tension;
    this.vent.gain.value = this.dedans ? .012 : .035;
    if (fast) { this.bruit(n % 4 ? 160 : 90, .14, n % 4 ? .22 : .5); if (n % 2 === 0) this.note(g[(n / 2) % 3] / 2, .2, .12, 'sawtooth', g[(n / 2) % 3] / 2); return; }
    if (n % 8 === 0) this.bruit(110, .25, .3); if (n % 8 === 5 || n % 16 === 14) this.bruit(300, .09, .12);
    if (n % 16 === 0) this.note(this.dedans ? 73 : 110, 3.4, .06, 'triangle');
    // flûte pentatonique, avec des silences
    const m = [4, , 5, , , 3, , 2, , , , , 1, , 2, , 3, , , 4, , 6, , 5, , , , , , , , ][n % 64 < 32 ? n % 32 : 31];
    if (m != null) { this.note(g[m] * (this.dedans ? 1 : 2), .75, .05); this.note(g[m] * (this.dedans ? 1 : 2) * 1.006, .7, .025); }
    if (!this.dedans && Math.random() < .035) { const f = 1800 + Math.random() * 1500; for (let i = 0; i < 4; i++) this.note(f, .07, .025, 'sine', f * 1.3, i * .11); }
  }
};
