"""Série Spira : plans Wan 3.0 + voix Spira + textes + musique synthétisée. Un film par entrée de FILMS.
usage : python montage.py <film> <dossier des plans p1..p6.mp4> <sortie.mp4> [--stills 1.0,6.5 dossier]"""
import sys, os, json, subprocess, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy.signal import butter, sosfilt, correlate
import soundfile as sf
H_ = os.path.dirname(os.path.abspath(__file__)); BR = os.path.join(H_, '..', 'droit-travail-5-styles')
NOM, P, OUT = sys.argv[1:4]; ST = [float(x) for x in sys.argv[5].split(',')] if len(sys.argv) > 5 else None
W, H, FPS, SR, NB = 1080, 1920, 24, 48000, '\u00a0'; GOLD, INK, BL = (242, 197, 42), (24, 24, 26), (255, 255, 255)
N_ = '\u00a0'
# s1 : bascule du sous-titre ; seg : phrases de S2 (3 situations + conclusion) ; s3 : bascule ; s4 : arrivée des 2e et 3e lignes
FILMS = {
 'ia': dict(haut=('Formation IA générative', 'Certifiante'), cap=[('L’IA fait gagner', 'du temps.'), ('Mais regardez comment', 'Julie s’en sert.'), ('Bien demander,', 'protéger ses données,'), ('vérifier' + N_ + ':', 'ça s’apprend.')],
   rsk=['Demande trop vague', 'Données confidentielles', 'Résultat jamais relu'], s1=1.95, seg=[(0, 1.6), (2.48, 3.98), (4.72, 6.4), (7.2, 99)], s3=2.45, s4=(1.0, 3.2), fin=['Formation IA générative', 'Certifiante · RS6776', '21' + N_ + 'heures · Métiers du tertiaire']),
 'cse': dict(haut=('Formation SSCT', 'Élus du CSE'), cap=[('Karim vient d’être', 'élu au CSE.'), ('Et là,', 'tout commence.'), ('Analyser,', 'alerter, agir' + N_ + ':'), ('être élu,', 'ça s’apprend.')],
   rsk=['Document unique à décrypter', 'Accident à analyser', 'Collègue en détresse'], s1=2.1, seg=[(0, 2.1), (2.99, 4.72), (5.55, 6.92), (7.62, 99)], s3=2.35, s4=(2.3, 5.5), fin=['Formation SSCT', 'Santé, sécurité, conditions de travail', '5' + N_ + 'jours · Élus du CSE']),
 'management': dict(haut=('Formation management', 'Chefs d’équipe'), cap=[('Hier collègue,', 'aujourd’hui manager.'), ('Regardez la semaine', 'de Sophie.'), ('Déléguer,', 'animer, apaiser' + N_ + ':'), ('manager,', 'ça s’apprend.')],
   rsk=['Elle fait tout elle-même', 'La réunion s’éternise', 'Le conflit éclate'], s1=2.65, seg=[(0, 1.5), (2.38, 4.15), (4.8, 6.3), (6.98, 99)], s3=2.3, s4=(1.2, 2.5), fin=['Management d’équipe', 'Les fondamentaux', '3' + N_ + 'jours · Managers et chefs d’équipe']),
 'fraude': dict(haut=('Formation cyber', 'Deepfakes et fraude au président'), cap=[('Un appel du patron,', 'un virement urgent.'), ('Et si c’était', 'un faux' + N_ + '?'), ('Douter, vérifier', 'par un autre canal,'), ('alerter' + N_ + ':', 'ça s’apprend.')],
   rsk=['Voix clonée', 'Visio truquée', 'Mail trop parfait'], s1=2.95, seg=[(0, 1.15), (1.65, 2.95), (3.42, 4.9), (5.32, 99)], s3=2.55, s4=(1.4, 3.1), fin=['Deepfakes et fraude', 'Reconnaître, vérifier, réagir', '1' + N_ + 'jour · Finance, RH, direction']),
}
C = FILMS[NOM]
def pcm(f):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout; return np.frombuffer(r, np.float32).astype(float)
vf = lambda v: f'{H_}/vo/' + ('S5' if v == 'S5' else f'{NOM}-{v}') + '.mp3'
def cale(plan, voix):                                      # décalage voix d'origine / lèvres, phrase par phrase (Wan étire parfois les pauses)
    env = lambda x: np.sqrt(np.convolve(x ** 2, np.ones(960) / 960, 'same'))[::48]
    a, b = env(pcm(f'{P}/p{plan}.mp4')), env(pcm(vf(voix))); lim = [0, *[round(x * 1000) for x in PHR.get((NOM, voix), [])], len(b)]; o = []
    for u, v in zip(lim, lim[1:]):
        m = b[u:v] - b[u:v].mean(); best = (-1, 0)
        for d in range(0, min(len(a) - (v - u), u + 2000) + 1):
            w = a[d:d + v - u]; w = w - w.mean(); c = (w @ m) / np.sqrt((w @ w) * (m @ m) + 1e-12)
            if c > best[0]: best = (c, d)
        o.append((u / 1000, v / 1000, (best[1] - u) / 1000, float(best[0])))
    print(plan, voix, [(x[0], round(x[2], 3), round(x[3], 2)) for x in o]); assert min(x[3] for x in o) > .75, 'voix non calée'
    return o
PHR = {('ia', 'S4'): [3.05], ('cse', 'S4'): [2.2, 5.35], ('management', 'S1'): [2.5], ('fraude', 'S1'): [1.42, 2.7]}   # coupes dans les silences
O1, O4 = cale(1, 'S1'), cale(6, 'S4'); V1, V4, E1, E4 = O1[0][2], O4[0][2], O1[-1][2], O4[-1][2]
lg = lambda f: len(pcm(f)) / SR; L1, L4, L3 = lg(vf('S1')), lg(vf('S4')), lg(vf('S2')) - C['seg'][3][0]
deb, deb1 = max(0, V4 - .3), max(0, V1 - .3)
# plan, début dans le plan, durée au montage (plans 2 à 4 surchargeables par COUPES)
COUPES = {'ia': {}, 'cse': {}, 'management': {2: (0, 2.5)}, 'fraude': {}}[NOM]
CUT = [(1, deb1, min(5.0 - deb1, E1 - deb1 + L1 + .5))] + [(k, *COUPES.get(k, (.2, 3.7))) for k in (2, 3, 4)] + [(5, 0, min(5.0, L3 + .45)), (6, deb, min(lg(f'{P}/p6.mp4') - deb - .04, E4 - deb + L4 + .3))]; FIN = 4.6
T0 = np.cumsum([0] + [round(c[2] * FPS) / FPS for c in CUT]); DUR = T0[-1] + FIN; N = round(DUR * FPS)
VO = [('S1', u, v, T0[0] + d - deb1 + u) for u, v, d, _ in O1] + [('S2', *C['seg'][k], T0[k + 1] + .6) for k in range(3)] + [('S2', *C['seg'][3], T0[4] + .2), *[('S4', u, v, T0[5] + d - deb + u) for u, v, d, _ in O4], ('S5', 0, 9, T0[6] + .55)]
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
a1, a3 = T0[0] + E1 - deb1, T0[4] + .2
CAP = [(V1 - deb1 + .05, a1 + C['s1'] - .05, *C['cap'][0]), (a1 + C['s1'] + .05, T0[1] - .1, *C['cap'][1]), (a3, a3 + C['s3'] - .05, *C['cap'][2]), (a3 + C['s3'] + .05, T0[5] - .1, *C['cap'][3])]
RSK = C['rsk']; t4 = T0[5] + E4 - deb
def frame(i):
    global cur, clip, last, BG
    t = i / FPS; k = int(np.searchsorted(T0, t + 1e-6) - 1)
    if k < 6:
        if k != cur: clip = Clip(*CUT[k][:2]); cur = k
        last = clip.next(); im = last.copy(); im.paste((10, 11, 14), (0, 0), veil)
        paste(im, RINGS, W / 2 - 48, 118, .95); pill(im, [(C['haut'][0], F(34, 800), GOLD), (C['haut'][1], F(34, 500), BL)], 240, ease((t + .1) / .3), h=72)
        if 1 <= k <= 3: a = fade(t, T0[k] + .55, T0[k + 1] - .22); pill(im, [(RSK[k - 1], F(48, 700), BL)], 1450, a, 22 * (1 - a), num=str(k))
        for a0, b0, l1, l2 in CAP:
            a = fade(t, a0, b0)
            if a > .01: pill(im, [(l1, F(48, 700), BL)], 1410, a, h=84); pill(im, [(l2, F(48, 700), BL)], 1500, a, h=84)
        if k == 5:
            a = ease((t - T0[5] - V4 + deb - .1) / .4); pill(im, [(C['fin'][0], F(66, 800), GOLD)], 1385, a, 24 * (1 - a), h=124)
            for q_, y_, f_ in ((0, 1500, F(44, 700)), (1, 1596, F(40, 600))): a = ease((t - t4 - C['s4'][q_]) / .4); pill(im, [(C['fin'][q_ + 1], f_, BL)], y_, a, 24 * (1 - a), h=86)
        return im
    e = t - T0[6]
    if BG is None: BG = [last, last.filter(ImageFilter.GaussianBlur(22))]
    q = ease(e / .6); x = np.asarray(BG[1] if q > .15 else BG[0], np.float32) * (1 - .72 * q); im = Image.fromarray(x.astype(np.uint8)); up = lambda s: 26 * (1 - ease((e - s) / .5)); al = lambda s: ease((e - s) / .45)
    text(im, C['fin'][0], 520, F(84 if len(C['fin'][0]) < 16 else 72, 800), al(.15), up(.15), GOLD); text(im, C['fin'][1], 612, F(48, 700), al(.25), up(.25)); text(im, C['fin'][2], 682, F(38, 500), al(.35), up(.35))
    if al(.5) > .01: paste(im, LOGO, (W - 760) / 2, 800 + up(.5), al(.5))
    text(im, f'«{NB}On vous forme, vous performez.{NB}»', 1150, F(46, 600), al(1.8), up(1.8)); text(im, 'Certifié Qualiopi · Finançable via votre OPCO', 1280, F(35, 500), al(2.4), up(2.4)); text(im, 'inspiratech.fr', 1360, F(44, 700), al(2.4), up(2.4), GOLD)
    return im
if ST:
    os.makedirs(sys.argv[6], exist_ok=True); w = {round(s * FPS) for s in ST}
    for i in range(max(w) + 1):
        im = frame(i)
        if i in w: im.save(f'{sys.argv[6]}/s{i:04d}.jpg')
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
    y = pcm(vf(f)); y = y / np.sqrt(np.mean(y[np.abs(y) > .02] ** 2)) * .15; x = y[int(a * SR):int(b * SR)].copy(); r = int(.015 * SR); x[:r] *= np.linspace(0, 1, r); x[-r:] *= np.linspace(1, 0, r); x = flt(x, 80); s = max(0, s); add(vo, x, s, .8); act[int(s * SR):int(s * SR) + len(x)] = 1
duck = np.convolve(act, np.ones(9600) / 9600, 'same'); mix = vo + mu * .8 * (1 - .5 * duck) + am * (1 - .5 * duck); mix *= np.minimum(1, (DUR - np.arange(n) / SR) / .5)
os.makedirs(f'{H_}/out', exist_ok=True); sf.write(f'{H_}/out/{NOM}.wav', np.tanh(mix), SR); LN = 'loudnorm=I=-14:TP=-1.5:LRA=7'
s = subprocess.run(['ffmpeg', '-hide_banner', '-i', f'{H_}/out/{NOM}.wav', '-af', LN + ':print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr; d = json.loads(s[s.rindex('{'):s.rindex('}') + 1])
LN += ':measured_I=%s:measured_TP=%s:measured_LRA=%s:measured_thresh=%s:offset=%s' % tuple(d[k] for k in ('input_i', 'input_tp', 'input_lra', 'input_thresh', 'target_offset'))
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-i', f'{H_}/out/{NOM}.wav', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-af', LN, '-ar', '48000', '-c:v', 'libx264', '-crf', '20', '-maxrate', '12M', '-bufsize', '24M', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-shortest', OUT], stdin=subprocess.PIPE)
for i in range(N): p.stdin.write(frame(i).tobytes())
p.stdin.close(); assert p.wait() == 0; print('durée', round(DUR, 2), 'coupes', T0.round(2))
