// A spread-spectrum watermark on a grey picture. Build: gcc spread.c
// C's sqrt and exp live in the maths library, which this build does not link, so two short loops stand in for them.
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>

#define W 48
#define H 32
#define KEY 20261221u
#define STRENGTH 4
#define ALPHA 1e-6
#define PI 3.14159265358979323846

static int clamp(int v) { return v < 0 ? 0 : v > 255 ? 255 : v; }
static int min_(int a, int b) { return a < b ? a : b; }

// @step picture
static void make_picture(int *px) {
    uint32_t s = 12345;
    for (int y = 0; y < H; y++) {
        for (int x = 0; x < W; x++) {
            s = s * 1664525u + 1013904223u;
            int n = (s >> 24) & 3; // @note Camera-like noise, 0 to 3, the same picture as the steganography lessons.
            int r = 70 + 3 * y, g = 120 + 2 * y, b = 200 + y; // @note Sky, lighter towards the horizon.
            if ((x - 36) * (x - 36) + (y - 8) * (y - 8) <= 25) { r = 240; g = 200; b = 70; } // @note The sun.
            int tri = abs((x * 2) % 16 - 8);
            if (y >= 20 + (tri >> 1)) { r = 50 + 2 * y - 40; g = 120 + (tri << 2); b = 60; } // @note Zigzag hills.
            px[y * W + x] = (77 * (r + n) + 150 * (g + n) + 29 * (b + n)) >> 8; // @note Red, green and blue become one grey value. The weights add up to 256, so the shift by 8 divides by 256.
        }
    }
}
// @end

// @step pattern
static uint32_t mix32(uint32_t x) {
    x = (x ^ (x >> 16)) * 0x85ebca6bu; // @note A scrambler for 32-bit numbers: shifts, XORs and multiplies. It is a toy. A real mark takes its pattern from a keyed cryptographic generator.
    x = (x ^ (x >> 13)) * 0xc2b2ae35u;
    return x ^ (x >> 16);
}

static int sign(uint32_t key, int i) {
    return (mix32(key + (uint32_t)i * 0x9e3779b9u) >> 31) ? 1 : -1; // @note Place i of the pattern for this key: +1 or -1. The same key always gives the same pattern, and a different key gives an unrelated one.
}
// @end

// @step embed
static void embed(const int *px, int *out, uint32_t key, int strength) {
    for (int i = 0; i < W * H; i++) out[i] = clamp(px[i] + strength * sign(key, i)); // @note Every grey value moves up or down by the strength. Clamping keeps it between 0 and 255.
}
// @end

static double root(double v) { // Newton's method for the square root
    double x = v > 1 ? v : 1;
    for (int i = 0; i < 100; i++) x = 0.5 * (x + v / x);
    return x;
}

static double expo(double x) { // e to the power x, for x <= 0: halve x six times, add up a series, square six times
    x /= 64;
    double term = 1, sum = 1;
    for (int n = 1; n < 20; n++) { term *= x / n; sum += term; }
    for (int i = 0; i < 6; i++) sum *= sum;
    return sum;
}

// @step detect
static void detect(const int *px, int w, int h, uint32_t key, int ox, int oy, int64_t *S, int64_t *Q, int64_t *m) {
    *S = *Q = *m = 0;
    for (int y = 1; y < h - 1; y++) {
        for (int x = 1; x < w - 1; x++) {
            int i = y * w + x;
            int64_t v = 4 * px[i] - px[i - 1] - px[i + 1] - px[i - w] - px[i + w]; // @note High-pass: four times the pixel, minus its four neighbours. Smooth areas and brightness give 0, so what is left is fine grain.
            *S += v * sign(key, (y + oy) * W + x + ox); // @note Multiply each value by the pattern's sign and add up. A matching pattern makes every term count the same way.
            *Q += v * v; // @note The sum of squares measures how big the grain is, which sets how large a chance match can be.
            (*m)++;
        }
    }
}

static double z_of(int64_t S, int64_t Q) { return (double)S / root((double)Q); } // @note How many typical chance wobbles the match is above zero.
// @end

// @step threshold
static double tail(double z) {
    double t = z;
    for (int k = 60; k >= 1; k--) t = z + k / t; // @note A continued fraction for the area under the normal curve beyond z. It is accurate from z = 3 up.
    return expo(-z * z / 2) / root(2 * PI) / t;
}

static double threshold(double alpha) {
    double lo = 3, hi = 40;
    for (int i = 0; i < 60; i++) {
        double mid = (lo + hi) / 2;
        if (tail(mid) > alpha) lo = mid; // @note Halve the gap 60 times: lo always has a false alarm rate above alpha and hi never does.
        else hi = mid;
    }
    return (lo + hi) / 2;
}
// @end

// @step attacks
static void brighten(const int *px, int *out, int d) { for (int i = 0; i < W * H; i++) out[i] = clamp(px[i] + d); }

static void noise(const int *px, int *out, int amp) {
    for (int i = 0; i < W * H; i++) out[i] = clamp(px[i] + (int)(mix32(99u + (uint32_t)i * 0x9e3779b9u) % (uint32_t)(2 * amp + 1)) - amp);
}

static void round_to(const int *px, int *out, int q) {
    for (int i = 0; i < W * H; i++) out[i] = min_(255, (px[i] + q / 2) / q * q); // @note The lossy heart of compression: snap every value to the nearest multiple of q.
}

static void blank_right_half(const int *px, int *out) { for (int i = 0; i < W * H; i++) out[i] = i % W >= W / 2 ? 128 : px[i]; }

static void cut(const int *px, int *out, int x0, int y0, int cw, int ch) {
    for (int y = 0; y < ch; y++) for (int x = 0; x < cw; x++) out[y * cw + x] = px[(y0 + y) * W + x0 + x];
}

static void blur(const int *px, int *out) {
    for (int i = 0; i < W * H; i++) out[i] = px[i];
    for (int y = 1; y < H - 1; y++) {
        for (int x = 1; x < W - 1; x++) {
            int s = 0;
            for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) s += px[(y + dy) * W + x + dx];
            out[y * W + x] = (s + 4) / 9; // @note Each pixel becomes the mean of itself and its eight neighbours.
        }
    }
}
// @end

static void show(const char *label, const int *px, int w, int h, uint32_t key, int ox, int oy) {
    int64_t S, Q, m;
    detect(px, w, h, key, ox, oy, &S, &Q, &m);
    printf("%-31s: z = %6.2f   score = %5.2f\n", label, z_of(S, Q), (double)S / (double)(4 * m));
}

int main(void) {
    int picture[W * H], marked[W * H], other[W * H], cropped[40 * 24];
    make_picture(picture);
    embed(picture, marked, KEY, STRENGTH);
    int lo = 255, hi = 0, changed = 0, biggest = 0;
    for (int i = 0; i < W * H; i++) {
        lo = min_(lo, picture[i]);
        hi = picture[i] > hi ? picture[i] : hi;
        int d = abs(marked[i] - picture[i]);
        changed += d != 0;
        biggest = d > biggest ? d : biggest;
    }
    printf("picture                        : %d x %d, grey values %d to %d\n", W, H, lo, hi);
    printf("mark                           : strength %d, %d of %d values changed, by %d\n", STRENGTH, changed, W * H, biggest);
    show("unmarked picture, right key", picture, W, H, KEY, 0, 0);
    show("marked picture, right key", marked, W, H, KEY, 0, 0);
    show("marked picture, wrong key", marked, W, H, KEY + 1, 0, 0);
    double limit = threshold(ALPHA);
    printf("limit, false alarm 1 in %d : z = %.2f\n", (int)(1 / ALPHA + 0.5), limit);
    double worst = -99;
    int above = 0;
    for (int k = 0; k < 1000; k++) {
        int64_t S, Q, m;
        detect(marked, W, H, 1000u + (uint32_t)k * 7919u, 0, 0, &S, &Q, &m);
        double z = z_of(S, Q);
        worst = z > worst ? z : worst;
        above += z > limit;
    }
    printf("1000 wrong keys                : highest z = %.2f, above the limit: %d\n", worst, above);
    brighten(marked, other, 20);
    show("brightened by 20", other, W, H, KEY, 0, 0);
    noise(marked, other, 16);
    show("noise of up to 16 added", other, W, H, KEY, 0, 0);
    round_to(marked, other, 16);
    show("rounded to multiples of 16", other, W, H, KEY, 0, 0);
    blank_right_half(marked, other);
    show("right half painted grey", other, W, H, KEY, 0, 0);
    blur(marked, other);
    show("blurred", other, W, H, KEY, 0, 0);
    cut(marked, cropped, 3, 2, 40, 24);
    show("cut, offset unknown", cropped, 40, 24, KEY, 0, 0);
    show("cut, offset known (3, 2)", cropped, 40, 24, KEY, 3, 2);
    double best = -99;
    int bx = 0, by = 0;
    for (int oy = 0; oy < 5; oy++) {
        for (int ox = 0; ox < 5; ox++) {
            int64_t S, Q, m;
            detect(cropped, 40, 24, KEY, ox, oy, &S, &Q, &m);
            if (z_of(S, Q) > best) { best = z_of(S, Q); bx = ox; by = oy; }
        }
    }
    printf("cut, 25 offsets searched       : best z = %.2f at (%d, %d), limit for 25 tries = %.2f\n", best, bx, by, threshold(ALPHA / 25));
    return 0;
}
