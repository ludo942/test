"""Montage « Spira et Tech : le lexique de la formation ».
usage : python montage.py <dossier des plans T1.mp4, S1.mp4…> <sortie.mp4> [--stills 1.0,6.5 dossier]
Plans Wan 3.0 + voix ElevenLabs d'origine recalées sur les lèvres + sigles et définitions + musique synthétisée."""
import sys, os, json, subprocess, numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy.signal import butter, sosfilt, correlate
import soundfile as sf
H_ = os.path.dirname(os.path.abspath(__file__)); BR = os.path.join(H_, '..', 'droit-travail-5-styles')
P, OUT = sys.argv[1:3]; ST = [float(x) for x in sys.argv[4].split(',')] if len(sys.argv) > 4 else None
W, H, FPS, SR, NB = 1080, 1920, 24, 48000, '\u00a0'; GOLD, INK, BL = (242, 197, 42), (24, 24, 26), (255, 255, 255)
LEN = json.load(open(f'{H_}/vo/durees.json'))
def pcm(f):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout; return np.frombuffer(r, np.float32).astype(float)
# n° : (sigle, texte de Tech, définition officielle, lignes de Spira)
SC = {
 1: (None, ['RNCP, VAE, OPCO… Spira,', f'c’est quoi, cette soupe de lettres{NB}?'], None, [f'C’est la formation professionnelle, Tech{NB}!', 'Viens, je traduis.']),
 2: ('Diplômante ou certifiante', [f'Euh… les deux,', f'avec supplément fromage{NB}?'], None, [f'Diplômante{NB}: au bout, un diplôme.', f'Certifiante{NB}: un titre professionnel', 'ou un certificat.']),
 3: ('RNCP', [f'«{NB}Rendez-moi Nos Chaises Pliantes{NB}!{NB}»'], 'Répertoire national des certifications professionnelles', ['Le grand registre des diplômes', 'et des titres reconnus par l’État.']),
 4: ('CQP', [f'«{NB}C’est Quand, la Pause{NB}?{NB}»'], 'Certificat de qualification professionnelle', ['Créé par une branche,', 'pour ses propres métiers.']),
 5: ('VAE', [f'«{NB}Vélo à Assistance Électrique{NB}!{NB}»'], 'Validation des acquis de l’expérience', ['Votre expérience peut devenir un diplôme,', 'après un passage devant un jury.']),
 6: ('Alternance', ['Un coup je bosse…', f'un coup je révise{NB}!'], None, ['Entreprise + centre de formation.', f'Deux contrats{NB}: apprentissage', 'ou professionnalisation.']),
 7: ('Mission locale', ['Ma mission…', 'si je l’accepte.'], None, [f'Elle accompagne les 16-25{NB}ans', 'vers la formation et l’emploi.']),
 8: ('Plan de développement des compétences', [f'Je l’arrose tous les matins{NB}!'], None, ['Les formations que l’employeur', 'organise pour ses salariés.']),
 9: ('OPCO', [f'«{NB}Mon opticien{NB}!{NB}»'], 'Opérateur de compétences', [f'Il y en a 11, un par grand secteur.', 'Ils aident à financer la formation.']),
 10: ('Qualiopi', [f'«{NB}Un cousin du koala{NB}?{NB}»'], 'Certification qualité des organismes de formation', ['Sans elle, pas d’argent public', f'ni mutualisé{NB}!']),
 11: ('REAC', [f'«{NB}Trois, deux, un… décollage{NB}!{NB}»'], 'Référentiel emploi, activités, compétences', ['La carte d’identité', 'd’un titre professionnel.']),
 12: ('Pro-A', [f'Elle nous a quittés{NB}?'], None, [f'À la retraite{NB}! Depuis 2026, on parle', f'de «{NB}période de reconversion{NB}».']),
 13: (None, [f'Je parle couramment la formation{NB}!', f'Euh… CQP, déjà{NB}?'], None, [f'Oui, Tech. C’est l’heure de la pause{NB}!'])}
KEYS = [(x, n) for n in range(1, 14) for x in 'TS']; KEYS = [(x, n) for x, n in KEYS if os.path.exists(f'{P}/{x}{n}.mp4')]
def cale(k):                                               # décalage de la voix d'origine sur l'audio du plan (donc sur les lèvres)
    env = lambda x: np.sqrt(np.convolve(x ** 2, np.ones(960) / 960, 'same'))[::48]
    a, b = env(pcm(f'{P}/{k}.mp4')), env(pcm(f'{H_}/vo/{k}.mp3')); a = a - a.mean(); b = b - b.mean(); c = correlate(a, b, method='fft'); m = c.argmax()
    return (m - (len(b) - 1)) / 1000, c.max() / np.sqrt((a ** 2).sum() * (b ** 2).sum() + 1e-9)
with ThreadPoolExecutor(4) as ex: CAL = dict(zip([f'{x}{n}' for x, n in KEYS], ex.map(cale, [f'{x}{n}' for x, n in KEYS])))
FORCE = json.load(open(f'{H_}/calage.json')) if os.path.exists(f'{H_}/calage.json') else {}
CUT, t = [], 0                                             # (clé, n, début dans le plan, t0, durée, début de la voix)
for x, n in KEYS:
    k = f'{x}{n}'; d, r = CAL[k]; d = FORCE.get(k, d if r > .5 and abs(d) < 1.5 else 0); v0 = d + .3; L = LEN[k][0]
    nd = float(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=duration', '-of', 'csv=p=0', f'{P}/{k}.mp4'], capture_output=True, text=True).stdout)
    a = max(0, v0 - (.22 if x == 'T' else .12)); b = min(nd - .02, v0 + L + (.28 if x == 'T' else .38))
    du = round((b - a) * FPS) / FPS; CUT.append((k, n, a, t, du, t + v0 - a)); t += du
    print(k, 'calage %.3f s, corrélation %.2f, coupe %.2f → %.2f' % (CAL[k][0], r, a, a + du), '' if r > .5 else '  <<< À VÉRIFIER')
FIN = 5.0; T0 = [c[3] for c in CUT] + [t]; TE = t; DUR = t + FIN; N = round(DUR * FPS); TT = {c[1]: c[3] for c in CUT if c[0][0] == 'T'}
_f = {}
def F(sz, wg=600):
    if (sz, wg) not in _f: f = ImageFont.truetype(f'{BR}/fonts/Montserrat.ttf', sz); f.set_variation_by_axes([wg]); _f[sz, wg] = f
    return _f[sz, wg]
def fit(s, sz, wg, mx):
    while F(sz, wg).getlength(s) > mx: sz -= 2
    return F(sz, wg)
ease = lambda x: 1 - (1 - min(max(x, 0), 1)) ** 3
def coupe2(s, sz, wg, mx, mini):                           # passe sur deux lignes équilibrées plutôt que de rétrécir
    if fit(s, sz, wg, mx).size >= mini: return [s], fit(s, sz, wg, mx)
    w = s.split(' '); l = min(([' '.join(w[:i]), ' '.join(w[i:])] for i in range(1, len(w))), key=lambda a: max(F(sz, wg).getlength(x) for x in a))
    return l, min((fit(x, sz, wg, mx) for x in l), key=lambda a: a.size)
def back(x): x = min(max(x, 0), 1) - 1; return 1 + 2.2 * x ** 3 + 1.2 * x ** 2
def logo(n, w): m = Image.open(f'{BR}/brand/{n}.png').convert('RGBA'); return m.resize((w, round(m.height * w / m.width)), Image.LANCZOS)
RINGS, LOGO = logo('anneaux', 76), logo('logo-sombre', 760)
def paste(im, m, x, y, a=1):
    if a > .01: im.paste(m.convert('RGB'), (int(x), int(y)), m.getchannel('A').point(lambda v: int(v * min(a, 1))))
_c = {}
def card(lines, fill, r=34, px=44, py=26, gap=10):         # lines : [(texte, police, couleur)]
    k = (tuple((s, f.size, id(f), c) for s, f, c in lines), fill)
    if k not in _c:
        hs = [int(f.size * 1.22) for _, f, _ in lines]; w = int(max(f.getlength(s) for s, f, _ in lines) + 2 * px); h = sum(hs) + gap * (len(lines) - 1) + 2 * py
        m = Image.new('RGBA', (w * 2, h * 2)); ImageDraw.Draw(m).rounded_rectangle((0, 0, w * 2 - 1, h * 2 - 1), min(r * 2, h), fill=fill); m = m.resize((w, h), Image.LANCZOS); d = ImageDraw.Draw(m); y = py
        for (s, f, c), q in zip(lines, hs): d.text((w / 2, y + q / 2), s, font=f, fill=(*c, 255), anchor='mm'); y += q + gap
        _c[k] = m
    return _c[k]
def pop(im, m, cx, cy, q, a=1):                            # apparition en ressort
    if q <= 0: return
    s = .6 + .4 * back(q); z = m if abs(s - 1) < .004 else m.resize((max(1, int(m.width * s)), max(1, int(m.height * s))), Image.BICUBIC); paste(im, z, cx - z.width / 2, cy - z.height / 2, a * min(1, q * 2.5))
def text(im, s, y, f, a=1, dy=0, fill=BL):
    if a > .01: lay = Image.new('RGBA', im.size); ImageDraw.Draw(lay).text((W / 2, y + dy), s, font=f, fill=(*fill, 255), anchor='mm'); paste(im, lay, 0, 0, a)
class Clip:
    def __init__(s, k, deb): s.p = subprocess.Popen(['ffmpeg', '-v', 'error', '-ss', f'{deb:.4f}', '-i', f'{P}/{k}.mp4', '-vf', f'fps={FPS},scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H},unsharp=5:5:.5', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE); s.im = None
    def next(s):
        b = s.p.stdout.read(W * H * 3)
        if len(b) == W * H * 3: s.im = Image.frombytes('RGB', (W, H), b)
        return s.im
veil = Image.fromarray((np.clip(1 - np.mgrid[0:H, 0:W][0] / 430, 0, 1) ** 1.2 * 120).astype(np.uint8)); BG = None; cur, clip, last = -1, None, None
ZOOM = {'T3': (1.28, .48, .30), 'S13': (1.3, .46, .34), 'T8': (1.12, .5, .25)}   # recadrages : facteur, centre x, centre y
DEC = {'T5': 90, 'T11': 60}                                           # plans descendus (px) pour dégager la tête sous le titre
TERMES = [n for n in SC if SC[n][0]]
def frame(i):
    global cur, clip, last, BG
    t = i / FPS; k = int(np.searchsorted(T0, t + 1e-6, side='right') - 1)
    if k < len(CUT):
        key, n, deb, t0, du, v = CUT[k]
        if k != cur: clip = Clip(key, deb); cur = k
        last = clip.next(); im = last.copy(); e = t - t0
        if key in ZOOM: zz, fx_, fy = ZOOM[key]; w2, h2 = int(W / zz), int(H / zz); xa, ya = int((W - w2) * fx_), int((H - h2) * fy); im = im.crop((xa, ya, xa + w2, ya + h2)).resize((W, H), Image.LANCZOS); last = im.copy()
        z = 1.05 - .05 * ease(e / .3)                      # léger choc de zoom à la coupe
        if z > 1.002: w2, h2 = int(W / z), int(H / z); im = im.crop(((W - w2) // 2, (H - h2) // 2, (W + w2) // 2, (H + h2) // 2)).resize((W, H), Image.BILINEAR)
        if key in DEC: g = DEC[key]; top = im.crop((0, 0, W, g)).transpose(Image.FLIP_TOP_BOTTOM); b2 = im.crop((0, 0, W, H - g)); im = Image.new('RGB', (W, H)); im.paste(top, (0, 0)); im.paste(b2, (0, g))
        im.paste((10, 11, 14), (0, 0), veil); paste(im, RINGS, W / 2 - 38, 44, .95)
        sig, tech, offi, spi = SC[n]; et = t - TT.get(n, t0)
        if sig:
            l, f = coupe2(sig, 96 if len(sig) < 9 else 62, 800, 900, 54); pop(im, card([(x, f, INK) for x in l], (*GOLD, 255), 40, 48, 18, 2), W / 2, 246, et / .35)
            j = TERMES.index(n); g = 26; x0 = W / 2 - g * (len(TERMES) - 1) / 2; lay = Image.new('RGBA', (W, 24)); d = ImageDraw.Draw(lay)
            for q in range(len(TERMES)): d.ellipse((x0 + q * g - 6, 6, x0 + q * g + 6, 18), fill=(*(GOLD if q <= j else BL), 255 if q <= j else 110))
            paste(im, lay, 0, 132)
        if n == 1 and key[0] == 'T':
            f = F(66, 800); pop(im, card([('Le lexique de la formation', fit('Le lexique de la formation', 62, 800, 900), INK), (f'avec Spira et Tech', F(40, 600), INK)], (*GOLD, 255), 40, 48, 22, 4), W / 2, 258, (e + .2) / .35)
            for q, (s, dx, dy) in enumerate([('RNCP', -330, 560), ('VAE', 330, 600), ('CQP', -350, 800), ('OPCO', 345, 860), ('REAC', -300, 1020)]):  # les sigles sortent de la soupe
                u = (e - .5 - q * .28) / .5
                if u > 0: yy = 1250 + (dy + 90 - 1250) * back(u) + 12 * np.sin(2.4 * t + q); pop(im, card([(s, F(44, 800), INK)], (*BL, 235), 26, 26, 12), W / 2 + dx * ease(u), yy, u)
        if key[0] == 'T':
            if tech: f = [fit(s, 50, 700, 900) for s in tech]; f = min(f, key=lambda a: a.size); pop(im, card([(s, f, INK) for s in tech], (*BL, 240)), W / 2, 1545, (t - v - .15) / .3)
            if n == 13 and e > du - 1.6: pass
        else:
            if offi: l, fo = coupe2(offi, 46, 700, 860, 40); pop(im, card([(x, fo, GOLD) for x in l], (*INK, 236), 30, 40, 20, 4), W / 2, 1405 if len(l) < 2 else 1380, (t - v - .1) / .3)
            f = min((fit(s, 46, 600, 900) for s in spi), key=lambda a: a.size); dl = 1.9 if offi else .15
            pop(im, card([(s, f, BL) for s in spi], (*INK, 222)), W / 2, 1565 if len(spi) < 3 else 1585, (t - v - dl) / .3)
        return im
    e = t - TE
    if BG is None: BG = [last, last.filter(ImageFilter.GaussianBlur(22))]
    q = ease(e / .6); x = np.asarray(BG[1] if q > .15 else BG[0], np.float32) * (1 - .72 * q); im = Image.fromarray(x.astype(np.uint8)); up = lambda s: 26 * (1 - ease((e - s) / .5)); al = lambda s: ease((e - s) / .45)
    text(im, 'La formation, sans la soupe de lettres.', 560, F(44, 700), al(.15), up(.15), GOLD)
    paste(im, LOGO, (W - 760) / 2, 720 + up(.35), al(.35))
    text(im, f'«{NB}On vous forme, vous performez.{NB}»', 1080, F(46, 600), al(1.2), up(1.2)); text(im, 'Certifié Qualiopi · Finançable via votre OPCO', 1220, F(35, 500), al(1.9), up(1.9)); text(im, 'inspiratech.fr', 1300, F(44, 700), al(1.9), up(1.9), GOLD)
    return im
if ST:
    os.makedirs(sys.argv[5], exist_ok=True); w = {round(s * FPS) for s in ST}
    for i in range(max(w) + 1):
        if i in w: frame(i).save(f'{sys.argv[5]}/s{i:04d}.jpg')
        elif i / FPS < TE:                                 # avance sans dessiner
            k = int(np.searchsorted(T0, i / FPS + 1e-6, side='right') - 1)
            if k != cur: clip = Clip(CUT[k][0], CUT[k][2]); cur = k
            last = clip.next()
    sys.exit()
# ---- son
n = int(DUR * SR); rng = np.random.default_rng(4); q = lambda d: np.arange(int(d * SR)) / SR; hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def flt(x, lo=None, hi=None):
    if lo: x = sosfilt(butter(2, lo, 'hp', fs=SR, output='sos'), x)
    if hi: x = sosfilt(butter(2, hi, 'lp', fs=SR, output='sos'), x)
    return x
def add(b, x, t, g=1): a = max(0, int(t * SR)); m = min(len(x), n - a); b[a:a + m] += x[:m] * g
mu, fx, vo, act = (np.zeros(n) for _ in range(4))
def pince(m, d=.5): t = q(d); return (np.sin(2 * np.pi * hz(m) * t) + .4 * np.sin(4 * np.pi * hz(m) * t) * np.exp(-t / .06)) * np.exp(-t / .13) * np.minimum(1, t / .002)
def basse(m): t = q(.34); return np.tanh(1.6 * np.sin(2 * np.pi * hz(m) * t)) * np.exp(-t / .16) * np.minimum(1, t / .004)
def balai(): t = q(.07); return flt(rng.normal(size=len(t)), 5000) * np.exp(-t / .018)
def clac(): t = q(.12); return flt(rng.normal(size=len(t)), 900, 4200) * np.exp(-t / .03)
B = 60 / 112; AC = [(48, (60, 64, 67, 69)), (45, (57, 60, 64, 67)), (50, (57, 60, 65, 69)), (43, (59, 62, 65, 67))]; MEL = [76, None, 79, 81, None, 79, 76, None, 72, None, 76, 74, None, 72, 69, None]
for k in range(int(TE / B)):                               # petit swing pizzicato, façon dessin animé
    r, c = AC[(k // 4) % 4]; tt = k * B; add(mu, basse(r - 12 + (0, 7, 12, 7)[k % 4]), tt, .17); add(mu, balai(), tt, .05); add(mu, balai(), tt + B * .66, .035)
    if k % 2: add(mu, clac(), tt, .07); [add(mu, pince(m, .3), tt, .035) for m in c]
    if (k // 16) % 2 == 0 or k % 16 > 11:
        for j in (0, 1):
            m = MEL[(k * 2 + j) % 16]
            if m: add(mu, pince(m), tt + j * B * .66, .07)
for j, m in enumerate((72, 76, 79, 84, 88)): add(mu, pince(m, 1.2), TE + .1 + j * .09, .10)
for m in (48, 60, 64, 67, 72): t_ = q(FIN); add(mu, np.sin(2 * np.pi * hz(m) * t_) * np.exp(-t_ / 1.6) * np.minimum(1, t_ / .02), TE + .55, .045)
def plop(): t = q(.13); return np.sin(2 * np.pi * np.cumsum(260 + 620 * (t / .13)) / SR) * np.exp(-t / .045)
def ding(): t = q(.9); return sum(np.sin(2 * np.pi * hz(m) * t) * np.exp(-t / .22) for m in (84, 91)) * .5
def zip_(): t = q(.2); return flt(rng.normal(size=len(t)), 700, 5000) * np.sin(np.pi * t / .2) ** 2
for k, sc, deb, t0, du, v in CUT:
    add(fx, plop() if k[0] == 'T' else ding(), t0 if k[0] == 'T' else v, .16 if k[0] == 'T' else .07)
    if t0: add(fx, zip_(), t0 - .1, .06)
for j in range(5): add(fx, plop(), .5 + j * .28, .10)
def voix(f, s):
    x = flt(pcm(f'{H_}/vo/{f}.mp3'), 80); x = x / np.sqrt(np.mean(x[np.abs(x) > .02] ** 2)) * .15; add(vo, x, s, .9); a = max(0, int((s + .3) * SR)); act[a:a + int(LEN[f][0] * SR)] = 1
for k, sc, deb, t0, du, v in CUT: voix(k, v - .3)
voix('S14', TE + .15)
duck = np.convolve(act, np.ones(9600) / 9600, 'same'); mix = vo + mu * .85 * (1 - .55 * duck) + fx * (1 - .3 * duck); mix *= np.minimum(1, (DUR - np.arange(n) / SR) / .6)
os.makedirs(f'{H_}/out', exist_ok=True); sf.write(f'{H_}/out/mix.wav', np.tanh(mix), SR); LN = 'loudnorm=I=-14:TP=-1.5:LRA=7'
s = subprocess.run(['ffmpeg', '-hide_banner', '-i', f'{H_}/out/mix.wav', '-af', LN + ':print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr; d = json.loads(s[s.rindex('{'):s.rindex('}') + 1])
LN += ':measured_I=%s:measured_TP=%s:measured_LRA=%s:measured_thresh=%s:offset=%s' % tuple(d[k] for k in ('input_i', 'input_tp', 'input_lra', 'input_thresh', 'target_offset'))
# ---- sous-titres
def ts(x): return '%02d:%02d:%02d,%03d' % (x // 3600, x // 60 % 60, x % 60, round(x % 1 * 1000) % 1000)
SUB = json.load(open(f'{H_}/vo/textes.json')); o = []
for k, sc, deb, t0, du, v in CUT + [('S14', 0, 0, TE, FIN, TE + .45)]:
    ph = SUB[k]; tot = sum(map(len, ph)); a = v
    for p_ in ph: b = a + LEN[k][0] * len(p_) / tot; o.append((a, b, ('Spira' if k[0] == 'S' else 'Tech') + f'{NB}: ' + p_)); a = b
open(f'{H_}/sous-titres_fr.srt', 'w').write('\n'.join(f'{i}\n{ts(a)} --> {ts(b - .02)}\n{x}\n' for i, (a, b, x) in enumerate(o, 1)))
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-i', f'{H_}/out/mix.wav', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-af', LN, '-ar', '48000', '-c:v', 'libx264', '-crf', '23', '-maxrate', '5M', '-bufsize', '10M', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', OUT], stdin=subprocess.PIPE)
for i in range(N): p.stdin.write(frame(i).tobytes())
p.stdin.close(); assert p.wait() == 0; print('durée', round(DUR, 2))
