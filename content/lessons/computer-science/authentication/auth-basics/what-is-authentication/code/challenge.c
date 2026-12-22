// Challenge-response login with HMAC-SHA-256: alice proves she knows a secret without sending it, and a copy of her answer is refused.
#include <openssl/evp.h>
#include <openssl/crypto.h>
#include <openssl/hmac.h>
#include <stdio.h>
#include <string.h>

#define SITE "example.com"
static const char *SECRET = "lantern-5e7b"; /* shared by alice and the server; in real life it comes from a secrets store */

// @step respond
static void respond(const char *key, const char *user, const char *nonce, char out[65]) {
    char text[128];
    snprintf(text, sizeof text, "%s|%s|%s", SITE, user, nonce); /* @note The answer covers the site, the user and the nonce, so it cannot be reused for another site, user or login. */
    unsigned char mac[32];
    unsigned int n = 0;
    HMAC(EVP_sha256(), key, (int)strlen(key), (unsigned char *)text, strlen(text), mac, &n); /* @note A keyed fingerprint of that text. Only someone with the secret can make it, and the secret itself is never sent. */
    for (int i = 0; i < 32; i++) sprintf(out + 2 * i, "%02x", mac[i]);
}
// @end

static const char *issued[] = {"n-7f3a9c", "n-2d81e4"}; /* nonces the server handed out */
static const char *used[8];
static int n_used = 0;

// @step verify
static const char *verify(const char *user, const char *nonce, const char *response) {
    int known = 0;
    for (int i = 0; i < 2; i++) if (!strcmp(issued[i], nonce)) known = 1;
    if (!known) return "unknown challenge"; /* @note A nonce the server never issued: nothing to check against. */
    for (int i = 0; i < n_used; i++) if (!strcmp(used[i], nonce)) return "already used"; /* @note Each challenge works once. A copied answer arrives with a nonce that is already spent. */
    used[n_used++] = nonce; /* @note Spend it before comparing, so a wrong answer also uses up the challenge. */
    char expected[65];
    respond(SECRET, user, nonce, expected); /* @note The server makes the answer itself from the secret it holds. */
    if (strlen(response) != 64 || CRYPTO_memcmp(expected, response, 64) != 0) return "bad response"; /* @note A comparison that takes the same time wherever the two differ, so timing leaks nothing. */
    return "accepted";
}
// @end

int main(void) {
    // @step demo
    char answer[65], other[65];
    respond(SECRET, "alice", "n-7f3a9c", answer);
    printf("challenge text     : %s|alice|n-7f3a9c\n", SITE);
    printf("response           : %s\n", answer);
    printf("first login        : %s\n", verify("alice", "n-7f3a9c", answer));
    printf("same answer again  : %s\n", verify("alice", "n-7f3a9c", answer)); /* @note An attacker who copied the answer from the network gets refused. */
    printf("answer 1 on nonce 2: %s\n", verify("alice", "n-2d81e4", answer)); /* @note The answer fits only the nonce it was made for. */
    respond(SECRET, "alice", "n-c05b17", other);
    printf("never issued       : %s\n", verify("alice", "n-c05b17", other));
    // @end
    return 0;
}
