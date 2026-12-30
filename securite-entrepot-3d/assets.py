"""Télécharge les modèles, textures et HDRI CC0 de Poly Haven.  usage : python assets.py <dossier>"""
import json, os, sys, urllib.request as u
from concurrent.futures import ThreadPoolExecutor as T
R = os.path.abspath(sys.argv[1])
MODELS = {'cardboard_box_01':'2k','hand_truck':'1k','korean_fire_extinguisher_01':'2k','industrial_pastic_container':'1k',
  'wooden_crate_01':'1k','barrel_03':'1k'}
TEX = {'concrete_floor_worn_001':'4k','concrete_wall_008':'2k','box_profile_metal_sheet':'2k','wood_planks_grey':'1k'}
def get(url, dst=None):
    r = u.urlopen(u.Request(url, headers={'User-Agent': 'asset-fetch/1.0'}), timeout=90).read()
    if dst:
        os.makedirs(os.path.dirname(dst), exist_ok=True); open(dst, 'wb').write(r)
    return r
def safe(base, rel):
    p = os.path.abspath(os.path.join(base, rel)); assert p.startswith(base + os.sep), rel; return p
jobs = []
for a, q in MODELS.items():
    g = json.loads(get(f'https://api.polyhaven.com/files/{a}'))['gltf'][q]['gltf']; b = os.path.join(R, a)
    jobs.append((g['url'], os.path.join(b, a + '.gltf'))); jobs += [(v['url'], safe(b, k)) for k, v in g['include'].items()]
for a, q in TEX.items():
    f = json.loads(get(f'https://api.polyhaven.com/files/{a}'))
    for m in ('Diffuse', 'Rough', 'nor_gl'):
        if m in f: jobs.append((f[m][q]['jpg']['url'], os.path.join(R, 'tex', f'{a}_{m}.jpg')))
f = json.loads(get('https://api.polyhaven.com/files/empty_warehouse_01')); jobs.append((f['hdri']['1k']['hdr']['url'], os.path.join(R, 'tex', 'env.hdr')))
with T(12) as p: list(p.map(lambda j: get(*j), jobs))
print(len(jobs), 'fichiers')
