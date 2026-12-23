// An API that accepts Alice's bearer token: read the header, check the signature, then the expiry and the audience.
// C has no JSON parser, so this one reads only what a token's header and claims need: a flat object of text and whole numbers, with no spaces.
// Build: gcc tokens.c -lcrypto
#include <ctype.h>
#include <openssl/crypto.h>
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static const char KEY[] = "example-api-signing-key-0123456789"; // In production this comes from a secrets manager, never from source code.
static const char AUDIENCE[] = "api.example.com"; // this API's own name
static const long NOW = 1700000000; // a fixed clock, passed in, so the output never changes
static const char ALPHABET[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

static size_t b64e(const unsigned char *in, size_t n, char *out) {
    size_t len = 0;
    for (size_t i = 0; i < n; i += 3) {
        unsigned v = (unsigned)in[i] << 16 | (i + 1 < n ? (unsigned)in[i + 1] << 8 : 0) | (i + 2 < n ? in[i + 2] : 0);
        size_t chars = n - i >= 3 ? 4 : n - i + 1; // @note 3 bytes make 4 characters. A last group of 1 or 2 bytes makes 2 or 3, with no = padding.
        for (size_t k = 0; k < chars; k++) out[len++] = ALPHABET[(v >> (18 - 6 * k)) & 63];
    }
    out[len] = 0;
    return len;
}

static int b64d(const char *text, size_t len, unsigned char *out, size_t *outlen) {
    if (len % 4 == 1) return 0; // @note One lone character cannot hold a whole byte.
    unsigned acc = 0;
    int bits = 0;
    size_t n = 0;
    for (size_t i = 0; i < len; i++) {
        const char *p = memchr(ALPHABET, text[i], 64); // @note Strict: only the 64 characters of the alphabet. No =, no spaces, no line breaks.
        if (!p) return 0;
        acc = acc << 6 | (unsigned)(p - ALPHABET);
        bits += 6;
        if (bits >= 8) {
            bits -= 8;
            out[n++] = (acc >> bits) & 255;
            acc &= (1u << bits) - 1;
        }
    }
    *outlen = n;
    return acc == 0; // @note Leftover bits must be zero, or two different texts would decode to the same bytes.
}

static void mac(const char *input, size_t len, unsigned char out[32]) {
    unsigned int outlen = 32;
    HMAC(EVP_sha256(), KEY, (int)strlen(KEY), (const unsigned char *)input, len, out, &outlen);
}

// @step header
static const char *bearer_of(const char *header) {
    if (!header || strncasecmp(header, "Bearer", 6) != 0) return NULL; // @note RFC 6750: the word Bearer, one or more spaces, then token characters. The scheme name is not case sensitive.
    const char *t = header + 6;
    if (*t != ' ') return NULL;
    while (*t == ' ') t++;
    const char *p = t;
    while (isalnum((unsigned char)*p) || (*p && strchr("-._~+/", *p))) p++;
    if (p == t) return NULL;
    while (*p == '=') p++;
    return *p ? NULL : t; // @note No match means no usable token, so the caller answers 401 and asks for credentials.
}
// @end

// @step sign
static void sign(const char *header, const char *payload, char *token) {
    char text[600], sig[48];
    size_t n = b64e((const unsigned char *)header, strlen(header), text);
    text[n++] = '.'; // @note The signature covers these exact characters.
    n += b64e((const unsigned char *)payload, strlen(payload), text + n);
    unsigned char m[32];
    mac(text, n, m);
    b64e(m, 32, sig);
    sprintf(token, "%s.%s", text, sig);
}

static void issue(const char *aud, const char *exp, char *token) {
    char claims[300];
    sprintf(claims, "{\"iss\":\"https://auth.example.com\",\"sub\":\"alice\",\"aud\":\"%s\",\"scope\":\"read\",\"iat\":%ld%s}", aud, NOW, exp);
    sign("{\"alg\":\"HS256\",\"typ\":\"JWT\"}", claims, token);
}
// @end

// A flat JSON object: {"name":"text" or whole number, ...}. No nesting, no escapes, no repeated names, nothing after the }.
typedef struct { char key[24], text[96]; long num; int kind; } Item; // kind 1 = text, 2 = whole number, 3 = something else
typedef struct { Item item[12]; int n; } Object;

static int read_string(const char **s, char *out, size_t cap) {
    size_t k = 0;
    while (**s != '"') {
        if (!**s || **s == '\\' || k + 1 == cap) return 0;
        out[k++] = *(*s)++;
    }
    out[k] = 0;
    (*s)++;
    return 1;
}

static int parse_object(const char *s, Object *o) {
    o->n = 0;
    if (*s++ != '{') return 0;
    for (;;) {
        if (o->n == 12 || *s++ != '"') return 0;
        Item *it = &o->item[o->n];
        if (!read_string(&s, it->key, sizeof it->key) || *s++ != ':') return 0;
        if (*s == '"') {
            s++;
            if (!read_string(&s, it->text, sizeof it->text)) return 0;
            it->kind = 1;
        } else {
            const char *start = s;
            while (*s && *s != ',' && *s != '}') s++;
            size_t len = (size_t)(s - start);
            int digits = len > 0 && len < 16;
            for (size_t i = 0; i < len; i++) if (start[i] < '0' || start[i] > '9') digits = 0;
            it->kind = digits ? 2 : 3;
            it->num = digits ? atol(start) : 0;
        }
        for (int j = 0; j < o->n; j++) if (!strcmp(o->item[j].key, it->key)) return 0;
        o->n++;
        if (*s == ',') { s++; continue; }
        return *s == '}' && s[1] == 0;
    }
}

static const Item *get(const Object *o, const char *key) {
    for (int i = 0; i < o->n; i++) if (!strcmp(o->item[i].key, key)) return &o->item[i];
    return NULL;
}

static int read_part(const char *part, size_t len, Object *o) {
    unsigned char data[400];
    size_t n;
    if (len > 500 || !b64d(part, len, data, &n)) return 0;
    data[n] = 0;
    if (strlen((const char *)data) != n) return 0; // a zero byte inside would cut the text short
    return parse_object((const char *)data, o);
}

// @step verify
static void verify(const char *token, long now, char *msg) { // msg holds 256 bytes
    if (!*token) { strcpy(msg, "empty token"); return; } // @note An empty string is still a string. Say no before parsing anything.
    const char *dot1 = strchr(token, '.');
    const char *dot2 = dot1 ? strchr(dot1 + 1, '.') : NULL;
    if (!dot2 || strchr(dot2 + 1, '.')) { strcpy(msg, "malformed"); return; }
    Object header, claims;
    if (!read_part(token, (size_t)(dot1 - token), &header)) { strcpy(msg, "malformed"); return; }
    const Item *alg = get(&header, "alg");
    if (!alg || alg->kind != 1 || strcmp(alg->text, "HS256")) { strcpy(msg, "algorithm"); return; } // @note The server decides the algorithm, not the token. "none", "hs256" and "HS512" are all refused.
    unsigned char given[64], expected[32];
    size_t given_len = 0, sig_len = strlen(dot2 + 1);
    mac(token, (size_t)(dot2 - token), expected);
    if (sig_len > 80 || !b64d(dot2 + 1, sig_len, given, &given_len) || given_len != 32 || CRYPTO_memcmp(expected, given, 32) != 0) { strcpy(msg, "bad signature"); return; } // @note Constant time, and only after the length is known to be 32: CRYPTO_memcmp reads exactly that many bytes from both.
    if (!read_part(dot1 + 1, (size_t)(dot2 - dot1 - 1), &claims)) { strcpy(msg, "malformed"); return; } // @note Only now is the payload trusted enough to read.
    const Item *exp = get(&claims, "exp");
    if (!exp || exp->kind != 2) { strcpy(msg, "bad exp"); return; } // @note Missing, text, a fraction or true all fail.
    if (now >= exp->num) { strcpy(msg, "expired"); return; } // @note exp is the first second the token no longer works.
    const Item *aud = get(&claims, "aud"), *sub = get(&claims, "sub"), *scope = get(&claims, "scope");
    if (!aud || aud->kind != 1 || strcmp(aud->text, AUDIENCE)) { strcpy(msg, "wrong audience"); return; } // @note A token made for another service must not work here, even with a real signature.
    snprintf(msg, 256, "ok sub=%s scope=%s", sub ? sub->text : "?", scope ? scope->text : "?");
}

static void respond(const char *token, long now, char *out) { // out holds 300 bytes
    char r[256];
    verify(token, now, r);
    if (!strncmp(r, "ok ", 3)) snprintf(out, 300, "200 %s", r + 3);
    else snprintf(out, 300, "401 invalid_token (logged: %s)", r); // @note The client is told only invalid_token. The reason goes to the server log, so an attacker learns nothing about which check failed.
}

static void handle(const char *header, long now, char *out) {
    const char *token = bearer_of(header);
    if (token) respond(token, now, out);
    else strcpy(out, "401 no credentials");
}
// @end

// @step demo
static void show(const char *label, const char *value) { printf("%-22s: %s\n", label, value); }

static void try_header(const char *label, const char *prefix, const char *token, long now) {
    char header[900], out[300];
    snprintf(header, sizeof header, "%s%s", prefix, token);
    handle(header, now, out);
    show(label, out);
}

int main(void) {
    char token[700], other[700], exp[40], out[300], admin_claims[300], admin[400], none[64];
    sprintf(exp, ",\"exp\":%ld", NOW + 900);
    issue(AUDIENCE, exp, token);
    char len[24];
    sprintf(len, "%zu", strlen(token));
    show("token length", len);
    try_header("genuine", "Bearer ", token, NOW);
    try_header("lower-case scheme", "bearer ", token, NOW);
    handle(NULL, NOW, out);
    show("no header", out);
    handle("Basic YWxpY2U6cGFzcw==", NOW, out);
    show("wrong scheme", out);
    respond("", NOW, out);
    show("empty token", out);
    const char *d1 = strchr(token, '.'), *d2 = strchr(d1 + 1, '.');
    sprintf(admin_claims, "{\"iss\":\"https://auth.example.com\",\"sub\":\"alice\",\"aud\":\"%s\",\"scope\":\"admin\",\"iat\":%ld,\"exp\":%ld}", AUDIENCE, NOW, NOW + 900);
    b64e((const unsigned char *)admin_claims, strlen(admin_claims), admin);
    snprintf(other, sizeof other, "%.*s.%s%s", (int)(d1 - token), token, admin, d2); // @note Someone changed read to admin and kept the old signature.
    try_header("scope edited", "Bearer ", other, NOW);
    const char *none_header = "{\"alg\":\"none\",\"typ\":\"JWT\"}";
    b64e((const unsigned char *)none_header, strlen(none_header), none);
    snprintf(other, sizeof other, "%s.%s.", none, admin); // @note A token that claims to need no signature at all.
    try_header("alg none", "Bearer ", other, NOW);
    try_header("899 seconds later", "Bearer ", token, NOW + 899);
    try_header("900 seconds later", "Bearer ", token, NOW + 900); // @note One second more and the same genuine token is refused.
    issue("billing.example.com", exp, other); // @note Signed with the right key, for a different service.
    try_header("other audience", "Bearer ", other, NOW);
    sprintf(exp, ",\"exp\":\"%ld\"", NOW + 900);
    issue(AUDIENCE, exp, other);
    try_header("exp as text", "Bearer ", other, NOW);
    return 0;
}
// @end
