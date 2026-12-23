// Per-session CSRF tokens: a stored token checked in constant time, and a signed double-submit token bound to the session with HMAC-SHA-256.
// OpenSSL for HMAC, the constant-time compare and the random generator. The key and the counter are demo values: a real key is 32 random bytes kept out of the code.
#include <openssl/crypto.h>
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <openssl/rand.h>
#include <stdio.h>
#include <string.h>

static const char KEY[] = "example.com csrf demo key, not a secret";
static const char ALICE[] = "2a35404b56616c77828d98a3aeb9c4cf";
static const char BOB[] = "4f5a65707b86919ca7b2bdc8d3dee9f4";

/* a counter that looks random, so that every run prints the same text */
static void demo_token(char out[33], int n) {
    for (int j = 0; j < 16; j++) sprintf(out + 2 * j, "%02x", (n * 53 + j * 7 + 3) % 256);
}

static int same(const char *a, const char *b) {
    size_t n = strlen(a);
    return n == strlen(b) && CRYPTO_memcmp(a, b, n) == 0;
}

static char sids[2][33], toks[2][33];
static int used = 0, counter = 0;

// @step issue
static const char *issue(const char *sid) {
    for (int i = 0; i < used; i++) if (strcmp(sids[i], sid) == 0) return toks[i];
    strcpy(sids[used], sid);
    demo_token(toks[used], ++counter); /* @note A real server fills 16 bytes with RAND_bytes and writes them as hex: 128 bits. One token per session, so every form and script on the page can use it. */
    return toks[used++];
}
// @end

// @step check
static const char *check(const char *sid, const char *submitted) {
    const char *want = NULL;
    for (int i = 0; i < used; i++) if (strcmp(sids[i], sid) == 0) want = toks[i];
    if (!want) return "refused (no token for this session)";
    if (!submitted || !*submitted) return "refused (token missing)"; /* @note Missing and empty are refused before comparing. Two empty strings are equal, and that must never count as a pass. */
    if (same(want, submitted)) return "accepted"; /* @note Constant time: the comparison does not stop at the first wrong character, so the response time says nothing about how much of a guess was right. */
    return "refused (wrong token)";
}
// @end

// @step sign
static void tag_of(char out[65], const char *sid, const char *rand) {
    char msg[200];
    int len = snprintf(msg, sizeof msg, "%zu:%s%zu:%s", strlen(sid), sid, strlen(rand), rand); /* @note HMAC-SHA-256 over the session id and the random value. Each field has its length in front, so moving a character from one to the other changes the bytes. */
    unsigned char t[32];
    unsigned int n = 32;
    HMAC(EVP_sha256(), KEY, (int)strlen(KEY), (const unsigned char *)msg, len, t, &n);
    for (int i = 0; i < 32; i++) sprintf(out + 2 * i, "%02x", t[i]);
}

static void sign_token(char out[100], const char *sid, const char *rand) {
    char tag[65];
    tag_of(tag, sid, rand);
    snprintf(out, 100, "%s.%s", rand, tag); /* @note The token is the random value, a dot and the tag. It goes in a cookie and in the form, and nothing is stored on the server. */
}
// @end

static int is_hex(const char *s, int n) {
    for (int i = 0; i < n; i++) if (!((s[i] >= '0' && s[i] <= '9') || (s[i] >= 'a' && s[i] <= 'f'))) return 0;
    return 1;
}

// @step verify-signed
static const char *check_signed(const char *sid, const char *cookie, const char *submitted) {
    if (!*sid) return "refused (no session)";
    if (!*cookie || !*submitted) return "refused (token missing)";
    if (!same(cookie, submitted)) return "refused (cookie and field differ)"; /* @note The cookie and the field must agree, as in the plain double-submit. This alone is not enough. */
    if (strlen(submitted) != 97 || submitted[32] != '.' || !is_hex(submitted, 32) || !is_hex(submitted + 33, 64)) return "refused (malformed token)";
    char rand[33], tag[65];
    memcpy(rand, submitted, 32); rand[32] = 0;
    tag_of(tag, sid, rand);
    if (!same(tag, submitted + 33)) return "refused (tag does not fit this session)"; /* @note The server computes the tag for this session itself. A planted value, or a token made for another session, has no tag that fits. */
    return "accepted";
}
// @end

static const char *check_naive(const char *cookie, const char *submitted) {
    return *cookie && same(cookie, submitted) ? "accepted (the cookie and the field agree, so anyone who can set a cookie passes)" : "refused";
}

static void row(const char *label, const char *value) { printf("%-22s: %s\n", label, value); }

int main(void) {
    char a[33], b[33], t[33], signed_tok[100], bad[100], line[64];
    strcpy(a, issue(ALICE));
    row("issue alice", a);
    row("issue alice again", strcmp(issue(ALICE), a) == 0 ? "same token" : "different token");
    strcpy(b, issue(BOB));
    row("issue bob", b);
    unsigned char r[16];
    RAND_bytes(r, 16);
    snprintf(line, sizeof line, "%d hex characters", (int)(2 * sizeof r));
    row("real generator", line);
    row("right token", check(ALICE, a));
    row("no token", check(ALICE, NULL));
    row("empty string", check(ALICE, ""));
    demo_token(t, 9);
    row("wrong token", check(ALICE, t));
    row("bob's token", check(ALICE, b));
    strcpy(t, a); t[0] = 'g';
    row("one character changed", check(ALICE, t));
    row("no session", check("ffffffffffffffffffffffffffffffff", a));
    demo_token(t, 7);
    sign_token(signed_tok, ALICE, t);
    row("signed token", signed_tok);
    row("signed, right", check_signed(ALICE, signed_tok, signed_tok));
    row("signed, bob's session", check_signed(BOB, signed_tok, signed_tok));
    row("signed, planted cookie", check_signed(ALICE, "planted", "planted"));
    strcpy(bad, signed_tok); bad[strlen(bad) - 1] = '0';
    row("signed, field changed", check_signed(ALICE, signed_tok, bad));
    row("signed, nothing sent", check_signed(ALICE, signed_tok, ""));
    row("naive, planted cookie", check_naive("planted", "planted"));
    return 0;
}
