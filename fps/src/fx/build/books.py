# Bakes the simulated flipbooks into src/fx/assets/*.webp. Needs a C compiler with OpenMP, numpy and Pillow.
#   python3 src/fx/build/books.py [scratch-dir] [book ...]
import os, subprocess, sys, tempfile
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'assets'); TMP = sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp()
# book: [(mode, grid, seed)], frames, tile, columns, swap axes (grow along +u instead of +v)
BOOKS = {
    'blast': ([('blast', 160, 2)], 48, 384, 8, False),
    'smoke': ([('puff', 104, 1), ('puff', 104, 2), ('puff', 104, 3)], 16, 256, 8, False),
    'jet': ([('jet', 104, 1), ('jet', 104, 2)], 16, 256, 8, True),
    'spray': ([('spray', 160, 1), ('spray', 160, 4)], 16, 256, 8, True),
}


def run(mode, grid, seed, frames, res):
    raw = os.path.join(TMP, f'{mode}_{seed}_{grid}_{res}.raw')
    if not os.path.exists(raw):
        subprocess.run([os.path.join(TMP, 'fluid_bin'), mode, str(grid), str(seed), str(frames), str(res), raw + '.part'], check=True, stderr=subprocess.DEVNULL); os.rename(raw + '.part', raw)
    return np.fromfile(raw, np.float32).reshape(frames, res, res, 8)


def bleed(img, al):
    # Lighting under empty texels: spread the neighbourhood outward so filtering and compression never pull in grey.
    w = np.clip(al * 8, 0, 1)[..., None] + 1e-4; acc, aw = img * w, w
    for k in (1, 2, 4, 8, 16):
        for ax in (0, 1):
            acc = (np.roll(acc, k, ax) + acc * 2 + np.roll(acc, -k, ax)) / 4; aw = (np.roll(aw, k, ax) + aw * 2 + np.roll(aw, -k, ax)) / 4
    s = acc / aw; t = np.clip(al * 6, 0, 1)[..., None]; return img * t + s * (1 - t)


def main():
    os.makedirs(OUT, exist_ok=True); subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', '-o', os.path.join(TMP, 'fluid_bin'), os.path.join(HERE, 'fluid.c'), '-lm'], check=True)
    for name, (sims, frames, res, cols, rot) in BOOKS.items():
        if len(sys.argv) > 2 and name not in sys.argv[2:]: continue
        F = np.concatenate([run(m, g, s, frames, res) for m, g, s in sims]); rows = -(-len(F) // cols); S = [np.zeros((rows * res, cols * res, 3), np.float32) for _ in range(3)]
        for i, f in enumerate(F):
            if rot: f = f.transpose(1, 0, 2)[..., [1, 0, 3, 2, 4, 5, 6, 7]]  # swap u and v, and the light directions with them
            al, em = np.clip(f[..., 6], 0, 1), np.clip(f[..., 7], 0, 1); lit = bleed(f[..., :6], al); y, x = (i // cols) * res, (i % cols) * res; sl = np.s_[y:y + res, x:x + res]
            S[0][sl] = lit[::-1, :, [0, 1, 2]]; S[1][sl] = lit[::-1, :, [3, 4, 5]]; S[2][sl] = np.dstack([al, em, al])[::-1]
        for k, q, im in zip('abc', (86, 86, 92), S): Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(OUT, f'{name}_{k}.webp'), quality=q, method=6)
        os.makedirs(os.path.join(OUT, 'half'), exist_ok=True)
        for k in 'abc': im = Image.open(os.path.join(OUT, f'{name}_{k}.webp')); im.resize((im.width * 160 // 384 if name == 'blast' else im.width // 2, im.height * 160 // 384 if name == 'blast' else im.height // 2), Image.BOX if name != 'blast' else Image.LANCZOS).save(os.path.join(OUT, 'half', f'{name}_{k}.webp'), quality=84, method=6)
        print(name, F.shape, flush=True)


main()
