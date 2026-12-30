"""Bande-son entièrement synthétisée (ambiance, gouttes, grincement, musique) + voix off.  usage : python son.py <sortie.wav>"""
import sys, os, subprocess, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.ndimage import uniform_filter1d, maximum_filter1d
import soundfile as sf
H = os.path.dirname(os.path.abspath(__file__)); SR = 48000; DUR = 23.25; n = int(SR * DUR); rng = np.random.default_rng(5)
def flt(x, lo=None, hi=None, o=2):
    if lo: x = sosfilt(butter(o, lo, 'hp', fs=SR, output='sos'), x)
    if hi: x = sosfilt(butter(o, hi, 'lp', fs=SR, output='sos'), x)
    return x
T = lambda d: np.arange(int(d * SR)) / SR
S = lambda t: t + 6.25 if t >= 13.04 else t + 2 if t >= 3.5 else t                    # 2 s sans voix ni musique après la question
def add(b, x, t, g=1, pan=0):
    t = S(t); a = int(t * SR); m = min(len(x), n - a)
    if m > 0: b[a:a + m, 0] += x[:m] * g * np.cos((pan + 1) * np.pi / 4) * 1.41; b[a:a + m, 1] += x[:m] * g * np.sin((pan + 1) * np.pi / 4) * 1.41
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
fx, mu, dry = np.zeros((n, 2)), np.zeros((n, 2)), np.zeros((n, 2)); t = T(DUR)
for c in (0, 1): dry[:, c] += flt(rng.normal(size=n), 60, 260) * .035 + flt(rng.normal(size=n), 1500, 5000) * .0016
dry += (np.sin(2 * np.pi * 100 * t) * .004 + np.sin(2 * np.pi * 200 * t) * .002)[:, None]     # tubes fluorescents
def goutte(f0): d = T(.16); f = f0 * (1 + 1.1 * d / .16); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-d / .028) * np.minimum(1, d / .002)
_S = S; S = lambda t: t                                  # gouttes : calées sur l'image, sans décalage
for k, f in enumerate((10, 44, 92, 126, 160)): g = (.10, .16, .30, .34, .38)[k]; add(fx, goutte(620 + 90 * (k % 2)), f / 24, g, .05); add(fx, goutte(1250), f / 24 + .045, g * .4, .1)
S = _S
def grince(d, f):
    q = T(d); ph = np.cumsum(f * (1 + .35 * np.sin(2 * np.pi * q / d * .8) + .1 * np.interp(q, np.linspace(0, d, 30), rng.normal(size=30)))) / SR
    x = np.where(ph % 1 < .06, 1., 0.) * rng.uniform(.6, 1, len(q)); return (flt(x, 350, 900) + .5 * flt(x, 1500, 2600)) * np.sin(np.pi * q / d) ** .6
add(fx, grince(.75, 48), 5.95, .9, -.5); add(fx, grince(.6, 62), 7.0, .7, -.4)
def choc(f=70, d=.5): q = T(d); return np.sin(2 * np.pi * np.cumsum(f + 60 * np.exp(-q / .02)) / SR) * np.exp(-q / .13)
def cloche(m, d=1.8): q = T(d); return (np.sin(2 * np.pi * hz(m) * q) + .3 * np.sin(2 * np.pi * hz(m) * 2.76 * q) * np.exp(-q / .15)) * np.exp(-q / .45) * np.minimum(1, q / .002)
for k, (s, m) in enumerate(((3.62, 76), (6.10, 79), (8.45, 81))): add(mu, choc(), s, .42); add(mu, cloche(m), s, .11, (0, -.4, .3)[k])
def souffle(d): q = np.linspace(0, 1, int(d * SR)); x = rng.normal(size=len(q)); return flt(x, 300, 2500) * np.sin(np.pi * q ** 1.6) ** 2
for s, d in ((5.3, .8), (7.6, .95), (9.75, 1.0)): add(fx, souffle(d), s, .035)
def nappe(ms, d, hi=1400):
    q = T(d); x = sum(np.sin(2 * np.pi * hz(m + e) * q + rng.uniform(0, 6)) + .35 * np.sin(4 * np.pi * hz(m + e) * q) for m in ms for e in (-.06, .05)); return flt(x, 50, hi) * np.minimum(1, q / .9) * np.minimum(1, (d - q) / .9) / len(ms)
for s, d, ms in ((0, 3.9, (45, 52, 60)), (3.5, 3.0, (41, 53, 60)), (5.7, 3.1, (43, 55, 59)), (8.0, 3.1, (40, 52, 56))): add(mu, nappe(ms, d), s, .085); add(mu, nappe([m + 12 for m in ms], d), s, .03, .4)
def basse(m): q = T(.42); return (np.sin(2 * np.pi * hz(m) * q) + .4 * np.sin(4 * np.pi * hz(m) * q)) * np.exp(-q / .13) * np.minimum(1, q / .004)
B = .5
for k in range(int(10 / B)): s = k * B; m = 33 if s < 3.5 else 29 if s < 6 else 31 if s < 8.4 else 28; add(mu, basse(m + 12), s, .16 if k % 2 == 0 else .09); add(mu, flt(rng.normal(size=int(.05 * SR)), 6000) * np.exp(-T(.05) / .012), s + B / 2, .025, .3)
for s, d, ms in ((10.4, 3.3, (41, 53, 57, 60, 64)), (12.75, 5.2, (43, 55, 59, 62, 67)), (13.05, 3.95, (48, 55, 60, 64, 67))): add(mu, nappe(ms, d, 2400), s, .13)      # résolution
add(mu, choc(62, .8), 13.05, .5)
for k, m in enumerate((72, 76, 79, 84)): add(mu, cloche(m, 2.6), 13.05 + k * .125, .10, (k - 1.5) * .25)
ir = rng.normal(size=(int(1.9 * SR), 2)) * np.exp(-T(1.9) / .42)[:, None]; ir = np.stack([flt(ir[:, c], 200, 4200) for c in (0, 1)], 1); ir /= np.sqrt((ir ** 2).sum(0))
wet = lambda x, g: x + g * np.stack([fftconvolve(x[:, c], ir[:, c])[:n] for c in (0, 1)], 1)
fx = wet(fx, .55); mu = wet(mu, .22)
vo = np.zeros((n, 2)); act = np.zeros(n)
def voix(k):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{H}/vo/{k}.mp3', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout; return np.frombuffer(r, np.float32).astype(float)
def seg(x, a, b): y = x[int(a * SR):int(b * SR)].copy(); r = int(.02 * SR); y[:r] *= np.linspace(0, 1, r); y[-r:] *= np.linspace(1, 0, r); return y
L1, L2, L3, L4 = map(voix, ('L1', 'L2', 'L3', 'L4'))
for x, s in ((L1, .4), (seg(L2, 0, 1.08), 3.72), (seg(L2, 1.25, 2.66), 6.15), (seg(L2, 2.82, len(L2) / SR), 8.45), (seg(L3, 0, 2.28), 10.85), (seg(L3, 2.40, 3.30), 13.10), (seg(L3, 3.36, len(L3) / SR), 14.15)):
    x = flt(x, 85); x = x / np.sqrt(np.mean(x[np.abs(x) > .02] ** 2)) * .15; add(vo, x, s, .72); a = int(S(s) * SR); act[a:a + len(x)] = 1
S = lambda t: t                                          # nom de la formation : calé directement sur le montage
x = flt(L4, 85); x = x / np.sqrt(np.mean(x[np.abs(x) > .02] ** 2)) * .15; add(vo, x, 15.25, .72); a = int(15.25 * SR); act[a:a + len(x)] = 1
duck = uniform_filter1d(maximum_filter1d(act, int(.3 * SR)), int(.25 * SR))[:, None]
out = dry + fx * (1 - .25 * duck) + mu * 1.05 * (1 - .5 * duck) + vo; f = np.minimum(1, (DUR - t) / .5) * np.minimum(1, t / .05); out *= f[:, None]
sf.write(sys.argv[1], np.tanh(out * 1.1), SR, subtype='PCM_24'); print('crête', np.abs(out).max().round(2))
