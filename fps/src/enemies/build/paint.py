"""Turns baked maps into albedo / normal / AO-rough-metal textures. Everything is driven by rest-pose position, so patterns run across seams."""
import os, sys, pickle, numpy as np
from PIL import Image
WORK, OUT = os.environ['WORK_DIR'], os.environ.get('OUT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def vnoise(P, seed=0):
    I = np.floor(P).astype(np.int64); f = (P - I).astype(np.float32); f = f * f * (3 - 2 * f); r = np.zeros(len(P), np.float32)
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                h = ((I[:, 0] + dx) * 374761393 + (I[:, 1] + dy) * 668265263 + (I[:, 2] + dz) * 2147483647 + seed * 1274126177) & 0xffffffff; h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff; h = ((h ^ (h >> 16)) & 0xffff) / 65535.
                r += h.astype(np.float32) * (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
    return r
def fbm(P, s, o=4, seed=0):
    r, a, t = 0, 1., 0; P = P * s + 100 + seed * 13.7
    for i in range(o): r = r + a * vnoise(P * 2 ** i, seed + i); t += a; a *= .5
    return r / t
def srgb(h): return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255
def lin(c): return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def unlin(c): c = np.clip(c, 0, 1); return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
# hex colour, roughness, metal, weave strength
COMMON = {'rubber': ('1c1c1c', .78, 0, 0), 'gun': ('2b2d30', .46, .0, 0), 'steel': ('55565a', .34, 1, 0), 'glass': ('10161a', .06, 0, 0), 'lens': ('0d1012', .08, 0, 0), 'eye': ('958d84', .1, 0, 0), 'plastic': ('202122', .38, 0, 0), 'poly': ('232324', .46, 0, 0), 'polymag': ('28292c', .42, 0, 0), 'polyt': ('2b2019', .5, 0, 0), 'brass': ('6b5530', .42, 1, 0), 'foam': ('151515', .95, 0, .2), 'skin': ('7c5c49', .56, 0, 0), 'chem': ('3c4a34', .35, 0, 0), 'bungee': ('2a2822', .9, 0, .5), 'lace': ('2f2b22', .9, 0, .5), 'elastic': ('141414', .9, 0, .8)}
VAR = {
 'rifle': {'plain': ('3b3d41', .93, 0, .22), 'denim': ('2b2f36', .95, 0, .95), 'cordura': ('17181a', .48, 0, 1), 'webbing': ('26282a', .55, 0, .8), 'packcloth': ('1c1d1f', .62, 0, 1), 'knit': ('1b1c1e', .97, 0, .9), 'accent': ('501a15', .95, 0, .9), 'glove': ('2b2620', .78, 0, .6), 'leather': ('1f2022', .62, 0, .3), 'bungee': ('34363a', .9, 0, .6), 'solew': ('2a2826', .7, 0, 0), 'elastic': ('3a3935', .9, 0, .5), 'velcro': ('17181a', .97, 0, .3), 'patch': ('501a15', .9, 0, .5), 'olive': ('2c2e2f', .5, 0, 0)},
 'breach': {'plain': ('373a2f', .93, 0, .22), 'denim': ('2d2e2c', .94, 0, .9), 'cordura': ('161716', .48, 0, 1), 'webbing': ('2a2b28', .55, 0, .8), 'packcloth': ('1d1e1d', .62, 0, 1), 'knit': ('191a1a', .97, 0, .9), 'accent': ('501a15', .95, 0, .9), 'glove': ('1a1a19', .72, 0, .6), 'leather': ('1c1a18', .6, 0, .25), 'velcro': ('161717', .97, 0, .3), 'patch': ('501a15', .9, 0, .5), 'olive': ('39332a', .55, 0, 0), 'shell': ('2c2e2d', .5, 0, 0)},
 'marks': {'plain': ('46433a', .95, 0, .5), 'denim': ('25262b', .92, 0, .9), 'cordura': ('1a1b1b', .48, 0, 1), 'webbing': ('2b2c2a', .55, 0, .8), 'packcloth': ('26282a', .62, 0, 1), 'knit': ('17181a', .97, 0, .9), 'accent': ('501a15', .95, 0, .9), 'glove': ('1c1c1c', .76, 0, .6), 'leather': ('201f1d', .6, 0, .3), 'bungee': ('232426', .9, 0, .6), 'solew': ('282725', .7, 0, 0), 'velcro': ('1c1d1e', .97, 0, .3), 'patch': ('501a15', .9, 0, .5), 'olive': ('2c2e2f', .5, 0, 0)}}
BLUE = {'plain': .22, 'denim': .32, 'cordura': .12, 'webbing': .12, 'packcloth': .12}   # blue channel of the m map: thread strength, and which garment a dye may touch (soldier.js)
def limb(P, a, b, c):
    """Metres along a two-part limb, angle round it (0 front, positive outwards on the left side), radius."""
    L1, L2 = np.linalg.norm(b - a), np.linalg.norm(c - b); out = []
    for p, q, L in ((a, b, L1), (b, c, L2)): u = (q - p) / L; t = (P - p) @ u; r = P - p - t[:, None] * u; f = np.array([0, -1., 0]); f -= u * (f @ u); f /= np.linalg.norm(f); s = np.cross(u, f); s *= np.sign(s[0]) or 1; out.append((t, np.arctan2(r @ s, r @ f), np.linalg.norm(r, axis=1)))
    k = (P - b) @ ((b - a) / L1 + (c - b) / L2) > 0; w = lambda i: np.where(k, out[1][i], out[0][i]); return np.where(k, L1 + out[1][0], out[0][0]), w(1), w(2), L1, L1 + L2
def camo(P, layers, seed, fz=.5):
    Q = P * np.array([1, 1, 1.55], np.float32); wx = (fbm(P, 9, 2, seed + 31) - .5) * .16; Q = Q + np.stack([wx, wx, (fbm(P, 11, 2, seed + 37) - .5) * .12], 1); c = np.tile(lin(srgb(layers[0][0])), (len(P), 1))
    for i, (h, th) in enumerate(layers[1:]):
        n = fbm(Q, [4.6, 6.5, 9, 14][i], 3, seed + i * 5); hi = np.partition(n[::17], int(len(n[::17]) * min(.99, th)))[int(len(n[::17]) * min(.99, th))]; m = ss(hi - .014, hi + .014, n + (fz - .5) * .05)[:, None]; c = c * (1 - m) + lin(srgb(h)) * m
    return c
def run(kind):
    d = pickle.load(open(f'{WORK}/{kind}.pkl', 'rb')); R, MATS = d['maps'], d['mats']; T = R['ao'].shape[0]; S = R['pos'].shape[0] // T
    down = lambda a: a.astype(np.float32).reshape(T, S, T, S, -1).mean((1, 3)); pos = R['pos'][S // 2::S, S // 2::S].reshape(-1, 3); idn = np.round(R['id'][..., 0].astype(np.float32) * 64).astype(np.int16)
    pt = down(R['id'][..., 1:2]).ravel(); nrm = down(R['nrm']) * 2 - 1; cav = R['cav'].astype(np.float32).ravel(); ao = R['ao'].astype(np.float32).ravel(); bad = np.abs(R['nrm'].reshape(T * S, T * S, 3)[S // 2::S, S // 2::S].astype(np.float32)).sum(2) < .2; col = np.zeros((T * T, 3), np.float32); rough = np.zeros(T * T, np.float32); metal = np.zeros(T * T, np.float32); weave = np.zeros(T * T, np.float32); tab = {**COMMON, **VAR[kind]};  tab.setdefault('shell', ('33363a', .58, 0, 0)); seed = {'rifle': 1, 'breach': 2, 'marks': 3}[kind]
    from scipy.ndimage import uniform_filter, binary_erosion, gaussian_filter, maximum_filter
    J = pickle.load(open(f'{WORK}/body.pkl', 'rb'))[3]; H = lambda x: np.array(J[x]['head'], np.float32)
    # worn edges of hard parts: bevels in the normal map and the borders of the flattened pieces
    pq = pos.reshape(T, T, 3); st_ = np.abs(np.diff(pq, axis=1, append=pq[:, -1:])).sum(2) + np.abs(np.diff(pq, axis=0, append=pq[-1:])).sum(2); ins = (st_ > 1e-4) & (st_ < .02); rim_ = ins & ~binary_erosion(ins, iterations=3); bev = np.hypot(nrm[..., 0], nrm[..., 1]); bev = bev - uniform_filter(bev, 25); WE = np.clip(gaussian_filter(np.maximum(rim_ * .62, ss(.2, .55, bev) * .8).astype(np.float32), .8) * 1.35, 0, 1).ravel()
    from scipy.ndimage import uniform_filter               # texels straddling two materials bake to a meaningless in-between id: take the local majority
    tg = R['id'][S // 2::S, S // 2::S, 2].astype(np.float32).ravel(); PAN = np.floor(tg + .002).astype(int); FO = np.clip((tg - PAN) / .9, 0, 1) * 2 - 1; eyes = np.array(d.get('eyes', [[9, 9, 9]] * 2)); off = np.random.default_rng(7).uniform(-1.4, 1.4, (32, 3)).astype(np.float32); off[0] = 0
    best = np.zeros(idn.shape, np.float32); maj = idn.copy()
    for i in range(len(MATS)):
        if not (idn == i).any(): continue
        c = uniform_filter((idn == i).astype(np.float32), 3); w = c > best; best[w] = c[w]; maj[w] = i
    idn = maj
    # coverage-weighted blend of sub-texel material ids keeps borders antialiased
    sub = [idn[i::S, j::S].ravel() for i in range(S) for j in range(S)]
    nL, nM, nS = fbm(pos, 5, 3, 50), fbm(pos, 22, 3, 60), fbm(pos, 120, 2, 70); edge = np.clip((pt - .515) * 14, 0, 1); groove = np.clip((.49 - pt) * 12, 0, 1)
    for i, n in enumerate(MATS):
        w = sum((x == i) for x in sub).astype(np.float32) / len(sub); m = w > 0
        if not m.any(): continue
        P = pos[m]; we = WE[m]; pan, fo = PAN[m], np.where(PAN[m] > 0, FO[m], 0); e, g, l, md, sm = edge[m], groove[m], nL[m], nM[m], nS[m]
        if n.startswith('camo'): n = 'plain'
        h, r, mt, wv = tab[n]; c = np.tile(lin(srgb(h)), (len(P), 1))
        r = np.full(len(P), r, np.float32); mt = np.full(len(P), mt, np.float32)
        if pan.max() > 0:                                     # garments: folds bleach on the crest and hold dirt in the crease, high-wear zones fade
            z = P[:, 2]; ax_ = np.abs(P[:, 0]); worn = np.maximum.reduce([np.exp(-((z - .54) / .09) ** 2) * (P[:, 1] < -.02) * .8, np.exp(-((z - 1.47) / .06) ** 2) * .45, (ax_ > .34) * .45 * ss(.3, .6, md + .2)]) * (.4 + 1.2 * md)
            cr = np.clip(fo * 1.5, 0, 1); va = np.clip(-fo * 2.1, 0, 1); lum = c.mean(1, keepdims=True); fd = np.clip(.40 * cr + .34 * worn + .05 * (l - .4), 0, .6)[:, None]; c = c * (1 - fd) + (lum * .55 + c * .75 + .018) * fd * 1.12; c *= (1 - .72 * va)[:, None]
            sw = np.exp(-((P[:, 0] ** 2) / .04) - ((z - 1.12) / .16) ** 2) * (P[:, 1] > 0) + np.exp(-(((ax_ - .19) / .05) ** 2 + ((z - 1.40) / .07) ** 2)); c *= (1 - .3 * sw * (.5 + md))[:, None]; st = ss(.62, .72, nL[m] * .55 + sm * .2 + md * .35); st = st * (.25 + .75 * va); c = c * (1 - .22 * st[:, None]) + lin(srgb('33302c')) * .22 * st[:, None]
        if n == 'plain':                                      # softshell yoke, elbow patches and side panels a shade darker; a dull zip
            z = P[:, 2]; yk = np.maximum(ss(1.405, 1.412, z + .03 * np.abs(P[:, 0])) * (np.abs(P[:, 0]) < .30), (pan == 9) * 1.); c *= (1 - (.30 if kind != 'marks' else .10) * yk)[:, None]
        if n == 'denim' and kind == 'rifle': z = P[:, 2]; wh = np.exp(-((z - .70) / .13) ** 2) * (P[:, 1] < -.03) * (.35 + .8 * md); c = c * (1 - .30 * wh[:, None]) + lin(srgb('454b55')) * .30 * wh[:, None]
        if wv > .2:                                          # cloth: sun fade on raised folds, grime in the grooves, nearly even dye
            dy = (.95 + .10 * md) if n in ('plain', 'denim') else (.84 + .32 * md); c *= (dy + .10 * (sm - .5))[:, None]; f = (e * (.35 + .5 * sm))[:, None]; c = c * (1 - f * .42) + (c * 1.75 + .012) * f * .42; c *= (1 - .6 * g)[:, None]; r = np.clip(r + .06 * (md - .5), 0, 1)
        elif n in ('gun', 'polymag', 'plastic', 'poly', 'polyt', 'shell', 'olive'):
            c *= (.88 + .24 * md)[:, None]; f = ss(.32, .75, e + (sm - .5) * .5) * ss(.35, .65, md + e * .3)
            if n == 'polyt':                                  # oiled walnut: grain along the barrel, dark pores, handled to bare wood on the edges
                gr = fbm(P * [34, 2.6, 34], 6, 3, 91); fi = vnoise(P * [900, 26, 900], 92); c = c * (.62 + .76 * gr + .16 * (fi - .5))[:, None]; c = c * (1 - .45 * ss(.62, .8, fi) * ss(.4, .7, gr))[:, None]; b_ = (we * ss(.3, .6, md + .3 * sm))[:, None] * .8; c = c * (1 - b_) + lin(srgb('4b3b30')) * b_; r = r + .16 * (md - .4) + .1 * b_[:, 0]
            elif n == 'gun': f = we * ss(.25, .6, md + .3 * sm); c = c * (1 + .5 * (l - .5))[:, None]; c = c * (1 - f[:, None] * .75) + lin(srgb('77777a')) * f[:, None] * .75; mt = f * .5; r = r - .1 * f + .1 * (md - .5)
            elif n == 'polymag': f = we * ss(.25, .6, md + .3 * sm); c = c * (1 - f[:, None] * .6) + lin(srgb('5b5b5c')) * f[:, None] * .6; r = r + .1 * (md - .5)
            else: f = we * ss(.3, .6, md + .3 * sm); c = c * (1 + f * .9)[:, None]; r = r + .12 * f + .12 * (md - .5)
        elif n == 'eye':                                      # wet sclera, dark lid shadow, brown iris
            E = eyes[(P[:, 0] < 0).astype(int)]; rr = np.hypot(P[:, 0] - E[:, 0], P[:, 2] - E[:, 2]); c = c * (1 - .55 * ss(.004, .011, np.abs(P[:, 0] - E[:, 0])))[:, None]; ir = ss(.0062, .0056, rr)[:, None]; c = c * (1 - ir) + lin(srgb('4a3322')) * (.6 + .9 * ss(.0022, .0055, rr))[:, None] * ir; c *= (1 - .97 * ss(.0026, .0021, rr))[:, None]; r = r * 0 + .08
        elif n == 'skin' and len(d.get('eyes', [])):
            E = eyes[(P[:, 0] < 0).astype(int)]; dx, dz = P[:, 0] - E[:, 0], P[:, 2] - E[:, 2]; de = np.sqrt((dx / .021) ** 2 + (dz / .012) ** 2); c *= (.84 + .3 * md + .16 * (sm - .5))[:, None]; soc = np.exp(-(de / 1.25) ** 4)[:, None]; c = c * (1 - .7 * soc) + lin(srgb('402a22')) * .7 * soc
            bz = .0138 - 8 * dx ** 2 + .16 * np.sign(E[:, 0]) * dx; br = np.exp(-(np.abs(dz - bz) / .0040) ** 3) * ss(.024, .017, np.abs(dx - np.sign(E[:, 0]) * .003)) * (.55 + .7 * (vnoise(P * [900, 200, 420], 5))); lash = np.exp(-((de - .70) / .13) ** 2) * (dz > -.002) * (np.abs(dx) < .018); k_ = np.clip(br * 1.2 + lash * .9, 0, .94)[:, None]; c = c * (1 - k_) + lin(srgb('1d1510')) * k_; gr = (.25 * ss(.5, .75, l * .5 + md * .5))[:, None]; c = c * (1 - gr) + lin(srgb('5a4a3a')) * gr; r = r - .08 * soc[:, 0]
        elif n == 'skin': c *= (.86 + .28 * md + .1 * (sm - .5))[:, None] * np.array([1, .97, .95]); rd = np.exp(-((P[:, 1] + .15) / .03) ** 2)[:, None]; c = c * (1 - .15 * rd) + lin(srgb('a35a48')) * .15 * rd
        elif n == 'lens':                                     # mirror-coated lens: warm at the bottom, blue-green above, dusty towards the frame
            zz = P[:, 2] - P[:, 2].min(); v_ = (zz / max(zz.max(), 1e-4))[:, None]; c = lin(srgb('8a6a3e')) * (1 - v_) + lin(srgb('3c5560')) * v_; mt = mt * 0 + .85; sm2 = ss(.5, .8, md * .7 + sm * .3); r = .07 + .22 * sm2 + .05 * md; c = c * (1 - .15 * sm2)[:, None]
        elif n == 'glass': r = r + .05 * md
        elif n in ('steel', 'brass'): c *= (.75 + .4 * md)[:, None]; r = r + .25 * (md - .4)
        if n in ('accent', 'patch'): c = c * (1 - .35 * ss(.45, .7, nL[m] * .6 + md * .4))[:, None]; r = r * 0 + .95
        if n in ('denim', 'plain'):                          # sewing: a sunk dark line with puckered cloth on both sides; then rain and street dirt
            d_ = np.full(len(P), 9., np.float32); z = P[:, 2]; ax_ = np.abs(P[:, 0]); body_ = pan > 0
            for sd, sg in (('Left', 1), ('Right', -1)):
                on = P[:, 0] * sg > (0 if n == 'denim' else .165)
                if n == 'denim':
                    s, ph, rr, L1, L = limb(P, H(sd + 'UpLeg'), H(sd + 'Leg'), H(sd + 'Foot')); ph = ph * sg; arc = np.maximum(rr, .03); q = np.minimum(np.abs(np.abs(ph) - 1.62) * arc, np.where(np.cos(ph) < -.3, np.abs(s - L1 * .30 - .25 * ph * rr), 9)); q = np.minimum(q, np.where((np.abs(ph - .95) < .75) & (s < .16), np.abs(s - .02 - .16 * (ph - .2) / 1.4), 9)); q = np.minimum(q, np.where((np.cos(ph) < -.25) & (s > .16) & (s < .31), np.abs(np.maximum(np.abs(np.abs(ph) - 2.35) * arc / .062, np.abs(s - .235) / .072) - 1) * .065, 9))
                else:
                    s, ph, rr, L1, L = limb(P, H(sd + 'Arm'), H(sd + 'ForeArm'), H(sd + 'Hand')); ph = ph * sg; arc = np.maximum(rr, .02); w9 = lambda a: np.arctan2(np.sin(a), np.cos(a)); q = np.minimum(np.abs(w9(ph + 1.75)) * arc, np.abs(s - .012 + .012 * np.cos(ph))); el = np.maximum(np.abs(s - L1) / .085, np.abs(w9(ph - np.pi)) * arc / .047); q = np.minimum(q, np.abs(el - .9) * .06); q = np.minimum(q, np.abs(s - L + .038)); on = on & (rr < .15); c = c * (1 - .22 * ss(1., .94, el) * on)[:, None]
                d_ = np.where(on & body_, np.minimum(d_, q), d_)
            if n == 'denim': d_ = np.where(z > .84, np.minimum(d_, np.abs(P[:, 0])), d_)
            else: d_ = np.where(ax_ < .19, np.minimum(d_, np.where(P[:, 1] < 0, np.abs(P[:, 0]), 9)), d_); d_ = np.where((ax_ < .19) & (P[:, 1] > 0), np.minimum(d_, np.abs(z - 1.40)), d_)
            sk = np.exp(-(d_ / .0032) ** 2); pk = np.exp(-((d_ - .009) / .005) ** 2) * (.35 + 1.1 * md); c = c * (1 - .62 * sk)[:, None]; c = c * (1 + .42 * pk)[:, None] + .004 * pk[:, None]
            blot = ss(.30, .76, fbm(P * [1, 1, .22], 9, 3, 77)); c = c * (.93 - .10 * blot)[:, None]   # rain runs: long and soft, down the cloth
            damp = ss(1.36, 1.46, z + .05 * (l - .5) + .03 * (md - .5)) if n == 'plain' else 0 * z; c = c * (1 - .34 * damp)[:, None]; r = r - .28 * damp
            if n == 'denim':
                kn = np.exp(-((z - .50) / .07) ** 2) * (P[:, 1] < 0); mud = np.clip(ss(.62, .08, z) * ss(.30, .70, md * .3 + l * .3 + .4 * ss(.55, .15, z)) + .6 * kn * ss(.25, .7, md) + .6 * ss(.70, .76, vnoise(P * 140, 81)) * ss(.42, .15, z), 0, 1); c = c * (1 - .5 * mud)[:, None] + lin(srgb('403c37')) * .5 * mud[:, None]
        if n == 'patch': c *= (1 - .55 * ((np.abs((P[:, 2] * 1000) % 13 - 6.5) < 2.4) & (np.abs(P[:, 0]) < .024)))[:, None]
        if n not in ('lens', 'glass', 'eye', 'skin'):                        # yard dust and splashes, heaviest at the boots, caught in cavities
            hgt = P[:, 2]; du = ss(.62, .0, hgt) * (.35 + .9 * md) * ss(.3, .62, l + .25 * sm) + (.04 if n in ('plain', 'denim') else .22) * ss(.55, .75, l) * (.4 + md) + .25 * g * md; du = np.clip(du, 0, .8) * (.75 if n in ('gun', 'plastic', 'steel') else 1) * (.35 if P[:, 0].min() < -.55 and n in ('gun', 'steel', 'poly', 'polyt', 'polymag') else 1); dc = lin(srgb('2a2620')); k_ = np.where(hgt < .17, .1 * du + .5 * ss(.56, .70, l * .35 + md * .45 + sm * .2) * ss(.15, .03, hgt) * (.45 if n in ('elastic', 'bungee') else 1), .4 * du)[:, None]; c = c * (1 - k_) + dc * k_; r = r + (.92 - r) * .6 * du; mt = mt * (1 - du)
        if n in ('denim', 'plain'): hem = ss(.22, .09, P[:, 2] + .10 * (l - .5) + .05 * (md - .5))[:, None]; c = c * (1 - .62 * hem) + lin(srgb('1d1915')) * .3 * hem; r = r - .22 * hem[:, 0]
        if n in ('leather', 'solew', 'rubber') and P[:, 2].max() < .4: r = np.clip(r - .22 * ss(.45, .7, l), .3, 1)
        col[m] += c * w[m][:, None]; rough[m] += r * w[m]; metal[m] += mt * w[m]; weave[m] += (BLUE[n] / .42 if n in BLUE else wv) * w[m]
    occ = np.clip(ao, 0, 1) ** 1.1 * (.35 + .65 * np.clip(cav, 0, 1)); occ = .26 + .74 * occ; col *= (.5 + .5 * ss(.1, .8, cav))[:, None]
    nrm[bad] = (0, 0, 1); nrm /= np.linalg.norm(nrm, axis=2, keepdims=True) + 1e-6; flip = lambda a: a[::-1]; q = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8); os.makedirs(OUT, exist_ok=True)
    b = np.where(metal > .3, .5 + .5 * metal, .42 * weave * (1 - metal))   # cloths in BLUE carry their class instead
    Image.fromarray(flip(q(unlin(col)).reshape(T, T, 3))).save(f'{OUT}/{kind}_c.webp', quality=90, method=6); Image.fromarray(flip(q(nrm * .5 + .5))).save(f'{OUT}/{kind}_n.webp', quality=93, method=6, use_sharp_yuv=True)
    o = q(np.stack([occ, np.clip(rough, .04, 1), b], 1)).reshape(T, T, 3); Image.fromarray(flip(o)).save(f'{OUT}/{kind}_m.webp', quality=90, method=6, use_sharp_yuv=True); 
    for x in 'cnm': im = Image.open(f'{OUT}/{kind}_{x}.webp').convert('RGB').resize((T // 2, T // 2), Image.BOX); im.save(f'{OUT}/{kind}_s_{x}.webp', quality=86, method=6)
    print(kind, T, [os.path.getsize(f'{OUT}/{kind}_{x}.webp') // 1024 for x in 'cnm'], 'KB')
for k in sys.argv[1:]: run(k)
