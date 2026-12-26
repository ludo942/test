"""Road cars from a handful of measures: python car.py hatch|sedan|suv [preview]. Nothing here copies a real model."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from forge import *
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = HERE + '/../assets'; os.makedirs(OUT, exist_ok=True); HP = math.pi / 2
HATCH = dict(L=3.95, W=1.76, hw=.88, axle=(-1.24, 1.26), r=.315, tw=.205, sill=.2, top=[(-1.98, .70), (-1.72, .80), (-1.3, .885), (-.92, .945), (.1, .955), (1.2, .99), (1.98, .985)], nose=(.74, 2.9), tail=(.42, 3.4), cab=(-1, -.2, 1.3, 1.8), belt=.95, roof=1.48, rw=.6, pB=(.46, .515), pC=.86, boot=False, big=False, near=9400, far=.2)
SEDAN = dict(L=4.6, W=1.84, hw=.92, axle=(-1.42, 1.38), r=.335, tw=.225, sill=.2, top=[(-2.3, .69), (-2, .785), (-1.4, .88), (-.95, .94), (.4, .955), (1.6, .995), (2.1, 1.0), (2.3, .965)], nose=(.8, 2.9), tail=(.6, 3.2), cab=(-1.02, -.14, 1.0, 1.74), belt=.94, roof=1.43, rw=.6, pB=(.41, .465), pC=.87, boot=True, big=False, near=9400, far=.2)
SUV = dict(L=4.7, W=1.95, hw=.97, axle=(-1.46, 1.42), r=.42, tw=.32, sill=.32, top=[(-2.35, .97), (-2.1, 1.045), (-1.4, 1.10), (-1, 1.13), (0, 1.135), (1.7, 1.17), (2.35, 1.15)], nose=(.5, 3.6), tail=(.3, 4), cab=(-1.06, -.36, 1.74, 2.14), belt=1.13, roof=1.78, rw=.71, pB=(.33, .38), pC=.95, pQ=(.66, .71), boot=False, big=True, near=9000, far=.2)
VAN = dict(L=5.2, W=2.02, hw=1.01, axle=(-1.75, 1.5), r=.35, tw=.24, sill=.24, top=[(-2.6, .92), (-2.35, 1.05), (-1.95, 1.17), (-1.5, 1.21), (2.6, 1.22)], nose=(.62, 3), tail=(.14, 5), cab=(-1.95, -1.12, 2.5, 2.56), belt=1.2, roof=2.2, rw=.87, pB=(.235, .255), pC=1, boot=False, big=False, van=True, near=6400, far=.3)
SPEC = dict(van=VAN, hatch=HATCH, sedan=SEDAN, suv=SUV)

class Car:
    def __init__(s, k): s.k = k; s.van = False; s.__dict__.update(SPEC[k]); s.H = s.L / 2; s.outline(); s.side = s.cab[3] - s.cab[0]; s.zB = s.cab[0] + .16 + (s.pB[0] + s.pB[1]) / 2 * (s.side - .26); s.zD = s.cab[0] + .22
    def outline(s, n=4000):
        H, hw = s.H, s.hw; t = np.linspace(0, HP, 700); D, p = s.nose; f = np.stack([hw * np.sin(t) ** (2 / p), -H + D * (1 - np.cos(t) ** (2 / p))], -1); D2, p2 = s.tail; r = np.stack([hw * np.sin(t[::-1]) ** (2 / p2), H - D2 * (1 - np.cos(t[::-1]) ** (2 / p2))], -1); z = np.linspace(-H + D, H - D2, 400)[1:-1]; P = np.concatenate([f, np.stack([np.full(len(z), hw), z], -1), r]); P[:, 0] *= 1 - .02 * (P[:, 1] / H) ** 2 - .012 * smooth(.2, 1, np.abs(P[:, 1]) / H)
        d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; s.len = d[-1]; s.A = np.linspace(0, s.len, n); s.PX, s.PZ = np.interp(s.A, d, P[:, 0]), np.interp(s.A, d, P[:, 1]); tx, tz = np.gradient(s.PX), np.gradient(s.PZ); l = np.hypot(tx, tz); k = np.ones(41) / 41; pad_ = lambda v, m: np.convolve(np.r_[(v[20:0:-1] * m), v, (v[-2:-22:-1] * m)], k, 'valid'); s.NX, s.NZ = pad_(tz / l, -1), pad_(-tx / l, 1); s.NX[0] = s.NX[-1] = 0
    def at(s, a): return np.interp(a, s.A, s.PX), np.interp(a, s.A, s.PZ), np.interp(a, s.A, s.NX), np.interp(a, s.A, s.NZ)
    def arc(s, z): return np.interp(z, s.PZ, s.A)
    def arcx(s, x, rear=False): i = np.argmax(s.PX); return s.len - np.interp(x, s.PX[:i:-1], s.len - s.A[:i:-1]) if False else (np.interp(x, s.PX[:i], s.A[:i]) if not rear else np.interp(-x, -s.PX[i:], s.A[i:]))
    def yl(s, z):                                            # shoulder line
        z = np.asarray(z, float); T = np.array(s.top); x, y = T[:, 0], T[:, 1]; m = np.gradient(y, x); i = np.clip(np.searchsorted(x, z) - 1, 0, len(x) - 2); h = x[i + 1] - x[i]; t = np.clip((z - x[i]) / h, 0, 1); return (2 * t ** 3 - 3 * t ** 2 + 1) * y[i] + (t ** 3 - 2 * t * t + t) * h * m[i] + (3 * t * t - 2 * t ** 3) * y[i + 1] + (t ** 3 - t * t) * h * m[i + 1]
    # ---- signed distances, positive inside the opening; x across, y up, z along, metres
    def lamp(s, x, y, z):
        # swept lamp: low and tall by the grille, thin where it runs into the wing
        if s.big: d = np.minimum.reduce([x - s.hw * .60, s.hw * .985 - x, y - (s.sill + .40), (s.sill + .575) - y, -s.H + .42 - z]); return d
        if s.van: t = s.yl(-s.H + .1) - .06; u = np.clip((x - s.hw * .58) / (s.hw * .4), 0, 1); return np.minimum.reduce([t + .05 * u - y, y - t + .20 - .05 * u, x - s.hw * .58 - .15 * (t - y), -s.H + .40 - z])
        u = np.clip((x - s.hw * .47) / (s.hw * .5), 0, 1) * .55 + smooth(-s.H + .1, -s.H + .62, z) * .45; top = s.yl(z) - .028 - .012 * u; h = .125 * (1 - u) ** .7 + .028; return np.minimum.reduce([top - y, y - (top - h), x - s.hw * .47 - .25 * (top - y), -s.H + .56 - z])
    def grille(s, x, y):
        yt = s.yl(-s.H)
        if s.big: return np.minimum(s.hw * .55 - x, np.minimum(y - (s.sill + .36), s.sill + .585 - y))
        return np.minimum((s.hw * .435 + .2 * (y - yt + .1)) - x, np.minimum(y - (yt - .128 + .02 * (x / .4) ** 2), yt - .038 - y))
    def intake(s, x, y): return np.minimum(s.hw * .60 - x - .35 * np.maximum(0, s.sill + .16 - y) , np.minimum(y - (s.sill + .045), s.sill + (.155 if not s.big else .13) - y))
    def fog(s, x, y): d = np.minimum((s.hw * .90 - x) , x - s.hw * .665 + .5 * (y - s.sill - .1)); return np.minimum(d, np.minimum(y - (s.sill + .055), s.sill + .20 - y))
    def tail_(s, x, y, z):
        if s.boot: return np.minimum.reduce([x - s.hw * .47, y - (s.belt - .15), (s.belt + .0) - y, z - (s.H - .42)])
        if s.van: return np.minimum.reduce([x - s.hw * .87, y - .72, 1.17 - y, z - (s.H - .14)])
        if s.big: return np.minimum.reduce([x - s.hw * .78, y - (s.sill + .38), s.belt - .05 - y, z - (s.H - .2)])
        return np.minimum.reduce([x - s.hw * .68 + .5 * np.maximum(0, .80 - y), y - .66, .955 - y, z - (s.H - .30)])
    def disp(s, a, y, z, x, nx, detail):
        """Metres outward of the painted sheet: recesses always, grooves only on the dense one."""
        h = (y - s.sill) / (s.yl(z) - s.sill); fr = (z < -s.H + .62); re = z > s.H - .45; R = s.r + .055; d = np.zeros(np.broadcast(a, y).shape); st = lambda v, w=.008: smooth(-w * .3, w, v)
        for c in s.axle: q = np.hypot(z - c, y - s.r - .012); d += .016 * smooth(R + .06, R + .005, q) * (nx > .5)                # lip of the arches
        if not s.big: d = d + np.where(fr, -.040 * st(s.intake(x, y), .02) - .014 * st(s.fog(x, y), .014) - .03 * st(s.grille(x, y), .01), 0); d += np.where(fr, .010 * smooth(.02, .0, np.abs(y - s.sill - .03)), 0)
        else: d = d + np.where(fr, -.04 * st(s.grille(x, y), .01) - .03 * st(s.intake(x, y), .012), 0)
        d += np.where(fr, -.02 * st(np.minimum(.275 - x, .062 - np.abs(y - s.plate[0])), .006), 0); d += np.where(re, -.022 * st(np.minimum(.29 - x, .075 - np.abs(y - s.plate[1])), .006), 0)
        side = nx > .8; ha = s.handles
        for zc in ha: e = np.hypot((z - zc) / .085, (y - (s.yl(z) - .135)) / .032); d += np.where(side, -.014 * smooth(1, .55, e), 0)                                                  # scoops behind the handles
        if detail:
            g = lambda v, w=.0030, k=.013: -k * smooth(w + .0022, w, np.abs(v)); mid = side & (y > s.sill + .1)
            for zc in s.gaps: d += np.where(mid & (y < s.belt + .05), g(z - zc), 0)
            d += np.where(side & (z > s.gaps[0]) & (z < s.gaps[-1]), g(y - s.sill - .1), 0); d += np.where((z < -s.H + .5) & (y < s.lampy - (.043 if not s.big else 0)), g(z + s.H - .305) * (nx > .6), 0); d += np.where(fr & (x > s.hw * .47) & (z < -s.H + .305), g(y - s.lampy + (.055 if not s.big else .012)), 0); d += np.where(re & (nx < .95), g(y - s.bump), 0) + np.where(side & (y < s.bump), g(z - s.H + .30), 0)
            if s.van: d += np.where(re & (y > s.sill + .2), g(x - .004, .0035) + g(x - s.hw * .84, .0035), 0) + np.where(mid & (z > s.gaps[1]) & (z < s.H - .2), g(y - s.belt + .30, .006, .008) + g(y - .55, .006, .008), 0)
            elif not s.boot: d += np.where(re & (y > s.bump), g(x - s.hw * .80, .0035), 0)
            else: d += np.where(re & (y > s.bump) & (nx < .8), g(x - s.hw * .50, .0035), 0)
            f = np.maximum(np.abs(z - (s.axle[1] - .0)) - .075, np.abs(y - s.belt + .13) - .075); d += np.where(side, g(f, .002, .008), 0)                                                                            # filler flap
            d += np.where(fr | re, 0, .0016 * (noise3(np.stack([z * 1.0, y * 1.3, z * 0], -1) if d.ndim == 2 else np.zeros((1, 3)), 5) - .5))
        return d
    def shell(s, step, detail):
        """Flanks and ends, then the bonnet, wings and boot lid, of the right-hand half."""
        n = int(s.len / step) + 1; m = max(10, int(.62 / step)); a = np.linspace(0, s.len, n); X, Z, NX, NZ = s.at(a); hh = np.linspace(0, 1, m); top = s.yl(Z); e = smooth(.25, .92, np.abs(NZ)); f = Z < 0
        sm = lambda T: (lambda q, v: np.convolve(np.pad(v, 24, mode='edge'), np.exp(-np.linspace(-2.2, 2.2, 49) ** 2) / np.exp(-np.linspace(-2.2, 2.2, 49) ** 2).sum(), 'valid'))(None, np.interp(np.linspace(0, 1, 800), *np.array(T).T))
        FL = sm([(0, .075), (.03, .035), (.09, .006), (.13, .004), (.17, .02), (.3, .024), (.45, .013), (.62, .004), (.735, -.004), (.76, .006), (.85, .018), (.93, .04), (1, .082)]); FR = sm([(0, .10), (.04, .045), (.09, .012), (.2, .0), (.5, .0), (.62, .008), (.72, .03), (.85, .055), (.94, .085), (1, .14)] if not s.big else [(0, .10), (.05, .04), (.12, .0), (.36, .0), (.42, .03), (.7, .035), (.9, .05), (1, .10)]); RE = sm([(0, .12), (.05, .05), (.13, .008), (.25, .0), (.44, .0), (.48, .03), (.56, .045), (.8, .05), (.95, .07), (1, .10)])
        tt = np.linspace(0, 1, 800); i = np.interp; I = i(hh, tt, FL)[None] * (1 - e[:, None]) + np.where(f[:, None], i(hh, tt, FR)[None], i(hh, tt, RE)[None]) * e[:, None]; Y = s.sill + (top[:, None] - s.sill) * hh[None]; aa = np.broadcast_to(a[:, None], Y.shape)
        def lay(Y, I): x, z = X[:, None] - NX[:, None] * I, Z[:, None] - NZ[:, None] * I; return x, z
        x, z = lay(Y, I); d = s.disp(aa, Y, z, x, np.broadcast_to(NX[:, None], Y.shape), detail); x, z = x + NX[:, None] * d, z + NZ[:, None] * d; P = np.stack([x, Y, z], -1); uv = np.stack([aa, Y], -1); body = grid(P, uv=uv).flip()
        # lid: rows run from the shoulder to the centre line
        k = max(8, int(.8 / step)); q = np.linspace(0, 1, k); q = 1 - (1 - q) ** 1.0; x0, z0 = X - NX * I[:, -1], Z - NZ * I[:, -1]; xl = x0[:, None] * (1 - q[None]); zl = np.broadcast_to(z0[:, None], xl.shape).copy(); w = np.maximum(x0, .05)[:, None]; cr = .028 + .03 * smooth(-s.H, -s.H + .5, zl) * (zl < 0) + .012 * (zl > 0); yl_ = top[:, None] + cr * (1 - (xl / w) ** 2) * smooth(0, .25, x0)[:, None]
        yl_ = yl_ + s.lidd(xl, zl, detail); lid = grid(np.stack([xl, yl_, zl], -1), uv=np.stack([zl + 0, xl + 5], -1)).flip()
        return body, lid
    def lidd(s, x, z, detail):
        b = s.cab[0] - .02; on = z < b; t = np.clip((z + s.H) / (b + s.H), 0, 1); xc = s.hw * (.30 + .26 * t); d = np.where(on, .010 * smooth(xc + .035, xc - .01, x) * smooth(0, .25, t), 0)
        if s.big: d += np.where(on, .012 * smooth(.012, 0, np.abs(x - .26) - .07) * smooth(.3, .35, t) * smooth(.8, .75, t), 0)
        if detail:
            g = lambda v, w=.0032, k=.014: -k * smooth(w + .0022, w, np.abs(v)); o = s.edge(x, z); d = d + np.where(on & (o > .075), g(x - s.hw * .8), 0) + np.where(on & (x < s.hw * (.49 if not s.big else .8) + .003), g(o - .078), 0) + np.where(np.abs(x) < s.hw * .8, g(z - b + .012), 0)
            if s.boot: d += np.where(z > s.cab[3] - .1, g(x - s.hw * .80) * (z < s.H - .1) + g(z - s.H + .1) * (x < s.hw * .8), 0)
        return d
    def edge(s, x, z):                                       # how far behind the front outline
        i = np.argmax(s.PX); return z - np.interp(np.clip(x, 0, s.PX[i] * .999), s.PX[:i], s.PZ[:i])
    # ---- cabin
    def cabin(s, step, detail, inset=0):
        lo, hi = -.10, 1.0; m = max(8, int(.62 / step)); T = np.linspace(lo, hi, m); f0, f1, r1, r0 = s.cab; base = s.hw - .115; n = int(s.len * .9 / step); u = np.linspace(0, 1, n); P = np.zeros((n, m, 3)); C = np.zeros((n, m, 2)); top = s.roof - .05
        for j, t in enumerate(T):
            zf, zr = f0 + (f1 - f0) * t, r0 + (r1 - r0) * t; w = base + (s.rw - base) * (max(t, 0) ** 1.15 if t > 0 else t); th = np.linspace(0, HP, 300); Df, pf, Dr, pr = .30, 2.5, .2, 3; A = np.stack([w * np.sin(th) ** (2 / pf), zf + Df * (1 - np.cos(th) ** (2 / pf))], -1); Q = np.stack([w * np.sin(th[::-1]) ** (2 / pr), zr - Dr * (1 - np.cos(th[::-1]) ** (2 / pr))], -1); O = np.concatenate([A, Q]); d = np.r_[0, np.cumsum(np.hypot(*np.diff(O, axis=0).T))]
            kf = np.interp(zf + Df, O[:300, 1], d[:300]); k = np.r_[0, d[299], d[300], d[-1]]; v = np.interp(u, (0, .24, .84, 1), k); P[:, j, 0] = np.interp(v, d, O[:, 0]); P[:, j, 2] = np.interp(v, d, O[:, 1]); P[:, j, 1] = s.belt - .02 + (top - s.belt + .02) * t; C[:, j, 0] = u; C[:, j, 1] = t
        P[..., 0] += .012 * np.sin(np.clip(T, 0, 1) * np.pi)[None] * (P[..., 0] > .3); uv = np.stack([u[:, None] * s.len * .9 + np.zeros(m), P[..., 1] + 10], -1); wall = grid(P, uv=uv)
        k = max(7, int(.62 / step)); q = np.linspace(0, 1, k); E = P[:, -1]; x = E[:, None, 0] * (1 - q[None]); z = np.broadcast_to(E[:, None, 2], x.shape); w = np.maximum(E[:, None, 0], .02); zc, zl = (f1 + r1) / 2, (r1 - f1) / 2; rise = .05 * (1 - np.abs(x / w) ** 3.2) * smooth(0, .3, E[:, 0])[:, None]; ends = np.clip(1 - ((z - zc) / (zl + .02)) ** 6, 0, 1); y = top + rise * (.25 + .75 * ends) + .02 * (1 - ((z - zc) / zl) ** 2) * (1 - np.abs(x / w) ** 3.2)
        if detail: y = y - .006 * smooth(.012, .006, np.abs(x - s.rw * .86))
        roof = grid(np.stack([x, y, z], -1), uv=np.stack([z + 20, x + 20], -1)); s._P, s._C = P, C; return wall.flip(), roof.flip(), P, C
    def panes(s, V):
        """Signed distances into the windscreen, the rear screen and the side windows."""
        f0, f1, r1, r0 = s.cab; top = s.roof - .05; h = top - s.belt + .02; t = (V[:, 1] - s.belt + .02) / h; zf, zr = f0 + (f1 - f0) * t, r0 + (r1 - r0) * t; base = s.hw - .115; w = base + (s.rw - base) * np.maximum(t, 0) ** 1.15; x, z = np.abs(V[:, 0]), V[:, 2]; ty, by = (.945 - t) * h, (t - .045) * h; soft = lambda *a: -.012 * np.log(sum(np.exp(-np.clip(v, -1, 1) / .012) for v in a))
        ws = soft(ty, by, w * .915 - x, zf + .215 - z); rs = soft(ty - .012, by - .03, w * .85 - x, z - zr + .15); sideL = zf + .275; sideR = zr - (.15 if not s.boot else .2); cut = [s.zB - .032, s.zB + .032]
        L = [soft(ty, by, z - sideL, cut[0] - z), soft(ty, by, z - cut[1], (sideR if not s.big else s.zQ - .03) - z)]
        if s.van: return [np.where(z < zf + .25, ws, -1), np.where(x > w * .93, L[0], -1)]
        if s.big: L.append(soft(ty, by, z - s.zQ - .03, sideR - z))
        g = x > w * .93; L = [np.where(g & (x > .3), v, -1) for v in L]; return [np.where(z < zf + .25, ws, -1), np.where(z > zr - .2, rs, -1)] + L

def build(k, F=None):
    s = Car(k); F = F or Forge(); s.plate = (s.sill + (.215 if not s.big else .2), s.sill + .33 if not s.boot else s.sill + .36); s.lampy = s.sill + (s.top[0][1] + .03 - s.sill) * .72; s.bump = s.sill + (s.yl(s.H) - s.sill) * .46; side = s.side; s.zQ = s.cab[0] + .16 + (.685) * (side - .26) if s.big else 0
    zr = min(s.axle[1] - s.r - .075, s.cab[3] - .45); s.gaps = [s.zD, s.zB] + ([zr if not s.big else s.zQ + .02] if k != 'hatch' else []) if not s.van else [s.zD, s.zB, s.zB + 1.22]; s.handles = [g - .15 for g in s.gaps[1:]]
    parts = {}
    for name, step, det in (('hi', .0048, True), ('lo', .011, False)):
        body, lid = s.shell(step, det); Ra = s.r + .055
        for c in s.axle: body, e = clip(body, np.where(body.V[:, 0] > s.hw * .72, np.hypot(body.V[:, 2] - c, body.V[:, 1] - s.r - .012) - Ra, 1)); body = body + with_uv(flange(body, e, .035, (1, 0, 0))) if det else body
        V = body.V; body, e = clip(body, np.where(V[:, 2] < -s.H + .7, -s.lamp(V[:, 0], V[:, 1], V[:, 2]), 1)); body = body + with_uv(flange(body, e, .03, (0, 0, -1)))
        b = s.cab[0]; wall, roof, P, C = s.cabin(step * 1.15, det); rims = []
        j = int(np.argmin(np.abs(C[0, :, 1] - .02))); zz, ww = P[:, j, 2], P[:, j, 0]; h = int(np.argmax(ww)); q = lid.V; iz = np.interp(q[:, 2], zz, ww, left=-9, right=-9) - .035 - q[:, 0]; lid, _ = clip(lid, -iz)
        for i in range(len(s.panes(wall.V[:3]))): wall, e = clip(wall, -s.panes(wall.V)[i]); rims.append(with_uv(flange(wall, e, .016)))
        for q in rims: wall = wall + q
        parts[name] = (body, lid, wall, roof)
    n = s.near; hb, hl, hw_, hr = parts['hi']; lb, ll, lw, lr = parts['lo']; log('skins', [len(m.F) for m in parts['hi']], [len(m.F) for m in parts['lo']])
    F.add('skin', hb + hl, lb + ll, True, 1.0, int(n * .25)); F.add('cab', hw_ + hr, lw + lr, True, .8, int(n * .095))
    # lamp housing: the same surface set back, mirrors and rings in it
    a0, a1 = 0, s.arc(-s.H + .6); a = np.linspace(a0, a1, 90); X, Z, NX, NZ = s.at(a); y = np.linspace(s.sill + .25, s.yl(-s.H + .5) + .02, 30); bk = grid(np.stack([X[:, None] - NX[:, None] * .085 + 0 * y, 0 * X[:, None] + y, Z[:, None] - NZ[:, None] * .085 + 0 * y], -1)).flip(); keep = lambda m: clip(m, s.lamp(np.interp(s.arc(np.minimum(m.V[:, 2] - .085, 9)), s.A, s.PX) * 0 + m.V[:, 0] + .03, m.V[:, 1], m.V[:, 2] - .07) + .035)[0]; bk = keep(bk); bk = clip(bk, s.yl(bk.V[:, 2] - .085) - .03 - bk.V[:, 1])[0]; F.add('chrome', bk, bk, True, 1.2, 40)
    em = []                                                                                                     # what glows: (mesh, colour)
    if s.big: spots = [(s.hw * .73, s.sill + .487, .072), (s.hw * .885, s.sill + .487, .05)]
    elif s.van: yt = s.yl(-s.H + .1); spots = [(s.hw * .70, yt - .15, .052), (s.hw * .84, yt - .13, .040)]
    else: yt = s.yl(-s.H + .2); spots = [(s.hw * .60, yt - .095, .046), (s.hw * .745, yt - .062, .036)]
    for x, y, r in spots:
        z = float(np.interp(s.arcx(x), s.A, s.PZ)) + .05; ry = 0; F.add('chrome', lathe([(r * .35, .03), (r * .7, .016), (r * 1.02, -.012), (r * 1.16, -.02), (r * 1.2, -.012), (r * 1.2, .02)], 40, (x, y, z), (HP, 0, 0)), lathe([(r * .35, .03), (r * 1.05, -.015), (r * 1.2, -.012)], 12, (x, y, z), (HP, 0, 0)), True, 1.6, near=True); em.append((lathe([(0, .012), (r * .5, .008), (r * .74, .0)], 12, (x, y, z - .012), (-HP, 0, 0)), (.82, .9, 1), 1))
    if not s.big and not s.van:
        q = np.linspace(s.arcx(s.hw * .53), s.arc(-s.H + .47), 12); X, Z, NX, NZ = s.at(q); up = s.yl(Z) - .046 - .012 * np.linspace(0, 1, 12); lowr = np.stack([X - NX * .035, up, Z - NZ * .035], -1); em.append((ribbon(lowr, .011), (.8, .9, 1), .8)); q = np.linspace(s.arc(-s.H + .40), s.arc(-s.H + .52), 4); X, Z, NX, NZ = s.at(q); em.append((ribbon(np.stack([X - NX * .03, s.yl(Z) - .062, Z - NZ * .03], -1), .02), (.9, .28, .03), .05))
    # tail lamps: painted red on the skin, bars glow
    q = np.linspace(s.arc(s.H - .24), s.arcx(s.hw * (.72 if not s.boot else .5), True), 9); X, Z, NX, NZ = s.at(q); yy = (s.belt - .06 if s.boot else (.90 if not s.big else s.belt - .12)); em.append((ribbon(np.stack([X - NX * .045, 0 * X + yy, Z - NZ * .045], -1), .022, True), (1, .02, .012), .5)); em.append((ribbon(np.stack([X - NX * .045, 0 * X + yy - .085, Z - NZ * .045], -1)[2:7], .03, True), (1, .02, .012), .35)) if not s.boot else None
    details(s, F); s.em = em; return s, F
def with_uv(m): return Mesh(m.V, m.F, np.zeros((len(m.F), 3, 2)) - 3 + m.V[m.F][:, :, [2, 1]] * .5)
def ribbon(P, h, rear=False): Q = np.stack([P - (0, h / 2, 0), P + (0, h / 2, 0)], 1); m = grid(Q); return m.flip()
def pair(F, mat, f, hi, lo, **k): F.add(mat, f(*hi), f(*lo), **k)

def details(s, F):
    H = s.H; on = lambda x, y, out=0, rear=False: (lambda a: (lambda X, Z, NX, NZ: (float(Z - out * NZ * 0 + out * NZ)))(*s.at(a)))(s.arcx(x, rear)); K = 'black'
    bx = lambda mat, size, p, r=(0, 0, 0), bev=.006, **k: F.add(mat, box(size, p, r, bev, 3), box(size, p, r), **k)
    cy = lambda mat, r, h, p, rt=(0, 0, 0), n=10, c=.003, **k: F.add(mat, cyl(r, h, 40, p, rt, c=min(c, r * .4, h * .4), k=2), cyl(r, h, n, p, rt), **k)
    tb = lambda mat, pts, r, n=8, k=5, **q: F.add(mat, tube(pts, r, 48, 14), tube(pts, r, n, k), **q)
    front = lambda x, y, d: np.array([x, y, float(np.interp(s.arcx(max(x, 1e-4)), s.A, s.PZ)) + d])
    # grille: bars and a carrier behind them
    if not s.big:
        yt = s.yl(-H); xs = np.linspace(0, s.hw * .425, 9)
        for i in range(4): y = yt - .112 + i * .019; tb('gloss' if i else 'metal', [front(x, y, .042 - .004 * i) for x in xs], .0065, 5, 4, mirror=True, dens=.7, near=i > 0)
        tb('metal', [front(x, yt - .045, .03) for x in xs], .006, 5, 4, mirror=True, near=True); F.add('metal', lathe([(.0, .006), (.026, .006), (.034, .0), (.034, -.012)], 40, (0, yt - .083, on(0, 0) + .012), (-HP, 0, 0)), lathe([(0, .006), (.034, .0)], 10, (0, yt - .083, on(0, 0) + .012), (-HP, 0, 0)))
        for i in range(3): y = s.sill + .07 + i * .03; tb('black', [front(x, y, .035) for x in np.linspace(0, s.hw * .56, 7)], .006, 4, 4, mirror=True, dens=.6, near=True)
        x, y = s.hw * .765, s.sill + .125; z = front(x, 0, .03)[2]; F.add('chrome', lathe([(0, .012), (.026, .008), (.036, .0), (.044, .004), (.05, -.012)], 40, (x, y, z), (-HP, 0, 0)), lathe([(0, .01), (.036, .0), (.05, -.012)], 10, (x, y, z), (-HP, 0, 0)), mirror=True, near=True)
        tb('black', [front(x, s.sill + .012, .07) for x in np.linspace(0, s.hw * .80, 12)], .014, 8, 4, mirror=True)
    # plates' carriers, exhaust, tow eye, reflectors
    bx(K, (.53, .118, .018), (0, s.plate[0], on(0, 0) + (.012 if not s.big else .02))); bx('white', (.52, .11, .006), (0, s.plate[1], H - .014 - (.012 if s.boot else 0))); bx(K, (.3, .03, .03), (0, s.plate[1] + .078, H - .01), near=True)
    cy('metal', .03, .16, (s.hw * .55, s.sill + .005, H - .16), (HP, 0, 0), 9); bx('red', (.11, .035, .012), (s.hw * .7, s.sill + .13, on(s.hw * .7, 0, 0, True) - .0), (0, .35, 0), mirror=True, near=True)
    # mirrors
    zx = s.cab[0] + .34; xb = s.hw - .13; m = lambda k, j: (lambda th, ph: grid(np.stack([np.sign(np.cos(th)) * np.abs(np.cos(th)) ** .7 * np.cos(ph) ** .6 * .1, np.sign(np.sin(th)) * np.abs(np.sin(th)) ** .7 * np.cos(ph) ** .6 * .066, -np.sin(ph) * .085 + 0 * th], -1), True))(np.linspace(0, 2 * np.pi, k, endpoint=False)[:, None], np.linspace(0, HP * .98, j)[None]).flip()
    p = (xb + .20, s.belt + .075, zx); F.add('body', m(48, 14).move(p, (0, -.12, 0)), m(12, 4).move(p, (0, -.12, 0)), mirror=True); q = lambda k: slab([(np.sign(math.cos(a)) * abs(math.cos(a)) ** .7 * .092, np.sign(math.sin(a)) * abs(math.sin(a)) ** .7 * .058) for a in np.linspace(0, 6.2832, k, endpoint=False)], .012).move(np.array(p) + (0, 0, -.008), (HP, -.12, 0)); F.add('mirror', q(40), q(12), mirror=True); tb(K, [(xb - .02, s.belt + .02, zx), (xb + .06, s.belt + .03, zx), (xb + .14, s.belt + .05, zx - .02)], .024, 4, 6, mirror=True)
    # handles, wipers, aerial, belt trims, sills
    for zc in s.handles: x = s.hw + .004; y = float(s.yl(zc)) - .13; tb('body', [(x - .02, y, zc - .095), (x + .012, y + .004, zc - .07), (x + .016, y + .004, zc + .06), (x - .02, y, zc + .092)], .0125, 5, 5, mirror=True, dens=1.2); cy('metal', .012, .01, (x - .008, y + .002, zc + .125), (0, 0, HP), 7, mirror=True, near=True)
    f0, f1 = s.cab[0], s.cab[1]; sl = lambda t, x: np.array([x, s.belt + .02 + (s.roof - s.belt - .05) * t, f0 + (f1 - f0) * t + .30 * (1 - max(0, 1 - (abs(x) / (s.hw - .1)) ** 2.5) ** .4) - .02])
    for x0, x1 in ((-.02, -.60), (.56, .02)): tb(K, [sl(.02, x0) + (0, .0, -.02), sl(.07, (x0 + x1) / 2)], .008, 3, 4, near=True); tb(K, [sl(.045, x0 + .06 * 0), sl(.085, (x0 + x1) / 2), sl(.06, x1)], .0065, 5, 4)
    bx(K, (.03, .045, .11), (0, s.roof + .012, s.cab[2] - .06), (.25, 0, 0), .012); tb(K, [(s.hw - .105, s.belt + .003, zx - .1), (s.hw - .108, s.belt + .006, s.cab[3] - .5), (s.hw - .13, s.belt + .01, s.cab[3] - .28)], .009, 6, 4, mirror=True)
    if s.van: tb(K, [(s.hw - .01, .60, s.zB + 1.4), (s.hw - .01, .60, 2.3)], .02, 2, 4, mirror=True)
    elif not s.boot: bx('body' if not s.big else K, (s.rw * 1.75, .024, .17), (0, s.roof - .046, s.cab[2] + .035), (.16, 0, 0), .01); bx('red', (.26, .012, .008), (0, s.roof - .060, s.cab[2] + .12), near=True)
    # below and inside
    bx(K, (s.hw * 1.72, .03, s.axle[1] - s.axle[0] - 2 * s.r - .2), (0, s.sill + .015, (s.axle[0] + s.axle[1]) / 2)); bx(K, (s.hw * 1.1, .03, s.L - .5), (0, s.sill + .02, 0), dens=.4); W = s.hw - .10; f = s.sill + .05; bx('cloth', (W * 1.9, .02, s.cab[3] - s.cab[0] + .2), (0, f, .35), near=False)
    for q in s.axle:
        R = s.r + .075; P = lambda n: np.linspace(-.25, math.pi + .25, n); g = lambda n: grid(np.stack([np.stack([np.full(n, x), s.r + .012 + np.sin(P(n)) * R, q - np.cos(P(n)) * R], -1) for x in (s.hw - .015, s.hw - .30)], 1)); F.add(K, g(30), g(9), mirror=True, dens=.4); bx(K, (.02, R + s.r - s.sill, R * 1.9), (s.hw - .30, (R + s.r + s.sill) / 2, q), mirror=True, dens=.3)
    g = lambda n: grid(np.stack([np.stack([np.full(n, W - .02), np.full(n, y), np.linspace(s.cab[0] - .05, s.cab[3], n)], -1) for y in (f, s.belt + .01)], 1)).flip(); F.add('cloth', g(3) , g(2).flip().flip(), mirror=True, dens=.4)
    db = s.cab[0] + .02; bx('dash', (W * 1.9, .2, .42), (0, s.belt - .13, db + .16), (-.12, 0, 0), .05); bx('dash', (.34, .1, .2), (-.38, s.belt - .02, db + .28), (0, 0, 0), .04, near=True); tb('dash', [(-.38 + .17 * math.cos(t), s.belt - .06 + .155 * math.sin(t), db + .47 + .07 * math.sin(t)) for t in np.linspace(0, 6.283, 13)], .013, 13, 4, near=True); bx('cloth', (W * 1.9, .5, .03), (0, f + .25, s.cab[0] + .0))
    rows = [(.05, .39)] + [(.95 if s.k != 'suv' else .85, .41)] if not s.van else [(-.95, .42)]
    seat = lambda size, p, r, bv, n: F.add('seat', box(size, p, r, bv, 3), box(size, p, r, bv, 1), mirror=True, n=n)
    for z, x in rows: h0 = f + (.18 if not s.big else .30); seat((.46, .15, .5), (x, h0, z), (.1, 0, 0), .05, 24); seat((.45, .58, .14), (x, h0 + .32, z + .28), (.2, 0, 0), .05, 60); seat((.25, .15, .09), (x, h0 + .70, z + .36), (.12, 0, 0), .04, 60)
    bx('cloth', (W * 1.7, .02, .42), (0, s.belt - .04, s.cab[3] - .26), near=True)
    # under the bonnet and behind the bumper
    e0, e1 = -H + .42, s.cab[0] - .02; ym = s.sill + .1; hgt = s.belt * .36; bx(K, (s.hw * 1.5, .03, e1 - e0), (0, ym, (e0 + e1) / 2), dens=.4); bx('engine', (s.hw * .75, hgt * .8, (e1 - e0) * .5), (0, ym + hgt * .4, (e0 + e1) / 2), (0, 0, 0), .03, dens=.5, near=True); bx('metal', (s.hw * .45, .05, (e1 - e0) * .3), (0, ym + hgt * .84, (e0 + e1) / 2), dens=.5, near=True); bx(K, (.2, .18, .24), (s.hw * .55, ym + hgt * .5, e1 - .2), dens=.5, near=True); tb('black', [(-.2, ym + hgt * .7, e0 + .1), (-.45, ym + hgt * .75, e0 + .2), (-.5, ym + hgt * .6, e1 - .1)], .03, 6, 5, dens=.5, near=True)
    bx('metal', (s.hw * 1.15, .09, .05), (0, s.sill + .2, -H + .20), dens=.5); bx('engine', (s.hw * 1.05, .36, .03), (0, s.sill + .2, -H + .32), dens=.7); bx(K, (.08, .1, .3), (s.hw * .5, s.sill + .2, -H + .38), mirror=True, dens=.4, near=True)
    if s.big: armour(s, F, bx, cy, tb, front)

def armour(s, F, bx, cy, tb, front):
    """Bull bar, winch, bolted plates, lamp bar, snorkel, rack and what is tied to it."""
    H, K = s.H, 'black'
    bx(K, (1.7, .24, .18), (0, s.sill + .21, -2.42), (0, 0, 0), .035, dens=1.2); bx('metal', (.6, .13, .03), (0, s.sill + .22, -2.515)); cy('gloss', .035, .44, (0, s.sill + .225, -2.535), (0, 0, HP), 8); tb('rope', [(-.05, s.sill + .23, -2.57), (.0, s.sill + .16, -2.59), (.03, s.sill + .1, -2.58)], .012, 5, 5, near=True)
    for q in (.42,): tb(K, [(q, s.sill + .1, -2.5), (q, s.sill + .5, -2.54), (q, s.sill + .74, -2.53), (q - .1, s.sill + .81, -2.5)], .032, 9, 7, mirror=True); tb(K, [(q, s.sill + .45, -2.53), (q + .3, s.sill + .46, -2.49), (s.hw - .06, s.sill + .4, -2.38), (s.hw - .05, s.sill + .22, -2.35)], .027, 9, 6, mirror=True)
    for y in (.48, .81): tb(K, [(-.42, s.sill + y, -2.53), (.42, s.sill + y, -2.53)], .028, 2, 7)
    for i in range(6): bx(K, (.03, .22, .014), (-.45 + i * .18, s.sill + .475, -H + .02), near=True, dens=.6)
    bx('rust', (.035, .09, .12), (.55, s.sill + .2, -2.55), (0, 0, 0), .012, mirror=False); bx('red', (.06, .1, .006), (.79, s.sill + .2, -2.513), mirror=True, near=True)
    for z, l in ((-.36, .98), (.72, .98)):
        bx('plate', (.035, .60, l), (s.hw + .022, s.sill + .43, z), (0, 0, 0), .008, mirror=True, dens=1.2)
        for y in (.17, .43, .69):
            for q in (-.42, -.14, .14, .42):
                if y == .43 and abs(q) < .2: continue
                cy('metal', .015, .016, (s.hw + .045, s.sill + y, z + q), (0, 0, -HP), 6, mirror=True, near=True)
        bx('metal', (.03, .035, .18), (s.hw + .055, s.sill + .56, z + .3), (0, 0, 0), .01, mirror=True, near=True)
    bx('plate', (1.5, .34, .03), (0, s.belt + .02, -1.13), (-.75, 0, 0), .008); bx(K, (.18, .06, 2.4), (s.hw + .06, s.sill + .02, .05), (0, 0, 0), .015, mirror=True)
    for z in s.axle:
        P = lambda n: np.linspace(-.1, math.pi + .1, n); R = s.r + .07; g = lambda n: grid(np.stack([np.stack([np.full(n, x), s.r + .012 + np.sin(P(n)) * r, z - np.cos(P(n)) * r], -1) for x, r in ((s.hw - .02, R + .05), (s.hw + .035, R + .045), (s.hw + .05, R + .025), (s.hw + .045, R - .012), (s.hw - .02, R - .012))], 1)).flip(); F.add(K, g(40), g(10), mirror=True)
    for x in (-.42, -.14, .14, .42): p = (x, s.roof + .085, -.32); cy(K, .07, .06, p, (HP, 0, 0), 11); F.add('chrome', lathe([(0, -.02), (.03, -.012), (.055, .0), (.062, .003)], 36, (x, p[1], p[2] - .034), (-HP, 0, 0)), lathe([(0, -.02), (.062, .003)], 11, (x, p[1], p[2] - .034), (-HP, 0, 0)))
    bx(K, (1.1, .03, .04), (0, s.roof + .02, -.3), (0, 0, 0), .008); x = s.hw + .035; tb(K, [(x - .03, 1.0, -1.45), (x, 1.12, -1.26), (s.rw + .15, s.roof - .06, s.cab[1] - .02), (s.rw + .15, s.roof + .1, s.cab[1] + .02)], .036, 9, 7); bx(K, (.11, .13, .12), (s.rw + .15, s.roof + .13, s.cab[1] + .0), (0, 0, 0), .02)
    y = s.roof + .12
    for q in (1,): tb(K, [(.62, s.roof, -.1), (.62, y, -.06), (.62, y, 1.5), (.62, s.roof, 1.54)], .02, 10, 5, mirror=True)
    for z in (.1, .5, .9, 1.3): tb(K, [(-.62, y, z), (.62, y, z)], .015, 2, 5)
    F.add('canvas', tube([(-.5, y + .12, .22), (-.2, y + .125, .2), (.2, y + .12, .23), (.5, y + .12, .21)], [.085, .105, .1, .09], 40, 24), tube([(-.5, y + .12, .22), (0, y + .125, .21), (.5, y + .12, .21)], [.09, .105, .09], 4, 8)); 
    for x in (-.3, .3): tb('web', [(x, y + .12 + .115 * math.sin(t), .215 + .115 * math.cos(t)) for t in np.linspace(0, 6.283, 13)], .008, 11, 4, near=True)
    for x in (-.38, -.17): bx('olive', (.17, .36, .32), (x, y + .2, .64), (0, 0, 0), .03); bx(K, (.03, .03, .2), (x, y + .395, .64), (0, 0, 0), .01, near=True)
    bx('olive', (.52, .25, .42), (.26, y + .145, .68), (0, .06, 0), .012, dens=1.1); [bx('web', (.035, .26, .43), (xx, y + .145, .68), (0, .06, 0), .004, near=True) for xx in (.1, .42)]
    F.add('tyre', lathe([(.2, -.1), (.36, -.12), (.395, -.09), (.4, 0), (.395, .09), (.36, .12), (.2, .1)], 60, (0, 1.05, H + .11), (HP, 0, 0)), lathe([(.2, -.1), (.37, -.12), (.4, 0), (.37, .12), (.2, .1)], 14, (0, 1.05, H + .11), (HP, 0, 0))); cy('metal', .2, .05, (0, 1.05, H + .18), (HP, 0, 0), 10); bx(K, (1.7, .2, .16), (0, s.sill + .18, H + .02), (0, 0, 0), .03)

LOOK = {                                                                                       # colour, roughness, metal
    'black': (0x17181a, .68, 0), 'gloss': (0x0c0d0f, .28, .1), 'metal': (0x8d9194, .38, .8), 'chrome': (0xb9bdc0, .2, .9), 'white': (0xcfcdc4, .5, 0), 'red': (0x5e0d0a, .22, 0), 'mirror': (0x9aa4ac, .08, 1), 'cloth': (0x121316, .92, 0), 'dash': (0x141518, .74, 0), 'seat': (0x1d1f23, .9, 0), 'engine': (0x24262a, .6, .3), 'rust': (0x4a2415, .85, .1), 'plate': (0x26292b, .55, .2), 'rope': (0x6a5a40, .95, 0), 'canvas': (0x3f3527, .95, 0), 'web': (0x15161a, .85, 0), 'olive': (0x2c3225, .62, .1), 'tyre': (0x141414, .9, 0), 'rim': (0x7d8286, .34, .8), 'disc': (0x5e6062, .35, .9)}
def paint(s, F):
    """Colours, roughness and metal in one pass over the baked position, part, cavity and occlusion maps."""
    pos, part, cav, ao = F.maps(); n = pos.shape[0]; x, y, z = np.abs(pos[..., 0]), pos[..., 1], pos[..., 2]; col = np.zeros((n, n, 3), np.float32); rough = np.full((n, n), .7, np.float32); met = np.zeros((n, n), np.float32); mask = np.zeros((n, n), np.float32)
    for i, p in enumerate(F.parts):
        if p['mat'] in LOOK: q = part == i; h, r, m = LOOK[p['mat']]; col[q] = srgb(h); rough[q] = r; met[q] = m
    skin = F.mask('skin'); lid = skin & (y > s.yl(z) - .003); cab = F.mask('cab'); roof = cab & (y > s.roof - .046); body = F.mask('skin', 'cab', 'body'); col[body] = .93; mask[body] = 1; rough[body] = .24
    def lay(q, hexa, r, m=0): col[q] = srgb(hexa); rough[q] = r; met[q] = m; mask[q] = 0
    fr = skin & (z < -s.H + .62); re = skin & (z > s.H - .45); I = lambda v, w=0: v > w
    lay(fr & I(s.intake(x, y), -.008), 0x0b0c0d, .75); lay(fr & I(s.grille(x, y), -.006), 0x0b0c0d, .6)
    if not s.big: lay(fr & I(s.fog(x, y), -.006), 0x0f1012, .7)
    lay(fr & (y < s.sill + .035), 0x121314, .7); lay(re & (y < s.sill + .13) & (x < s.hw * .8), 0x121314, .72); lay(skin & (y < s.sill + (.055 if not s.big else .12)), 0x121314, .7)
    lay(re & I(s.tail_(x, y, z)), 0x8c100c, .14); lay(re & (np.abs(s.tail_(x, y, z)) < .006), 0x0d0d0e, .4); tl = re & I(s.tail_(x, y, z), .008); lay(tl & (np.abs(y - (.735 if not s.boot else s.belt - .115)) < .018) & (x > s.hw * .72), 0x8f8a82, .12)
    lay(fr & (np.abs(s.lamp(x, y, z)) < .007), 0x08090a, .35)
    if s.big: lay(skin & (np.abs(z - 0) < s.H) & (y < s.sill + .2), 0x15171a, .75)
    # window rubbers, black pillars between the doors, cowl under the windscreen
    P = pos.reshape(-1, 3).copy(); P[:, 0] = np.abs(P[:, 0]); D = np.max(np.stack(s.panes(P)), 0).reshape(n, n); lay(cab & (D > -.022), 0x0c0d0e, .55); side = cab & (x > .42) & (y > s.belt + .02) & (y < s.roof - .09); lay(side & (np.abs(z - s.zB) < .05), 0x0d0e10, .3)
    if s.big: lay(side & (np.abs(z - s.zQ) < .05), 0x0d0e10, .3)
    lay((lid | cab) & (z > s.cab[0] - .035) & (z < s.cab[0] + .5) & (y < s.belt + .035) & (y > s.belt - .06) & (z < s.cab[0] + .02 + .32 * smooth(.3, .8, x)), 0x0d0e0f, .8)
    # gaps, a dusty sill, road film behind the wheels, stone chips, scuffs, rust. Paint amount goes to the alpha channel, everything else to the colour, so the two add up at any filtering
    g = np.clip((cav - .55) / .4, 0, 1); p3 = pos; ar = s.arc(np.clip(z, -s.H, s.H)); i = np.argmax(s.PX); q = np.clip((z - s.PZ.min()) / 1e9, 0, 1); nx = np.abs(np.interp(np.where(z < 0, s.arcx(np.clip(x + .02, 0, s.PX.max())), s.arcx(np.clip(x + .02, 0, s.PX.max()), True)), s.A, s.NX)); nx = np.where(np.abs(z) < s.H - .5, 1, nx); G0 = np.where(lid, s.lidd(x, z, True) - s.lidd(x, z, False), s.disp(ar, y, z, x, nx, True) - s.disp(ar, y, z, x, nx, False)) * skin; line = np.clip(-G0 / .009, 0, 1)
    if s.van: gl = lambda v, w: smooth(w + .003, w, np.abs(v)); line = np.maximum(line, cab * (y > s.belt - .02) * (y < s.roof - .06) * np.maximum.reduce([gl(z - s.gaps[1], .004), gl(z - s.gaps[2], .004) * (z < 1.2), gl(z - s.H + .12, .004), .35 * gl(y - s.belt - .10, .008) * (z > s.gaps[1] + .06), .35 * gl(y - s.roof + .14, .008) * (z > s.gaps[1] + .06), .22 * gl((z - s.gaps[1] - .3) % .62 - .31, .012) * (z > s.gaps[2])]) * (x > .5))
    dk = (.30 + .70 * g) * (1 - .93 * line); f1 = fbm(p3, 3.1, 4, 3); f2 = fbm(p3, 21, 3, 9); f3 = noise3(p3 * (1, 1, .12), 60, 5); paint_ = mask * dk; col = np.where(body[..., None] & (mask[..., None] > 0), 0, col * (.5 + .5 * np.clip(cav * 1.25, 0, 1))[..., None])
    out = body | F.mask('black', 'plate', 'metal', 'olive', 'white', 'red'); wheel = sum(np.exp(-((z - c - .28) / .33) ** 2) for c in s.axle); h = (y - s.sill) / (s.belt - s.sill); low = 1 - smooth(.0, .40, h + .26 * (f1 - .5) - .16 * wheel); dust = np.clip(low * (.25 + .7 * f1), 0, 1) * out * .55; up = lid | roof; dust = np.maximum(dust, up * .06 * smooth(.35, .75, f1))
    dirt = srgb(0x4a4034); k = dust[..., None]; col = col * (1 - k) + dirt * k; paint_ = paint_ * (1 - dust) * (1 - .05 * f1 - .04 * f2); rough = rough * (1 - dust) + .9 * dust + body * .10 * (f1 - .5)
    chip = body & (mask > 0) & (((f2 > .80) & (z < -s.H + .55)) | ((f2 > .775) & (h < .22))); col[chip] = .30; paint_[chip] *= .25; rough[chip] = .6; sc = sum((np.abs(y - s.sill - y0 - k0 * z - .006 * np.sin(z * 9)) < .0022) & (z > z0) & (z < z1) for y0, k0, z0, z1 in ((.40, .04, -.2, .55), (.43, .03, -.05, .38), (.30, -.05, .3, .9), (.36, .0, -1.0, -.7))) > 0; sc &= skin & (mask > 0) & (f2 > .42); paint_[sc] *= .5; col[sc] += .14; mask = paint_
    b = F.mask('black', 'plate', 'olive', 'metal', 'rust', 'canvas'); e = smooth(.55, .8, f2) * smooth(.9, 1, cav) * b; col = col + (e * .035)[..., None]; col = col * (1 + .16 * (f1 - .5) + .10 * (f3 - .5) * b)[..., None]; ru = F.mask('metal', 'plate') * smooth(.57, .66, f1 * .6 + f2 * .4) * .7; k = ru[..., None]; col = col * (1 - k) + (col * .45 + srgb(0x4a2a18) * .45) * k; met = met * (1 - ru * .8); rough = rough * (1 - ru) + .85 * ru
    s_ = F.mask('seat'); col[s_] *= (.8 + .4 * f2[s_])[:, None]; a = np.clip(ao * 1.12, .06, 1); a = np.where(F.mask('chrome'), np.maximum(a, .6), a); a = np.where(F.mask('cloth', 'seat', 'dash'), a * .85, a); return np.clip(col, 0, 1), np.stack([a, np.clip(rough, .05, 1), np.clip(met, 0, 1)], -1), mask

def glass(s):
    """Each pane as a small grid with its own 0..1 coordinates."""
    out = None; wall, roof, P, C = s.cabin(.012, False); n, m = P.shape[:2]; N = normals(Mesh(P.reshape(-1, 3), wall.F)).reshape(n, m, 3); Q = P - N * .010; D = s.panes(P.reshape(-1, 3))
    for i, d in enumerate(D):
        d = d.reshape(n, m); ok = d > -.012; I, J = np.nonzero(ok); nu, nv = (9, 5) if i < 2 else (6, 5); js = np.linspace(J.min(), J.max(), nv).round().astype(int); rows = []
        for j in js: q = np.nonzero(ok[:, j])[0]; q = q if len(q) > 1 else np.nonzero(ok[:, min(max(j, J.min() + 1), J.max() - 1)])[0]; t = np.linspace(q.min() if i >= 2 or i == 1 else 0, q.max(), nu); a = np.floor(t).astype(int); b = np.minimum(a + 1, n - 1); w = (t - a)[:, None]; rows.append(Q[a, j] * (1 - w) + Q[b, j] * w)
        G_ = np.stack(rows, 1); uv = np.stack(np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing='ij'), -1)
        if i < 2: f = i == 0; L = G_ * (-1, 1, 1); G_ = np.concatenate([L[::-1][:-1], G_]) if f else np.concatenate([G_[:-1], L[::-1]]); G_[..., 0][nu - 1] = 0; k = 2 * nu - 1; uv = np.stack(np.meshgrid(np.linspace(0, 1, k), np.linspace(0, 1, nv), indexing='ij'), -1); parts = [(G_, uv)]
        else: parts = [(G_, uv), (G_[::-1] * (-1, 1, 1), uv)]
        for g_, u_ in parts:
            g = grid(g_, uv=u_).flip(); V = g.V[g.F].reshape(-1, 3); g2 = Mesh(g.V, g.F, g.uv); nr = normals(g2); e = dict(pos=g.V, nrm=nr, uv=u_.reshape(-1, 2), idx=g.F.ravel()); out = e if out is None else dict(pos=np.concatenate([out['pos'], e['pos']]), nrm=np.concatenate([out['nrm'], e['nrm']]), uv=np.concatenate([out['uv'], e['uv']]), idx=np.concatenate([out['idx'], e['idx'] + len(out['pos'])]))
    return out
def lamps(s):
    P, N, C, I = [], [], [], []; k = 0
    for m, c, g in [e for e in s.em if e]:
        for q in (m, m.mirror()): nn = normals(q); P.append(q.V); N.append(nn); C.append(np.broadcast_to(np.array(c) * g, q.V.shape)); I.append(q.F.ravel() + k); k += len(q.V)
    p = np.concatenate(P); return dict(pos=p, nrm=np.concatenate(N), col=np.concatenate(C), uv=np.zeros((len(p), 2)), idx=np.concatenate(I))
if __name__ == '__main__':
    k = sys.argv[1]; s, F = build(k); fast = 'fast' in sys.argv; F.bake(1024, 1 if fast else 2, .5, 16 if fast else 64); col, orm, mask = paint(s, F); full = F.mesh(); far = F.mesh(s.far, True); g = glass(s); l = lamps(s); write(f'{OUT}/{k}.bin', dict(near=full, far=far, glass=g, lamps=l), {'plate': s.plate})
    save(f'{OUT}/{k}_c.webp', col, 1024, 80, mask); save(f'{OUT}/{k}_m.webp', orm, 512, 80); save(f'{OUT}/{k}_n.webp', F.R['nrm'], 1024, 78)
    gl = [(Mesh(g['pos'], g['idx']), (.02, .03, .035), .45)] + [(m, tuple(np.array(c) * .9), 1) for m, c, _ in s.em if m] + [(m.mirror(), tuple(np.array(c) * .9), 1) for m, c, _ in s.em if m]; mp = (np.concatenate([col, mask[..., None]], -1), orm, F.R['nrm']); W = WORK
    preview(f'{W}/{k}_a.png', full, mp, (2.6, 1.35, -4.4), (0, .62, -.5), extra=gl); preview(f'{W}/{k}_b.png', full, mp, (-3.2, 1.6, 4.4), (0, .65, .4), extra=gl); preview(f'{W}/{k}_c.png', far, mp, (2.6, 1.35, -4.4), (0, .62, -.5), extra=gl)
    if 'dbg' in sys.argv:
        pos, part, cav, ao = F.maps(); x, y, z = np.abs(pos[..., 0]), pos[..., 1], pos[..., 2]; q = (part == 0) & (z > s.H - .45) & (s.tail_(x, y, z) > .01); print('tail', q.sum(), col[q].mean(0), mask[q].mean(), orm[q].mean(0), cav[q].mean(), z[q].min(), z[q].max())
