// The authorization code flow with PKCE, in one process: example.com's authorization server and photo API, alice's browser and the client printshop.example. Then the attacks. Links OpenSSL for SHA-256.
#include <ctype.h>
#include <openssl/sha.h>
#include <stdio.h>
#include <string.h>

#define REDIRECT "https://printshop.example/callback"
#define EVIL "https://printshop.example.evil.example/cb"

static void b64url(const unsigned char *b, size_t len, char *out) {
    static const char A[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    size_t o = 0;
    for (size_t i = 0; i < len; i += 3) {
        size_t k = len - i < 3 ? len - i : 3;
        unsigned n = (unsigned)b[i] << 16 | (k > 1 ? (unsigned)b[i + 1] << 8 : 0) | (k > 2 ? b[i + 2] : 0);
        for (size_t j = 0; j <= k; j++) out[o++] = A[(n >> (18 - 6 * j)) & 63];
    }
    out[o] = 0;
}

static void sha256_b64(const char *s, char *out) { // base64url of SHA-256 of the text
    unsigned char h[32];
    SHA256((const unsigned char *)s, strlen(s), h);
    b64url(h, 32, out);
}

static void pretend_hex(const char *s, char *out) { // first 8 bytes of SHA-256 as 16 hex characters
    unsigned char h[32];
    SHA256((const unsigned char *)s, strlen(s), h);
    for (int i = 0; i < 8; i++) sprintf(out + 2 * i, "%02x", h[i]);
}

static void pct(const char *s, char *out) {
    for (; *s; s++) {
        if (isalnum((unsigned char)*s) || strchr("-._~", *s)) *out++ = *s;
        else out += sprintf(out, "%%%02X", (unsigned char)*s);
    }
    *out = 0;
}

static int same(const char *a, const char *b) {
    size_t la = strlen(a), lb = strlen(b);
    unsigned char diff = (unsigned char)(la ^ lb);
    for (size_t i = 0; i < (la < lb ? la : lb); i++) diff |= (unsigned char)(a[i] ^ b[i]);
    return diff == 0;
}

static void param(const char *url, const char *key, char *out) {
    const char *q = strchr(url, '?');
    out[0] = 0;
    if (!q) return;
    char want[32];
    snprintf(want, sizeof want, "%s=", key);
    for (q++; *q;) {
        size_t end = strcspn(q, "&");
        if (!strncmp(q, want, strlen(want))) { snprintf(out, 256, "%.*s", (int)(end - strlen(want)), q + strlen(want)); return; }
        q += end + (q[end] ? 1 : 0);
    }
}

typedef struct { char code[40], location[256], access[40], scope[32], error[48], by[16]; } Res;
typedef struct { const char *k, *v; } Kv;
typedef struct { Kv kv[8]; int n; } Q;

static const char *get(const Q *q, const char *k) {
    for (int i = 0; i < q->n; i++) if (!strcmp(q->kv[i].k, k)) return q->kv[i].v;
    return "";
}
static void put(Q *q, const char *k, const char *v) {
    for (int i = 0; i < q->n; i++) if (!strcmp(q->kv[i].k, k)) { q->kv[i].v = v; return; }
    q->kv[q->n].k = k; q->kv[q->n].v = v; q->n++;
}
static Res no(const char *error, const char *by) {
    Res r = {{0}};
    snprintf(r.error, sizeof r.error, "%s", error);
    snprintf(r.by, sizeof r.by, "%s", by);
    return r;
}

// @step server
typedef struct { char code[40], redirect[128], challenge[64], scope[32], token[40]; long expires; int used; } Grant;
typedef struct { char token[40], scope[32]; long expires; int revoked; } Tok;
static Grant codes[64];
static Tok tokens[64];
static int ncodes = 0, ntokens = 0, n = 0;

static void pretend(const char *prefix, char *out) {
    char in[32], h[17];
    n++;
    snprintf(in, sizeof in, "%s%d", prefix, n); // @note Pretend-random so every run prints the same. A real server draws codes and tokens from a secure random generator.
    pretend_hex(in, h);
    snprintf(out, 40, "%s%s", prefix, h);
}

static int verifier_ok(const char *v) {
    size_t len = strlen(v);
    if (len < 43 || len > 128) return 0;
    for (; *v; v++) if (!isalnum((unsigned char)*v) && !strchr("-._~", *v)) return 0;
    return 1;
}

static Res authorize(const Q *q, long now) {
    if (strcmp(get(q, "client_id"), "printshop")) return no("unknown client_id", "client");
    if (strcmp(get(q, "redirect_uri"), REDIRECT)) return no("redirect_uri is not registered", "redirect"); // @note Exact string match, and alice sees an error page. A server that redirected on a bad redirect_uri would hand the attacker the code.
    if (strcmp(get(q, "response_type"), "code")) return no("unsupported_response_type", "response_type");
    if (!*get(q, "code_challenge") || strcmp(get(q, "code_challenge_method"), "S256")) return no("invalid_request", "pkce"); // @note PKCE is required for every client. A request without a challenge is refused, so it cannot be downgraded.
    if (strcmp(get(q, "scope"), "photos:read")) return no("invalid_scope", "scope");
    Grant *g = &codes[ncodes++];
    memset(g, 0, sizeof *g);
    pretend("c_", g->code);
    snprintf(g->redirect, sizeof g->redirect, "%s", get(q, "redirect_uri")); // @note The code is bound to the redirect URI, the challenge and the scope. It lives 60 seconds (RFC 6749 allows at most 10 minutes).
    snprintf(g->challenge, sizeof g->challenge, "%s", get(q, "code_challenge"));
    snprintf(g->scope, sizeof g->scope, "%s", get(q, "scope"));
    g->expires = now + 60;
    Res r = {{0}};
    snprintf(r.code, sizeof r.code, "%s", g->code);
    snprintf(r.location, sizeof r.location, "%s?code=%s&state=%s", REDIRECT, g->code, get(q, "state"));
    return r;
}

static Res token(const Q *f, long now) {
    Grant *g = NULL;
    for (int i = 0; i < ncodes; i++) if (!strcmp(codes[i].code, get(f, "code"))) g = &codes[i];
    if (!g) return no("invalid_grant", "code");
    if (g->used) {
        for (int i = 0; i < ntokens; i++) if (!strcmp(tokens[i].token, g->token)) tokens[i].revoked = 1; // @note A second use is refused, and the token the first use produced is revoked: someone else may hold it.
        return no("invalid_grant", "once");
    }
    if (now >= g->expires) return no("invalid_grant", "expired");
    if (strcmp(get(f, "redirect_uri"), g->redirect)) return no("invalid_grant", "binding"); // @note The token request must repeat the redirect URI of the authorization request.
    const char *v = get(f, "code_verifier");
    char c[64];
    if (!verifier_ok(v)) return no("invalid_grant", "pkce");
    sha256_b64(v, c);
    if (!same(c, g->challenge)) return no("invalid_grant", "pkce"); // @note S256: hash the verifier and compare with the challenge stored at the start. Only the client that made the verifier can pass.
    g->used = 1; // @note Marked used only after every check passed, so a thief's wrong guess does not burn alice's code.
    Tok *t = &tokens[ntokens++];
    memset(t, 0, sizeof *t);
    pretend("t_", t->token);
    snprintf(g->token, sizeof g->token, "%s", t->token);
    snprintf(t->scope, sizeof t->scope, "%s", g->scope);
    t->expires = now + 3600;
    Res r = {{0}};
    snprintf(r.access, sizeof r.access, "%s", t->token);
    snprintf(r.scope, sizeof r.scope, "%s", t->scope);
    return r;
}

static int has_scope(const char *scopes, const char *need) { // scopes are words separated by spaces: match a whole word, not a part of one
    size_t len = strlen(need);
    for (const char *p = scopes; *p;) {
        size_t w = strcspn(p, " ");
        if (w == len && !strncmp(p, need, len)) return 1;
        p += w + (p[w] ? 1 : 0);
    }
    return 0;
}

static int api(const char *access, const char *need, long now, const char **text, const char **by) {
    Tok *t = NULL;
    for (int i = 0; i < ntokens; i++) if (!strcmp(tokens[i].token, access)) t = &tokens[i];
    *by = "";
    if (!t || t->revoked || now >= t->expires) { *text = "invalid_token"; *by = "token"; return 401; }
    if (!has_scope(t->scope, need)) { *text = "insufficient_scope"; *by = "scopes"; return 403; } // @note The token is the whole permission. The API checks the scope it holds on every call.
    *text = "beach.jpg, dog.jpg, cake.jpg";
    return 200;
}
// @end

// @step client
static char verifier[64], state[32], challenge[64];

static Q request(const char *redirect, int with_challenge) {
    Q q = {{{0}}, 0};
    put(&q, "response_type", "code");
    put(&q, "client_id", "printshop");
    put(&q, "redirect_uri", redirect);
    put(&q, "scope", "photos:read");
    put(&q, "state", state);
    if (with_challenge) {
        put(&q, "code_challenge", challenge); // @note BASE64URL(SHA256(verifier)). Only the challenge travels through the browser; the verifier stays in the client.
        put(&q, "code_challenge_method", "S256");
    }
    return q;
}

static void authorize_url(char *out) {
    Q q = request(REDIRECT, 1);
    out += sprintf(out, "https://example.com/oauth/authorize?");
    for (int i = 0; i < q.n; i++) {
        char enc[512];
        pct(q.kv[i].v, enc);
        out += sprintf(out, "%s%s=%s", i ? "&" : "", q.kv[i].k, enc);
    }
}

static Res finish(const char *code, const char *cb_state, long now) {
    if (strcmp(cb_state, state)) return no("refused", "state"); // @note The state must come back unchanged. A callback that alice's session did not start is dropped before any code is sent anywhere.
    Q f = {{{0}}, 0};
    put(&f, "grant_type", "authorization_code");
    put(&f, "code", code);
    put(&f, "client_id", "printshop");
    put(&f, "redirect_uri", REDIRECT);
    put(&f, "code_verifier", verifier);
    return token(&f, now);
}
// @end

// @step run
static void line(const char *label, const char *text) { printf("%-18s: %s\n", label, text); }

static void show(const char *label, Res r) {
    char b[160];
    snprintf(b, sizeof b, "%s (stopped by %s)", r.error, r.by);
    line(label, b);
}

int main(void) {
    const long NOW = 1700000000;
    const unsigned char vb[32] = {116, 24, 223, 180, 151, 153, 224, 37, 79, 250, 96, 125, 216, 173, 187, 186, 22, 212, 37, 77, 105, 214, 191, 240, 91, 88, 5, 88, 83, 132, 141, 121};
    const unsigned char sb[16] = {9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 255, 254, 253, 252, 251, 250};
    b64url(vb, 32, verifier); // @note The RFC 7636 example bytes, so the output can be checked. A real client draws 32 fresh random bytes for every sign-in.
    b64url(sb, 16, state);
    sha256_b64(verifier, challenge);
    char buf[1024], text[160];
    authorize_url(buf);
    line("authorize url", buf);
    Q rq = request(REDIRECT, 1);
    Res a = authorize(&rq, NOW);
    line("callback", a.location);
    char code[256], st[256];
    param(a.location, "code", code);
    param(a.location, "state", st);
    Res t = finish(code, st, NOW + 2);
    snprintf(text, sizeof text, "%s (scope %s)", t.access, t.scope);
    line("access token", text);
    const char *body, *by;
    int status = api(t.access, "photos:read", NOW + 3, &body, &by);
    snprintf(text, sizeof text, "%d %s", status, body);
    line("GET /photos", text);

    Res f1 = authorize(&rq, NOW + 10);
    Q f = {{{0}}, 0};
    put(&f, "grant_type", "authorization_code"); put(&f, "code", f1.code); put(&f, "client_id", "printshop"); put(&f, "redirect_uri", REDIRECT);
    show("stolen code", token(&f, NOW + 12)); // @note The attacker saw the code in the redirect. He has no verifier.
    Res f2 = authorize(&rq, NOW + 10);
    unsigned char other[32];
    char other_v[64];
    for (int i = 0; i < 32; i++) other[i] = (unsigned char)(i + 1);
    b64url(other, 32, other_v);
    put(&f, "code", f2.code); put(&f, "code_verifier", other_v);
    show("wrong verifier", token(&f, NOW + 12));
    Q er = request(EVIL, 1);
    Res bad = authorize(&er, NOW + 10);
    snprintf(text, sizeof text, "%s, nobody is redirected (stopped by %s)", bad.error, bad.by);
    line("evil redirect", text);
    Res f3 = authorize(&rq, NOW + 10);
    put(&f, "code", f3.code); put(&f, "redirect_uri", EVIL); put(&f, "code_verifier", verifier);
    show("redirect at token", token(&f, NOW + 12));
    Res cb = authorize(&rq, NOW + 10);
    show("no state", finish(cb.code, "", NOW + 12));
    show("wrong state", finish(cb.code, "AAAA", NOW + 12));
    Res again = authorize(&rq, NOW + 10);
    Res first = finish(again.code, state, NOW + 12);
    Res r = finish(again.code, state, NOW + 13);
    status = api(first.access, "photos:read", NOW + 14, &body, &by);
    snprintf(text, sizeof text, "%s (stopped by %s), first token now %d", r.error, r.by, status);
    line("code twice", text);
    status = api(t.access, "photos:write", NOW + 15, &body, &by);
    snprintf(text, sizeof text, "%d %s (stopped by %s)", status, body, by);
    line("write scope", text);
    Q nq = request(REDIRECT, 0);
    Res np = authorize(&nq, NOW + 10);
    snprintf(text, sizeof text, "%s (stopped by %s)", np.error, np.by);
    line("no challenge", text);
    return 0;
}
// @end
