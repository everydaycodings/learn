// Shamir's secret sharing over a prime field: secret 1234, any 3 of 5, prime 2087. Plain C, with OpenSSL only for random numbers.
// The lesson's fixed polynomial is labelled below. Real splits take their numbers from RAND_bytes, which asks the operating system.
#include <openssl/rand.h>
#include <stdio.h>
#include <string.h>

#define P 2087
typedef struct { long x, y; } Share;
static const char *why; // the reason the last call refused, or NULL

// @step field
static long inverse(long a, long p) {
    if (a % p == 0) { why = "zero has no inverse"; return 0; }
    long r = 1, b = a % p;
    for (long e = p - 2; e > 0; e /= 2) { // @note Square and multiply: a to the power p - 2 is the number that multiplies with a to give 1.
        if (e % 2) r = r * b % p;
        b = b * b % p;
    }
    return r;
}

static long evaluate(const long *coefs, int count, long x, long p) {
    long y = 0;
    for (int i = count - 1; i >= 0; i--) y = (y * x + coefs[i]) % p; // @note Horner's rule: start from the highest power and fold one coefficient in at a time.
    return y;
}
// @end

// @step split
static void random_coefs(long *out, int k, long p) {
    long limit = 65536 / p * p; // @note Throw away draws above this line, so no value is likelier than another.
    for (int i = 0; i < k - 1;) {
        unsigned char b[2];
        if (RAND_bytes(b, 2) != 1) { puts("no randomness"); return; } // @note Operating system randomness. Never rand().
        long v = b[0] * 256 + b[1];
        if (v < limit) out[i++] = v % p;
    }
}

static int split(Share *out, long secret, int k, int n, long p, const long *coefs, int ncoefs) {
    why = NULL;
    if (secret < 0 || secret >= p) { why = "secret out of range"; return 0; }
    if (k < 2) { why = "threshold below 2"; return 0; }
    if (k > n) { why = "threshold above shares"; return 0; }
    if (n >= p || k > 16 || ncoefs != k - 1) { why = "bad numbers"; return 0; }
    long poly[16] = { secret }; // @note The secret is the constant term, so it is the height at x = 0.
    for (int i = 0; i < ncoefs; i++) {
        if (coefs[i] < 0 || coefs[i] >= p) { why = "bad numbers"; return 0; }
        poly[i + 1] = coefs[i];
    }
    for (int x = 1; x <= n; x++) out[x - 1] = (Share){ x, evaluate(poly, k, x, p) }; // @note Shares start at x = 1. Never hand out x = 0: that is the secret itself.
    return 1;
}
// @end

// @step combine
static long combine(const Share *s, int count, int k, long p) {
    why = NULL;
    if (count == 0) { why = "no shares"; return 0; }
    if (count < k) { why = "too few shares"; return 0; }
    for (int i = 0; i < count; i++) if (s[i].x == 0) { why = "x is zero"; return 0; }
    for (int i = 0; i < count; i++) for (int j = 0; j < i; j++) if (s[i].x == s[j].x) { why = "duplicate x"; return 0; }
    for (int i = 0; i < count; i++) if (s[i].x < 0 || s[i].x >= p || s[i].y < 0 || s[i].y >= p) { why = "number out of range"; return 0; }
    long total = 0;
    for (int i = 0; i < count; i++) {
        long num = 1, den = 1;
        for (int j = 0; j < count; j++) {
            if (i == j) continue;
            num = num * s[j].x % p; // @note The top of the weight: every other x, multiplied together.
            den = den * ((s[j].x - s[i].x + p) % p) % p; // @note The bottom: how far each other x is from this one.
        }
        total = (total + s[i].y * num % p * inverse(den, p)) % p; // @note Weight times height, summed. This is the value of the curve at x = 0.
    }
    return total;
}
// @end

// the answer, or the reason it was refused
static void show(const char *label, int ok, long value) {
    if (!ok || why) printf("%s: refused (%s)\n", label, why);
    else printf("%s: %ld\n", label, value);
}

// @step demo
// the one curve s + a1 x + a2 x^2 through the shares at x = 1 and x = 2
static void fit(long out[3], const Share *held, long s, long p) {
    long y1 = held[0].y, y2 = held[1].y;
    long a2 = ((y2 - 2 * y1 + s) % p + 2 * p) % p * inverse(2, p) % p;
    out[0] = s; out[1] = ((y1 - s - a2) % p + 2 * p) % p; out[2] = a2;
}

int main(void) {
    long lesson[3] = { 1234, 90, 55 }; // the lesson's fixed polynomial: 1234 + 90x + 55x^2. Labelled test numbers, not random.
    Share shares[5];
    split(shares, 1234, 3, 5, P, lesson + 1, 2);
    puts("prime 2087, secret 1234, any 3 of 5");
    puts("polynomial       : 1234 + 90x + 55x^2");
    printf("shares           :");
    for (int i = 0; i < 5; i++) printf(" (%ld,%ld)", shares[i].x, shares[i].y);
    printf("\n");
    Share g1[3] = { shares[0], shares[1], shares[2] }, g2[3] = { shares[1], shares[3], shares[4] };
    printf("shares 1 2 3     : %ld\n", combine(g1, 3, 3, P));
    printf("shares 2 4 5     : %ld\n", combine(g2, 3, 3, P));
    int groups = 0, good = 0;
    for (int a = 0; a < 5; a++) for (int b = a + 1; b < 5; b++) for (int c = b + 1; c < 5; c++) {
        Share g[3] = { shares[a], shares[b], shares[c] };
        groups++;
        if (combine(g, 3, 3, P) == 1234) good++;
    }
    printf("all %d groups    : %d of %d give 1234\n", groups, good, groups);
    long v = combine(shares, 2, 3, P);
    show("two shares       ", !why, v);
    printf("two, pretend k=2 : %ld (not 1234)\n", combine(shares, 2, 2, P));
    int fits = 0;
    for (long s = 0; s < P; s++) {
        long c[3];
        fit(c, shares, s, P);
        if (evaluate(c, 3, shares[0].x, P) == shares[0].y && evaluate(c, 3, shares[1].x, P) == shares[1].y) fits++;
    }
    printf("secrets that fit shares 1 and 2 : %d of %d\n", fits, P);
    long c[3];
    fit(c, shares, 1234, P);
    printf("curve for secret 1234 : %s\n", memcmp(c, lesson, sizeof c) == 0 ? "yes" : "no");
    fit(c, shares, 500, P);
    printf("curve for secret 500  : [%ld, %ld, %ld]\n", c[0], c[1], c[2]);
    Share bad[3] = { shares[0], shares[1], { 3, shares[2].y + 1 } };
    printf("share 3 changed  : %ld (wrong, and nothing says so)\n", combine(bad, 3, 3, P));
    Share none[1];
    v = combine(none, 0, 3, P);
    show("empty list       ", !why, v);
    Share out[8];
    long ones[5] = { 1, 1, 1, 1, 1 };
    int ok = split(out, 1234, 6, 5, P, ones, 5);
    show("threshold 6 of 5 ", ok, 0);
    ok = split(out, 1234, 1, 5, P, ones, 0);
    show("threshold 1      ", ok, 0);
    ok = split(out, 2087, 3, 5, P, ones, 2);
    show("secret 2087      ", ok, 0);
    long seven_nine[2] = { 7, 9 };
    split(out, 0, 3, 5, P, seven_nine, 2);
    printf("secret 0         : %ld\n", combine(out, 3, 3, P));
    Share dup[3] = { shares[0], shares[1], shares[1] };
    v = combine(dup, 3, 3, P);
    show("duplicate x      ", !why, v);
    Share zero[3] = { { 0, 1234 }, shares[0], shares[1] };
    v = combine(zero, 3, 3, P);
    show("x = 0            ", !why, v);
    long fresh_coefs[2];
    Share fresh[5];
    random_coefs(fresh_coefs, 3, P);
    split(fresh, 1234, 3, 5, P, fresh_coefs, 2);
    printf("random split     : rebuilt %ld | same shares as above: %s\n", combine(fresh + 1, 3, 3, P), memcmp(fresh, shares, sizeof fresh) == 0 ? "yes" : "no");
    return 0;
}
// @end
