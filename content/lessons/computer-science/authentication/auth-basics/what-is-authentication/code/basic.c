// HTTP Basic authentication (RFC 7617) for real: build the header, check it, then show what a captured copy gives away.
#include <openssl/crypto.h>
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <stdio.h>
#include <string.h>

static const char *USER = "alice", *PASSWORD = "lantern-5e7b", *REALM = "example.com";

static int same(const char *a, const char *b) { return strlen(a) == strlen(b) && CRYPTO_memcmp(a, b, strlen(a)) == 0; }

// @step header
static void basic_header(const char *user, const char *pw, char *out) {
    char text[128];
    int n = snprintf(text, sizeof text, "%s:%s", user, pw); /* @note user, a colon, the password, written as base64. Base64 only turns bytes into text. It hides nothing. */
    strcpy(out, "Basic ");
    int len = EVP_EncodeBlock((unsigned char *)out + 6, (unsigned char *)text, n);
    out[6 + len] = 0;
}
// @end

// @step server
static int parse_basic(const char *header, char *user, char *pw) {
    if (!header || strncmp(header, "Basic ", 6) != 0) return 0; /* @note No header, or another scheme: the server cannot read it. */
    size_t len = strlen(header + 6);
    unsigned char raw[128];
    if (len % 4 != 0 || len > 160 || strspn(header + 6, "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=") != len) return 0; /* @note Bad base64. */
    int n = EVP_DecodeBlock(raw, (const unsigned char *)header + 6, (int)len);
    if (n < 0) return 0;
    if (len >= 1 && header[6 + len - 1] == '=') n--;
    if (len >= 2 && header[6 + len - 2] == '=') n--;
    raw[n] = 0;
    char *colon = strchr((char *)raw, ':'); /* @note Split at the first colon. A user-id has no colon, so a colon in the password stays in the password. */
    if (!colon) return 0;
    *colon = 0;
    strcpy(user, (char *)raw);
    strcpy(pw, colon + 1);
    return 1;
}

static void server(const char *header, char *out) {
    char u[128], p[128];
    if (!parse_basic(header, u, p)) {
        sprintf(out, "401 WWW-Authenticate: Basic realm=\"%s\", charset=\"UTF-8\"", REALM); /* @note 401 plus a challenge: the server says which scheme to use. RFC 9110 requires this header on a 401. */
        return;
    }
    int ok = same(u, USER) & same(p, PASSWORD); /* @note Both parts compared in constant time, and both always compared. */
    strcpy(out, ok ? "200 OK" : "401 wrong user or password"); /* @note The same message for a wrong user and a wrong password, so the reply does not say which exists. */
}
// @end

// @step sniff
static void sniff(const char *captured, char *out) {
    char u[128], p[128];
    parse_basic(captured, u, p); /* @note The attacker needs no key. Anyone who copies the header reads user:password. */
    sprintf(out, "%s:%s", u, p);
}
// @end

static void answer(const char *nonce, char out[65]) {
    char text[128];
    snprintf(text, sizeof text, "%s|%s|%s", REALM, USER, nonce);
    unsigned char mac[32];
    unsigned int n = 0;
    HMAC(EVP_sha256(), PASSWORD, (int)strlen(PASSWORD), (unsigned char *)text, strlen(text), mac, &n);
    for (int i = 0; i < 32; i++) sprintf(out + 2 * i, "%02x", mac[i]);
}

static const char *spent[8];
static int n_spent = 0;

// @step once
static const char *challenge_login(const char *nonce, const char *response) {
    for (int i = 0; i < n_spent; i++) if (!strcmp(spent[i], nonce)) return "already used"; /* @note The same copy, sent again, meets a nonce that is already spent. */
    spent[n_spent++] = nonce;
    char expected[65];
    answer(nonce, expected);
    return same(expected, response) ? "accepted" : "bad response";
}
// @end

int main(void) {
    // @step demo
    char sent[200], out[200], u[128], p[128], copy[65];
    basic_header(USER, PASSWORD, sent);
    printf("header sent          : %s\n", sent);
    server(NULL, out);
    printf("no header            : %s\n", out);
    server(sent, out);
    printf("right password       : %s\n", out);
    char bad[200];
    basic_header(USER, "guess", bad);
    server(bad, out);
    printf("wrong password       : %s\n", out);
    sniff(sent, out);
    printf("read from the wire   : %s\n", out); /* @note A captured Basic header over plain HTTP is the password. */
    server(sent, out);
    printf("captured, sent again : %s\n", out); /* @note Replay works: the header is the same every time. */
    char colons[200];
    basic_header(USER, "a:b:c", colons);
    parse_basic(colons, u, p);
    printf("password with colons : %s|%s\n", u, p);
    answer("n-7f3a9c", copy);
    printf("challenge, first try : %s\n", challenge_login("n-7f3a9c", copy));
    printf("challenge, copy sent : %s\n", challenge_login("n-7f3a9c", copy)); /* @note The copy gives away no password and cannot be sent again. */
    // @end
    return 0;
}
