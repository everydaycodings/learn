#define _GNU_SOURCE
// A signed cookie with no store: the value carries the user and an expiry, and an HMAC tag from a server key proves nobody changed them.
// OpenSSL for HMAC. The key is a demo value: a real one is 32 random bytes kept out of the code.
#include <openssl/crypto.h>
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static const char KEY[] = "example.com demo key, not a secret";

static void tag_of(const char *body, size_t len, unsigned char out[32]) {
    unsigned int n = 32;
    HMAC(EVP_sha256(), KEY, (int)strlen(KEY), (const unsigned char *)body, len, out, &n);
}

// @step sign
static void sign(char *out, const char *user, long expires) {
    char body[96];
    int len = snprintf(body, sizeof body, "%s.%ld", user, expires); /* @note What the cookie says: who, and until when (seconds on the server's clock). */
    unsigned char tag[32];
    tag_of(body, len, tag); /* @note HMAC-SHA-256 of the body with the server's key. Only someone with the key can make a tag that fits. */
    int o = sprintf(out, "%s.", body);
    for (int i = 0; i < 32; i++) o += sprintf(out + o, "%02x", tag[i]);
}
// @end

static int is_hex_tag(const char *t) {
    if (strlen(t) != 64) return 0;
    for (int i = 0; i < 64; i++)
        if (!((t[i] >= '0' && t[i] <= '9') || (t[i] >= 'a' && t[i] <= 'f'))) return 0;
    return 1;
}

// @step verify
static void verify(char *out, const char *value, long now) {
    const char *b = strrchr(value, '.'); /* @note Split from the right: the tag is the last piece and the expiry the one before, so a dot inside a name cannot confuse it. */
    const char *a = b && b > value ? memrchr(value, '.', b - value) : NULL;
    if (!a || a == value) { strcpy(out, "none (malformed)"); return; }
    char expires[24];
    size_t el = b - a - 1;
    if (el == 0 || el >= sizeof expires || !is_hex_tag(b + 1)) { strcpy(out, "none (malformed)"); return; }
    memcpy(expires, a + 1, el); expires[el] = 0;
    for (size_t i = 0; i < el; i++) if (expires[i] < '0' || expires[i] > '9') { strcpy(out, "none (malformed)"); return; }
    unsigned char want[32], got[32];
    tag_of(value, b - value, want);
    for (int i = 0; i < 32; i++) { unsigned v; sscanf(b + 1 + 2 * i, "%2x", &v); got[i] = v; }
    if (CRYPTO_memcmp(want, got, 32) != 0) { strcpy(out, "none (tampered)"); return; } /* @note Compare in constant time, and before looking at anything else in the cookie. */
    if (now >= atol(expires)) { strcpy(out, "none (expired)"); return; } /* @note A valid tag does not make an old cookie good. The expiry is inside the signed part, so it cannot be moved. */
    snprintf(out, 64, "%.*s", (int)(a - value), value);
}
// @end

static void replace(char *s, const char *from, const char *to) {
    char *p = strstr(s, from), rest[200];
    strcpy(rest, p + strlen(from));
    strcpy(p, to);
    strcat(p, rest);
}

int main(void) {
    char cookie[200], v[64], t[200];
    sign(cookie, "alice", 28800);
    printf("cookie              : %s\n", cookie);
    verify(v, cookie, 100); printf("t=100               : %s\n", v);
    verify(v, cookie, 28799); printf("t=28799             : %s\n", v);
    verify(v, cookie, 28800); printf("t=28800             : %s\n", v);
    strcpy(t, cookie); replace(t, "alice", "bob");
    verify(v, t, 100); printf("alice changed to bob: %s\n", v);
    strcpy(t, cookie); replace(t, ".28800.", ".99999.");
    verify(v, t, 100); printf("expiry moved on     : %s\n", v);
    strcpy(t, cookie); t[strlen(t) - 2] = 0;
    verify(v, t, 100); printf("tag cut short       : %s\n", v);
    verify(v, "alice.28800", 100); printf("no tag at all       : %s\n", v);
    verify(v, cookie, 200); printf("after logout, t=200 : %s (nothing on the server can say no before the expiry)\n", v);
    return 0;
}
