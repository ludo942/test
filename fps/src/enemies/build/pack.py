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
    d['lods'] = [tinted(l, kind) if 'suv' in l else l for l in d['lods']]; write(kind, d['lods'], bones, P, d, rm, order); write(kind + '_s', d['lods'][2:], bones, P, d, rm, order)   # phones never load the two dense levels
def tinted(l, kind):
    """Corner colours of the far level, taken from the painted atlas and cut down to a small palette so that corners of one colour share a vertex."""
    from PIL import Image; rd = lambda x: np.asarray(Image.open(f'{OUT}/{kind}_{x}.webp').convert('RGB'), np.float32) / 255; C, M = rd('c') ** 2.2, rd('m'); T = len(C); uv = l['suv']; x, y = np.clip((uv[..., 0] * T).astype(int), 0, T - 1), np.clip(((1 - uv[..., 1]) * T).astype(int), 0, T - 1)
    c = np.median(C[y, x], 1) * (.45 + .55 * np.median(M[y, x, 0], 1))[:, None]; f = c.reshape(-1, 3, 3).mean(1); s = f ** .4545; bl = np.median(M[y, x, 2], 1).reshape(-1, 3).mean(1); cls = np.where((bl > .17) & (bl < .27), 60, np.where((bl >= .27) & (bl < .36), 100, 0)); rng = np.random.default_rng(1); k = s[rng.choice(len(s), 22, replace=False)]
    sm = C[y, x]; red = ((sm[..., 0] > sm[..., 1] * 3.5) & (sm[..., 0] > sm[..., 2] * 3.5)).reshape(len(s), -1).mean(1) > .22; ce = l['pos'][l['idx']].reshape(-1, 3, 3).mean(1)
    if kind == 'rifle': red |= (np.abs(ce[:, 0]) < .13) & (ce[:, 2] > 1.730 - .23 * (ce[:, 1] + .04))   # the cap: this skin lies so close to the balaclava that samples miss it; painted a little deep, or it is one pixel at 25 m
    s[red] = np.array([80, 26, 21]) / 255; k[0] = s[red].mean(0) if red.any() else k[0]
    for _ in range(25): a = ((s[:, None] - k[None]) ** 2 * [1, 1, 1]).sum(2).argmin(1); k = np.array([s[a == i].mean(0) if (a == i).any() else k[i] for i in range(len(k))])
    if red.any(): col = k[a]; col[red] = s[red]; print('red faces', red.sum(), 'of', len(red)); k, a = col, np.arange(len(col))   # the hostile sign keeps its own entry
    t = np.repeat(np.column_stack([(k[a] * 255).round().astype(int), cls]), 3, 0); key = np.concatenate([np.round(l['pos'] * 20000), np.round(l['nrm'] * 60), t], 1).astype(np.int32); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); return {**{n: l[n][first] for n in ('pos', 'nrm', 'tan', 'uv', 'w', 'j')}, 'tint': t[first], 'idx': inv.astype(np.int32).ravel()[l['idx']], 'bones': l['bones']}
def write(kind, lods, bones, P, d, rm, order):
    H, B = {'bones': bones, 'points': P, 'dens': d['dens'], 'lods': []}, b''
    for l in lods:
        p = ax(l['pos']) + lift; lo, hi = p.min(0), p.max(0); q = lambda a, s: np.clip(np.round(a * s), -s, s); n = ax(l['nrm']); t = ax(l['tan'][:, :3]); w = np.round(l['w'] * 255).astype(int); w[:, 0] += 255 - w.sum(1); I = l['idx'].reshape(-1, 3); e = {'v': len(p), 'i': len(l['idx']), 'lo': lo.tolist(), 'hi': hi.tolist(), 'o': len(B)}
        for a in (((p - lo) / (hi - lo) * 65535).round().astype('<u2'), np.column_stack([q(n, 127), 0 * n[:, 0]]).astype('i1'), np.column_stack([q(t, 127), l['tan'][:, 3] * 127]).astype('i1'), np.clip((l['uv'] * (1, -1) + (0, 1)) * 65535, 0, 65535).round().astype('<u2'), w.astype('u1'), rm[l['j']].astype('u1'), l['idx'].astype('<u2' if len(p) < 65536 else '<u4')): B += pad(a.tobytes())
        if 'tint' in l: e['t'] = len(B); B += pad(l['tint'].astype('u1').tobytes())
        H['lods'].append(e)
    h = pad(json.dumps(H).encode().ljust((len(json.dumps(H)) + 3) // 4 * 4)); open(f'{OUT}/{kind}.bin', 'wb').write(struct.pack('<I', len(h)) + h + B); print(kind, len(B) // 1024, 'KB', [len(l['idx']) // 3 for l in lods])
if __name__ == '__main__':
    for k in sys.argv[1:]: pack(k)
