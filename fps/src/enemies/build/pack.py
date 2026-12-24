"""Writes the meshes, skeleton and locomotion clips as compact binaries. Game space: Y up, facing -Z; every bone rests with identity rotation."""
import os, sys, json, pickle, struct, numpy as np
WORK, HERE = os.environ['WORK_DIR'], os.path.dirname(os.path.abspath(__file__)); OUT = f'{HERE}/../assets'; V, F, G, J, NAMES, W = pickle.load(open(f'{WORK}/body.pkl', 'rb')); SOLE = .0195
ax = lambda p: np.stack([-p[..., 0], p[..., 2], p[..., 1]], -1); lift = np.array([0, SOLE, 0])
def pad(b): return b + b'\0' * (-len(b) % 4)
def pack(kind):
    d = pickle.load(open(f'{WORK}/{kind}.pkl', 'rb')); names = d['lods'][0]['bones']; order = []
    def visit(n): order.append(n); [visit(c) for c in NAMES if J[c]['parent'] == n]
    visit('Hips'); order += ['weapon', 'mag']; rm = np.array([order.index(n) for n in names]); gp = ax(np.array(d['gunrest'])) + lift; P = {a: (ax(np.array(b)) + lift - gp).round(5).tolist() for a, b in d['points'].items()}
    bones = [{'n': n, 'p': order.index(J[n]['parent']) if n in J and J[n]['parent'] else (order.index('weapon') if n == 'mag' else -1), 'h': (ax(np.array(J[n]['head'])) + lift).round(5).tolist() if n in J else (gp + (np.array(P['mag']) if n == 'mag' else 0)).round(5).tolist()} for n in order]
    H, B = {'bones': bones, 'points': P, 'dens': d['dens'], 'lods': []}, b''
    for l in d['lods']:
        p = ax(l['pos']) + lift; lo, hi = p.min(0), p.max(0); q = lambda a, s: np.clip(np.round(a * s), -s, s); n = ax(l['nrm']); t = ax(l['tan'][:, :3]); w = np.round(l['w'] * 255).astype(int); w[:, 0] += 255 - w.sum(1); I = l['idx'].reshape(-1, 3); e = {'v': len(p), 'i': len(l['idx']), 'lo': lo.tolist(), 'hi': hi.tolist(), 'o': len(B)}
        for a in (((p - lo) / (hi - lo) * 65535).round().astype('<u2'), np.column_stack([q(n, 127), 0 * n[:, 0]]).astype('i1'), np.column_stack([q(t, 127), l['tan'][:, 3] * 127]).astype('i1'), np.clip((l['uv'] * (1, -1) + (0, 1)) * 65535, 0, 65535).round().astype('<u2'), w.astype('u1'), rm[l['j']].astype('u1'), l['idx'].astype('<u2' if len(p) < 65536 else '<u4')): B += pad(a.tobytes())
        H['lods'].append(e)
    h = pad(json.dumps(H).encode().ljust((len(json.dumps(H)) + 3) // 4 * 4)); open(f'{OUT}/{kind}.bin', 'wb').write(struct.pack('<I', len(h)) + h + B); print(kind, len(B) // 1024, 'KB', P)
def clips():
    b = open(f'{HERE}/../../../public/assets/models/Soldier.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); bn = b[28 + n:]
    def acc(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; c = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]; return np.frombuffer(bn, '<f4', a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c).astype(float)
    def M(q): x, y, z, w = q / np.linalg.norm(q); return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    def Q(m): from scipy.spatial.transform import Rotation as R; q = R.from_matrix(m).as_quat(); return q * np.sign(q[3] or 1)
    N = j['nodes']; par = {c: i for i, x in enumerate(N) for c in x.get('children', [])}; nm = {i: x.get('name', '').split(':')[-1] for i, x in enumerate(N)}; sk = j['skins'][0]; ibm = acc(sk['inverseBindMatrices']); root = next(i for i, x in enumerate(N) if x.get('name') == 'Character'); Rr = M(np.array(N[root].get('rotation', [0, 0, 0, 1.]))); sc = N[root].get('scale', [1])[0]; bind = {}
    for i, a in zip(sk['joints'], ibm): m = np.linalg.inv(a.reshape(4, 4).T); r = m[:3, :3]; bind[nm[i]] = (Rr @ (r / np.cbrt(np.linalg.det(r))), Rr @ m[:3, 3])
    want = ['Hips', 'Spine', 'Spine1', 'Spine2', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase', 'LeftArm', 'RightArm']; nxt = {'UpLeg': 'Leg', 'Leg': 'Foot'}; out = {'bones': want, 'clips': {}}; unit = lambda v: v / np.linalg.norm(v)
    def align(n):                                    # my rest direction -> source bind direction, so both share one zero pose
        for a, c in nxt.items():
            if n in ('Left' + a, 'Right' + a):
                k = n.replace(a, c); u = unit(ax(np.array(J[k]['head']) - J[n]['head'])); v = unit(bind[k][1] - bind[n][1]); cr = np.cross(u, v); d = u @ v; K = np.array([[0, -cr[2], cr[1]], [cr[2], 0, -cr[0]], [-cr[1], cr[0], 0]]); return np.eye(3) + K + K @ K / (1 + d)
        return np.eye(3)
    AL = {n: align(n) for n in want}; legS = np.linalg.norm(bind['LeftUpLeg'][1] - bind['LeftLeg'][1]) + np.linalg.norm(bind['LeftLeg'][1] - bind['LeftFoot'][1]); L = lambda a, b: np.linalg.norm(np.array(J[a]['head']) - J[b]['head']); legT = L('LeftUpLeg', 'LeftLeg') + L('LeftLeg', 'LeftFoot'); k = legT / legS
    for a in j['animations']:
        if a['name'] not in ('Walk', 'Run'): continue
        ch = {(c['target']['node'], c['target']['path']): a['samplers'][c['sampler']] for c in a['channels']}; dur = max(acc(s['input'])[-1, 0] for s in a['samplers']); K = 32; rots, hips, feet = [], [], []
        for f in range(K):
            t = dur * f / K; W_ = {}
            def smp(i, p, d):
                s = ch.get((i, p)); 
                if not s: return np.array(N[i].get(p, d), float)
                T, v = acc(s['input'])[:, 0], acc(s['output']); e = min(np.searchsorted(T, t, 'right'), len(T) - 1); e0 = max(e - 1, 0); u = 0 if T[e] == T[e0] else np.clip((t - T[e0]) / (T[e] - T[e0]), 0, 1); y = v[e] * (1 if p != 'rotation' or v[e] @ v[e0] >= 0 else -1); return v[e0] * (1 - u) + y * u
            def world(i):
                if i == root: return Rr, np.zeros(3)
                if i not in W_: R0, p0 = world(par[i]); W_[i] = (R0 @ M(smp(i, 'rotation', [0, 0, 0, 1])), p0 + R0 @ smp(i, 'translation', [0, 0, 0]))
                return W_[i]
            idx = {v: i for i, v in nm.items()}; rots.append([Q(world(idx[n])[0] @ bind[n][0].T @ AL[n]).round(4).tolist() for n in want]); hips.append(world(idx['Hips'])[1] * k); feet.append([world(idx[s + 'ToeBase'])[1] * k for s in ('Left', 'Right')])
        hips = np.array(hips); feet = np.array(feet); y0 = (bind['Hips'][1] * k)[1]; rel = feet[:, :, 2] - hips[:, None, 2] * 0; st = [np.ptp(feet[:, i, 2]) for i in (0, 1)]; h = hips - hips.mean(0) * [1, 0, 1]; h[:, 1] -= y0
        v = np.gradient(np.concatenate([feet, feet, feet]), dur / K, axis=0)[K:2 * K, :, 2]; low = feet[:, :, 1] < np.sort(feet[:, :, 1], 0)[max(2, K // 6)] + .012; out['clips'][a['name'].lower()] = {'dur': round(float(dur), 4), 'rot': rots, 'hips': h.round(4).tolist(), 'feetY': feet[:, :, 1].round(3).tolist(), 'speed': round(float(np.median(v[low])), 3)}; print(a['name'], dur, 'stride', st, 'plant speed', np.median(v[low]), 'hips', h.min(0), h.max(0), 'drift', np.ptp(hips, 0))
    json.dump(out, open(f'{OUT}/clips.json', 'w'), separators=(',', ':'))
if __name__ == '__main__':
    clips()
    for k in sys.argv[1:]: pack(k)
