"""Étalonnage, repères suivis, textes et écran final.  usage : python post.py <image> <rais> <track.json> <sortie.mp4|dossier> [--stills 1,60]"""
import sys, os, json, subprocess, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
H_ = os.path.dirname(os.path.abspath(__file__)); BR = os.path.join(H_, '..', 'droit-travail-5-styles')
R, RR, TR, OUT = sys.argv[1:5]; ST = [int(x) for x in sys.argv[6].split(',')] if len(sys.argv) > 6 else None
W, H, FPS, N3, DUR = 1080, 1920, 24, int(open(f'{H_}/duree.txt').read()), 23.25; N = int(DUR * FPS); NB = '\u00a0'
T = json.load(open(TR)); GOLD = (242, 197, 42); INK = (24, 24, 26)
_f = {}
def F(sz, wg=600):
    if (sz, wg) not in _f: f = ImageFont.truetype(f'{BR}/fonts/Montserrat.ttf', sz); f.set_variation_by_axes([wg]); _f[sz, wg] = f
    return _f[sz, wg]
ease = lambda x: 1 - (1 - min(max(x, 0), 1)) ** 3
def fade(t, a, b, d=.35): return ease((t - a) / d) * (1 - ease((t - b) / .3))
def logo(name, w): m = Image.open(f'{BR}/brand/{name}.png').convert('RGBA'); return m.resize((w, round(m.height * w / m.width)), Image.LANCZOS)
RINGS, LOGO = logo('anneaux', 96), logo('logo-sombre', 760)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); vig = 1 - .20 * np.clip((((xx / W - .5) * 1.5) ** 2 + ((yy / H - .5) * 1.25) ** 2) * 1.6, 0, 1)
veil = 1 - .50 * np.clip(1 - yy / 620, 0, 1) ** 1.1; rng = np.random.default_rng(3)
def grade(n):
    a = Image.open(f'{R}/f{n:04d}.png').convert('RGB').resize((W, H), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.6, 55, 2)); x = np.asarray(a, np.float32) / 255
    p = f'{RR}/f{n:04d}.png'
    if os.path.exists(p): b = np.asarray(Image.open(p).convert('RGB').filter(ImageFilter.GaussianBlur(3)).resize((W, H), Image.BICUBIC), np.float32) / 255; x = 1 - (1 - x) * (1 - np.clip(b * .55, 0, 1))
    x = x + .20 * (x * x * (3 - 2 * x) - x) * 2                                     # contraste doux
    l = x @ np.array([.21, .72, .07], np.float32); l = l[..., None]
    x = x * (1 + (l - .45) * np.array([.09, .02, -.09], np.float32)); x = l + (x - l) * 1.08   # hautes lumières chaudes, ombres froides
    br = Image.fromarray((np.clip((x - .80) * 5, 0, 1) * 255).astype(np.uint8)).resize((W // 6, H // 6)).filter(ImageFilter.GaussianBlur(9)).resize((W, H), Image.BICUBIC)
    x = 1 - (1 - np.clip(x, 0, 1)) * (1 - np.asarray(br, np.float32) / 255 * .16)
    return x * 1.07 * (vig * veil)[..., None]
def text(im, s, y, f, a=1, dy=0, fill=(255, 255, 255), cx=W // 2):
    if a <= .01: return
    lay = Image.new('RGBA', im.size); d = ImageDraw.Draw(lay); lh = int(f.size * 1.22)
    for k, line in enumerate(s.split('\n')): d.text((cx, y + k * lh + dy), line, font=f, fill=(*fill, 255), anchor='mm')
    al = lay.getchannel('A'); sh = al.filter(ImageFilter.GaussianBlur(14)).point(lambda v: min(255, int(v * 1.1)))
    im.paste((8, 9, 12), (0, 6), sh.point(lambda v: int(v * .72 * a))); im.paste(lay.convert('RGB'), (0, 0), al.point(lambda v: int(v * a)))
def paste(im, m, x, y, a=1): im.paste(m.convert('RGB'), (int(x), int(y)), m.getchannel('A').point(lambda v: int(v * a)))
MARK = [(0, 3.62, 5.45, 1.02, .60, -.24, 'Sol mouillé'), (1, 6.10, 7.75, .58, 1, 0, 'Carton en équilibre'), (2, 8.45, 10.1, .40, 1, .22, 'Extincteur inaccessible')]
def markers(im, t, n):
    for i, a, b, rad, flat, up, lab in MARK:
        v = fade(t, a, b, .25)
        if v <= .01: continue
        x, y, z = T[str(n)][i]; x, y = x * W, (1 - y) * H - up * 1440 / z; rx = rad * 1440 / z; ry = rx * flat; k = ease((t - a) / .55)
        S = 2; pad = 30; bw, bh = int(rx * 2 + pad * 2), int(ry * 2 + pad * 2); lay = Image.new('RGBA', (bw * S, bh * S)); d = ImageDraw.Draw(lay); q = pad * S
        d.arc((q, q, bw * S - q, bh * S - q), -90, -90 + 360 * k, fill=(*GOLD, 255), width=7 * S); lay = lay.resize((bw, bh), Image.LANCZOS)
        sh = lay.getchannel('A').filter(ImageFilter.GaussianBlur(7)); im.paste((0, 0, 0), (int(x - bw / 2), int(y - bh / 2 + 3)), sh.point(lambda p: int(p * .6 * v))); paste(im, lay, x - bw / 2, y - bh / 2, v)
        f = F(44, 700); lw = int(f.getlength(lab)); pw, ph = lw + 150, 92; k2 = ease((t - a - .12) / .4); lx = min(max(x - pw / 2, 60), W - 60 - pw); ly = y - ry - ph - 34 if i < 2 else y - 1.16 * 1440 / z - ph
        pl = Image.new('RGBA', (pw * 2, ph * 2)); d = ImageDraw.Draw(pl); d.rounded_rectangle((0, 0, pw * 2 - 1, ph * 2 - 1), ph, fill=(*INK, 225)); d.ellipse((20, 20, ph * 2 - 20, ph * 2 - 20), fill=(*GOLD, 255)); pl = pl.resize((pw, ph), Image.LANCZOS)
        d = ImageDraw.Draw(pl); d.text((ph / 2, ph / 2), str(i + 1), font=F(42, 800), fill=(*INK, 255), anchor='mm'); d.text((ph + 14, ph / 2), lab, font=f, fill=(255, 255, 255, 255), anchor='lm'); paste(im, pl, lx, ly + 24 * (1 - k2), v * k2)
_last = None
def frame(i):
    global _last
    t0 = i / FPS; t = t0 if t0 < 3.4 else max(3.4, t0 - 2); n = min(i + 1, N3); e = max(0, t0 - (N3 - 1) / FPS)
    if e == 0: x = grade(n)
    else:                                                                       # écran final : la dernière image continue d'avancer, floue et assombrie
        if _last is None: _last = Image.fromarray((np.clip(grade(N3), 0, 1) * 255).astype(np.uint8))
        z = 1 + .035 * (1 - np.exp(-e * .9)) + .006 * e; w, h = W / z, H / z; k = ease(e / .9)
        m = _last.transform((W, H), Image.AFFINE, (1 / z, 0, (W - w) / 2, 0, 1 / z, (H - h) * .56), Image.BICUBIC)
        if k > .02: m = m.filter(ImageFilter.GaussianBlur(20 * k))
        x = np.asarray(m, np.float32) / 255 * (1 - .66 * k)
    x = x + rng.normal(0, .011, (H, W, 1)).astype(np.float32); im = Image.fromarray((np.clip(x, 0, 1) * 255).astype(np.uint8))
    if e == 0: markers(im, t, n)
    c = 1 - ease((t - 9.9) / .4); paste(im, RINGS, W / 2 - 48, 118, .92 * c * ease((t + .2) / .4))
    a = c * ease((t0 + .1) / .4)                                                 # sujet annoncé dès le début
    if a > .01:
        f1, f2 = F(34, 800), F(34, 500); s1, s2 = 'Formation SST', f'Sauveteur secouriste du travail'; w1 = f1.getlength(s1); pw = int(w1 + 28 + f2.getlength(s2)) + 72; pl = Image.new('RGBA', (pw, 72)); d = ImageDraw.Draw(pl)
        d.rounded_rectangle((0, 0, pw - 1, 71), 36, fill=(*INK, 215)); d.text((36, 36), s1, font=f1, fill=(*GOLD, 255), anchor='lm'); d.text((64 + w1, 36), s2, font=f2, fill=(255, 255, 255, 255), anchor='lm'); paste(im, pl, (W - pw) / 2, 204, a)
    a = fade(t0, .25, 3.45); text(im, 'Trois risques se cachent\ndans cet entrepôt.', 352, F(66, 700), a, 22 * (1 - ease((t - .25) / .5)))
    a = fade(t0, 2.2, 5.25); dy = 22 * (1 - ease((t - 2.2) / .5))
    if a > .01:                                                                 # cartouche sombre : lisible sur le mur clair
        pw = int(F(66, 700).getlength(f'Les voyez-vous{NB}?')) + 90; pl = Image.new('RGBA', (pw * 2, 232)); ImageDraw.Draw(pl).rounded_rectangle((0, 0, pw * 2 - 1, 231), 116, fill=(*INK, 225)); paste(im, pl.resize((pw, 116), Image.LANCZOS), (W - pw) / 2, 500 + dy, a)
    text(im, f'Les voyez-vous{NB}?', 556, F(66, 700), a, 22 * (1 - ease((t - 2.2) / .5)), GOLD)
    up = lambda t0: 26 * (1 - ease((t - t0) / .6))
    text(im, 'Apprenez à voir le danger\navant l’accident.', 470, F(66, 700), ease((t - 10.75) / .5), up(10.75))
    a = ease((t - 13.3) / .5); text(im, 'Formation SST', 700, F(84, 800), a, up(13.3), GOLD)
    a = ease((t - 14.9) / .5); text(im, 'Sauveteur secouriste du travail', 790, F(50, 700), a, up(14.9)); text(im, f'2{NB}jours · Ouverte à tous les salariés', 858, F(37, 500), a, up(14.9))
    a = ease((t - 17.3) / .6)
    if a > .01: paste(im, LOGO, (W - 760) / 2, 950 + up(17.3), a)
    text(im, f'«{NB}On vous forme, vous performez.{NB}»', 1298, F(46, 600), ease((t - 18.35) / .5), up(18.35))
    a = ease((t - 19.1) / .5); text(im, 'Certifié Qualiopi · Finançable via votre OPCO', 1410, F(35, 500), a, up(19.1)); text(im, 'inspiratech.fr', 1486, F(42, 700), a, up(19.1), GOLD)
    return im
if ST:
    os.makedirs(OUT, exist_ok=True)
    for i in ST: frame(i).save(f'{OUT}/s{i:04d}.png')
else:
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-maxrate', '14M', '-bufsize', '28M', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', OUT], stdin=subprocess.PIPE)
    for i in range(N): p.stdin.write(frame(i).tobytes())
    p.stdin.close(); assert p.wait() == 0
