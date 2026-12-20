// HMAC-DRBG with SHA-256, as in NIST SP 800-90A section 10.1.2. For learning only: never use it as your random source.
// Build: gcc drbg.c -lcrypto
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <stdio.h>
#include <string.h>

typedef struct { unsigned char k[32], v[32]; } Drbg;

static void mac(const unsigned char *key, const unsigned char *data, size_t n, unsigned char out[32]) {
    unsigned int len = 0;
    HMAC(EVP_sha256(), key, 32, data, n, out, &len);
}

// @step update
static void update(Drbg *d, const unsigned char *data, size_t n) {
    unsigned char buf[32 + 1 + 128];
    memcpy(buf, d->v, 32);
    buf[32] = 0x00;
    if (n) memcpy(buf + 33, data, n);
    mac(d->k, buf, 33 + n, d->k); // @note Mix the data into the key. With no data, this still replaces the key.
    mac(d->k, d->v, 32, d->v);    // @note The value V is the part that gets turned into output.
    if (n == 0) return;           // @note With data, the standard runs the same two lines again with a 01 byte.
    memcpy(buf, d->v, 32);
    buf[32] = 0x01;
    memcpy(buf + 33, data, n);
    mac(d->k, buf, 33 + n, d->k);
    mac(d->k, d->v, 32, d->v);
}
// @end

// @step instantiate
static void instantiate(Drbg *d, const unsigned char *entropy, const unsigned char *nonce) {
    unsigned char seed[48];
    memset(d->k, 0x00, 32); // @note K starts as 32 zero bytes.
    memset(d->v, 0x01, 32); // @note V starts as 32 bytes of 01.
    memcpy(seed, entropy, 32);
    memcpy(seed + 32, nonce, 16);
    update(d, seed, 48); // @note The secret seed is mixed in. From now on, the state depends on it.
}
// @end

// @step generate
static void generate(Drbg *d, unsigned char *out, size_t n) {
    for (size_t done = 0; done < n; done += 32) { // @note Each block of output is one HMAC of the last block.
        mac(d->k, d->v, 32, d->v);
        memcpy(out + done, d->v, n - done < 32 ? n - done : 32);
    }
    update(d, NULL, 0); // @note Replace K and V before returning, so the state that made this output is gone.
}
// @end

// @step reseed
__attribute__((unused)) static void reseed(Drbg *d, const unsigned char *entropy, size_t n) {
    update(d, entropy, n); // @note Fresh entropy goes through the same update, so a state that leaked is repaired.
}
// @end

static void from_hex(const char *s, unsigned char *out) {
    for (size_t i = 0; s[2 * i]; i++) sscanf(s + 2 * i, "%2hhx", &out[i]);
}

int main(void) {
    // @step demo
    unsigned char entropy[32], nonce[16], expected[128], first[128], second[128];
    from_hex("ca851911349384bffe89de1cbdc46e6831e44d34a4fb935ee285dd14b71a7488", entropy); // @note The first test vector of NIST's HMAC_DRBG file for SHA-256, with no reseed.
    from_hex("659ba96c601dc69fc902940805ec0ca8", nonce);
    from_hex("e528e9abf2dece54d47c7e75e5fe302149f817ea9fb4bee6f4199697d04d5b89d54fbb978a15b5c443c9ec21036d2460b6f73ebad0dc2aba6e624abf07745bc107694bb7547bb0995f70de25d6b29e2d3011bb19d27676c07162c8b5ccde0668961df86803482cb37ed6d5c0bb8d50cf1f50d476aa0458bdaba806f48be9dcb8", expected);
    Drbg d;
    instantiate(&d, entropy, nonce);
    generate(&d, first, 128); // @note The test lists only the output of the second call.
    unsigned char key_before[32];
    memcpy(key_before, d.k, 32);
    generate(&d, second, 128);
    printf("cavp count 0 : %s\n", memcmp(second, expected, 128) == 0 ? "ok" : "WRONG");
    printf("second output: ");
    for (int i = 0; i < 8; i++) printf("%02x", second[i]);
    printf(" ...\n");
    printf("key replaced : %s\n", memcmp(d.k, key_before, 32) != 0 ? "yes" : "no");
    unsigned char a[32], b[32], c[32], flipped[32];
    memcpy(flipped, entropy, 32);
    flipped[0] ^= 1; // @note The same seed with one bit flipped.
    instantiate(&d, entropy, nonce);
    generate(&d, a, 32);
    instantiate(&d, entropy, nonce);
    generate(&d, b, 32);
    instantiate(&d, flipped, nonce);
    generate(&d, c, 32);
    printf("same seed    : %s\n", memcmp(a, b, 32) == 0 ? "same output" : "different output");
    printf("one bit off  : %s\n", memcmp(a, c, 32) == 0 ? "same output" : "different output");
    // @end
    return 0;
}
