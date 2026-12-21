// Shamir's secret sharing byte by byte over GF(256), splitting a 32-byte key, with checks that catch a wrong share.
// Plain C with OpenSSL for SHA-256 and random bytes. Real splits use RAND_bytes (the operating system). test_random is labelled test numbers, so the output is fixed.
#include <openssl/evp.h>
#include <openssl/rand.h>
#include <stdio.h>
#include <string.h>

#define KEYLEN 32
#define MAXN 8
typedef struct { int k, x; int len; unsigned char y[KEYLEN]; } Share;
typedef void (*Random)(unsigned char *out, int n);
static const char *why; // the reason the last call refused, or NULL

// @step field
static unsigned char gf_mul(unsigned char a, unsigned char b) {
    unsigned char r = 0;
    for (int i = 0; i < 8; i++) {
        if (b & 1) r ^= a; // @note Adding in this field is XOR, so adding a shifted copy of a is an XOR.
        unsigned char top = a & 0x80;
        a <<= 1;
        if (top) a ^= 0x1b; // @note The top bit fell off: reduce by x^8 + x^4 + x^3 + x + 1, the same field as AES.
        b >>= 1;
    }
    return r;
}

static unsigned char gf_inv(unsigned char a) {
    if (a == 0) { why = "zero has no inverse"; return 0; }
    unsigned char r = 1, b = a;
    static const int e[8] = { 0, 1, 1, 1, 1, 1, 1, 1 }; // @note 254 is 11111110 in binary, read from the right: square and multiply gives a^254, and a^255 = 1 for every nonzero a.
    for (int i = 0; i < 8; i++) {
        if (e[i]) r = gf_mul(r, b);
        b = gf_mul(b, b);
    }
    return r;
}

static unsigned char evaluate(const unsigned char *coefs, int count, unsigned char x) {
    unsigned char y = 0;
    for (int i = count - 1; i >= 0; i--) y = gf_mul(y, x) ^ coefs[i];
    return y;
}
// @end

// @step split
static int split(Share *out, const unsigned char *secret, int len, int k, int n, Random random) {
    why = NULL;
    if (len == 0) { why = "empty secret"; return 0; }
    if (k < 2) { why = "threshold below 2"; return 0; }
    if (k > n) { why = "threshold above shares"; return 0; }
    if (n > 255) { why = "more than 255 shares"; return 0; }
    if (n > MAXN) { why = "this listing holds at most 8 shares"; return 0; } // the arrays below are fixed size
    unsigned char coefs[MAXN][KEYLEN];
    for (int j = 0; j < k - 1; j++) random(coefs[j], len); // @note One fresh random byte per secret byte for each power of x. Zero is allowed: forcing a nonzero top coefficient would rule out one possible secret.
    for (int i = 0; i < n; i++) {
        out[i].k = k; out[i].x = i + 1; out[i].len = len;
        for (int b = 0; b < len; b++) { // @note Every byte of the key gets its own polynomial. Share x holds each polynomial's value at x.
            unsigned char poly[MAXN] = { secret[b] };
            for (int j = 0; j < k - 1; j++) poly[j + 1] = coefs[j][b];
            out[i].y[b] = evaluate(poly, k, (unsigned char)(i + 1));
        }
    }
    return 1;
}
// @end

// @step combine
static int combine(unsigned char *out, const Share *s, int count) {
    why = NULL;
    if (count == 0) { why = "no shares"; return 0; }
    int k = s[0].k, size = s[0].len;
    if (count < k) { why = "too few shares"; return 0; }
    for (int i = 0; i < count; i++) if (s[i].k != k) { why = "shares disagree about the threshold"; return 0; }
    for (int i = 0; i < count; i++) if (size == 0 || s[i].len != size) { why = "shares differ in length"; return 0; }
    for (int i = 0; i < count; i++) if (s[i].x == 0) { why = "x is zero"; return 0; }
    for (int i = 0; i < count; i++) for (int j = 0; j < i; j++) if (s[i].x == s[j].x) { why = "duplicate x"; return 0; }
    unsigned char weights[MAXN];
    for (int i = 0; i < count; i++) {
        unsigned char num = 1, den = 1;
        for (int j = 0; j < count; j++) {
            if (i == j) continue;
            num = gf_mul(num, s[j].x);
            den = gf_mul(den, s[j].x ^ s[i].x); // @note Subtracting is XOR in this field, so x_j - x_i is x_j ^ x_i.
        }
        weights[i] = gf_mul(num, gf_inv(den)); // @note The same weights as the prime version, now with GF(256) arithmetic.
    }
    memset(out, 0, size);
    for (int i = 0; i < count; i++) for (int b = 0; b < size; b++) out[b] ^= gf_mul(s[i].y[b], weights[i]);
    return 1;
}
// @end

static void hex(char *out, const unsigned char *b, int n) {
    for (int i = 0; i < n; i++) sprintf(out + 2 * i, "%02x", b[i]);
}

// @step check
static void sha256_of(const char *label, const unsigned char *head, int head_len, const unsigned char *body, int body_len, char *out_hex) {
    unsigned char buf[64 + KEYLEN], md[32];
    unsigned int mdlen;
    int n = (int)strlen(label);
    memcpy(buf, label, n);
    memcpy(buf + n, head, head_len);
    memcpy(buf + n + head_len, body, body_len);
    EVP_Digest(buf, n + head_len + body_len, md, &mdlen, EVP_sha256(), NULL);
    hex(out_hex, md, 32);
}

static void commit(char *out_hex, const Share *s) {
    unsigned char head[2] = { (unsigned char)s->k, (unsigned char)s->x };
    sha256_of("share", head, 2, s->y, s->len, out_hex); // @note A public hash of one share. It names the threshold and the position, so a share cannot be moved.
}

static void key_check(char *out_hex, const unsigned char *key) {
    sha256_of("key", NULL, 0, key, KEYLEN, out_hex); // @note A hash of the rebuilt key. Safe to publish only because the key is 32 random bytes: nobody can search for it.
}

static int first_bad(const Share *s, int count, char commits[][65]) {
    for (int i = 0; i < count; i++) {
        char now[65];
        commit(now, &s[i]);
        if (strcmp(now, commits[s[i].x]) != 0) return s[i].x; // @note Compare each share with the commitment published for its position.
    }
    return 0;
}
// @end

static int test_used; // TEST ONLY and not random: 29, 102, 175 ... so every language prints the same shares
static void test_random(unsigned char *out, int n) {
    for (int i = 0; i < n; i++) out[i] = (unsigned char)(test_used++ * 73 + 29);
}
static void os_random(unsigned char *out, int n) {
    if (RAND_bytes(out, n) != 1) puts("no randomness"); // the operating system's generator
}

static void show(const char *label, int ok) {
    if (ok && !why) printf("%s: ok\n", label);
    else printf("%s: refused (%s)\n", label, why);
}

static int same(const Share *a, const Share *b, int n) {
    for (int i = 0; i < n; i++) if (a[i].x != b[i].x || memcmp(a[i].y, b[i].y, KEYLEN) != 0) return 0;
    return 1;
}

// @step demo
int main(void) {
    unsigned char key[KEYLEN];
    for (int i = 0; i < KEYLEN; i++) key[i] = (unsigned char)(i * 37 + 11); // a labelled test key, not a real one
    Share shares[5];
    test_used = 0;
    split(shares, key, KEYLEN, 3, 5, test_random);
    char commits[6][65], text[2 * KEYLEN + 5], kc[65], kc2[65];
    for (int i = 0; i < 5; i++) commit(commits[shares[i].x], &shares[i]);
    hex(text, key, KEYLEN);
    printf("key (test only)  : %s\n", text);
    for (int i = 0; i < 5; i++) {
        unsigned char one[2 + KEYLEN] = { (unsigned char)shares[i].k, (unsigned char)shares[i].x };
        memcpy(one + 2, shares[i].y, KEYLEN);
        hex(text, one, 2 + KEYLEN);
        printf("share %d          : %s\n", shares[i].x, text);
    }
    for (int i = 0; i < 5; i++) printf("commitment %d     : %.16s...\n", shares[i].x, commits[shares[i].x]);
    key_check(kc, key);
    printf("key check        : %.16s...\n", kc);
    int picks[2][3] = { { 0, 2, 4 }, { 1, 3, 4 } };
    for (int p = 0; p < 2; p++) {
        Share g[3] = { shares[picks[p][0]], shares[picks[p][1]], shares[picks[p][2]] };
        unsigned char got[KEYLEN];
        combine(got, g, 3);
        key_check(kc2, got);
        printf("shares %d %d %d     : rebuilt, key check %s\n", picks[p][0] + 1, picks[p][1] + 1, picks[p][2] + 1, strcmp(kc, kc2) == 0 ? "ok" : "FAILED");
    }
    int good = 0;
    for (int a = 0; a < 5; a++) for (int b = a + 1; b < 5; b++) for (int c = b + 1; c < 5; c++) {
        Share g[3] = { shares[a], shares[b], shares[c] };
        unsigned char got[KEYLEN];
        combine(got, g, 3);
        if (memcmp(got, key, KEYLEN) == 0) good++;
    }
    printf("all 10 groups    : %d of 10 rebuild the key\n", good);
    unsigned char got[KEYLEN];
    show("two shares       ", combine(got, shares, 2));
    Share bent[5];
    memcpy(bent, shares, sizeof bent);
    bent[3].y[7] ^= 1;
    printf("share 4 changed  : share %d does not match its commitment\n", first_bad(bent, 5, commits));
    Share trio[3] = { bent[3], shares[0], shares[1] };
    combine(got, trio, 3);
    key_check(kc2, got);
    printf("  no commitments : %s\n", strcmp(kc, kc2) != 0 ? "key check fails" : "key check passes");
    Share out[MAXN];
    show("empty key        ", split(out, key, 0, 3, 5, test_random));
    show("threshold 6 of 5 ", split(out, key, KEYLEN, 6, 5, test_random));
    show("threshold 1      ", split(out, key, KEYLEN, 1, 5, test_random));
    Share dup[3] = { shares[0], shares[1], shares[1] };
    show("duplicate x      ", combine(got, dup, 3));
    Share zero[3] = { shares[0], shares[1], shares[2] };
    zero[2].x = 0;
    show("x = 0            ", combine(got, zero, 3));
    Share lens[3] = { shares[0], shares[1], shares[2] };
    lens[2].len = 5;
    show("two lengths      ", combine(got, lens, 3));
    Share fresh[5], again[5];
    split(fresh, key, KEYLEN, 3, 5, os_random);
    split(again, key, KEYLEN, 3, 5, os_random);
    combine(got, fresh + 1, 3);
    printf("random split     : rebuilt %s | same shares as above: %s | two splits equal: %s\n", memcmp(got, key, KEYLEN) == 0 ? "yes" : "no", same(fresh, shares, 5) ? "yes" : "no", same(fresh, again, 5) ? "yes" : "no");
    return 0;
}
// @end
