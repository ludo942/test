"""Garment detail on top of the cloth simulation: compression folds at the joints, seams, cuffs, and panel ids so camouflage breaks where cloth was cut."""
from forms import *
import pickle
V, F, G, J, NAMES, W = pickle.load(open(f'{WORK}/body.pkl', 'rb')); ss = smoothstep; TAU = 2 * math.pi
H = lambda n: np.array(J[n]['head'], float)
wrap = lambda a: (a + np.pi) % TAU - np.pi
def limb(P, a, b, c, fwd=(0, -1, 0)):
    """Two-segment limb coordinates: s metres from a, angle (0 = fwd, positive towards +X), radius, foot point on the axis."""
    L1, L2 = np.linalg.norm(b - a), np.linalg.norm(c - b); out = []
    for p, q, L in ((a, b, L1), (b, c, L2)):
        u = (q - p) / L; t = (P - p) @ u; r = P - p - t[:, None] * u; f = np.array(fwd, float); f -= u * (f @ u); f /= np.linalg.norm(f); s = np.cross(u, f); s *= np.sign(s[0]) or 1; out.append((t, np.arctan2(r @ s, r @ f), np.linalg.norm(r, axis=1), p + t[:, None] * u, r))
    k = ((P - b) @ ((b - a) / L1 + (c - b) / L2) > 0); w = lambda i: np.where(k if out[0][i].ndim == 1 else k[:, None], out[1][i], out[0][i]); s = np.where(k, L1 + out[1][0], out[0][0]); return s, w(1), w(2), w(3), w(4), L1, L1 + L2
class Folds:
    """Accumulates creases: a rounded ridge with a sharp valley under it, fading out round the limb."""
    def __init__(s, P, seed): s.P = P; s.r = np.random.default_rng(seed); s.h = np.zeros(len(P)); s.wob = fbm(P, 17, 3, seed) * .014; s.wid = 1 + .5 * fbm(P, 23, 2, seed + 9)
    def one(s, t, phi, t0, p0, span, slope, amp, w, curve=0.):
        d = wrap(phi - p0); c = t0 + slope * d + curve * d * d; x = (t - c + s.wob) / (w * s.wid); e = np.exp(-(np.abs(d) / span) ** 2.6); f = amp * e * (np.exp(-x * x) - .75 * np.exp(-((x - 1.25) / .5) ** 2) - .35 * np.exp(-((x + 1.5) / .8) ** 2)); s.h = np.where(np.abs(f) > np.abs(s.h), f * .8 + s.h * .35, s.h + f * .35)
    def many(s, n, t, phi, t0, t1, p0, pj, span, slope, amp, w, curve=0.):
        r = s.r
        for i in range(n): s.one(t, phi, t0 + (t1 - t0) * (i + .5 + r.uniform(-.32, .32)) / n, p0 + r.uniform(-pj, pj), span * r.uniform(.65, 1.25), slope * r.uniform(-1.2, 1.2) if slope >= 0 else -slope * r.uniform(.6, 1.3), amp * r.uniform(.65, 1.2), w * r.uniform(.75, 1.25), curve * r.uniform(.4, 1.4))
def groove(d, depth=.0016, w=.0022): return -depth * np.exp(-(d / w) ** 2) + depth * .55 * (np.exp(-((d - w * 2.1) / (w * .8)) ** 2) + np.exp(-((d + w * 2.1) / (w * .8)) ** 2))
def slim(n, a, f=()):
    """Takes the balloon out of the sleeves and calves."""
    a = np.array(a, float)
    if n == 'pants':                                  # the simulation leaves fine vertical ribs below the knee: iron them out, broad folds go on later
        E = np.array([(p[i], p[i - 1]) for p in f for i in range(len(p))]); dg = np.bincount(E.ravel(), minlength=len(a))[:, None]; k = (.55 * ss(.47, .40, a[:, 2]) * ss(.10, .15, a[:, 2]))[:, None]
        for _ in range(45): Q = np.zeros_like(a); np.add.at(Q, E[:, 0], a[E[:, 1]]); np.add.at(Q, E[:, 1], a[E[:, 0]]); a = a * (1 - k) + Q / dg * k
    for sd, sg in (('Left', 1), ('Right', -1)):
        if n == 'shirt':
            s, phi, r, f, rv, L1, L = limb(a, H(sd + 'Arm'), H(sd + 'ForeArm'), H(sd + 'Hand')); m = (a[:, 0] * sg > .17) & (r < .16); k = np.interp(s / L1, [-.1, .1, .4, .8, 1., 1.3, 1.9, 2.], [1.0, .96, .87, .86, .88, .84, .87, .95]); k = 1 + (k - 1) * ss(.175, .215, a[:, 0] * sg); a[m] = (f + rv * k[:, None])[m]
        else:
            s, phi, r, f, rv, L1, L = limb(a, H(sd + 'UpLeg'), H(sd + 'Leg'), H(sd + 'Foot')); m = (a[:, 0] * sg > 0) & (s > .12); k = np.interp(s / L1, [.25, .5, .9, 1.1, 1.5, 1.85, 2], [1, .97, .99, .99, .97, 1.05, 1]); a[m] = (f + rv * k[:, None])[m]
    return a
def tag(o, h, panel):
    for n, x in (('fold', h), ('panel', panel)): o.data.attributes.new(n, 'FLOAT', 'POINT').data.foreach_set('value', np.asarray(x, np.float32))
def trousers(o, seed, pads=True, blouse=1.):
    a = co(o).astype(float); n = normals(o); h = np.zeros(len(a)); panel = np.zeros(len(a)); tot = np.zeros(len(a))
    for sd, sg in (('Left', 1), ('Right', -1)):
        s, phi, r, f, rv, L1, L = limb(a, H(sd + 'UpLeg'), H(sd + 'Leg'), H(sd + 'Foot')); m = a[:, 0] * sg > 0; phi = phi * sg; D = Folds(a, seed + (sg > 0)); q = D.many   # phi: 0 front, + outside, pi back
        q(6, s, phi, L1 - .10, L1 + .10, np.pi, .5, 1.25, .025, .0098, .0115); q(4, s, phi, L1 + .05, L1 + .16, .4, 1.4, 1.0, .03, .0055, .010)
        q(4, s, phi, L1 + .16, L - .075, 0, 3.1, 1.5, .05, .0095, .021)                             # stacked above the boot
        q(5, s, phi, .02, .17, -.5, .5, 1.0, -.055, .0075, .012); q(4, s, phi, .10, .27, np.pi, .8, 1.0, .03, .0055, .012); q(4, s, phi, L1 - .22, L1 - .085, .6, 1.8, 1.0, .03, .0085, .012)
        mask = np.where(pads, 1 - .8 * np.exp(-((s - L1) / .085) ** 4) * (np.cos(phi) > -.2) - .55 * np.exp(-((np.abs(s - L1 - .005) - .073) / .016) ** 2), 1 - .3 * np.exp(-((s - L1) / .07) ** 2) * (np.cos(phi) > .3)).clip(.12, 1) * ss(L - .012, L - .04, s) * ss(-.06, .02, s) * ss(1.04, .97, a[:, 2])
        drape = fbm(a * [1, 1, .6], 9, 3, seed + 4) * .0065 * ss(L - .02, L - .08, s) * np.where(np.exp(-((s - L1) / .085) ** 4) > .4, .3, 1); arc = np.maximum(r, .03)
        g = groove((np.abs(phi) - 1.62) * arc, .002) * (s > .0) + groove((s - L1 * .30 - .25 * phi * r), .0013) * (np.cos(phi) < -.3)   # side seams and seat yoke
        g += .0012 * ss(.0, .003, .055 - np.abs(wrap(phi)) * arc) * (np.abs(s - L1) < .125) if not pads else 0
        bl = L - .088; bn = 1 + .32 * (fbm(a, 26, 2, seed + 7) - .5) * 2; g += (.017 if blouse else .005) * bn * np.exp(-((s - bl) / .036) ** 2) - (.005 if blouse else -.006) * np.exp(-((s - L + .034) / (.013 if blouse else .03)) ** 2)   # bloused over the boot top
        h = np.where(m, (D.h * mask + drape), h); tot = np.where(m, D.h * mask + drape + g, tot); panel = np.where(m, 1 + (sg > 0) + 2 * (np.abs(phi) > 1.62), panel)
    tot += groove(a[:, 0], .0018) * (a[:, 2] > H('LeftUpLeg')[2] - .06)
    setco(o, a + n * tot[:, None]); tag(o, h, panel); return o
def combat_shirt(o, seed):
    a = co(o).astype(float); n = normals(o); T = Folds(a, seed + 20); s0 = 1.5 - a[:, 2]; ph = np.arctan2(a[:, 0], -a[:, 1]); T.many(7, s0, ph, .1, .48, 0, 3.1, .9, .05, .005, .013); h = (T.h + fbm(a * [1, 1, .5], 13, 3, seed) * .004) * ss(.2, .16, np.abs(a[:, 0])) * ss(1.5, 1.4, a[:, 2]); tot = h.copy(); panel = np.where(a[:, 1] < -.03, 5., 6.)
    for sd, sg in (('Left', 1), ('Right', -1)):
        s, phi, r, f, rv, L1, L = limb(a, H(sd + 'Arm'), H(sd + 'ForeArm'), H(sd + 'Hand')); phi = phi * sg; m = (a[:, 0] * sg > .165) & (r < .15); D = Folds(a, seed + (sg > 0)); q = D.many
        # phi: 0 faces forward, + outwards/up, - towards the body. The elbow closes forwards and up.
        q(5, s, phi, -.005, .105, -1.7, .5, 1.25, -.045, .0105, .0110); q(3, s, phi, .0, .11, 1.0, .7, .9, .04, .0045, .012)
        q(6, s, phi, L1 - .095, L1 + .095, .2, .35, 1.35, .022, .0115, .0105); q(3, s, phi, L1 - .05, L1 + .06, np.pi, .5, .9, .03, .0045, .011)
        q(6, s, phi, L1 + .085, L - .05, 0, 3.1, 1.3, -.03, .0092, .0105); q(3, s, phi, .16, L1 - .08, 0, 3.1, 1.3, -.05, .0085, .0125); D.h *= 1 - .8 * np.exp(-((s - .135) / .034) ** 4)
        cu = L - .038; arc = np.maximum(r, .02); mask = ss(cu, cu - .02, s); drape = fbm(a * [1, 1, 1], 24, 3, seed + 6) * .0045 * mask
        band = .0022 * ss(cu, cu + .002, s) - .0012 * np.exp(-((s - cu - .005) / .0016) ** 2) - .0012 * np.exp(-((s - L + .007) / .0016) ** 2)
        el = np.maximum(np.abs(s - L1) / .085, np.abs(wrap(phi - np.pi)) * arc / .047); patch = .0014 * ss(1.0, .95, el) - .0011 * np.exp(-((el - .9) / .025) ** 2)
        g = groove(wrap(phi + 1.75) * arc, .0018) * mask + groove(s - .012 + .012 * np.cos(phi), .002) + patch + band; w = ss(.165, .20, a[:, 0] * sg)
        h = np.where(m, h * (1 - w) + (D.h * mask * (1 - .45 * ss(1, .9, el)) + drape) * w, h); tot = np.where(m, tot * (1 - w) + (D.h * mask * (1 - .45 * ss(1, .9, el)) + drape + g) * w, tot); panel = np.where(m & (s > .012), np.where(el < 1, 9., 7 + (sg > 0)), panel)
    setco(o, a + n * tot[:, None]); tag(o, h, panel); return o
def knit_folds(o, seed):
    a = co(o).astype(float); n = normals(o); D = Folds(a, seed); D.wob *= .35; ph = np.arctan2(a[:, 0], -(a[:, 1] + .04)); s = 1.70 - a[:, 2]; D.many(7, s, ph, .035, .14, 0, 1.0, .75, .018, .0030, .0052, .012); D.many(5, s, ph, .06, .15, 2.4, .9, .9, .02, .0028, .007); return D.h * ss(1.695, 1.665, a[:, 2])
