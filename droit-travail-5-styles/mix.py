"""Score + foley for one film, from its events.json and mix.json.  usage: python mix.py <film folder>
Everything is synthesised with numpy (no samples): drums, bass, mallets, plucks, pads, and the foley the events name."""
import sys, os, json
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.join(os.environ['LIB'], 'core', 'audio'))
import sfx
from sfx import SR, add, bp, lp, hp, noise, env_exp, t_, norm, compress, limit

D = sys.argv[1]
E = json.load(open(os.path.join(D, 'events.json'))); C = json.load(open(os.path.join(D, 'mix.json')))
DUR = E['dur']; EV = E['ev']; BPM = C['bpm']; B = 60 / BPM
WP = json.load(open(os.path.join(D, 'warp.json'))) if os.path.exists(os.path.join(D, 'warp.json')) else {}
def o2n(o, K=WP.get('warp')):
    if not K: return o
    for i in range(len(K) - 1):
        (a0, n0), (a1, n1) = K[i], K[i + 1]
        if o > a1 and i < len(K) - 2: continue
        A, N, d = a1 - a0, n1 - n0, o - a0
        if N <= A * 1.0001: return n0 + d * (N / A if A else 0)
        p = .6 * A; return n0 + d if d < p else n0 + p + (d - p) * (N - p) / (.4 * A)
    return o
for sec in C['sections']: sec['t0'], sec['t1'] = o2n(sec['t0']), o2n(sec['t1'])
rng = np.random.default_rng(C.get('seed', 7))
mus = np.zeros((int((DUR + 2) * SR), 2)); fol = np.zeros_like(mus)
f = lambda m: 440 * 2 ** ((m - 69) / 12)

# ---------- instruments
def kick(v=1):
    t = t_(.35); fr = 45 + 90 * np.exp(-t / .03); ph = 2 * np.pi * np.cumsum(fr) / SR
    return v * np.sin(ph) * np.exp(-t / .12)
def hat(v=1, d=.05): return v * .35 * hp(noise(d), 7000) * env_exp(d, d / 4)
def snare(v=1):
    t = t_(.2); return v * (.5 * bp(noise(.2), 1500, 6000) * np.exp(-t / .05) + .4 * np.sin(2 * np.pi * 190 * t) * np.exp(-t / .04))
def rim(v=1): t = t_(.06); return v * .5 * bp(noise(.06), 1800, 3500) * np.exp(-t / .01) + v * .3 * np.sin(2 * np.pi * 1700 * t) * np.exp(-t / .015)
def shaker(v=1): return v * .25 * bp(noise(.09), 4000, 9000) * np.hanning(int(.09 * SR))
def bass(m, d, v=1):
    t = t_(d); x = np.sin(2 * np.pi * f(m) * t) + .35 * np.sin(4 * np.pi * f(m) * t) + .15 * np.sin(6 * np.pi * f(m) * t)
    e = np.minimum(1, t / .005) * np.exp(-t / (d * .9)); return v * .55 * x * e
def marimba(m, v=1, d=.6):
    t = t_(d); return v * .4 * (np.sin(2 * np.pi * f(m) * t) * np.exp(-t / .25) + .25 * np.sin(2 * np.pi * f(m) * 3.93 * t) * np.exp(-t / .04)) * np.minimum(1, t / .002)
def glock(m, v=1, d=1.2):
    t = t_(d); return v * .22 * (np.sin(2 * np.pi * f(m) * t) + .3 * np.sin(2 * np.pi * f(m) * 2.76 * t) * np.exp(-t / .2)) * np.exp(-t / .5)
def kalimba(m, v=1, d=.9):
    t = t_(d); return v * .35 * (np.sin(2 * np.pi * f(m) * t) + .2 * np.sin(2 * np.pi * f(m) * 5.4 * t) * np.exp(-t / .03)) * np.exp(-t / .35) * np.minimum(1, t / .002)
def pluck(m, v=1, d=.5):
    t = t_(d); x = sum(np.sin(2 * np.pi * f(m) * k * t) * np.exp(-t * k * 6) / k for k in range(1, 6)); return v * .3 * x
def rhodes(m, v=1, d=1.4):
    t = t_(d); mod = 1.2 * np.exp(-t / .3) * np.sin(2 * np.pi * f(m) * 14 * t)
    return v * .25 * np.sin(2 * np.pi * f(m) * t + mod) * np.exp(-t / .9) * np.minimum(1, t / .004)
def pad(ms, d, v=1):
    t = t_(d); x = np.zeros_like(t)
    for m in ms:
        for det in (-.07, .07): x += np.sin(2 * np.pi * f(m + det) * t) + .3 * np.sin(4 * np.pi * f(m + det) * t)
    e = np.minimum(1, t / .4) * np.minimum(1, (d - t) / .5); return v * .06 * lp(x, 2200) * np.clip(e, 0, 1)
INST = dict(marimba=marimba, glock=glock, kalimba=kalimba, pluck=pluck, rhodes=rhodes)

# ---------- score: sections [{t0, t1, layers:[...]}], chords per bar
CH = C['chords']                        # list of [root, [chord tones as midi]] cycled per bar
stops = [e['t'] for e in EV if e['type'] == 'stop']
def silent(t): return any(s <= t < s + C.get('stop_len', .5) for s in stops)
step = B / 2
for sec in C['sections']:
    t0, t1, L = sec['t0'], sec['t1'], set(sec['layers'])
    n = int(round((t1 - t0) / step))
    for i in range(n):
        t = t0 + i * step
        if t >= DUR - .05 or silent(t): continue
        bar = int((t - C['sections'][0]['t0']) / (4 * B)); root, tones = CH[bar % len(CH)]; beat8 = i % 8
        if 'kick' in L and beat8 % 2 == 0 and (beat8 in (0, 4) or C.get('four', True)): add(mus, kick(.9), t, .9)
        if 'hat' in L: add(mus, hat(.6 if i % 2 else .3), t, .7, .3)
        if 'snare' in L and beat8 in (2, 6): add(mus, snare(.8), t, .6, -.1)
        if 'rim' in L and beat8 in (3, 7): add(mus, rim(.8), t, .6, .2)
        if 'shaker' in L: add(mus, shaker(.7 if i % 2 else .4), t, .6, -.3)
        if 'bass' in L and beat8 in (0, 3, 4, 6): add(mus, bass(root - 12 + (7 if beat8 == 6 else 0), step * 1.6), t, .8)
        if 'arp' in L:
            inst = INST[sec.get('inst', C.get('inst', 'marimba'))]; pat = C.get('arp', [0, 1, 2, 1, 2, 3, 2, 1])
            m = tones[pat[beat8] % len(tones)] + 12 * (pat[beat8] // len(tones))
            add(mus, inst(m, .8), t, .7, ((i % 4) - 1.5) * .25)
        if 'lead' in L and beat8 == 0:
            inst = INST[C.get('lead_inst', 'glock')]; add(mus, inst(tones[-1] + 12, .7), t, .6, .1)
        if 'pad' in L and beat8 == 0: add(mus, pad(tones, 4 * B + .3), t, .9)
for s in stops:   # hard stop: cut the music tail too
    a, b = int(s * SR), int((s + C.get('stop_len', .5)) * SR); mus[a:b] *= 0

# ---------- foley from events
def M(*xs):
    n = max(len(x) for x in xs); o = np.zeros(n)
    for x in xs: o[:len(x)] += x
    return o
def tss(): return .3 * bp(noise(.25), 3000, 9000) * np.hanning(int(.25 * SR))
def knife(): return M(.5 * hp(noise(.12), 5000) * env_exp(.12, .02), .3 * sfx.click(1.6))
def slide(d=1.2): return .15 * bp(noise(d), 300, 1500) * np.hanning(int(d * SR))
def stamp(): return M(sfx.thump(1, 90) * .8, .2 * bp(noise(.08), 800, 3000) * env_exp(.08, .02))
def write(d=.5):
    x = bp(noise(d), 2000, 7500) * .25 + bp(noise(d), 500, 1500) * .15
    e = np.abs(np.sin(np.linspace(0, np.pi * max(1, d * 9), len(x)))) ** .5; return x * e * np.hanning(len(x)) ** .2
def notif(p=1.0):
    t = t_(.4); fr0 = 1760 * p; return .2 * (np.sin(2 * np.pi * fr0 * t) + .5 * np.sin(2 * np.pi * fr0 * 1.5 * t)) * np.exp(-t / .12)
def drum(): return M(.7 * sfx.thump(1, 55), .25 * bp(noise(.3), 200, 900) * env_exp(.3, .08), .2 * sfx.clack(.7))
def feed(): return .25 * bp(noise(.35), 1500, 5000) * np.hanning(int(.35 * SR))
FOL = dict(tick=lambda e: sfx.click(1.3, .8), clack=lambda e: sfx.clack(1.0, e.get('v', 1)), thunk=lambda e: sfx.thump(1, 80) * .8,
           tss=lambda e: tss(), whoosh=lambda e: sfx.whoosh(.35, e.get('v', 1)), thump=lambda e: sfx.thump(1, 70),
           knife=lambda e: knife(), slide=lambda e: slide(e.get('d', 3.0)), stamp=lambda e: stamp(), ding=lambda e: sfx.ding(.8),
           pop=lambda e: sfx.pop(e.get('v', 1)), write=lambda e: write(e.get('d', .5)), notif=lambda e: notif(e.get('p', 1.0)),
           drum=lambda e: drum(), feed=lambda e: feed(), click=lambda e: sfx.click(e.get('p', 1.0), e.get('v', 1)),
           magnet=lambda e: M(sfx.clack(.6), .5 * sfx.thump(.6, 120)), chime=lambda e: glock(e.get('m', 84), 1, 2.0),
           mallet=lambda e: marimba(e.get('m', 72), 1))
for e in EV:
    fn = FOL.get(e['type'])
    if fn: add(fol, fn(e), e['t'], e.get('g', C.get('fg', {}).get(e['type'], .8)), e.get('pan', 0))
if C.get('room'): fol += .004 * np.stack([lp(noise(len(fol) / SR), 400)] * 2, 1)

# voice-over: compressed, music ducked ~10 dB and foley ~5 dB under it
vo = np.zeros(len(mus)); duck = np.zeros(len(mus))
VOD = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'vo')
for k, t0 in WP.get('vo', []):
    x, sr = sf.read(os.path.join(VOD, k + '.wav')); assert sr == SR
    a = int(t0 * SR); n = min(len(x), len(vo) - a); vo[a:a + n] += x[:n]; duck[a:a + n] = 1
if WP.get('vo'):
    from scipy.ndimage import uniform_filter1d, maximum_filter1d
    duck = uniform_filter1d(maximum_filter1d(duck, int(.35 * SR)), int(.25 * SR))
    vo = compress(hp(vo, 90), thr=.18, ratio=3.0) * 1.9
    mus *= (1 - .68 * duck)[:, None]; fol *= (1 - .45 * duck)[:, None]
out = mus * C.get('music_gain', .8) + fol + np.stack([vo, vo], 1) * C.get('vo_gain', 1.0)
for ch in range(2): out[:, ch] = limit(out[:, ch], .95)
out = out[:int(DUR * SR)]
os.makedirs(os.path.join(D, 'out'), exist_ok=True)
sf.write(os.path.join(D, 'out', 'mix.wav'), norm(out, .9).astype(np.float32), SR, subtype='PCM_24')
print('mix.wav', round(DUR, 2), 's')
