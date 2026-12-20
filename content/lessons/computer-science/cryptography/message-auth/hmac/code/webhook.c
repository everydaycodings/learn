// Signing and verifying a webhook with OpenSSL's HMAC(). Build: gcc webhook.c -lcrypto
#include <openssl/crypto.h>
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static const char *SECRET = "key-4f9a2c"; // In production this comes from a secrets manager, never from source code.
#define TOLERANCE 300 // seconds a request may be old or early

// @step sign
static void sign(const char *secret, long timestamp, const char *body, char out[65]) {
    char signed_text[256];
    snprintf(signed_text, sizeof signed_text, "%ld.%s", timestamp, body); // @note The timestamp is part of what is signed, so an attacker cannot change it without breaking the signature.
    unsigned char mac[32];
    unsigned int n = 0;
    HMAC(EVP_sha256(), secret, strlen(secret), (unsigned char *)signed_text, strlen(signed_text), mac, &n); // @note The library does the HMAC. Never write your own in production.
    for (int i = 0; i < 32; i++) sprintf(out + 2 * i, "%02x", mac[i]);
}
// @end

static const char *verify(const char *secret, const char *body, long timestamp, const char *signature, long now) {
    // @step check
    char expected[65];
    sign(secret, timestamp, body, expected); // @note Make the signature again from exactly the bytes that arrived.
    if (strlen(signature) != 64 || CRYPTO_memcmp(expected, signature, 64) != 0) // @note CRYPTO_memcmp takes the same time wherever the two differ. memcmp or strcmp could leak how many leading bytes were right.
        return "rejected: bad signature";
    // @end
    // @step age
    if (labs(now - timestamp) > TOLERANCE) return "rejected: too old"; // @note A genuine, correctly signed request can still be a copy sent again later. Reject anything too old.
    return "accepted";
    // @end
}

int main(void) {
    // @step demo
    const char *body = "pay=100&to=alice";
    long t = 1700000000;
    char sig[65];
    sign(SECRET, t, body, sig);
    printf("signature : %s\n", sig);
    printf("fresh     : %s\n", verify(SECRET, body, t, sig, t + 60));
    printf("tampered  : %s\n", verify(SECRET, "pay=900&to=alice", t, sig, t + 60)); // @note The body changed, so the signature no longer fits.
    printf("replayed  : %s\n", verify(SECRET, body, t, sig, t + 3600)); // @note The same genuine request an hour later. The signature is fine, the age is not.
    // @end
    return 0;
}
