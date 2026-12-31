"""Base human from CC0 MakeHuman data -> work/body.npz {co, faces, joints, weights}. Used for head, hands and as the cloth collider."""
from common import *
D = f'{MH}/makehuman/makehuman/data'; R = f'{MH}/mpfb2/src/mpfb/data/rigs/standard'
def load():
    V, F, G, g = [], [], [], ''
    for l in open(f'{D}/3dobjs/base.obj'):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('g '): g = l.split()[1]
        elif l.startswith('f '): F.append([int(x.split('/')[0]) - 1 for x in l.split()[1:]]); G.append(g)
    V = np.array(V)
    def t(name, w):
        for l in open(f'{D}/targets/{name}.target'):
            if l[0] == '#' or not l.strip(): continue
            a = l.split(); V[int(a[0])] += w * np.array([float(x) for x in a[1:4]])
    t('macrodetails/caucasian-male-young', .6); t('macrodetails/african-male-young', .25); t('macrodetails/asian-male-young', .15)
    t('macrodetails/universal-male-young-maxmuscle-averageweight', .8); t('macrodetails/universal-male-young-averagemuscle-averageweight', .2)
    t('macrodetails/height/male-young-averagemuscle-averageweight-maxheight', .18)
    V = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1) * .1
    body = [i for i, x in enumerate(G) if x == 'body']; low = min(V[v, 2] for i in body for v in F[i]); V[:, 2] -= low
    cube = {g: sorted({v for i, x in enumerate(G) if x == g for v in F[i]}) for g in set(G) if g.startswith('joint')}
    rig = json.load(open(f'{R}/rig.mixamo.json')); rig = rig.get('bones', rig); J = {}
    for n, b in rig.items():
        pt = lambda e: V[e['vertex_indices']].mean(0) if e.get('vertex_indices') else V[cube[e['cube_name']]].mean(0) if 'cube_name' in e else np.array(e['default_position'])
        J[n.split(':')[1]] = {'parent': (b['parent'] or ':').split(':')[1], 'head': pt(b['head']), 'tail': pt(b['tail'])}
    wj = json.load(open(f'{R}/weights.mixamo.json'))['weights']; names = list(J); W = np.zeros((len(V), len(names)), np.float32)
    for n, l in wj.items():
        k = n.split(':')[1]
        if k in names and l: a = np.array(l); W[a[:, 0].astype(int), names.index(k)] = a[:, 1]
    W /= np.maximum(W.sum(1, keepdims=True), 1e-6)
    k = 1.83 / V[[v for i, x in enumerate(G) if x == 'body' for v in F[i]], 2].max(); V *= k; V[:, 0] -= (J['LeftUpLeg']['head'][0] + J['RightUpLeg']['head'][0]) * k / 2
    for b in J.values():
        for e in ('head', 'tail'): b[e] = np.array(b[e]) * k
    for n in J:                                     # force a symmetric skeleton
        if n.startswith('Left'):
            for e in ('head', 'tail'): m = (J[n][e] + J['Right' + n[4:]][e] * [-1, 1, 1]) / 2; J[n][e] = m; J['Right' + n[4:]][e] = m * [-1, 1, 1]
        elif not n.startswith('Right'):
            for e in ('head', 'tail'): J[n][e][0] = 0
    return V, F, G, J, names, W
if __name__ == '__main__':
    V, F, G, J, names, W = load(); import pickle; pickle.dump((V, F, G, J, names, W), open(f'{WORK}/body.pkl', 'wb'))
    for n, b in J.items(): print(n, b['parent'], np.round(b['head'], 3), np.round(b['tail'], 3))
    print({g: sum(x == g for x in G) for g in set(G) if not g.startswith('joint')}, V[[v for i, x in enumerate(G) if x == 'body' for v in F[i]]].max(0))
    reset()
    for g, dx in (('body', 0), ('helper-tights', 1.1)):
        f = [x for i, x in enumerate(F) if G[i] == g]; o = obj(g, V, f); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.to_mesh(o.data); o.location.x = dx
    preview(f'{WORK}/body.png', target=(.55, 0, .92), dist=4.5, res=(1100, 900))
