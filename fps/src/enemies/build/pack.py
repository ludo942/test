"""Writes the meshes and skeleton as compact binaries. Game space: Y up, facing -Z; every bone rests with identity rotation."""
import os, sys, json, pickle, struct, numpy as np
WORK, HERE = os.environ['WORK_DIR'], os.path.dirname(os.path.abspath(__file__)); OUT = f'{HERE}/../assets'; V, F, G, J, NAMES, W = pickle.load(open(f'{WORK}/body.pkl', 'rb')); SOLE = .0195
ax = lambda p: np.stack([-p[..., 0], p[..., 2], p[..., 1]], -1); lift = np.array([0, SOLE, 0])
def pad(b): return b + b'\0' * (-len(b) % 4)
def pack(kind):
    d = pickle.load(open(f'{WORK}/{kind}.pkl', 'rb')); names = d['lods'][0]['bones']; order = []
    def visit(n): order.append(n); [visit(c) for c in NAMES if J[c]['parent'] == n]
    visit('Hips'); order += ['weapon', 'mag']; rm = np.array([order.index(n) for n in names]); gp = ax(np.array(d['gunrest'])) + lift; P = {a: (ax(np.array(b)) + lift - gp).round(5).tolist() for a, b in d['points'].items()}
    bones = [{'n': n, 'p': order.index(J[n]['parent']) if n in J and J[n]['parent'] else (order.index('weapon') if n == 'mag' else -1), 'h': (ax(np.array(J[n]['head'])) + lift).round(5).tolist() if n in J else (gp + (np.array(P['mag']) if n == 'mag' else 0)).round(5).tolist()} for n in order]
    write(kind, d['lods'], bones, P, d, rm, order); write(kind + '_s', d['lods'][2:], bones, P, d, rm, order)   # phones never load the two dense levels
def write(kind, lods, bones, P, d, rm, order):
    H, B = {'bones': bones, 'points': P, 'dens': d['dens'], 'lods': []}, b''
    for l in lods:
        p = ax(l['pos']) + lift; lo, hi = p.min(0), p.max(0); q = lambda a, s: np.clip(np.round(a * s), -s, s); n = ax(l['nrm']); t = ax(l['tan'][:, :3]); w = np.round(l['w'] * 255).astype(int); w[:, 0] += 255 - w.sum(1); I = l['idx'].reshape(-1, 3); e = {'v': len(p), 'i': len(l['idx']), 'lo': lo.tolist(), 'hi': hi.tolist(), 'o': len(B)}
        for a in (((p - lo) / (hi - lo) * 65535).round().astype('<u2'), np.column_stack([q(n, 127), 0 * n[:, 0]]).astype('i1'), np.column_stack([q(t, 127), l['tan'][:, 3] * 127]).astype('i1'), np.clip((l['uv'] * (1, -1) + (0, 1)) * 65535, 0, 65535).round().astype('<u2'), w.astype('u1'), rm[l['j']].astype('u1'), l['idx'].astype('<u2' if len(p) < 65536 else '<u4')): B += pad(a.tobytes())
        H['lods'].append(e)
    h = pad(json.dumps(H).encode().ljust((len(json.dumps(H)) + 3) // 4 * 4)); open(f'{OUT}/{kind}.bin', 'wb').write(struct.pack('<I', len(h)) + h + B); print(kind, len(B) // 1024, 'KB', [len(l['idx']) // 3 for l in lods])
if __name__ == '__main__':
    for k in sys.argv[1:]: pack(k)
