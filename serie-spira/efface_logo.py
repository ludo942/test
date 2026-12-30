"""Efface un petit logo clair sur un capot d'ordinateur : suivi image par image, puis comblement. Usage : entrée sortie temps x y rayon"""
import sys, subprocess, cv2, numpy as np
src, dst = sys.argv[1:3]; t0, x0, y0, R = float(sys.argv[3]), *map(int, sys.argv[4:7])
c = cv2.VideoCapture(src); fps = c.get(5); F = []
while (r := c.read())[0]: F.append(r[1])
H, W = F[0].shape[:2]; k0 = min(int(t0 * fps), len(F) - 1); T = 3 * R; n = 0
def suit(ks):
    global n
    x, y, prev = x0, y0, cv2.copyMakeBorder(F[k0], 99, 99, 99, 99, cv2.BORDER_REPLICATE)
    for k in ks:
        im = cv2.copyMakeBorder(F[k], 99, 99, 99, 99, cv2.BORDER_REPLICATE)
        if k != k0:
            X, Y = x + 99, y + 99; m = prev[Y - T:Y + T, X - T:X + T]; q = 14
            y1, x1 = max(0, Y - T - q), max(0, X - T - q); z = im[y1:Y + T + q, x1:X + T + q]
            if m.shape[:2] != (2 * T, 2 * T) or z.shape[0] < 2 * T or z.shape[1] < 2 * T: break
            _, s, _, p = cv2.minMaxLoc(cv2.matchTemplate(z, m, cv2.TM_CCOEFF_NORMED))
            if s < .6: print('suivi perdu', k / fps, s); break
            x, y = x1 + p[0] + T - 99, y1 + p[1] + T - 99
            if not (0 <= x < W + R and 0 <= y < H): break
        prev = im; f = F[k]; a, b, u, v = max(0, y - R), min(H, y + R), max(0, x - R), min(W, x + R)
        if u >= v: break
        w = f[a:b, u:v].astype(int); g = w.mean(2); sat = w.max(2) - w.min(2)
        M = np.zeros((H, W), np.uint8); M[a:b, u:v] = ((g > np.median(g) + 5) & (sat < 45)) * 255
        M = cv2.dilate(M, np.ones((5, 5), np.uint8)); F[k] = cv2.inpaint(f, M, 5, cv2.INPAINT_TELEA); n += 1
suit(range(k0, -1, -1)); suit(range(k0, len(F)))
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(fps), '-i', '-', '-i', src, '-map', '0:v', '-map', '1:a', '-c:a', 'copy', '-c:v', 'libx264', '-crf', '12', '-pix_fmt', 'yuv420p', dst], stdin=subprocess.PIPE)
for f in F: p.stdin.write(f.tobytes())
p.stdin.close(); p.wait(); print(n, 'images retouchées sur', len(F))
