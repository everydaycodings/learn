// RS analysis, and how hiding by +1 or -1 slips past it and past the pairs test. Standard C only.
// C's sqrt lives in the maths library, which this build does not link, so a short loop stands in for it.
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define SIDE 64
#define W 48
#define H 32
#define G (SIDE * SIDE)
#define N (W * H * 3)
#define KEY 20261220u

static uint32_t lcg(uint32_t s) { return s * 1664525u + 1013904223u; }  // @note The same small generator as the picture lesson, 32 bits wide.

// @step pictures
static int wave(int t, int period, int amp) {
  int m = t % period;
  if (m >= period / 2) m = period - m;
  return amp * m / (period / 2);  // @note A zigzag that rises and falls smoothly: neighbours are close.
}

static void make_smooth(int px[G]) {
  uint32_t s = 1;
  int k = 0;
  for (int y = 0; y < SIDE; y++) {
    for (int x = 0; x < SIDE; x++) {
      s = lcg(s); int a = (int)((s >> 24) & 1);
      s = lcg(s); int b = (int)((s >> 24) & 1);
      px[k++] = 60 + wave(x, 40, 50) + wave(y, 28, 40) + a + b;  // @note Two gentle waves plus noise of 0, 1 or 2: a stand-in for a grey photograph.
    }
  }
}

static void make_quiet(int px[N]) {
  uint32_t s = 12345;
  int k = 0;
  for (int y = 0; y < H; y++) {
    for (int x = 0; x < W; x++) {
      s = lcg(s);
      int n = (int)((s >> 24) & 1);  // @note The lesson's scene, seen by a quieter sensor: noise of 0 or 1.
      int r = 70 + 3 * y, g = 120 + 2 * y, b = 200 + y;
      if ((x - 36) * (x - 36) + (y - 8) * (y - 8) <= 25) { r = 240; g = 200; b = 70; }
      int tri = abs((x * 2) % 16 - 8);
      if (y >= 20 + (tri >> 1)) { r = 50 + 2 * y - 40; g = 120 + (tri << 2); b = 60; }
      px[k++] = r + n; px[k++] = g + n; px[k++] = b + n;
    }
  }
}
// @end

// @step hide
static void random_bits(int *out, int n, uint32_t seed) {
  uint32_t s = seed;
  for (int i = 0; i < n; i++) { s = lcg(s); out[i] = (int)((s >> 20) & 1); }
}

static void keyed_order(int *order, int n, uint32_t key) {
  uint32_t s = key;
  for (int i = 0; i < n; i++) order[i] = i;
  for (int i = n - 1; i > 0; i--) {
    s = lcg(s);
    int j = (int)((s >> 8) % (uint32_t)(i + 1));
    int t = order[i]; order[i] = order[j]; order[j] = t;
  }  // @note The keyed spread of the picture lesson: the message is not in one block.
}

static void replace_bits(int *out, const int *px, int len, const int *bits, int n, const int *order) {
  memcpy(out, px, len * sizeof(int));
  for (int i = 0; i < n; i++) out[order[i]] = (out[order[i]] & 254) | bits[i];  // @note Replacement: the last bit becomes the message bit.
}

static void match_bits(int *out, const int *px, int len, const int *bits, int n, uint32_t seed, const int *order) {
  uint32_t s = seed;
  memcpy(out, px, len * sizeof(int));
  for (int i = 0; i < n; i++) {
    int at = order[i];
    if ((out[at] & 1) == bits[i]) continue;  // @note Already right: nothing to do.
    s = lcg(s);
    int up = ((s >> 24) & 1) == 1;  // @note A coin: add 1 or subtract 1. Either way the last bit is right afterwards.
    if (out[at] == 0) out[at] = 1;
    else if (out[at] == 255) out[at] = 254;
    else out[at] += up ? 1 : -1;
  }
}
// @end

// @step rs
static int flip1(int v) { return v ^ 1; }  // @note 2k and 2k+1 swap.
static int flip2(int v) { return ((v + 1) ^ 1) - 1; }  // @note 2k-1 and 2k swap: the other way to pair the values.

static int roughness(const int *g) {  // @note How much a group of neighbours jumps up and down.
  int sum = 0;
  for (int i = 1; i < 4; i++) sum += abs(g[i] - g[i - 1]);
  return sum;
}

static int rs_counts(const int *px, int len, int (*flip)(int)) {
  int rougher = 0, smoother = 0;
  for (int a = 0; a + 4 <= len; a += 4) {
    const int *g = px + a;
    int h[4] = {g[0], flip(g[1]), flip(g[2]), g[3]};  // @note Flip the middle two values of a group of four and see whether the group gets rougher or smoother.
    if (roughness(h) > roughness(g)) rougher++;
    else if (roughness(h) < roughness(g)) smoother++;
  }
  return rougher - smoother;
}

static double my_sqrt(double y) {
  double x = y > 1 ? y : 1;
  if (y <= 0) return 0;
  for (int i = 0; i < 100; i++) x = (x + y / x) / 2;
  return x;
}

// Returns 1 and sets *p when there is an answer, 0 when the quadratic has no real root.
static int rs_estimate(const int *px, int len, double *p) {
  static int every[N];
  double groups = len / 4;
  if (groups == 0) return 0;
  for (int i = 0; i < len; i++) every[i] = px[i] ^ 1;  // @note The same picture with every last bit flipped: the second half of the evidence.
  double d0 = rs_counts(px, len, flip1) / groups, e0 = rs_counts(px, len, flip2) / groups;
  double d1 = rs_counts(every, len, flip1) / groups, e1 = rs_counts(every, len, flip2) / groups;
  double qa = 2 * (d1 + d0), qb = e0 - e1 - d1 - 3 * d0, qc = d0 - e0;  // @note Hiding a share p of the values bends these four numbers along known curves. Solving gives p.
  double disc = qb * qb - 4 * qa * qc;
  if ((qa < 0 ? -qa : qa) < 1e-12 || disc < 0) return 0;
  double r1 = (-qb + my_sqrt(disc)) / (2 * qa), r2 = (-qb - my_sqrt(disc)) / (2 * qa);
  double x = (r1 < 0 ? -r1 : r1) < (r2 < 0 ? -r2 : r2) ? r1 : r2;
  *p = x / (x - 0.5);
  return 1;
}
// @end

// @step pairs
static double pairs_ratio(const int *px, int len) {
  int h[256] = {0}, bins = 0;
  double chi2 = 0;
  for (int i = 0; i < len; i++) h[px[i]]++;
  for (int k = 0; k < 128; k++) {
    double e = (h[2 * k] + h[2 * k + 1]) / 2.0;
    if (e < 4) continue;
    double d = h[2 * k] - e;
    chi2 += d * d / e;
    bins++;
  }
  return chi2 / (bins - 1);  // @note The pairs statistic divided by its degrees of freedom. Far above 1: pairs unequal. Near 1/2: pairs as equal as full hiding leaves them.
}
// @end

static void show(char *out, int ok, double p) { if (ok) sprintf(out, "%6.3f", p); else strcpy(out, "    -"); }

int main(void) {
  static int grey[G], order[G], bits[N], stego[N], match[N], inorder[N], quiet[N];
  char a[16], b[16];
  double p, q;
  make_smooth(grey);
  keyed_order(order, G, KEY);
  printf("smooth grey picture, %d x %d. RS estimate of the share of values that carry a hidden bit:\n", SIDE, SIDE);
  printf("share hidden   replace   matching\n");
  int pcts[4] = {0, 10, 25, 50};
  for (int k = 0; k < 4; k++) {
    int n = G * pcts[k] / 100;
    random_bits(bits, n, 5);
    replace_bits(stego, grey, G, bits, n, order);
    match_bits(match, grey, G, bits, n, 7, order);
    int ok1 = rs_estimate(stego, G, &p);
    int ok2 = rs_estimate(match, G, &q);
    show(a, ok1, p);
    show(b, ok2, q);
    printf("%9d%%   %s   %s\n", pcts[k], a, b);
  }

  make_quiet(quiet);
  for (int i = 0; i < N; i++) inorder[i] = i;
  random_bits(bits, N, 5);
  printf("pairs test, quiet colour picture, every value hidden (chi2 / df):\n");
  printf("clean      %8.3f\n", pairs_ratio(quiet, N));
  replace_bits(stego, quiet, N, bits, N, inorder);
  printf("replace    %8.3f\n", pairs_ratio(stego, N));
  match_bits(match, quiet, N, bits, N, 7, inorder);
  printf("matching   %8.3f\n", pairs_ratio(match, N));
  return 0;
}
