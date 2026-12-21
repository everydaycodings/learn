// Fingerprints: one mark per recipient, a trace of a leak, and a signed label. Build: gcc fingerprint.c -lcrypto
// C's sqrt and exp live in the maths library, which this build does not link, so two short loops stand in for them.
#include <openssl/evp.h>
#include <openssl/sha.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define W 48
#define H 32
#define MASTER 20261222u
#define STRENGTH 4
#define ALPHA 1e-6
#define RECIPIENTS 8
#define PI 3.14159265358979323846

static const unsigned char SEED[32] = { // RFC 8032 test seed. A real signing key is random and secret.
    0x9d, 0x61, 0xb1, 0x9d, 0xef, 0xfd, 0x5a, 0x60, 0xba, 0x84, 0x4a, 0xf4, 0x92, 0xec, 0x2c, 0xc4,
    0x44, 0x49, 0xc5, 0x69, 0x7b, 0x32, 0x69, 0x19, 0x70, 0x3b, 0xac, 0x03, 0x1c, 0xae, 0x7f, 0x60};

static int clamp(int v) { return v < 0 ? 0 : v > 255 ? 255 : v; }

static void make_picture(int *px) {
    uint32_t s = 12345;
    for (int y = 0; y < H; y++) {
        for (int x = 0; x < W; x++) {
            s = s * 1664525u + 1013904223u;
            int n = (s >> 24) & 3;
            int r = 70 + 3 * y, g = 120 + 2 * y, b = 200 + y;
            if ((x - 36) * (x - 36) + (y - 8) * (y - 8) <= 25) { r = 240; g = 200; b = 70; }
            int tri = abs((x * 2) % 16 - 8);
            if (y >= 20 + (tri >> 1)) { r = 50 + 2 * y - 40; g = 120 + (tri << 2); b = 60; }
            px[y * W + x] = (77 * (r + n) + 150 * (g + n) + 29 * (b + n)) >> 8;
        }
    }
}

static uint32_t mix32(uint32_t x) {
    x = (x ^ (x >> 16)) * 0x85ebca6bu;
    x = (x ^ (x >> 13)) * 0xc2b2ae35u;
    return x ^ (x >> 16);
}

static int sign(uint32_t key, int i) { return (mix32(key + (uint32_t)i * 0x9e3779b9u) >> 31) ? 1 : -1; }

static void embed(const int *px, int *out, uint32_t key, int strength) {
    for (int i = 0; i < W * H; i++) out[i] = clamp(px[i] + strength * sign(key, i));
}

static double root(double v) {
    double x = v > 1 ? v : 1;
    for (int i = 0; i < 100; i++) x = 0.5 * (x + v / x);
    return x;
}

static double expo(double x) {
    x /= 64;
    double term = 1, sum = 1;
    for (int n = 1; n < 20; n++) { term *= x / n; sum += term; }
    for (int i = 0; i < 6; i++) sum *= sum;
    return sum;
}

static double z_score(const int *px, uint32_t key) {
    int64_t S = 0, Q = 0;
    for (int y = 1; y < H - 1; y++) {
        for (int x = 1; x < W - 1; x++) {
            int i = y * W + x;
            int64_t v = 4 * px[i] - px[i - 1] - px[i + 1] - px[i - W] - px[i + W];
            S += v * sign(key, i);
            Q += v * v;
        }
    }
    return (double)S / root((double)Q);
}

static double tail(double z) {
    double t = z;
    for (int k = 60; k >= 1; k--) t = z + k / t;
    return expo(-z * z / 2) / root(2 * PI) / t;
}

static double threshold(double alpha) {
    double lo = 3, hi = 40;
    for (int i = 0; i < 60; i++) {
        double mid = (lo + hi) / 2;
        if (tail(mid) > alpha) lo = mid;
        else hi = mid;
    }
    return (lo + hi) / 2;
}

// @step copies
static uint32_t recipient_key(int id) {
    return mix32(MASTER + (uint32_t)(id + 1) * 0x9e3779b1u); // @note One key per recipient, made from the master secret and the recipient's number. Nobody can make another recipient's key without the master.
}
// @end

// @step trace
static double LIMIT;

static int trace(const int *px, double *z, int *accused) {
    int n = 0;
    for (int id = 0; id < RECIPIENTS; id++) {
        z[id] = z_score(px, recipient_key(id)); // @note Test the leaked picture against every recipient's pattern.
        if (z[id] > LIMIT) accused[n++] = id; // @note Accuse only those above the limit. The highest score alone proves nothing.
    }
    return n;
}
// @end

static void brighten(const int *px, int *out, int d) { for (int i = 0; i < W * H; i++) out[i] = clamp(px[i] + d); }

static void noise(const int *px, int *out, int amp) {
    for (int i = 0; i < W * H; i++) out[i] = clamp(px[i] + (int)(mix32(99u + (uint32_t)i * 0x9e3779b9u) % (uint32_t)(2 * amp + 1)) - amp);
}

static void average(int pics[][W * H], const int *ids, int count, int *out) {
    for (int i = 0; i < W * H; i++) {
        int sum = 0;
        for (int k = 0; k < count; k++) sum += pics[ids[k]][i];
        out[i] = (2 * sum + count) / (2 * count); // @note The colluders' attack: average their copies, so each pattern is left at about 1 / (number of colluders) of its strength.
    }
}

static void print_list(const int *a, int n) {
    printf("[");
    for (int i = 0; i < n; i++) printf("%s%d", i ? ", " : "", a[i]);
    printf("]");
}

static void print_scores(const double *z, const int *ids, int n) {
    for (int i = 0; i < n; i++) printf("%s%d:%.2f", i ? " " : "", ids[i], z[ids[i]]);
}

// @step label
static void label_for(const int *px, char *label) {
    unsigned char raw[W * H], sum[32];
    for (int i = 0; i < W * H; i++) raw[i] = (unsigned char)px[i];
    SHA256(raw, sizeof raw, sum);
    char hex[65];
    for (int i = 0; i < 32; i++) sprintf(hex + 2 * i, "%02x", sum[i]);
    sprintf(label, "{\"creator\":\"Hill Studio\",\"picture_sha256\":\"%s\"}", hex); // @note The label says who made the picture and holds a SHA-256 hash of every grey value.
}

static int label_ok(EVP_PKEY *key, const int *px, const char *label, const unsigned char *sig) {
    EVP_MD_CTX *ctx = EVP_MD_CTX_new();
    EVP_DigestVerifyInit(ctx, NULL, NULL, NULL, key);
    int signed_ok = EVP_DigestVerify(ctx, sig, 64, (const unsigned char *)label, strlen(label)) == 1; // @note First check: the label is the one the signer signed. Test for exactly 1: the error value is -1, which a plain nonzero test would accept.
    EVP_MD_CTX_free(ctx);
    char again[256];
    label_for(px, again);
    return signed_ok && strcmp(label, again) == 0; // @note Second check: the label belongs to this picture. A single grey value changed makes the hash differ.
}
// @end

static const char *verdict(int ok) { return ok ? "accepted" : "rejected"; }

int main(void) {
    static int picture[W * H], copies[RECIPIENTS][W * H], leak[W * H], other[W * H];
    double z[RECIPIENTS];
    int accused[RECIPIENTS], all[RECIPIENTS] = {0, 1, 2, 3, 4, 5, 6, 7};
    make_picture(picture);
    for (int id = 0; id < RECIPIENTS; id++) embed(picture, copies[id], recipient_key(id), STRENGTH);
    LIMIT = threshold(ALPHA / RECIPIENTS);
    printf("copies          : %d recipients, strength %d, one pattern each\n", RECIPIENTS, STRENGTH);
    brighten(copies[5], other, 20);
    noise(other, leak, 8);
    int n = trace(leak, z, accused);
    printf("leaked copy     : recipient 5's picture, brightened by 20, noise up to 8 added\n");
    printf("scores          : ");
    print_scores(z, all, RECIPIENTS);
    printf("\nlimit           : z above %.2f\naccused         : ", LIMIT);
    print_list(accused, n);
    printf("\n");
    int pair[] = {2, 6}, trio[] = {2, 5, 6};
    for (int t = 0; t < 2; t++) {
        const int *who = t ? trio : pair;
        int count = t ? 3 : 2;
        average(copies, who, count, other);
        n = trace(other, z, accused);
        char name[32] = "";
        for (int i = 0; i < count; i++) sprintf(name + strlen(name), "%s%d", i ? ", " : "", who[i]);
        strcat(name, " average");
        printf("%-16s: accused ", name);
        print_list(accused, n);
        printf(", scores ");
        print_scores(z, who, count);
        printf("\n");
    }

    EVP_PKEY *key = EVP_PKEY_new_raw_private_key(EVP_PKEY_ED25519, NULL, SEED, 32); // @note The private key is 32 bytes. Ed25519 hashes it into the secret scalar and a second secret used to make nonces.
    char label[256];
    label_for(copies[5], label);
    unsigned char sig[64];
    size_t siglen = 64;
    EVP_MD_CTX *ctx = EVP_MD_CTX_new();
    EVP_DigestSignInit(ctx, NULL, NULL, NULL, key);
    EVP_DigestSign(ctx, sig, &siglen, (const unsigned char *)label, strlen(label)); // @note The signature covers the label exactly. Change one character of it and the check fails.
    EVP_MD_CTX_free(ctx);
    printf("label           : %s\nsignature       : ", label);
    for (int i = 0; i < 64; i++) printf("%02x", sig[i]);
    printf("\n%-16s: %s\n", "label as sent", verdict(label_ok(key, copies[5], label, sig)));
    brighten(copies[5], other, 1);
    n = trace(other, z, accused);
    printf("%-16s: label %s, mark still names ", "brightened by 1", verdict(label_ok(key, other, label, sig)));
    print_list(accused, n);
    printf(" (z %.2f)\n", z[5]);
    n = trace(copies[5], z, accused);
    printf("%-16s: nothing to check, mark still names ", "label cut off");
    print_list(accused, n);
    printf(" (z %.2f)\n", z[5]);
    EVP_PKEY_free(key);
    return 0;
}
