// HTTP Digest authentication (RFC 7616) with qop=auth: the client's response, a server that stores only HA1 and refuses replays, and the RFC's own test vector. Uses OpenSSL's EVP digests.
#include <openssl/crypto.h>
#include <openssl/evp.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define REALM "example.com"
#define USER "alice"
#define PASSWORD "lantern-5e7b"
#define NONCE "a41f90c3d27b6e58"
#define CNONCE "9c3e51a7"

typedef const EVP_MD *(*Algo)(void);

// h writes the digest of text as lower-case hex (64 characters for SHA-256, 32 for MD5). RFC 7616 keeps MD5 for old clients and marks it NOT RECOMMENDED.
static void h(Algo algo, const char *text, char *out) {
    unsigned char d[EVP_MAX_MD_SIZE];
    unsigned int n = 0;
    EVP_Digest(text, strlen(text), d, &n, algo(), NULL);
    for (unsigned int i = 0; i < n; i++) sprintf(out + 2 * i, "%02x", d[i]);
}

// @step ha1
static void ha1(Algo a, const char *user, const char *realm, const char *password, char *out) {
    char t[256];
    snprintf(t, sizeof t, "%s:%s:%s", user, realm, password); // @note Everything the server needs to remember about alice. The realm is inside, so the same password gives a different value on another site.
    h(a, t, out);
}

static void ha2(Algo a, const char *method, const char *uri, char *out) {
    char t[256];
    snprintf(t, sizeof t, "%s:%s", method, uri); // @note This part ties the response to one method and page, so a response for GET /reports does not fit DELETE /reports.
    h(a, t, out);
}
// @end

// @step response
static void response(Algo a, const char *h1, const char *nonce, const char *nc, const char *cnonce, const char *h2, char *out) {
    char t[512];
    snprintf(t, sizeof t, "%s:%s:%s:%s:auth:%s", h1, nonce, nc, cnonce, h2); // @note The password never appears. The server's nonce, the client's own cnonce and the counter nc make every response new.
    h(a, t, out);
}

static void client_response(Algo a, const char *user, const char *realm, const char *password, const char *method, const char *uri, const char *nonce, const char *nc, const char *cnonce, char *out) {
    char h1[65], h2[65];
    ha1(a, user, realm, password, h1);
    ha2(a, method, uri, h2);
    response(a, h1, nonce, nc, cnonce, h2, out);
}
// @end

// @step server
typedef struct { char user[16], ha1[65]; } Account;
typedef struct { const Account *users; int issued_n, last[4]; char issued[4][32]; } Server; // @note users maps a name to HA1. The password itself is never stored.

static const char *challenge(Server *s, const char *nonce, char *out, size_t size) {
    strcpy(s->issued[s->issued_n], nonce); // @note A real server picks the nonce at random, and may expire it. It is fixed here so the output repeats.
    s->last[s->issued_n++] = 0;
    snprintf(out, size, "Digest realm=\"%s\", qop=\"auth\", algorithm=SHA-256, nonce=\"%s\"", REALM, nonce);
    return out;
}

static const char *check(Server *s, const char *user, const char *uri, const char *nonce, const char *nc, const char *cnonce, const char *resp) {
    int slot = -1;
    for (int i = 0; i < s->issued_n; i++) if (strcmp(s->issued[i], nonce) == 0) slot = i;
    if (slot < 0) return "401 stale nonce"; // @note Not issued, or let go: send a fresh challenge (RFC 7616 calls this stale).
    if (strlen(nc) != 8 || strspn(nc, "0123456789abcdef") != 8 || strtol(nc, NULL, 16) == 0) return "401 bad response";
    long n = strtol(nc, NULL, 16);
    if (n <= s->last[slot]) return "401 replay"; // @note The count rises with every request on one nonce. A count that does not rise is a copy.
    if (strcmp(s->users[0].user, user) != 0) return "401 unknown user";
    char h2[65], want[65];
    ha2(EVP_sha256, "GET", uri, h2);
    response(EVP_sha256, s->users[0].ha1, nonce, nc, cnonce, h2, want);
    if (strlen(resp) != 64 || CRYPTO_memcmp(want, resp, 64) != 0) return "401 bad response"; // @note Constant-time comparison, as for any secret-derived value.
    s->last[slot] = (int)n; // @note Counted only after a valid response, so a stranger cannot use up alice's counts with junk.
    return "200 OK";
}
// @end

// @step demo
static void line(const char *label, const char *text) { printf("%-19s: %s\n", label, text); }

static const char *alice(Server *s, int nc, const char *password, const char *nonce) {
    char n[9], resp[65];
    snprintf(n, sizeof n, "%08x", nc);
    client_response(EVP_sha256, USER, REALM, password, "GET", "/reports", nonce, n, CNONCE, resp);
    return check(s, USER, "/reports", nonce, n, CNONCE, resp);
}

int main(void) {
    char out[260], h1[65], h2[65];
    const char *m[] = {"Mufasa", "http-auth@example.org", "Circle of Life", "GET", "/dir/index.html", "7ypf/xlj9XXwfDPEoM4URrv/xwf94BcCAzFZH4GiTo0v", "00000001", "f2/wE4q74E6zIJEtWaHKaf5wv/H5QzzpXusqGemxURZJ"};
    client_response(EVP_sha256, m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], out);
    line("rfc 7616 sha-256", out); // @note The RFC 7616 section 3.9.1 example. The same code gives the published value.
    client_response(EVP_md5, m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], out);
    line("rfc 7616 md5", out);

    ha1(EVP_sha256, USER, REALM, PASSWORD, h1);
    line("alice ha1", h1);
    h(EVP_sha256, USER ":" REALM, out);
    line("userhash", out); // @note With userhash=true the client sends this in place of the name, so the name is not on the wire.
    Account accounts[1] = {{USER, ""}};
    strcpy(accounts[0].ha1, h1);
    Server srv = {accounts, 0, {0}, {{0}}};
    line("challenge", challenge(&srv, NONCE, out, sizeof out));

    client_response(EVP_sha256, USER, REALM, PASSWORD, "GET", "/reports", NONCE, "00000001", CNONCE, out);
    line("alice response", out);
    line("first request", alice(&srv, 1, PASSWORD, NONCE));
    line("sent again", alice(&srv, 1, PASSWORD, NONCE)); // @note The same bytes a second time: the count did not rise.
    line("next request", alice(&srv, 2, PASSWORD, NONCE));
    line("wrong password", alice(&srv, 3, "guess", NONCE));
    memset(out, '0', 64);
    out[64] = 0;
    line("stranger, junk nc", check(&srv, USER, "/reports", NONCE, "ffffffff", CNONCE, out));
    line("alice, next count", alice(&srv, 3, PASSWORD, NONCE)); // @note The junk did not spend count 3, so alice carries on.
    line("unknown nonce", alice(&srv, 1, PASSWORD, "n-never-issued"));
    ha2(EVP_sha256, "GET", "/reports", h2);
    response(EVP_sha256, h1, NONCE, "00000004", "00ff00ff", h2, out);
    line("stolen ha1 only", check(&srv, USER, "/reports", NONCE, "00000004", "00ff00ff", out)); // @note Someone who holds HA1 needs no password: HA1 is all the response is made from.
    return 0;
}
// @end
