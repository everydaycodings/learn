// Session keys: two direction keys and a nonce base from one shared secret, with OpenSSL's HKDF. Build: gcc sessionkeys.c -lcrypto
#include <openssl/crypto.h>
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <openssl/kdf.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef unsigned char u8;

static const u8 *SALT = (const u8 *)"salt-8e31c2a7d4"; // public; in real use fresh and random, or the handshake's own values
#define SALT_LEN 15

static void unhex(const char *s, u8 *out) {
    for (size_t i = 0; i < strlen(s) / 2; i++) sscanf(s + 2 * i, "%2hhx", &out[i]);
}

static void show(const char *name, const u8 *b, size_t n) {
    printf("%-25s: ", name);
    for (size_t i = 0; i < n; i++) printf("%02x", b[i]);
    printf("\n");
}

// @step library
static void derive(const u8 *secret, size_t slen, const u8 *salt, size_t saltlen, const char *label, u8 *out, size_t n) {
    EVP_PKEY_CTX *c = EVP_PKEY_CTX_new_id(EVP_PKEY_HKDF, NULL);
    if (!(EVP_PKEY_derive_init(c) == 1 && EVP_PKEY_CTX_set_hkdf_md(c, EVP_sha256()) == 1 && EVP_PKEY_CTX_set1_hkdf_salt(c, salt, (int)saltlen) == 1
          && EVP_PKEY_CTX_set1_hkdf_key(c, secret, (int)slen) == 1 && EVP_PKEY_CTX_add1_hkdf_info(c, (const u8 *)label, (int)strlen(label)) == 1
          && EVP_PKEY_derive(c, out, &n) == 1)) { // @note The library does extract and expand. The label (info) says what the bytes are for.
        fprintf(stderr, "hkdf failed\n");
        exit(1);
    }
    EVP_PKEY_CTX_free(c);
}

static void session_keys(const u8 *secret, u8 c2s[32], u8 s2c[32], u8 nonce[12]) {
    derive(secret, 32, SALT, SALT_LEN, "example v1 client to server key", c2s, 32); // @note One label per job: the client's sending key,
    derive(secret, 32, SALT, SALT_LEN, "example v1 server to client key", s2c, 32); // @note the server's sending key,
    derive(secret, 32, SALT, SALT_LEN, "example v1 nonce base", nonce, 12); // @note and 12 bytes to build nonces from.
}
// @end

static void tag(const u8 *key, const char *msg, u8 out[32]) {
    unsigned int n = 32;
    HMAC(EVP_sha256(), key, 32, (const u8 *)msg, strlen(msg), out, &n);
}

static const char *accepts(const u8 *key, const char *msg, const u8 *t) {
    u8 expected[32];
    tag(key, msg, expected);
    return CRYPTO_memcmp(expected, t, 32) == 0 ? "accepted" : "rejected"; // @note A comparison that takes the same time wherever the two differ.
}

int main(void) {
    u8 secret[32], c2s[32], s2c[32], nonce[12];
    unhex("9f2e7c41d0b86a35e1f4083c7a95d2b64c81e07fa3592d6bb0c4178e3a5f9d02", secret); // the 32 bytes both sides agreed on
    // @step derive
    session_keys(secret, c2s, s2c, nonce);
    show("c2s", c2s, 32);
    show("s2c", s2c, 32);
    show("nonce base", nonce, 12);
    // @end

    // @step agree
    u8 b_c2s[32], b_s2c[32], b_nonce[12], copy[32];
    memcpy(copy, secret, 32); // @note The other side has its own copy of the secret and runs the same code. Nothing else is sent.
    session_keys(copy, b_c2s, b_s2c, b_nonce);
    printf("%-25s: %s\n", "other side agrees", memcmp(b_c2s, c2s, 32) == 0 && memcmp(b_s2c, s2c, 32) == 0 && memcmp(b_nonce, nonce, 12) == 0 ? "yes" : "no");
    printf("%-25s: %s\n", "c2s equals s2c", memcmp(c2s, s2c, 32) == 0 ? "yes" : "no"); // @note Different labels, so the two directions never share a key.
    // @end

    // @step reflect
    const char *msg = "pay=100&to=alice";
    u8 sent[32];
    tag(c2s, msg, sent); // @note The client's message, sealed with the client's sending key. An attacker records it and sends it back to the client.
    printf("%-25s: %s\n", "reflected, one key", accepts(c2s, msg, sent)); // @note If one key served both directions, the client would check it with that key and accept its own message.
    printf("%-25s: %s\n", "reflected, two keys", accepts(s2c, msg, sent)); // @note The client checks incoming messages with the server's key, so its own seal fails.
    // @end

    // @step wrong
    u8 flipped[32], w_c2s[32], w_s2c[32], w_nonce[12];
    memcpy(flipped, secret, 32);
    flipped[0] ^= 1; // @note One bit of the secret changed.
    session_keys(flipped, w_c2s, w_s2c, w_nonce);
    printf("one bit flipped, all differ: %s\n", memcmp(w_c2s, c2s, 32) != 0 && memcmp(w_s2c, s2c, 32) != 0 && memcmp(w_nonce, nonce, 12) != 0 ? "yes" : "no");
    // @end

    // @step files
    u8 main_key[32], salt_a[16], salt_b[16], key_a[32], key_b[32], again[32];
    unhex("c3a1f07d52e9b68410dc9a2f7be3145d8e60a9c7f2b4351d0e8a6c93b7f2d541", main_key);
    unhex("1d4be07a93c52f68a0e1b7d34c9f5028", salt_a);
    unhex("e8f25a0c71b39d46c2a8e5f01b7d3694", salt_b);
    derive(main_key, 32, salt_a, 16, "file key v1", key_a, 32); // @note A fresh key for each file: the main key, a random salt stored beside the file, and a fixed label.
    derive(main_key, 32, salt_b, 16, "file key v1", key_b, 32);
    show("file key A", key_a, 32);
    show("file key B", key_b, 32);
    derive(main_key, 32, salt_a, 16, "file key v1", again, 32);
    printf("%-25s: %s\n", "file A again", memcmp(again, key_a, 32) == 0 ? "same key" : "different"); // @note Opening the file later: read the salt, derive again.
    // @end
    return 0;
}
