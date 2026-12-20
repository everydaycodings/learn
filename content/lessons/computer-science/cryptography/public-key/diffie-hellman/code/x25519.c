// X25519 key agreement with OpenSSL (EVP), then a session key made with HKDF-SHA-256.
#include <openssl/evp.h>
#include <openssl/kdf.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static void check(int ok) { if (!ok) { fprintf(stderr, "openssl failed\n"); exit(1); } }

static EVP_PKEY *generate(void) {
    EVP_PKEY_CTX *c = EVP_PKEY_CTX_new_id(EVP_PKEY_X25519, NULL);
    EVP_PKEY *k = NULL;
    check(EVP_PKEY_keygen_init(c) == 1 && EVP_PKEY_keygen(c, &k) == 1); // @note A fresh secret from OpenSSL's random generator. A new one for every connection.
    EVP_PKEY_CTX_free(c);
    return k;
}

// Returns 1 and fills out[32] when the exchange works, 0 when OpenSSL refuses (for example an all-zero result).
static int exchange(EVP_PKEY *mine, const unsigned char theirs[32], unsigned char out[32]) {
    EVP_PKEY *pub = EVP_PKEY_new_raw_public_key(EVP_PKEY_X25519, NULL, theirs, 32);
    EVP_PKEY_CTX *c = EVP_PKEY_CTX_new(mine, NULL);
    size_t n = 32;
    int ok = EVP_PKEY_derive_init(c) == 1 && EVP_PKEY_derive_set_peer(c, pub) == 1 && EVP_PKEY_derive(c, out, &n) == 1; // @note My secret times their public value. OpenSSL fails if the result is all zeros.
    EVP_PKEY_CTX_free(c);
    EVP_PKEY_free(pub);
    return ok;
}

static void session_key(const unsigned char secret[32], const unsigned char *info, size_t info_len, unsigned char key[32]) {
    EVP_PKEY_CTX *c = EVP_PKEY_CTX_new_id(EVP_PKEY_HKDF, NULL);
    size_t n = 32;
    check(EVP_PKEY_derive_init(c) == 1 && EVP_PKEY_CTX_set_hkdf_md(c, EVP_sha256()) == 1 // @note HKDF with SHA-256.
          && EVP_PKEY_CTX_set1_hkdf_key(c, secret, 32) == 1 && EVP_PKEY_CTX_add1_hkdf_info(c, info, (int)info_len) == 1 // @note The label and both public values tie the key to this exact exchange.
          && EVP_PKEY_derive(c, key, &n) == 1); // @note 32 bytes out: the size of an AES-256 or ChaCha20 key. Never use the raw shared secret as a key.
    EVP_PKEY_CTX_free(c);
}

int main(void) {
    // @step generate
    EVP_PKEY *alice = generate(), *bob = generate();
    unsigned char alice_public[32], bob_public[32];
    size_t n = 32;
    check(EVP_PKEY_get_raw_public_key(alice, alice_public, &n) == 1); // @note 32 bytes. This is the only thing Alice sends.
    check(EVP_PKEY_get_raw_public_key(bob, bob_public, &n) == 1); // @note 32 bytes from Bob.
    // @end

    // @step exchange
    unsigned char alice_secret[32], bob_secret[32];
    check(exchange(alice, bob_public, alice_secret)); // @note Alice's secret times Bob's public value.
    check(exchange(bob, alice_public, bob_secret)); // @note Bob's secret times Alice's public value gives the same 32 bytes.
    printf("agreed: %s\n", memcmp(alice_secret, bob_secret, 32) == 0 ? "true" : "false");
    // @end

    // @step derive
    unsigned char info[12 + 64], key[32], again[32];
    memcpy(info, "dh lesson v1", 12);
    memcpy(info + 12, alice_public, 32);
    memcpy(info + 44, bob_public, 32);
    session_key(alice_secret, info, sizeof info, key);
    session_key(bob_secret, info, sizeof info, again);
    printf("same key: %s length: %d\n", memcmp(key, again, 32) == 0 ? "true" : "false", 32);
    // @end

    // @step reject
    unsigned char zero[32] = {0}, out[32];
    printf("rejected: %s\n", exchange(alice, zero, out) ? "false" : "true"); // @note A hostile "public value" of 32 zero bytes has tiny order, so the result would be all zeros whatever Alice's secret is. OpenSSL refuses, and so should you.
    // @end

    EVP_PKEY_free(alice);
    EVP_PKEY_free(bob);
    return 0;
}
