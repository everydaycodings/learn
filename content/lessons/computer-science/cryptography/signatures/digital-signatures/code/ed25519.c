// Ed25519 through OpenSSL's EVP interface (OpenSSL 3.0 or newer). Build: gcc ed25519.c -lcrypto
// The seed is the private key of RFC 8032 section 7.1, test 1, so the public key can be checked against the RFC. Real keys come from a random generator.
#include <openssl/evp.h>
#include <stdio.h>
#include <string.h>

static const unsigned char SEED[32] = {
    0x9d, 0x61, 0xb1, 0x9d, 0xef, 0xfd, 0x5a, 0x60, 0xba, 0x84, 0x4a, 0xf4, 0x92, 0xec, 0x2c, 0xc4,
    0x44, 0x49, 0xc5, 0x69, 0x7b, 0x32, 0x69, 0x19, 0x70, 0x3b, 0xac, 0x03, 0x1c, 0xae, 0x7f, 0x60};

static void hex(const char *label, const unsigned char *b, size_t n) {
    printf("%s", label);
    for (size_t i = 0; i < n; i++) printf("%02x", b[i]);
    printf("\n");
}

// @step sign
static int sign(EVP_PKEY *key, const unsigned char *msg, size_t len, unsigned char sig[64]) {
    EVP_MD_CTX *ctx = EVP_MD_CTX_new();
    size_t siglen = 64;
    EVP_DigestSignInit(ctx, NULL, NULL, NULL, key); // @note The hash argument is NULL because Ed25519 picks its own. There is no nonce to supply: it is derived from the key and the message.
    int ok = EVP_DigestSign(ctx, sig, &siglen, msg, len) == 1 && siglen == 64; // @note 64 bytes: the point R (32 bytes) and the number s (32 bytes).
    EVP_MD_CTX_free(ctx);
    return ok;
}
// @end

// @step verify
static int check(EVP_PKEY *key, const unsigned char *msg, size_t len, const unsigned char sig[64]) {
    EVP_MD_CTX *ctx = EVP_MD_CTX_new();
    EVP_DigestVerifyInit(ctx, NULL, NULL, NULL, key);
    int ok = EVP_DigestVerify(ctx, sig, 64, msg, len) == 1; // @note Returns 1 for good, 0 for a bad signature. Test it exactly: a nonzero test also accepts the error value -1.
    EVP_MD_CTX_free(ctx);
    return ok;
}
// @end

static const char *py(int b) { return b ? "True" : "False"; }

int main(void) {
    const unsigned char *message = (const unsigned char *)"pay Bob 5";
    size_t len = strlen((const char *)message);

    // @step key
    EVP_PKEY *key = EVP_PKEY_new_raw_private_key(EVP_PKEY_ED25519, NULL, SEED, 32); // @note The private key is 32 bytes. Ed25519 hashes it into the secret scalar and a second secret used to make nonces.
    unsigned char pub[32];
    size_t publen = 32;
    EVP_PKEY_get_raw_public_key(key, pub, &publen); // @note The public key is 32 bytes too: one curve point, packed.
    hex("public key       : ", pub, 32);
    // @end

    unsigned char sig[64], again[64];
    sign(key, message, len, sig);
    sign(key, message, len, again);
    hex("signature        : ", sig, 64);
    printf("signed twice, same bytes: %s\n", py(memcmp(sig, again, 64) == 0)); // @note The nonce is not random, so the signature is the same every time. That removes the risk of a bad random generator.
    printf("genuine message  : %s\n", py(check(key, message, len, sig)));

    // @step tamper
    printf("changed message  : %s\n", py(check(key, (const unsigned char *)"pay Bob 50", 10, sig))); // @note One more character and the check fails.
    sig[63] ^= 1;
    printf("changed signature: %s\n", py(check(key, message, len, sig))); // @note One flipped bit in s fails it too.
    // @end
    EVP_PKEY_free(key);
    return 0;
}
