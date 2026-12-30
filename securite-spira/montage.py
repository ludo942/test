"""Montage « La matinée de Marc » : plans Wan 3.0 + voix Spira + textes + musique synthétisée.
usage : python montage.py <dossier des plans p1..p6.mp4> <sortie.mp4> [--stills 1.0,6.5 dossier]"""
import sys, os, json, subprocess, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy.signal import butter, sosfilt, correlate
import soundfile as sf
H_ = os.path.dirname(os.path.abspath(__file__)); BR = os.path.join(H_, '..', 'droit-travail-5-styles')
P, OUT = sys.argv[1:3]; ST = [float(x) for x in sys.argv[4].split(',')] if len(sys.argv) > 4 else None
W, H, FPS, SR, NB = 1080, 1920, 24, 48000, '\u00a0'; GOLD, INK, BL = (242, 197, 42), (24, 24, 26), (255, 255, 255)
# plan, début dans le plan, durée au montage
CUT = [(1, 0, 5.0), (2, .25, 3.7), (3, .2, 3.8), (4, 0, 3.8), (5, 0, 5.0), (6, .8, 7.2)]; FIN = 4.6
T0 = np.cumsum([0] + [round(c[2] * FPS) / FPS for c in CUT]); DUR = T0[-1] + FIN; N = round(DUR * FPS)
def pcm(f):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout; return np.frombuffer(r, np.float32).astype(float)
def cale(plan, voix):                                      # décalage de la voix d'origine sur les lèvres (enveloppes)
    env = lambda x: np.sqrt(np.convolve(x ** 2, np.ones(960) / 960, 'same'))[::48]
    a, b = env(pcm(f'{P}/p{plan}.mp4')), env(pcm(f'{H_}/vo/{voix}.mp3')); a = a - a.mean(); b = b - b.mean(); c = correlate(a, b); k = c.argmax() - (len(b) - 1)
    return k / 1000, c.max() / np.sqrt((a ** 2).sum() * (b ** 2).sum())
d1, d4 = cale(1, 'S1'), cale(6, 'S4'); print('calage lèvres (s, corrélation) :', d1, d4)
V1, V4 = (d[0] if d[1] > .5 and abs(d[0]) < 1.5 else 0 for d in (d1, d4)); assert min(d1[1], d4[1]) > .5, 'voix non calée'
VO = [('S1', 0, 9, T0[0] + V1 - CUT[0][1]), ('S2', 0, 1.3, T0[1] + .75), ('S2', 2.25, 3.75, T0[2] + .75), ('S2', 4.5, 9, T0[3] + .75), ('S3', 0, 9, T0[4] + .2), ('S4', 0, 9, T0[5] + V4 - CUT[5][1]), ('S5', 0, 9, T0[6] + .55)]
_f = {}
def F(sz, wg=600):
    if (sz, wg) not in _f: f = ImageFont.truetype(f'{BR}/fonts/Montserrat.ttf', sz); f.set_variation_by_axes([wg]); _f[sz, wg] = f
    return _f[sz, wg]
ease = lambda x: 1 - (1 - min(max(x, 0), 1)) ** 3
fade = lambda t, a, b, d=.3: ease((t - a) / d) * (1 - ease((t - b) / .25))
def logo(n, w): m = Image.open(f'{BR}/brand/{n}.png').convert('RGBA'); return m.resize((w, round(m.height * w / m.width)), Image.LANCZOS)
RINGS, LOGO = logo('anneaux', 96), logo('logo-sombre', 760)
def paste(im, m, x, y, a=1): im.paste(m.convert('RGB'), (int(x), int(y)), m.getchannel('A').point(lambda v: int(v * a)))
def text(im, s, y, f, a=1, dy=0, fill=BL):
    if a <= .01: return
    lay = Image.new('RGBA', im.size); ImageDraw.Draw(lay).text((W / 2, y + dy), s, font=f, fill=(*fill, 255), anchor='mm'); paste(im, lay, 0, 0, a)
def pill(im, parts, y, a, dy=0, num=None, h=92, r=None):           # parts : [(texte, police, couleur)]
    if a <= .01: return
    g = 16; x0 = h + 14 if num else 44; w = int(x0 + sum(f.getlength(s) for s, f, _ in parts) + g * (len(parts) - 1) + 46); m = Image.new('RGBA', (w * 2, h * 2)); d = ImageDraw.Draw(m)
    d.rounded_rectangle((0, 0, w * 2 - 1, h * 2 - 1), h if r is None else r, fill=(*INK, 226))
    if num: d.ellipse((20, 20, h * 2 - 20, h * 2 - 20), fill=(*GOLD, 255))
    m = m.resize((w, h), Image.LANCZOS); d = ImageDraw.Draw(m)
    if num: d.text((h / 2, h / 2), num, font=F(42, 800), fill=(*INK, 255), anchor='mm')
    for s, f, c in parts: d.text((x0, h / 2), s, font=f, fill=(*c, 255), anchor='lm'); x0 += f.getlength(s) + g
    paste(im, m, (W - w) / 2, y - h / 2 + dy, a)
class Clip:
    def __init__(s, k, deb): s.p = subprocess.Popen(['ffmpeg', '-v', 'error', '-ss', str(deb), '-i', f'{P}/p{k}.mp4', '-vf', f'fps={FPS},scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H},unsharp=5:5:.5', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE); s.im = None
    def next(s):
        b = s.p.stdout.read(W * H * 3)
        if len(b) == W * H * 3: s.im = Image.frombytes('RGB', (W, H), b)
        return s.im
veil = Image.fromarray((np.clip(1 - np.mgrid[0:H, 0:W][0] / 430, 0, 1) ** 1.2 * 120).astype(np.uint8)); BG = None
cur, clip, last = -1, None, None
CAP = [(T0[0] + .05, T0[0] + 2.75, 'En entreprise,', 'un accident arrive vite.'), (T0[0] + 2.85, T0[1] - .1, 'Regardez', 'la matinée de Marc.'), (T0[4] + .2, T0[4] + 2.6, 'Repérer le danger,', 'le supprimer,'), (T0[4] + 2.7, T0[5] - .1, 'protéger les autres :', 'ça s’apprend.')]
RSK = ['Sol mouillé', 'Carton mal posé', 'Extincteur inaccessible']
def frame(i):
    global cur, clip, last, BG
    t = i / FPS; k = int(np.searchsorted(T0, t + 1e-6) - 1)
    if k < 6:
        if k != cur: clip = Clip(*CUT[k][:2]); cur = k
        last = clip.next(); im = last.copy(); im.paste((10, 11, 14), (0, 0), veil)
        paste(im, RINGS, W / 2 - 48, 118, .95); pill(im, [('Formation SST', F(34, 800), GOLD), ('Sauveteur secouriste du travail', F(34, 500), BL)], 240, ease((t + .1) / .3), h=72)
        if 1 <= k <= 3: a = fade(t, T0[k] + .7, T0[k + 1] - .22); pill(im, [(RSK[k - 1], F(48, 700), BL)], 1450, a, 22 * (1 - a), num=str(k))
        for a0, b0, l1, l2 in CAP:
            a = fade(t, a0, b0)
            if a > .01: pill(im, [(l1, F(48, 700), BL)], 1410, a, h=84); pill(im, [(l2, F(48, 700), BL)], 1500, a, h=84)
        if k == 5:
            a = ease((t - T0[5] - .3) / .4); pill(im, [('Formation SST', F(72, 800), GOLD)], 1385, a, 24 * (1 - a), h=124)
            a = ease((t - T0[5] - 2.1) / .4); pill(im, [('Sauveteur secouriste du travail', F(44, 700), BL)], 1500, a, 24 * (1 - a), h=88)
            a = ease((t - T0[5] - 4.4) / .4); pill(im, [(f'2{NB}jours · Ouverte à tous les salariés', F(40, 600), BL)], 1596, a, 24 * (1 - a), h=84)
        return im
    e = t - T0[6]
    if BG is None: BG = [last, last.filter(ImageFilter.GaussianBlur(22))]
    q = ease(e / .6); x = np.asarray(BG[1] if q > .15 else BG[0], np.float32) * (1 - .72 * q); im = Image.fromarray(x.astype(np.uint8)); up = lambda s: 26 * (1 - ease((e - s) / .5)); al = lambda s: ease((e - s) / .45)
    text(im, 'Formation SST', 520, F(84, 800), al(.15), up(.15), GOLD); text(im, 'Sauveteur secouriste du travail', 612, F(50, 700), al(.25), up(.25))
    if al(.5) > .01: paste(im, LOGO, (W - 760) / 2, 770 + up(.5), al(.5))
    text(im, f'«{NB}On vous forme, vous performez.{NB}»', 1130, F(46, 600), al(1.8), up(1.8)); text(im, 'Certifié Qualiopi · Finançable via votre OPCO', 1270, F(35, 500), al(2.4), up(2.4)); text(im, 'inspiratech.fr', 1350, F(44, 700), al(2.4), up(2.4), GOLD)
    return im
if ST:
    os.makedirs(sys.argv[5], exist_ok=True); w = {round(s * FPS) for s in ST}
    for i in range(max(w) + 1):
        im = frame(i)
        if i in w: im.save(f'{sys.argv[5]}/s{i:04d}.jpg')
    sys.exit()
# ---- son
n = int(DUR * SR); rng = np.random.default_rng(4); q = lambda d: np.arange(int(d * SR)) / SR; hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def flt(x, lo=None, hi=None):
    if lo: x = sosfilt(butter(2, lo, 'hp', fs=SR, output='sos'), x)
    if hi: x = sosfilt(butter(2, hi, 'lp', fs=SR, output='sos'), x)
    return x
def add(b, x, t, g=1): a = int(t * SR); m = min(len(x), n - a); b[a:a + m] += x[:m] * g
mu, am, vo, act = (np.zeros(n) for _ in range(4))
def pince(m, d=.7): t = q(d); return (np.sin(2 * np.pi * hz(m) * t) + .35 * np.sin(4 * np.pi * hz(m) * t) * np.exp(-t / .08)) * np.exp(-t / .2) * np.minimum(1, t / .003)
def nappe(ms, d): t = q(d); x = sum(np.sin(2 * np.pi * hz(m + e) * t + rng.uniform(0, 6)) for m in ms for e in (-.05, .05)); return flt(x, 80, 1600) * np.minimum(1, t / .5) * np.minimum(1, (d - t) / .5) / len(ms)
B = 60 / 100; AC = [(48, 52, 55, 60), (45, 48, 52, 57), (41, 45, 48, 53), (43, 47, 50, 55)]
for k in range(int(DUR / B)):
    if k * B > T0[6]: break
    c = AC[(k // 4) % 4]
    if k % 4 == 0: add(mu, nappe([m + 12 for m in c], 4 * B + .4), k * B, .05)
    add(mu, pince(c[(0, 2, 1, 3)[k % 4]] + 12), k * B, .10); add(mu, pince(c[(2, 3, 2, 1)[k % 4]] + 24, .4), (k + .5) * B, .045)
    if k % 2 == 0: t = q(.4); add(mu, np.sin(2 * np.pi * hz(c[0] - 12) * t) * np.exp(-t / .14), k * B, .16)
add(mu, nappe((60, 64, 67, 72), FIN), T0[6], .10)
for j, m in enumerate((72, 76, 79, 84)): add(mu, pince(m, 1.4), T0[6] + .5 + j * .12, .09)
for k in (1, 2, 3, 4):                                      # bruitages natifs des plans muets
    x = pcm(f'{P}/p{k + 1}.mp4')[int(CUT[k][1] * SR):][:int(CUT[k][2] * SR)].copy(); r = int(.06 * SR); x[:r] *= np.linspace(0, 1, r); x[-r:] *= np.linspace(1, 0, r); add(am, x / max(.05, np.abs(x).max()), T0[k], .20)
for f, a, b, s in VO:
    x = pcm(f'{H_}/vo/{f}.mp3')[int(a * SR):int(b * SR)].copy(); r = int(.015 * SR); x[:r] *= np.linspace(0, 1, r); x[-r:] *= np.linspace(1, 0, r); x = flt(x, 80); x = x / np.sqrt(np.mean(x[np.abs(x) > .02] ** 2)) * .15; s = max(0, s); add(vo, x, s, .8); act[int(s * SR):int(s * SR) + len(x)] = 1
duck = np.convolve(act, np.ones(9600) / 9600, 'same'); mix = vo + mu * .8 * (1 - .5 * duck) + am * (1 - .5 * duck); mix *= np.minimum(1, (DUR - np.arange(n) / SR) / .5)
os.makedirs(f'{H_}/out', exist_ok=True); sf.write(f'{H_}/out/mix.wav', np.tanh(mix), SR); LN = 'loudnorm=I=-14:TP=-1.5:LRA=7'
s = subprocess.run(['ffmpeg', '-hide_banner', '-i', f'{H_}/out/mix.wav', '-af', LN + ':print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr; d = json.loads(s[s.rindex('{'):s.rindex('}') + 1])
LN += ':measured_I=%s:measured_TP=%s:measured_LRA=%s:measured_thresh=%s:offset=%s' % tuple(d[k] for k in ('input_i', 'input_tp', 'input_lra', 'input_thresh', 'target_offset'))
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-i', f'{H_}/out/mix.wav', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-af', LN, '-ar', '48000', '-c:v', 'libx264', '-crf', '20', '-maxrate', '12M', '-bufsize', '24M', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-shortest', OUT], stdin=subprocess.PIPE)
for i in range(N): p.stdin.write(frame(i).tobytes())
p.stdin.close(); assert p.wait() == 0; print('durée', round(DUR, 2), 'coupes', T0.round(2))
