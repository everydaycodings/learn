// Compare a secret tag with a guess: the leaky way, the hand-written constant-time way, and the platform's tool. Prints step counts and results, never times.
// Links OpenSSL (-lcrypto).
#include <openssl/crypto.h>
#include <stdio.h>
#include <string.h>

static const unsigned char SECRET[] = "K7QZ";

// @step early-exit
static int early_exit(const unsigned char *a, size_t na, const unsigned char *b, size_t nb, int *steps) {
    *steps = 0;
    for (size_t i = 0; i < na && i < nb; i++) {
        (*steps)++;
        if (a[i] != b[i]) { // @note This branch depends on the secret: the loop ends as soon as a byte is wrong, so the work done tells how many leading bytes matched.
            return 0;
        }
    }
    return na == nb;
}
// @end

// @step xor-accumulate
static int xor_accumulate(const unsigned char *a, size_t na, const unsigned char *b, size_t nb, int *steps) {
    size_t diff = na ^ nb; // @note Start from the length difference, so a tag that is a prefix of the other cannot pass.
    *steps = 0;
    for (size_t i = 0; i < na && i < nb; i++) {
        diff |= (size_t)(a[i] ^ b[i]); // @note XOR is 0 only when the bytes match. OR keeps any difference. There is no branch on the data and every byte is visited.
        (*steps)++;
    }
    return diff == 0;
}
// @end

// @step platform
static int platform_equal(const unsigned char *a, const unsigned char *b, size_t n) {
    return CRYPTO_memcmp(a, b, n) == 0; // @note OpenSSL's tool for exactly this job. It reads n bytes from both, so the lengths must already match.
}
// @end

// @step verify
static int verify(const unsigned char *secret, size_t ns, const unsigned char *guess, size_t ng) {
    if (ns != ng) { // @note The length of a tag is public (it is fixed by the algorithm), so returning early here leaks nothing new.
        return 0;
    }
    return platform_equal(secret, guess, ns);
}
// @end

static const char *yes(int v) { return v ? "yes" : "no"; }

int main(void) {
    const char *g[] = {"A7QZ", "KXQZ", "K7XZ", "K7QX", "K7QZ"};
    int s;
    printf("%-22s:", "early-exit steps");
    for (int i = 0; i < 5; i++) { early_exit(SECRET, 4, (const unsigned char *)g[i], 4, &s); printf(" %s=%d", g[i], s); }
    printf("\n%-22s:", "xor-accumulate steps");
    for (int i = 0; i < 5; i++) { xor_accumulate(SECRET, 4, (const unsigned char *)g[i], 4, &s); printf(" %s=%d", g[i], s); }
    printf("\n%-22s:", "xor-accumulate result");
    for (int i = 0; i < 5; i++) printf(" %s=%s", g[i], yes(xor_accumulate(SECRET, 4, (const unsigned char *)g[i], 4, &s)));
    printf("\n%-22s:", "platform result");
    for (int i = 0; i < 5; i++) printf(" %s=%s", g[i], yes(platform_equal(SECRET, (const unsigned char *)g[i], 4)));
    const char *o[] = {"K7Q", "K7QZ0", "K7QZ"};
    printf("\n%-22s:", "verify, other lengths");
    for (int i = 0; i < 3; i++) printf(" %s=%s", o[i], yes(verify(SECRET, 4, (const unsigned char *)o[i], strlen(o[i]))));
    printf("\n");
    return 0;
}
