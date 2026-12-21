// The pairs-of-values test (Westfeld and Pfitzmann) on the lesson's picture. Standard C only.
// C's exp and log live in the maths library, which this build does not link, so two short loops stand in for them.
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>

#define W 48
#define H 32
#define N (W * H * 3)

static const char *MESSAGE = "MEET AT 6";

static uint32_t lcg(uint32_t s) { return s * 1664525u + 1013904223u; }  // @note The same small generator as the picture lesson, 32 bits wide.

// @step picture
static void make_picture(int px[N], uint32_t noise) {
  uint32_t s = 12345;
  int k = 0;
  for (int y = 0; y < H; y++) {
    for (int x = 0; x < W; x++) {
      s = lcg(s);
      int n = (int)((s >> 24) & noise);  // @note Camera noise. 3 is the lesson's picture; 1 is a quieter sensor.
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
  for (int i = 0; i < n; i++) { s = lcg(s); out[i] = (int)((s >> 20) & 1); }  // @note Coin flips, as an encrypted message looks.
}

static int message_bits(int *bits) {
  int len = (int)strlen(MESSAGE), k = 0;
  for (int i = 0; i < 2 + len; i++) {
    int b = i == 0 ? 0 : i == 1 ? len : (unsigned char)MESSAGE[i - 2];  // @note Two length bytes, then the letters: 88 bits, as in the picture lesson.
    for (int j = 7; j >= 0; j--) bits[k++] = (b >> j) & 1;
  }
  return k;
}

static void replace_bits(int *out, const int *px, const int *bits, int n) {
  memcpy(out, px, N * sizeof(int));
  for (int i = 0; i < n; i++) out[i] = (out[i] & 254) | bits[i];  // @note Hiding by replacement: the last bit becomes the message bit.
}
// @end

// @step histogram
static void histogram(int h[256], const int *px, int start, int end) {
  memset(h, 0, 256 * sizeof(int));
  for (int i = start; i < end; i++) h[px[i]]++;  // @note How many times each value from 0 to 255 occurs in the part we look at.
}
// @end

// @step tail
static double my_exp(double x) {
  double y = 1, term = 1;
  x /= 1024;  // @note exp(x) is exp(x/1024) multiplied by itself ten times, and exp of a small number is a short sum.
  for (int i = 1; i < 20; i++) { term *= x / i; y += term; }
  for (int i = 0; i < 10; i++) y *= y;
  return y;
}

static double my_ln(double y) {
  int k = 0;
  while (y > 2) { y /= 2; k++; }
  while (y < 0.5) { y *= 2; k--; }
  double u = (y - 1) / (y + 1), term = u, sum = 0;  // @note ln y is 2(u + u^3/3 + u^5/5 + ...) with u = (y - 1) / (y + 1).
  for (int i = 1; i < 60; i += 2) { sum += term / i; term *= u * u; }
  return 2 * sum + k * 0.6931471805599453;
}

static double ln_gamma(double z) {
  static const double c[9] = {0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7};
  double a = c[0], t = z - 1 + 7.5;
  for (int i = 1; i < 9; i++) a += c[i] / (z - 1 + i);
  return 0.9189385332046727 + (z - 0.5) * my_ln(t) - t + my_ln(a);  // @note A standard approximation of the logarithm of the gamma function.
}

static double chi_square_tail(double x0, int df) {
  double a = df / 2.0, x = x0 / 2;  // @note The chance that a chi-square number with df degrees of freedom is at least x: an incomplete gamma function.
  if (x <= 0) return 1;
  if (x < a + 1) {
    double ap = a, sum = 1 / a, delta = sum;
    for (int n = 0; n < 1000 && fabs(delta) > fabs(sum) * 1e-15; n++) { ap += 1; delta *= x / ap; sum += delta; }
    return 1 - sum * my_exp(-x + a * my_ln(x) - ln_gamma(a));
  }
  double b = x + 1 - a, c = 1e300, d = 1 / b, h = d;
  for (int i = 1; i < 1000; i++) {
    double an = -i * (i - a);
    b += 2;
    d = an * d + b; if (fabs(d) < 1e-300) d = 1e-300;
    c = b + an / c; if (fabs(c) < 1e-300) c = 1e-300;
    d = 1 / d;
    double delta = d * c;
    h *= delta;
    if (fabs(delta - 1) < 1e-15) break;
  }
  return my_exp(-x + a * my_ln(x) - ln_gamma(a)) * h;
}
// @end

// @step test
// Returns the number of degrees of freedom; p is set to -1 when there are too few pairs.
static int pairs_test(const int *px, int start, int end, double *chi2, double *p) {
  int h[256], bins = 0;
  histogram(h, px, start, end);
  *chi2 = 0;
  for (int k = 0; k < 128; k++) {
    double e = (h[2 * k] + h[2 * k + 1]) / 2.0;  // @note Values 2k and 2k+1 are a pair. If hiding rewrote the last bits, both counts sit near their mean e.
    if (e < 4) continue;  // @note A pair that hardly occurs says nothing, so it is left out.
    double d = h[2 * k] - e;
    *chi2 += d * d / e;  // @note How far the first count of the pair is from the mean, squared, divided by the mean.
    bins++;
  }
  *p = bins < 2 ? -1 : chi_square_tail(*chi2, bins - 1);  // @note p near 1: the pairs are as equal as hiding leaves them. Near 0: clearly unequal.
  return bins - 1;
}
// @end

static void report(const char *name, const char *what, const int *px, int start, int end) {
  double chi2, p;
  int df = pairs_test(px, start, end, &chi2, &p);
  char ps[16] = "-";
  if (p >= 0) snprintf(ps, sizeof ps, "%.3f", p);
  printf("%-8s%-30schi2 %9.3f  df %3d  p %s\n", name, what, chi2, df, ps);
}

int main(void) {
  static int cover[N], stego[N], bits[N];
  const char *names[2] = {"lesson", "quiet"};
  const uint32_t noises[2] = {3, 1};
  for (int c = 0; c < 2; c++) {
    make_picture(cover, noises[c]);
    report(names[c], "clean", cover, 0, N);
    int m = message_bits(bits);
    replace_bits(stego, cover, bits, m);
    report(names[c], "MEET AT 6 (88 bits)", stego, 0, N);
    random_bits(bits, 1152, 5);
    replace_bits(stego, cover, bits, 1152);
    report(names[c], "1152 bits, whole picture", stego, 0, N);
    report(names[c], "1152 bits, first 1152 values", stego, 0, 1152);
    random_bits(bits, N, 5);
    replace_bits(stego, cover, bits, N);
    report(names[c], "every value hidden", stego, 0, N);
  }
  return 0;
}
