// HKDF-SHA-256 (RFC 5869) from scratch, on top of OpenSSL's HMAC(). Build: gcc hkdf.c -lcrypto
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define HASH_LEN 32 // SHA-256 makes 32 bytes
#define MAX_INFO 128

static void hmac_sha256(const unsigned char *key, size_t klen, const unsigned char *msg, size_t mlen, unsigned char out[HASH_LEN]) {
    unsigned int n = HASH_LEN;
    HMAC(EVP_sha256(), key, (int)klen, msg, mlen, out, &n);
}

static size_t unhex(const char *s, unsigned char *out) {
    size_t n = strlen(s) / 2;
    for (size_t i = 0; i < n; i++) sscanf(s + 2 * i, "%2hhx", &out[i]);
    return n;
}

static void hex(const unsigned char *b, size_t n, char *out) {
    for (size_t i = 0; i < n; i++) sprintf(out + 2 * i, "%02x", b[i]);
}

// @step extract
static void extract(const unsigned char *salt, size_t slen, const unsigned char *secret, size_t len, unsigned char prk[HASH_LEN]) {
    static const unsigned char zeros[HASH_LEN] = {0}; // @note No salt means 32 zero bytes.
    if (slen == 0) hmac_sha256(zeros, HASH_LEN, secret, len, prk);
    else hmac_sha256(salt, slen, secret, len, prk); // @note One HMAC. The salt is the HMAC key and the secret is the message. The result, the PRK, is 32 bytes that look random.
}
// @end

// @step expand
// Returns 1 on success and 0 when HKDF refuses. `out` must have room for `length` bytes.
static int expand(const unsigned char prk[HASH_LEN], const unsigned char *info, size_t ilen, unsigned char *out, size_t length) {
    if (length > 255 * HASH_LEN || ilen > MAX_INFO) return 0; // @note The counter below is one byte and starts at 1, so 255 blocks of 32 bytes is the most there is.
    unsigned char buf[HASH_LEN + MAX_INFO + 1], block[HASH_LEN] = {0};
    size_t blen = 0; // @note No previous block yet.
    for (size_t counter = 1, done = 0; done < length; counter++) { // @note One block for every 32 bytes wanted, rounded up.
        memcpy(buf, block, blen);
        memcpy(buf + blen, info, ilen);
        buf[blen + ilen] = (unsigned char)counter; // @note The previous block, the label, and a one-byte counter.
        hmac_sha256(prk, HASH_LEN, buf, blen + ilen + 1, block); // @note The PRK is the HMAC key.
        blen = HASH_LEN;
        size_t take = length - done < HASH_LEN ? length - done : HASH_LEN; // @note The last block is cut to fit. Asking for less never gives different bytes, only fewer.
        memcpy(out + done, block, take);
        done += take;
    }
    return 1;
}
// @end

// @step hkdf
static int hkdf(const unsigned char *secret, size_t len, const unsigned char *salt, size_t slen, const unsigned char *info, size_t ilen, unsigned char *out, size_t length) {
    unsigned char prk[HASH_LEN];
    extract(salt, slen, secret, len, prk);
    return expand(prk, info, ilen, out, length); // @note The whole function: concentrate, then stretch.
}
// @end

// @step check
static const char *rfc_case(const char *ikm, const char *salt, const char *info, size_t length, const char *want) {
    unsigned char i[128], s[128], n[128], out[128];
    char text[257];
    size_t il = unhex(ikm, i), sl = unhex(salt, s), nl = unhex(info, n);
    hkdf(i, il, s, sl, n, nl, out, length);
    hex(out, length, text);
    return strcmp(text, want) == 0 ? "ok" : "WRONG";
}
// @end

int main(void) {
    // @step demo
    printf("rfc 5869 case 1 : %s\n", rfc_case("0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b", "000102030405060708090a0b0c", "f0f1f2f3f4f5f6f7f8f9", 42, "3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865")); // @note Published answers, so a typo in the code shows up here.
    printf("rfc 5869 case 3 : %s\n", rfc_case("0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b", "", "", 42, "8da4e775a563c18f715f802a063c5a31b8a11f5c5ee1879ec3454e5f3c738d2d9d201395faa4b61a96c8")); // @note Case 3 has no salt and no info.
    unsigned char secret[32], prk[32], key[32], nonce[12];
    char text[65];
    unhex("9f2e7c41d0b86a35e1f4083c7a95d2b64c81e07fa3592d6bb0c4178e3a5f9d02", secret); // @note Our running secret: the 32 bytes two sides agreed on.
    extract((const unsigned char *)"salt-8e31c2a7d4", 15, secret, 32, prk);
    hex(prk, 32, text);
    printf("prk     : %s\n", text);
    const char *c2s = "example v1 client to server key", *s2c = "example v1 server to client key", *nb = "example v1 nonce base";
    expand(prk, (const unsigned char *)c2s, strlen(c2s), key, 32); // @note One label per job. Different labels give unrelated keys.
    hex(key, 32, text);
    printf("c2s     : %s\n", text);
    expand(prk, (const unsigned char *)s2c, strlen(s2c), key, 32);
    hex(key, 32, text);
    printf("s2c     : %s\n", text);
    expand(prk, (const unsigned char *)nb, strlen(nb), nonce, 12);
    hex(nonce, 12, text);
    printf("nonce   : %s\n", text);
    unsigned char *big = malloc(255 * HASH_LEN + 1);
    if (!expand(prk, (const unsigned char *)"x", 1, big, 255 * HASH_LEN + 1)) printf("too long: refused\n"); // @note HKDF cannot stretch without limit.
    free(big);
    // @end
    return 0;
}
