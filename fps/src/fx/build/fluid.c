// Gas solver and flipbook renderer for the effect atlas. See books.py.
//   fluid <blast|puff|jet|spray> <grid> <seed> <frames> <res> <out.raw>
// Output: frames x res x res x 8 float32: light from right, top, left, below, camera, behind | opacity | temperature.
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define FOR(i, a, b) for (int i = (a); i < (b); i++)
typedef float F;
static int n, S; static size_t NN;
#define I(x, y, z) ((size_t)(z) * S * S + (size_t)(y) * S + (x))
static F *alloc(void) { return calloc(NN, sizeof(F)); }
static F clampf(F x, F a, F b) { return x < a ? a : x > b ? b : x; }
static F sst(F a, F b, F x) { F t = clampf((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
static uint32_t hash(uint32_t x, uint32_t y, uint32_t z, uint32_t s) { uint32_t h = x * 374761393u + y * 668265263u + z * 2147483647u + s * 1274126177u; h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; h *= 2654435761u; return h ^ (h >> 15); }
static F h01(int x, int y, int z, int s) { return hash(x, y, z, s) / 4294967296.f; }
static F vnoise(F x, F y, F z, int per, int s) {
  int X = floorf(x), Y = floorf(y), Z = floorf(z); F f = x - X, g = y - Y, h = z - Z, r = 0; f = f * f * f * (f * (f * 6 - 15) + 10); g = g * g * g * (g * (g * 6 - 15) + 10); h = h * h * h * (h * (h * 6 - 15) + 10);
  FOR(k, 0, 8) { int a = k & 1, b = k >> 1 & 1, c = k >> 2; int p = per ? per : 1 << 20; r += (a ? f : 1 - f) * (b ? g : 1 - g) * (c ? h : 1 - h) * h01(((X + a) % p + p) % p, ((Y + b) % p + p) % p, ((Z + c) % p + p) % p, s); } return r; }
static F fbm(F x, F y, F z, int oct, int s) { F a = .5, r = 0, t = 0; FOR(i, 0, oct) { r += a * vnoise(x, y, z, 0, s + i); t += a; x *= 2.03f; y *= 2.03f; z *= 2.03f; a *= .5f; } return r / t; }

static F tri(const F *a, F x, F y, F z) {
  x = clampf(x, 0, n - 1.001f); y = clampf(y, 0, n - 1.001f); z = clampf(z, 0, n - 1.001f); int X = x, Y = y, Z = z; F f = x - X, g = y - Y, h = z - Z; const F *p = a + I(X, Y, Z);
  F c0 = (p[0] * (1 - f) + p[1] * f) * (1 - g) + (p[S] * (1 - f) + p[S + 1] * f) * g; p += (size_t)S * S; F c1 = (p[0] * (1 - f) + p[1] * f) * (1 - g) + (p[S] * (1 - f) + p[S + 1] * f) * g; return c0 * (1 - h) + c1 * h; }
static void range8(const F *a, F x, F y, F z, F *lo, F *hi) { x = clampf(x, 0, n - 1.001f); y = clampf(y, 0, n - 1.001f); z = clampf(z, 0, n - 1.001f); const F *p = a + I((int)x, (int)y, (int)z); *lo = 1e9; *hi = -1e9; FOR(k, 0, 8) { F v = p[(k & 1) + (k >> 1 & 1) * S + (size_t)(k >> 2) * S * S]; if (v < *lo) *lo = v; if (v > *hi) *hi = v; } }

static F *u, *v, *w, *u2, *v2, *w2, *D, *T, *M, *P, *dv, *t1, *t2, *cx, *cy, *cz; static int floorY;
// Face velocities live at the low side of a cell. (ox,oy,oz) is the sample offset of the field inside its cell.
static void vel(F x, F y, F z, F *r) { r[0] = tri(u, x + .5f, y, z); r[1] = tri(v, x, y + .5f, z); r[2] = tri(w, x, y, z + .5f); }
static void back(F x, F y, F z, F dt, F *q) { F a[3], b[3]; vel(x, y, z, a); vel(x - a[0] * dt * .5f, y - a[1] * dt * .5f, z - a[2] * dt * .5f, b); q[0] = x - b[0] * dt; q[1] = y - b[1] * dt; q[2] = z - b[2] * dt; }
// Work is limited to blocks of 4 cells near the smoke; elsewhere scalars are empty and the flow is smooth enough to leave alone.
static uint8_t *act, *act0; static int bn;
#define ACT(x, y, z) act[((z) >> 2) * bn * bn + ((y) >> 2) * bn + ((x) >> 2)]
static void activity(void) { bn = (n >> 2) + 1; size_t m = (size_t)bn * bn * bn; if (!act) { act = malloc(m); act0 = malloc(m); } memset(act0, 0, m);
#pragma omp parallel for
  FOR(Z, 0, bn) FOR(z, Z * 4, Z * 4 + 4) if (z < n) FOR(y, 0, n) FOR(x, 0, n) if (D[I(x, y, z)] > .002f) act0[(Z * bn + (y >> 2)) * bn + (x >> 2)] = 1;
#pragma omp parallel for
  FOR(Z, 0, bn) FOR(Y, 0, bn) FOR(X, 0, bn) { int q = 0; for (int c = Z - 2; c <= Z + 2 && !q; c++) for (int b = Y - 2; b <= Y + 2 && !q; b++) for (int a = X - 2; a <= X + 2; a++) if (a >= 0 && b >= 0 && c >= 0 && a < bn && b < bn && c < bn && act0[(c * bn + b) * bn + a]) { q = 1; break; } act[(Z * bn + Y) * bn + X] = q; }
}
static void advect(F *dst, const F *src, F ox, F oy, F oz, F dt, int scalar) {
#pragma omp parallel for schedule(dynamic, 4)
  FOR(z, 0, n) FOR(y, 0, n) FOR(x, 0, n) { size_t i = I(x, y, z); if (!ACT(x, y, z)) { t1[i] = scalar ? 0 : src[i]; continue; } F q[3]; back(x - ox, y - oy, z - oz, dt, q); t1[i] = tri(src, q[0] + ox, q[1] + oy, q[2] + oz); }
#pragma omp parallel for schedule(dynamic, 4)
  FOR(z, 0, n) FOR(y, 0, n) FOR(x, 0, n) { size_t i = I(x, y, z); if (!ACT(x, y, z)) { dst[i] = t1[i]; continue; } F q[3]; back(x - ox, y - oy, z - oz, -dt, q); F r = tri(t1, q[0] + ox, q[1] + oy, q[2] + oz), lo, hi; back(x - ox, y - oy, z - oz, dt, q); range8(src, q[0] + ox, q[1] + oy, q[2] + oz, &lo, &hi); dst[i] = clampf(t1[i] + .5f * (src[i] - r), lo, hi); }
}
static void project(int it) {
#pragma omp parallel for
  FOR(z, 0, n) FOR(y, 0, n) FOR(x, 0, n) { size_t i = I(x, y, z); if (y == 0 && floorY) v[i] = 0; }
#pragma omp parallel for
  FOR(z, 0, n) FOR(y, 0, n) FOR(x, 0, n) { size_t i = I(x, y, z); t1[i] = u[i + 1] - u[i] + v[i + S] - v[i] + w[i + (size_t)S * S] - w[i] - dv[i]; }
  F om = 2.f / (1 + sinf(3.14159f / n));
  FOR(k, 0, it) FOR(c, 0, 2) {
#pragma omp parallel for
    FOR(z, 0, n) FOR(y, 0, n) for (int x = (y + z + c) & 1; x < n; x += 2) { size_t i = I(x, y, z), s2 = (size_t)S * S; F s = 0, d = 6;
      if (x > 0) s += P[i - 1]; if (x < n - 1) s += P[i + 1]; if (y > 0) s += P[i - S]; else if (floorY) d -= 1; if (y < n - 1) s += P[i + S]; if (z > 0) s += P[i - s2]; if (z < n - 1) s += P[i + s2]; P[i] += om * ((s - t1[i]) / d - P[i]); } }
#pragma omp parallel for
  FOR(z, 0, n + 1) FOR(y, 0, n + 1) FOR(x, 0, n + 1) { size_t i = I(x, y, z), s2 = (size_t)S * S; int a = x < n, b = y < n, c = z < n; F p = a && b && c ? P[i] : 0;
    if (b && c) u[i] -= p - (x > 0 ? P[i - 1] : 0); if (a && c) { if (y == 0 && floorY) v[i] = 0; else v[i] -= p - (y > 0 ? P[i - S] : 0); } if (a && b) w[i] -= p - (z > 0 ? P[i - s2] : 0); }
}
static void confine(F eps, F dt) {
#pragma omp parallel for
  FOR(z, 1, n - 1) FOR(y, 1, n - 1) FOR(x, 1, n - 1) { size_t i = I(x, y, z), s2 = (size_t)S * S; cx[i] = .5f * (w[i + S] - w[i - S] - v[i + s2] + v[i - s2]); cy[i] = .5f * (u[i + s2] - u[i - s2] - w[i + 1] + w[i - 1]); cz[i] = .5f * (v[i + 1] - v[i - 1] - u[i + S] + u[i - S]); t1[i] = sqrtf(cx[i] * cx[i] + cy[i] * cy[i] + cz[i] * cz[i]); }
#pragma omp parallel for
  FOR(z, 2, n - 2) FOR(y, 2, n - 2) FOR(x, 2, n - 2) { size_t i = I(x, y, z), s2 = (size_t)S * S; if (D[i] < .01f) continue; F a = t1[i + 1] - t1[i - 1], b = t1[i + S] - t1[i - S], c = t1[i + s2] - t1[i - s2], l = sqrtf(a * a + b * b + c * c) + 1e-5f; a /= l; b /= l; c /= l; F k = eps * dt; u[i] += k * (b * cz[i] - c * cy[i]); v[i] += k * (c * cx[i] - a * cz[i]); w[i] += k * (a * cy[i] - b * cx[i]); }
}
#define CN 64
static F curl[3][CN * CN * CN];
static void makeCurl(int s) { static F q[3][CN * CN * CN];
#pragma omp parallel for collapse(2)
  FOR(c, 0, 3) FOR(z, 0, CN) FOR(y, 0, CN) FOR(x, 0, CN) { F r = 0, a = 1; for (int p = 4; p <= 16; p *= 2) { F k = (F)p / CN; r += a * vnoise(x * k, y * k, z * k, p, s + c * 17 + p); a *= .5f; } q[c][(z * CN + y) * CN + x] = r; }
#define Q(c, x, y, z) q[c][((((z) + CN) % CN) * CN + ((y) + CN) % CN) * CN + ((x) + CN) % CN]
  FOR(z, 0, CN) FOR(y, 0, CN) FOR(x, 0, CN) { int i = (z * CN + y) * CN + x; curl[0][i] = 4 * (Q(2, x, y + 1, z) - Q(2, x, y - 1, z) - Q(1, x, y, z + 1) + Q(1, x, y, z - 1)); curl[1][i] = 4 * (Q(0, x, y, z + 1) - Q(0, x, y, z - 1) - Q(2, x + 1, y, z) + Q(2, x - 1, y, z)); curl[2][i] = 4 * (Q(1, x + 1, y, z) - Q(1, x - 1, y, z) - Q(0, x, y + 1, z) + Q(0, x, y - 1, z)); } }
static F cn(int c, F x, F y, F z) { x = (x - floorf(x)) * CN; y = (y - floorf(y)) * CN; z = (z - floorf(z)) * CN; int X = x, Y = y, Z = z; F f = x - X, g = y - Y, h = z - Z, r = 0; FOR(k, 0, 8) r += (k & 1 ? f : 1 - f) * (k & 2 ? g : 1 - g) * (k & 4 ? h : 1 - h) * curl[c][(((Z + (k >> 2)) % CN) * CN + (Y + (k >> 1 & 1)) % CN) * CN + (X + (k & 1)) % CN]; return r; }

static F ph(F t) { return .64f * expf(-t) + .27f * expf(-.25f * t) + .09f * expf(-.06f * t); }
static void render(FILE *fo, int res, F K, int openFloor, F gate) {
  static F *L[4]; if (!L[0]) FOR(k, 0, 4) L[k] = alloc(); F *E = t2, dx = K / n;
#pragma omp parallel for
  FOR(z, 0, n) FOR(y, 0, n) FOR(x, 0, n) { F e = 1; int m = x < n - 1 - x ? x : n - 1 - x, k = z < n - 1 - z ? z : n - 1 - z; if (k < m) m = k; if (n - 1 - y < m) m = n - 1 - y; if (openFloor && y < m) m = y; e = sst(0, n * .07f, m); F d = D[I(x, y, z)]; E[I(x, y, z)] = d * sst(0, gate, d) * e; }
#pragma omp parallel for
  FOR(z, 0, n) { FOR(y, 0, n) { F a = 0; for (int x = n - 1; x >= 0; x--) { size_t i = I(x, y, z); F e = E[i] * dx * .5f; a += e; L[0][i] = a; a += e; } a = 0; FOR(x, 0, n) { size_t i = I(x, y, z); F e = E[i] * dx * .5f; a += e; L[2][i] = a; a += e; } }
    FOR(x, 0, n) { F a = 0; for (int y = n - 1; y >= 0; y--) { size_t i = I(x, y, z); F e = E[i] * dx * .5f; a += e; L[1][i] = a; a += e; } a = 0; FOR(y, 0, n) { size_t i = I(x, y, z); F e = E[i] * dx * .5f; a += e; L[3][i] = a; a += e; } } }
  F *im = calloc((size_t)res * res * 8, sizeof(F));
#pragma omp parallel for schedule(dynamic, 4)
  FOR(py, 0, res) FOR(px, 0, res) { F x = (px + .5f) / res * n - .5f, y = (py + .5f) / res * n - .5f, h = .5f, tot = 0, tau = 0, o[8] = {0}, ws = 0; F *q = im + ((size_t)py * res + px) * 8;
    for (F z = 0; z < n - 1; z += h) tot += tri(E, x, y, z) * dx * h; if (tot < 1e-3f) { FOR(k, 0, 6) q[k] = .7f; continue; }
    for (F z = n - 1.01f; z > 0 && tau < 9; z -= h) { F d = tri(E, x, y, z) * dx * h; if (d < 1e-6f) continue; F wt = expf(-tau) * (1 - expf(-d)); FOR(k, 0, 4) o[k] += wt * ph(tri(L[k], x, y, z)); o[4] += wt * ph(tau); o[5] += wt * ph(tot - tau); F t = tri(T, x, y, z); o[7] += wt * t * t; ws += wt; tau += d; }
    FOR(k, 0, 6) q[k] = o[k] / ws; q[6] = ws; q[7] = sqrtf(o[7]); }
  fwrite(im, sizeof(F), (size_t)res * res * 8, fo); fflush(fo); free(im);
}

int main(int c, char **a) {
  if (c < 7) return 1; const char *mode = a[1]; n = atoi(a[2]); S = n + 1; NN = (size_t)S * S * S; int seed = atoi(a[3]), frames = atoi(a[4]), res = atoi(a[5]); FILE *fo = fopen(a[6], "wb"); makeCurl(seed * 131 + 7);
  int blast = !strcmp(mode, "blast"), jet = !strcmp(mode, "jet"), puff = !strcmp(mode, "puff"); D = alloc(); T = alloc(); t1 = alloc(); t2 = alloc(); F s = seed * 11.3f;
  if (!strcmp(mode, "spray")) { // ejecta: grains thrown in clustered directions, slowed by drag, then binned and lit like smoke
    const int G = 5200000, J = 96; static F jd[128][5]; FOR(j, 0, J) { F r = sqrtf(h01(j, 1, 0, seed)) * .86f, h = h01(j, 2, 0, seed) * 6.2832f; jd[j][0] = sinf(r) * cosf(h); jd[j][1] = cosf(r); jd[j][2] = sinf(r) * sinf(h); jd[j][3] = .22f + .78f * powf(h01(j, 3, 0, seed), 2.2f); jd[j][4] = .012f + .035f * h01(j, 4, 0, seed); }
    FOR(f, 0, frames) { F t = powf((f + .6f) / (frames - .4f), 1.7f); memset(D, 0, NN * sizeof(F)); F gr = 1.f / G * n * n * n;
      FOR(i, 0, G) { int j = hash(i, 5, 0, seed) % J; F e[3]; FOR(k, 0, 3) e[k] = (h01(i, 6 + k, 0, seed) + h01(i, 9 + k, 0, seed) + h01(i, 12 + k, 0, seed) - 1.5f); int soft = h01(i, 20, 0, seed) < .42f; F sp = soft ? .55f : jd[j][4], X = jd[j][0] * (soft ? .55f : 1) + e[0] * sp * 1.6f, Y = jd[j][1] + e[1] * sp, Z = jd[j][2] * (soft ? .55f : 1) + e[2] * sp * 1.6f; F l = 1 / sqrtf(X * X + Y * Y + Z * Z); X *= l; Y = fabsf(Y) * l; Z *= l;
        F h0 = h01(i, 15, 0, seed), q = soft ? powf(-logf(h0 + 1e-4f), .75f) : powf(h0, 1.15f), R = (soft ? .19f : .86f * jd[j][3]) * q * (1 - expf(-(soft ? 7.f : 10.f) * t)) / (1 - expf(-7.f)); X *= R; Y *= R; Z *= R; Y -= .10f * t * t * (1 - (q > 1 ? 1 : q) * .5f); if (Y < 0) Y = 0;
        F m = .055f * sqrtf(t) * (R + .15f); F ux = X * 1.4f + s, uy = Y * 1.4f - t * .15f, uz = Z * 1.4f; X += m * cn(0, ux, uy, uz) * .55f; Y += m * cn(1, ux, uy, uz) * .55f; Z += m * cn(2, ux, uy, uz) * .55f; F bl = (.003f + .012f * t) * (soft ? 2.4f : 1); X += (h01(i, 30, f, seed) - .5f) * bl; Y += (h01(i, 31, f, seed) - .5f) * bl; Z += (h01(i, 32, f, seed) - .5f) * bl;
        F x = (X + .5f) * n - .5f, y = (Y + .02f) * n, z = (Z + .5f) * n - .5f; if (x < 1 || y < 0 || z < 1 || x >= n - 2 || y >= n - 2 || z >= n - 2) continue; int U = x, V = y, W = z; F f1 = x - U, g = y - V, h = z - W; FOR(k, 0, 8) D[I(U + (k & 1), V + (k >> 1 & 1), W + (k >> 2))] += gr * (k & 1 ? f1 : 1 - f1) * (k & 2 ? g : 1 - g) * (k & 4 ? h : 1 - h); }
      FOR(i, 0, (int)NN) if (D[i] > 0) { F x = i % S / (F)n, y = i / S % S / (F)n, z = i / S / S / (F)n, q = fbm(x * 13 + s, y * 9 - t * 2, z * 13, 3, seed); D[i] = 1.5f * (1 - expf(-D[i] * .05f)) * (.25f + 1.3f * sst(.34f, .62f, q)); } render(fo, res, 46 * (1 - .55f * t), 0, .02f); }
    return 0; }
  u = alloc(); v = alloc(); w = alloc(); u2 = alloc(); v2 = alloc(); w2 = alloc(); M = alloc(); P = alloc(); dv = alloc(); cx = alloc(); cy = alloc(); cz = alloc(); floorY = blast || jet;
  // Units: the domain is 1 wide. Velocities are stored in cells per second.
  F len = blast ? 3.0f : puff ? 1.f : .55f, r0 = blast ? .055f : puff ? .25f : .05f, yc = blast ? .055f : puff ? .5f : .03f;
#pragma omp parallel for
  FOR(z, 0, n) FOR(y, 0, n) FOR(x, 0, n) { size_t i = I(x, y, z); F X = (x + .5f) / n - .5f, Y = (y + .5f) / n - yc, Z = (z + .5f) / n - .5f, r = sqrtf(X * X + Y * Y + Z * Z), q = fbm(X * (blast ? 16 : 6) + s, Y * (blast ? 16 : 6), Z * (blast ? 16 : 6), 4, seed * 7);
    F R = r0 * (.45f + 1.1f * q), m = 1 - sst(R * .8f, R * 1.1f, r); D[i] = m; M[i] = m * (blast ? .02f + 2.6f * powf(sst(.30f, .72f, fbm(X * 44 + s, Y * 44, Z * 44, 3, seed * 3)), 1.4f) : 1); T[i] = blast || jet ? m : 0; F l = 1 / (r + 1e-4f);
    if (blast) { v[i] = m * n * .9f; } if (puff) { u[i] = m * n * (X * l * 1.1f + 1.6f * cn(0, X * 1.5f + s, Y * 1.5f, Z * 1.5f)); v[i] = m * n * (Y * l * 1.1f + 1.6f * cn(1, X * 1.5f + s, Y * 1.5f, Z * 1.5f)); w[i] = m * n * (Z * l * 1.1f + 1.6f * cn(2, X * 1.5f + s, Y * 1.5f, Z * 1.5f)); } }
  F t = 0; int f = 0; int steps = 0;
  while (f < frames) { F ft = len * powf((f + .3f) / (frames - .7f), blast ? 1.75f : 1.5f);
    if (t >= ft - 1e-6f) { F K = blast ? 105.f : puff ? 26.f * (1 - .55f * (F)f / frames) : 34.f; render(fo, res, K, puff, blast ? .25f : .12f); fprintf(stderr, "%s frame %d t %.3f steps %d\n", mode, f, t, steps); f++; continue; }
    F mx = 1;
#pragma omp parallel for reduction(max : mx)
    FOR(i, 0, (int)NN) { F q = fabsf(u[i]) + fabsf(v[i]) + fabsf(w[i]); if (q > mx) mx = q; }
    F dt = 3.5f / mx; if (dt > .02f) dt = .02f; if (steps < 4 && dt > .001f) dt = .001f; if (t + dt > ft) dt = ft - t; steps++;
    F tau = blast ? .034f : .02f, amp = blast ? 3.3f : 0, tf = blast ? .7f : .3f;
#pragma omp parallel for
    FOR(z, 1, n - 1) FOR(y, 0, n - 1) FOR(x, 1, n - 1) { size_t i = I(x, y, z); dv[i] = blast ? M[i] * amp * expf(-t / tau) / tau * dt / dt : 0; if (D[i] < .01f) continue; F X = (x + .5f) / n - .5f, Y = (y + .5f) / n, Z = (z + .5f) / n - .5f;
      if (blast) { F g = (expf(-t / tf) * 3.4f + 26.f * expf(-t / .07f)) * D[i] * n * dt; v[i] += (T[i] * 1.25f - .02f * D[i]) * n * dt; F o = t * .35f; u[i] += g * cn(0, X * 2.2f + s, Y * 2.2f - o, Z * 2.2f); v[i] += g * cn(1, X * 2.2f + s, Y * 2.2f - o, Z * 2.2f); w[i] += g * cn(2, X * 2.2f + s, Y * 2.2f - o, Z * 2.2f); }
      if (puff) { F g = 2.6f * D[i] * n * dt; u[i] += g * cn(0, X * 2 + s, Y * 2, Z * 2 - t * .2f); v[i] += g * cn(1, X * 2 + s, Y * 2, Z * 2 - t * .2f); w[i] += g * cn(2, X * 2 + s, Y * 2, Z * 2 - t * .2f); } }
    if (jet && t < .13f) {
#pragma omp parallel for
      FOR(z, 0, n) FOR(y, 0, (int)(n * .045f)) FOR(x, 0, n) { size_t i = I(x, y, z); F X = (x + .5f) / n - .5f, Z = (z + .5f) / n - .5f, r = sqrtf(X * X + Z * Z) / .038f; F q = fbm(X * 60 + s, t * 60, Z * 60, 3, seed); if (r > .5f + q) continue; D[i] = 1; T[i] = 1 - .5f * t / .13f; F V = 26.f * n * (1 - t / .15f); v[i] = V * (.55f + .9f * q); u[i] = V * (X / .038f * .34f + 1.1f * cn(0, X * 9 + s, t * 9, Z * 9) * .25f); w[i] = V * (Z / .038f * .34f + 1.1f * cn(2, X * 9 + s, t * 9, Z * 9) * .25f); } }
    confine(blast ? .32f : .28f, dt * mx > 0 ? dt * n * .10f : 0);
    project(blast ? 34 : 28);
    activity(); advect(u2, u, .5f, 0, 0, dt, 0); advect(v2, v, 0, .5f, 0, dt, 0); advect(w2, w, 0, 0, .5f, dt, 0);
    F *Q[4] = { D, T, M, 0 }; for (int k = 0; Q[k]; k++) { if (k == 2 && (!blast || t > tau * 6)) break; if (k == 1 && puff) break; advect(t2, Q[k], 0, 0, 0, dt, 1); memcpy(Q[k], t2, NN * sizeof(F)); }
    F *q; q = u; u = u2; u2 = q; q = v; v = v2; v2 = q; q = w; w = w2; w2 = q;
#pragma omp parallel for
    FOR(z, 1, n - 1) FOR(y, 1, n - 1) FOR(x, 1, n - 1) { size_t i = I(x, y, z), s2 = (size_t)S * S; if (D[i] < .002f) { D[i] = 0; continue; } F gx = T[i + 1] - T[i - 1], gy = T[i + S] - T[i - S], gz = T[i + s2] - T[i - s2], e = sqrtf(gx * gx + gy * gy + gz * gz) * n / 200.f; F t0 = T[i];
      F co = blast ? (1.1f * t0 * t0 + .30f * t0 + .06f + 7.f * e * t0) * sst(.0f, .10f, t) : 7.f * (t0 + .1f); t2[i] = t0 - co * dt; if (t2[i] < 0) t2[i] = 0; D[i] *= expf(-dt * (blast ? .10f : puff ? .5f : .9f)); }
#pragma omp parallel for
    FOR(z, 1, n - 1) FOR(y, 1, n - 1) FOR(x, 1, n - 1) { size_t i = I(x, y, z); T[i] = D[i] < .002f ? 0 : t2[i]; }
    t += dt; }
  fclose(fo); return 0;
}
