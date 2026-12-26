// Mixer: buses, rooms, ducking, master chain and voices. Works on any BaseAudioContext, so the whole mix can also be rendered offline.
import { BANK } from './synth/bank.js';
import { resample } from './synth/dsp.js';
import { createStandIns } from './standin.js';
const BUSES = { weapon: 1, enemy: 1, world: 1, foley: 1, amb: 1, music: .8, ui: 1, self: 1 };
const CAPS = { shot: 6, tail: 6, enemy: 14, far: 8, impact: 14, crack: 8, step: 10, shell: 6, foley: 14, body: 6, blast: 9, amb: 10, ui: 8, music: 8 }, TOTAL = 64;
// A non-finite value given to an AudioParam throws, and a throw in here would stop the frame loop: every write goes through these.
const num = (x, d) => (Number.isFinite(x) ? x : d), sane = (p) => !!p && Number.isFinite(p.x + p.y + p.z);
export const aim = (param, x, t, tau) => { if (Number.isFinite(x) && Number.isFinite(t) && tau > 0) param.setTargetAtTime(x, t, tau); };
const ECHO = { time: .137, back: .46, tone: 2300, send: .30, room: .24 };      // concrete tube: a slap that keeps coming back
export function createEngine(ac, buffers, settings) {
  const G = (v = 1, to = null) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const LP = (f, to) => { const b = ac.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; b.Q.value = .5; b.connect(to); return b; };
  const curve = new Float32Array(4097); for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 2, a = Math.abs(x); curve[i] = Math.sign(x) * (a < .7 ? a : .7 + .27 * Math.tanh((a - .7) / .27)); }

  const mute = G(settings.muted ? 0 : 1, ac.destination), volume = G(num(settings.volume, .8), mute), clip = ac.createWaveShaper(); clip.curve = curve; clip.oversample = '2x'; clip.connect(volume);
  const trim = G(.5, clip), comp = ac.createDynamicsCompressor(); comp.threshold.value = -11; comp.knee.value = 8; comp.ratio.value = 7; comp.attack.value = .002; comp.release.value = .13; comp.connect(trim); const master = G(.62, comp);
  const dry = G(1, master), hush = G(1, master), muffle = LP(20000, hush), pauseGate = G(1, muffle);
  const bus = {}, duckers = {};
  for (const k of Object.keys(BUSES)) { const d = duckers[k] = G(1, k === 'ui' || k === 'self' || k === 'music' ? dry : pauseGate); bus[k] = G(BUSES[k], d); }
  const musicTone = LP(20000, duckers.music); bus.music.disconnect(); bus.music.connect(musicTone);

  // rooms: sends crossfade between four convolvers, so changing place never clicks
  const reverbIn = G(1), rooms = {}, wet = G(1, pauseGate);
  for (const k of ['yard', 'alley', 'hall', 'steel']) { const g = G(k === 'yard' ? 1 : 0); reverbIn.connect(g); rooms[k] = { gain: g, node: null }; }
  const loadRooms = () => { for (const k in rooms) { const r = rooms[k], b = buffers.get(`room.${k}`)?.[0]; if (r.node || !b) continue; let ir = b; if (b.sampleRate !== ac.sampleRate) { const q = b.sampleRate / ac.sampleRate, ch = [0, 1].map((c) => resample(b.getChannelData(c), q)); ir = new AudioBuffer({ length: ch[0].length, numberOfChannels: 2, sampleRate: ac.sampleRate }); ch.forEach((c, i) => ir.copyToChannel(c, i)); } r.node = ac.createConvolver(); r.node.normalize = false; r.node.buffer = ir; r.gain.connect(r.node); r.node.connect(wet); } };
  loadRooms(); let room = 'yard';

  // tunnel: weapon, enemy and world buses feed a damped feedback line and lean on the hall
  const tube = G(0), slap = ac.createDelay(.5), damp = LP(ECHO.tone, slap), back = G(ECHO.back, damp); slap.delayTime.value = ECHO.time; tube.connect(damp); slap.connect(back); slap.connect(G(1, pauseGate)); tube.connect(G(ECHO.room / ECHO.send, reverbIn)); for (const k of ['weapon', 'enemy', 'world']) bus[k].connect(tube);
  let tunnel = 0, pace = 1; const standIn = createStandIns();
  const bend = (v, tau) => { if (v.src.detune) aim(v.src.detune, 1200 * Math.log2(pace), ac.currentTime, tau); else if (!v.loop) aim(v.src.playbackRate, v.rate * pace, ac.currentTime, tau); };

  const voices = [], last = new Map();
  const kill = (v, fade = .012) => { if (v.dead) return; v.dead = true; const t = ac.currentTime; v.gain.gain.cancelScheduledValues(t); v.gain.gain.setTargetAtTime(0, t, fade / 3); try { v.src.stop(t + fade * 2); } catch {} const i = voices.indexOf(v); if (i >= 0) voices.splice(i, 1); };
  const drop = (v) => { const i = voices.indexOf(v); if (i >= 0) voices.splice(i, 1); v.dead = true; v.src.onended = null; v.src.disconnect(); v.gain.disconnect(); v.lp?.disconnect(); v.pan?.disconnect(); v.send?.disconnect(); };
  function admit(cat, prio) {
    let n = 0, worst = null, any = null; for (const v of voices) { if (v.loop) continue; if (v.cat === cat) { n++; if (!worst || v.prio < worst.prio || (v.prio === worst.prio && v.t < worst.t)) worst = v; } if (!any || v.prio < any.prio || (v.prio === any.prio && v.t < any.t)) any = v; }
    if (n >= (CAPS[cat] || 8)) { if (worst.prio > prio) return false; kill(worst); } else if (voices.length >= TOTAL && any) { if (any.prio > prio) return false; kill(any); } return true;
  }
  const e = {
    ac, bus, voices, musicTone, loadRooms,
    get ready() { return !!rooms.yard.node; },
    // o: bus, cat, prio, gain, rate, jitter, delay, at(absolute), lp, send, pos{x,y,z}, hrtf, pan, loop, take, fadeIn
    play(name, o = {}) {
      const d = BANK[name]; let list = buffers.get(name); if (d && !list?.length) list = standIn(name); if (!d || !list?.length || o.pos && !sane(o.pos)) return null; const cat = o.cat || 'foley', prio = o.prio ?? 1, g = d.gain * num(o.gain, 1); if (g < 2e-4 || !admit(cat, prio)) return null;
      let k = o.take; if (k === undefined) { const p = last.get(name) ?? -1; k = list.length < 2 ? 0 : (p + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length; last.set(name, k); }
      const src = ac.createBufferSource(); src.buffer = list[Math.min(k, list.length - 1)]; const j = d.loop || o.loop ? 0 : o.jitter ?? .025; const rate = Math.max(.05, num(o.rate, 1)) * (1 + (Math.random() * 2 - 1) * j); src.playbackRate.value = rate; src.loop = !!(o.loop ?? d.loop);
      const t = Math.max(ac.currentTime, num(o.at, ac.currentTime) + num(o.delay, 0)), gn = ac.createGain(), v = { name, cat, prio, src, gain: gn, base: g, t, rate, paced: o.bus !== 'ui', lp: null, pan: null, send: null, loop: src.loop, dead: false }; let tail = src;
      if (o.fadeIn) { gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(g, t + o.fadeIn); } else gn.gain.value = g;
      if (o.lp !== undefined || o.pos) { v.lp = ac.createBiquadFilter(); v.lp.type = 'lowpass'; v.lp.Q.value = .4; v.lp.frequency.value = Math.min(ac.sampleRate * .48, num(o.lp, 20000)); tail.connect(v.lp); tail = v.lp; }
      tail.connect(gn); const out = bus[o.bus || 'world'];
      if (o.pos) { const p = v.pan = ac.createPanner(); p.panningModel = o.hrtf === false ? 'equalpower' : 'HRTF'; p.rolloffFactor = 0; p.distanceModel = 'linear'; setPos(p, o.pos); gn.connect(p); p.connect(out); }
      else if (o.pan) { const p = v.pan = ac.createStereoPanner(); p.pan.value = num(o.pan, 0); gn.connect(p); p.connect(out); } else gn.connect(out);
      if (o.send) { v.send = ac.createGain(); v.send.gain.value = num(o.send, 0); gn.connect(v.send); v.send.connect(reverbIn); }
      src.onended = () => drop(v); src.start(t); voices.push(v); if (pace !== 1 && v.paced) bend(v, .001); return v;
    },
    stop: kill,
    setGain(v, x, tau = .1) { aim(v.gain.gain, v.base * x, ac.currentTime, tau); },
    move(v, pos, tau = .05) { if (!v.pan || !sane(pos)) return; const p = v.pan, t = ac.currentTime; if (p.positionX) { p.positionX.setTargetAtTime(pos.x, t, tau); p.positionY.setTargetAtTime(pos.y, t, tau); p.positionZ.setTargetAtTime(pos.z, t, tau); } else p.setPosition(pos.x, pos.y, pos.z); },
    listener(px, py, pz, fx, fy, fz, ux, uy, uz) { if (!Number.isFinite(px + py + pz + fx + fy + fz + ux + uy + uz)) return; const l = ac.listener; if (l.positionX) { l.positionX.value = px; l.positionY.value = py; l.positionZ.value = pz; l.forwardX.value = fx; l.forwardY.value = fy; l.forwardZ.value = fz; l.upX.value = ux; l.upY.value = uy; l.upZ.value = uz; } else { l.setPosition(px, py, pz); l.setOrientation(fx, fy, fz, ux, uy, uz); } },
    duck(k, to, hold = .1, release = .25, attack = .008) { if (!Number.isFinite(to + hold + release + attack)) return; const p = duckers[k].gain, t = ac.currentTime; p.cancelScheduledValues(t); p.setTargetAtTime(to, t, attack); p.setTargetAtTime(1, t + hold, release); },
    setRoom(k, level = 1) { if (k !== room) { room = k; for (const q in rooms) rooms[q].gain.gain.setTargetAtTime(q === k ? 1 : 0, ac.currentTime, .22); } aim(wet.gain, level, ac.currentTime, .3); },
    // 0 open air .. 1 deep inside a concrete tube
    setTunnel(k) { k = Math.max(0, Math.min(1, num(k, 0))); if (Math.abs(k - tunnel) < .02 && (k > 0) === (tunnel > 0)) return; tunnel = k; aim(tube.gain, k * ECHO.send, ac.currentTime, .15); },
    // Slow motion: everything outside the interface drops in pitch with the clock.
    setPace(k) { k = Math.max(.2, Math.min(1, num(k, 1))); if (k === pace || k < 1 && Math.abs(k - pace) < .012) return; pace = k; for (const v of voices) if (v.paced) bend(v, .03); }, get pace() { return pace; },
    mute(on) { aim(mute.gain, on ? 0 : 1, ac.currentTime, .02); },
    // Hearing: cutoff and level of everything outside the player's head.
    hearing(cut, level, tau = .08) { if (!Number.isFinite(cut + level)) return; const t = ac.currentTime; muffle.frequency.cancelScheduledValues(t); muffle.frequency.setTargetAtTime(cut, t, tau); hush.gain.cancelScheduledValues(t); hush.gain.setTargetAtTime(level, t, tau); },
    pause(on) { pauseGate.gain.setTargetAtTime(on ? 0 : 1, ac.currentTime, .06); musicTone.frequency.setTargetAtTime(on ? 480 : 20000, ac.currentTime, .1); },
    setVolume(x) { aim(volume.gain, Math.max(0, Math.min(1, x)), ac.currentTime, .03); },
    setBus(k, x) { if (bus[k]) aim(bus[k].gain, BUSES[k] * Math.max(0, x), ac.currentTime, .05); },
  };
  return e;
}
function setPos(p, v) { if (p.positionX) { p.positionX.value = v.x; p.positionY.value = v.y; p.positionZ.value = v.z; } else p.setPosition(v.x, v.y, v.z); }
