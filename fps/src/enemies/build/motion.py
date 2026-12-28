"""Turns CMU motion capture clips (BVH) into the one-stride tables of src/enemies/motion.js.
python3 -I motion.py CLIPDIR            prints what each clip holds
python3 -I motion.py CLIPDIR OUT walk=35_01 run=09_01   writes the tables
Lengths are in units of the leg (hip joint to ankle), so any soldier can wear them. Phase 0 is left foot strike; forward is -Z, left is -X."""
import sys, glob, os, json
import numpy as np
SCALE = 2.54 / 45                                   # CMU length unit in metres
N = 32

def rot(ax, a):
    c, s = np.cos(a), np.sin(a); o, l = np.zeros_like(a), np.ones_like(a)
    m = {'X': [[l, o, o], [o, c, -s], [o, s, c]], 'Y': [[c, o, s], [o, l, o], [-s, o, c]], 'Z': [[c, -s, o], [s, c, o], [o, o, l]]}[ax]
    return np.moveaxis(np.array(m), -1, 0)

def load(path):
    names, par, off, ch, stack = [], [], [], [], []
    with open(path, errors='replace') as f:
        for line in f:
            w = line.split()
            if not w: continue
            if w[0] in ('ROOT', 'JOINT'): names.append(w[1]); par.append(stack[-1] if stack else -1); cur = len(names) - 1; off.append([0, 0, 0]); ch.append([])
            elif w[0] == 'End': cur = None
            elif w[0] == '{': stack.append(cur if cur is not None else -2)
            elif w[0] == '}': stack.pop(); 
            elif w[0] == 'OFFSET' and stack[-1] >= 0: off[stack[-1]] = [float(x) for x in w[1:4]]
            elif w[0] == 'CHANNELS': ch[stack[-1]] = w[2:]
            elif w[0] == 'Frame': dt = float(w[2]); break
        D = np.array([[float(x) for x in l.split()] for l in f if l.strip()])
    P, R, k = {}, {}, 0
    for i, n in enumerate(names):
        T = np.array(off[i])[None].repeat(len(D), 0).astype(float); r = np.eye(3)[None].repeat(len(D), 0)
        for c in ch[i]:
            v = D[:, k]; k += 1
            if c.endswith('position'): T[:, 'XYZ'.index(c[0])] = v
            else: r = r @ rot(c[0], np.radians(v))
        if par[i] < 0: P[n], R[n] = T, r
        else: q = names[par[i]]; P[n] = P[q] + np.einsum('nij,nj->ni', R[q], T); R[n] = R[q] @ r
    O = dict(zip(names, off)); stand = -(O['LHipJoint'][1] + O['LeftUpLeg'][1] + O['LeftToeBase'][1]) + np.linalg.norm(O['LeftLeg']) + np.linalg.norm(O['LeftFoot'])
    return {n: p[1:] * SCALE for n, p in P.items()}, {n: r[1:] for n, r in R.items()}, dt, stand * SCALE

def smooth(x, k=5):
    p = np.concatenate([x[:1].repeat(k, 0), x, x[-1:].repeat(k, 0)]); w = np.hanning(2 * k + 1); w /= w.sum()
    return np.stack([np.convolve(p[:, i], w, 'valid') for i in range(x.shape[1])], 1)

def study(path):
    P, R, dt, stand = load(path); F = len(P['Hips']); best = None
    foot = [smooth(P[s + 'ToeBase'], 3) for s in ('Left', 'Right')]; g = np.percentile(np.concatenate(foot)[:, 1], 2)
    vel = [np.gradient(f, dt, axis=0) for f in foot]; hip = P['Hips']; sp = np.hypot(*np.gradient(smooth(hip, 12), dt, axis=0)[:, [0, 2]].T)
    on = [(np.hypot(v[:, 0], v[:, 2]) < np.maximum(.8, .3 * sp)) & (f[:, 1] < g + .06) for f, v in zip(foot, vel)]
    def strikes(o):
        st = [i for i in range(1, F) if o[i] and not o[i - 1]]; return [s for k, s in enumerate(st) if not k or s - st[k - 1] > .25 / dt]
    # a stride may start on either foot: one that starts on the right is turned by half a cycle in table()
    for a, b, half in [(*q, k) for k in (0, 1) for st in [strikes(on[k])] for q in zip(st, st[1:])]:
        if not .4 < (b - a) * dt < 1.6 or a < 3 or b > F - 3: continue
        d = hip[b] - hip[a]; L = np.hypot(d[0], d[2]); d = d / L; yaw = np.arctan2(-d[0], -d[2]); Q = rot('Y', np.array([-yaw]))[0]
        dur = (b - a) * dt; f = np.linspace(a, b, N + 1); i = np.floor(f).astype(int); u = f - i; i2 = np.minimum(i + 1, F - 1)
        samp = lambda x: (x[i].T * (1 - u) + x[i2].T * u).T
        mid = lambda x: samp(x) @ Q.T
        H = mid(smooth(hip, 2)); base = H[0] + np.outer(np.linspace(0, 1, N + 1), H[-1] - H[0]); base[:, 1] = g; base[:, [0, 2]] += (H - base).mean(0)[[0, 2]]
        T = np.diag([-1., 1, -1]);                                            # rest pose of the clips faces +Z
        Rl = lambda n: Q @ samp(R[n]) @ T
        ft = [mid(x) - base for x in foot]; ank = [mid(P[s + 'Foot']) - base for s in ('Left', 'Right')]
        leg = np.linalg.norm(P['LeftLeg'][0] - P['LeftUpLeg'][0]) + np.linalg.norm(P['LeftFoot'][0] - P['LeftLeg'][0])
        cl = {'dur': dur, 'speed': L / dur, 'leg': leg, 'stand': stand, 'hip': H - base, 'hr': Rl('Hips'), 'cr': Rl('Spine1'), 'foot': ft, 'ank': ank, 'on': [o[np.round(f).astype(int)] for o in on], 'seam': np.abs(np.concatenate([(x[-1] - x[0]) for x in ft])).max(), 'at': (a, b), 'half': half}
        cl['arms'] = [mid(P[s + 'Hand']) - H for s in ('Left', 'Right')]
        if best is None or cl['seam'] < best['seam']: best = cl
    return best

def ypr(M):                                                                 # M = Ry(yaw) Rx(pitch) Rz(roll)
    return np.stack([np.arctan2(M[:, 0, 2], M[:, 2, 2]), np.arcsin(-M[:, 1, 2]), np.arctan2(M[:, 1, 0], M[:, 1, 1])], 1)

def close(x):                                                               # spreads the seam over the whole stride
    x = np.asarray(x, float); d = x[-1] - x[0]; return (x - np.multiply.outer(np.linspace(-.5, .5, N + 1), d))[:N]

def table(c, sym=.6):
    if c['half']: roll = lambda x: np.roll(x, -N // 2, 0)
    else: roll = lambda x: x
    k = 1 / c['leg']; hp = close(c['hip']) * k; h = close(np.unwrap(ypr(c['hr']), axis=0)); s = close(np.unwrap(ypr(c['cr']), axis=0)); ft = [close(x) * k for x in c['foot']]
    pit = []
    for f, a in zip(c['foot'], c['ank']): d = f - a; pit.append(close(np.unwrap(np.arctan2(d[:, 1], np.hypot(d[:, 0], d[:, 2]) * np.where(d[:, 2] > 0, -1, 1)))))
    hp, h, s = roll(hp), roll(h), roll(s); ft = [roll(x) for x in ft]; pit = [roll(x) for x in pit]; on = [roll(o[:N]) for o in c['on']]
    mix = lambda x, f: x * (1 - sym / 2) + np.roll(x, -N // 2, 0) * np.array(f) * sym / 2
    hp = mix(hp, [-1, 1, 1]); h = mix(h, [-1, 1, -1]); s = mix(s, [-1, 1, -1]); A, B = ft; ft = [A * (1 - sym / 2) + np.roll(B, -N // 2, 0) * [-1, 1, 1] * sym / 2, B * (1 - sym / 2) + np.roll(A, -N // 2, 0) * [-1, 1, 1] * sym / 2]
    pit = [pit[0] * (1 - sym / 2) + np.roll(pit[1], -N // 2) * sym / 2, pit[1] * (1 - sym / 2) + np.roll(pit[0], -N // 2) * sym / 2]
    x0 = (ft[0][:, 0].mean() + ft[1][:, 0].mean()) / 2; z0 = (ft[0][:, 2].mean() + ft[1][:, 2].mean()) / 2; hp = hp - [hp[:, 0].mean(), c['stand'] * k, z0]; ft = [f - [x0, 0, z0] for f in ft]; h[:, :2] -= h[:, :2].mean(0); s -= s.mean(0)
    r = lambda x, n=3: np.round(x, n).tolist(); feet = []
    for i, (f, p, o) in enumerate(zip(ft, pit, on)):
        rest = np.median(p[o]) if o.any() else 0; p = np.arctan2(np.sin(p - rest), np.cos(p - rest)); feet.append({'p': r(f - [0, np.percentile(f[o, 1], 20), 0]), 'pitch': r(p), 'on': ''.join('1' if x else '0' for x in o)})
    return {'dur': round(c['dur'], 3), 'speed': round(c['speed'] * k, 3), 'hip': r(hp), 'hr': r(h), 'chest': r(s), 'feet': feet}

if __name__ == '__main__':
    clips = {os.path.basename(p)[:-4]: p for p in glob.glob(os.path.join(sys.argv[1], '**', '*.bvh'), recursive=True)}
    if len(sys.argv) < 3:
        for n, p in sorted(clips.items()):
            c = study(p)
            if not c: print(n, 'no clean stride'); continue
            t = ypr(c['cr']); h = ypr(c['hr']); print(f"{n} speed {c['speed']:.2f} dur {c['dur']:.2f} seam {c['seam']*100:.1f}cm bob {np.ptp(c['hip'][:,1])*100:.1f} lift {np.ptp(c['foot'][0][:,1])*100:.0f}/{np.ptp(c['foot'][1][:,1])*100:.0f} lean {np.degrees(t[:,1].mean()):.0f} twist {np.degrees(np.ptp(t[:,0])):.0f} hipyaw {np.degrees(np.ptp(h[:,0])):.0f} side {c['foot'][0][:,0].mean()*100:.0f}/{c['foot'][1][:,0].mean()*100:.0f} on {c['on'][0].sum()}/{c['on'][1].sum()} frames {c['at']}")
    else:
        out = {k: table(study(clips[v])) for k, v in (a.split('=') for a in sys.argv[3:])}
        with open(sys.argv[2], 'w') as f: f.write("// Strides captured on real people (CMU Graphics Lab Motion Capture Database, mocap.cs.cmu.edu). Built by build/motion.py: do not edit.\nexport const MOTION = " + json.dumps(out, separators=(',', ':')) + ';\n')
