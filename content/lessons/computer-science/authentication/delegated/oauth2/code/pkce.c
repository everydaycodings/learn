// PKCE (RFC 7636) in small pieces: make a verifier and its challenge, build the authorization URL, and a server that issues a code once and checks the verifier. Links OpenSSL for SHA-256.
#include <ctype.h>
#include <openssl/sha.h>
#include <stdio.h>
#include <string.h>

// @step verifier
static void b64url(const unsigned char *b, size_t len, char *out) {
    static const char A[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"; // @note Base64url: the usual base64 with "-" for "+", "_" for "/" and no "=" padding at the end.
    size_t o = 0;
    for (size_t i = 0; i < len; i += 3) {
        size_t k = len - i < 3 ? len - i : 3;
        unsigned n = (unsigned)b[i] << 16 | (k > 1 ? (unsigned)b[i + 1] << 8 : 0) | (k > 2 ? b[i + 2] : 0);
        for (size_t j = 0; j <= k; j++) out[o++] = A[(n >> (18 - 6 * j)) & 63];
    }
    out[o] = 0;
}

static void challenge_of(const char *verifier, char *out) {
    unsigned char h[32];
    SHA256((const unsigned char *)verifier, strlen(verifier), h); // @note BASE64URL(SHA256(verifier)), method S256. The text is hashed as ASCII, not as the bytes it was made from.
    b64url(h, 32, out);
}

static const unsigned char VERIFIER_BYTES[32] = {116, 24, 223, 180, 151, 153, 224, 37, 79, 250, 96, 125, 216, 173, 187, 186, 22, 212, 37, 77, 105, 214, 191, 240, 91, 88, 5, 88, 83, 132, 141, 121};
// @end

// @step url
static void pct(const char *s, char *out) {
    for (; *s; s++) {
        if (isalnum((unsigned char)*s) || strchr("-._~", *s)) *out++ = *s;
        else out += sprintf(out, "%%%02X", (unsigned char)*s); // @note Every other byte becomes %XX, so the ":" and "/" inside redirect_uri cannot be mistaken for the URL's own.
    }
    *out = 0;
}

static void authorize_url(const char *keys[], const char *vals[], int n, char *out) {
    out += sprintf(out, "https://example.com/oauth/authorize?");
    for (int i = 0; i < n; i++) {
        char enc[512];
        pct(vals[i], enc);
        out += sprintf(out, "%s%s=%s", i ? "&" : "", keys[i], enc);
    }
}
// @end

// @step server
typedef struct { char code[16], client[16], redirect[128], challenge[64]; int used; } Grant;
static Grant grants[32];
static int counter = 0;

static const char *issue_code(const char *client, const char *redirect, const char *challenge) {
    Grant *g = &grants[counter];
    counter++;
    snprintf(g->code, sizeof g->code, "c_%d", counter); // @note Pretend-random. A real code is unguessable and short-lived.
    snprintf(g->client, sizeof g->client, "%s", client); // @note Bound to the client, the redirect URI and the challenge.
    snprintf(g->redirect, sizeof g->redirect, "%s", redirect);
    snprintf(g->challenge, sizeof g->challenge, "%s", challenge);
    return g->code;
}

static int same(const char *a, const char *b) {
    size_t la = strlen(a), lb = strlen(b);
    unsigned char diff = (unsigned char)(la ^ lb);
    for (size_t i = 0; i < (la < lb ? la : lb); i++) diff |= (unsigned char)(a[i] ^ b[i]);
    return diff == 0;
}

static int verifier_ok(const char *v) {
    size_t n = strlen(v);
    if (n < 43 || n > 128) return 0;
    for (; *v; v++) if (!isalnum((unsigned char)*v) && !strchr("-._~", *v)) return 0;
    return 1;
}

static const char *redeem(const char *code, const char *client, const char *redirect, const char *verifier) {
    Grant *g = NULL;
    for (int i = 0; i < counter; i++) if (!strcmp(grants[i].code, code)) g = &grants[i];
    if (!g || g->used) return "invalid_grant"; // @note Unknown, or already used: the same answer, so it tells a guesser nothing.
    if (strcmp(client, g->client) || strcmp(redirect, g->redirect)) return "invalid_grant";
    char c[64];
    if (!verifier_ok(verifier)) return "invalid_grant"; // @note Length and alphabet first, then a comparison that does not stop at the first difference.
    challenge_of(verifier, c);
    if (!same(c, g->challenge)) return "invalid_grant";
    g->used = 1; // @note Only after everything passed.
    return "ok";
}
// @end

// @step run
int main(void) {
    char verifier[64], challenge[64];
    b64url(VERIFIER_BYTES, 32, verifier); // @note 32 bytes make 43 characters, the shortest verifier RFC 7636 allows.
    challenge_of(verifier, challenge);
    const char *REDIRECT = "https://printshop.example/callback";
    printf("verifier          : %s\n", verifier);
    printf("challenge         : %s\n", challenge);
    printf("matches RFC 7636  : %s\n", strcmp(challenge, "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM") ? "no" : "yes");
    const char *keys[] = {"response_type", "client_id", "redirect_uri", "scope", "state", "code_challenge", "code_challenge_method"};
    const char *vals[] = {"code", "printshop", REDIRECT, "photos:read photos:write", "af0ifjsldkj", challenge, "S256"};
    char url[1024];
    authorize_url(keys, vals, 7, url);
    printf("authorize url     : %s\n", url);
    printf("right verifier    : %s\n", redeem(issue_code("printshop", REDIRECT, challenge), "printshop", REDIRECT, verifier));
    char used[16];
    snprintf(used, sizeof used, "%s", issue_code("printshop", REDIRECT, challenge));
    redeem(used, "printshop", REDIRECT, verifier);
    printf("same code again   : %s\n", redeem(used, "printshop", REDIRECT, verifier));
    unsigned char flipped[32];
    char wrong[64];
    for (int i = 0; i < 32; i++) flipped[i] = VERIFIER_BYTES[i] ^ 1;
    b64url(flipped, 32, wrong);
    printf("wrong verifier    : %s\n", redeem(issue_code("printshop", REDIRECT, challenge), "printshop", REDIRECT, wrong));
    printf("no verifier       : %s\n", redeem(issue_code("printshop", REDIRECT, challenge), "printshop", REDIRECT, ""));
    printf("too short         : %s\n", redeem(issue_code("printshop", REDIRECT, challenge), "printshop", REDIRECT, verifier + 1));
    printf("other redirect    : %s\n", redeem(issue_code("printshop", REDIRECT, challenge), "printshop", "https://printshop.example.evil.example/cb", verifier));
    printf("other client      : %s\n", redeem(issue_code("printshop", REDIRECT, challenge), "photobook", REDIRECT, verifier));
    printf("plain method      : %s\n", redeem(issue_code("printshop", REDIRECT, verifier), "printshop", REDIRECT, verifier));
    return 0;
}
// @end
