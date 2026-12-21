// A JSON Web Token signed with HMAC-SHA-256 (HS256), built from primitives, and a verifier that checks everything itself.
// C has no JSON parser, so this one reads only what a token's header and claims need: a flat object of text and whole numbers, with no spaces.
// Build: gcc jwt.c -lcrypto
#include <openssl/crypto.h>
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static const char KEY[] = "demo-hs256-key-not-a-real-secret"; // In production this comes from a secrets manager, never from source code.
static const char ISSUER[] = "https://auth.example.test";
static const char AUDIENCE[] = "shop-api";
static const long LEEWAY = 30; // seconds of clock skew we forgive
static const char ALPHABET[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

// @step encoding
static size_t b64e(const unsigned char *in, size_t n, char *out) {
    size_t len = 0;
    for (size_t i = 0; i < n; i += 3) {
        unsigned v = (unsigned)in[i] << 16 | (i + 1 < n ? (unsigned)in[i + 1] << 8 : 0) | (i + 2 < n ? in[i + 2] : 0);
        size_t chars = n - i >= 3 ? 4 : n - i + 1; // @note 3 bytes make 4 characters. A last group of 1 or 2 bytes makes 2 or 3, with no = padding.
        for (size_t k = 0; k < chars; k++) out[len++] = ALPHABET[(v >> (18 - 6 * k)) & 63]; // @note The alphabet ends in - and _, where ordinary base64 has + and /.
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
        const char *p = memchr(ALPHABET, text[i], 64); // @note Only the 64 characters of the alphabet. No =, no spaces, no line breaks.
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
// @end

// @step sign
static void mac(const char *input, size_t len, unsigned char out[32]) {
    unsigned int outlen = 32;
    HMAC(EVP_sha256(), KEY, (int)strlen(KEY), (const unsigned char *)input, len, out, &outlen); // @note HMAC-SHA-256 with a 32-byte key. RFC 7518 asks for a key at least as long as the hash output.
}

static void sign(const char *header, const char *payload, char *token) {
    char input[600], sig[48];
    size_t n = b64e((const unsigned char *)header, strlen(header), input);
    input[n++] = '.'; // @note The signature covers these exact characters: both parts as base64url, joined by a dot.
    n += b64e((const unsigned char *)payload, strlen(payload), input + n);
    unsigned char m[32];
    mac(input, n, m);
    b64e(m, 32, sig);
    sprintf(token, "%s.%s", input, sig);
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
        for (int j = 0; j < o->n; j++) if (!strcmp(o->item[j].key, it->key)) return 0; // @note A repeated name is refused. RFC 7519 allows refusing, or taking the last one, but parsers disagree, so refuse.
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

static void verify(const char *token, long now, char *msg) { // msg holds 256 bytes
    // @step shape
    const char *dot1 = strchr(token, '.');
    const char *dot2 = dot1 ? strchr(dot1 + 1, '.') : NULL;
    if (!dot2 || strchr(dot2 + 1, '.')) { strcpy(msg, "rejected: malformed"); return; } // @note Exactly three parts. Anything else is not a signed token, so stop before looking inside.
    Object header, claims;
    unsigned char given[64];
    size_t given_len;
    size_t sig_len = strlen(dot2 + 1);
    if (!read_part(token, (size_t)(dot1 - token), &header) || sig_len > 80 || !b64d(dot2 + 1, sig_len, given, &given_len)) { strcpy(msg, "rejected: malformed"); return; }
    // @end
    // @step algorithm
    const Item *alg = get(&header, "alg");
    if (!alg || alg->kind != 1 || strcmp(alg->text, "HS256")) { strcpy(msg, "rejected: algorithm"); return; } // @note The server decides the algorithm, not the token. "none", "hs256" and "HS512" are all refused.
    // @end
    // @step signature
    unsigned char expected[32];
    mac(token, (size_t)(dot2 - token), expected); // @note Compute the signature again from the characters that arrived, not from re-encoded JSON.
    if (given_len != 32 || CRYPTO_memcmp(expected, given, 32) != 0) { strcpy(msg, "rejected: bad signature"); return; } // @note Constant time, and only after the length is known to be 32: CRYPTO_memcmp reads exactly that many bytes from both.
    // @end
    // @step claims
    if (!read_part(dot1 + 1, (size_t)(dot2 - dot1 - 1), &claims)) { strcpy(msg, "rejected: malformed"); return; } // @note Only now is the payload trusted enough to read.
    const Item *exp = get(&claims, "exp");
    if (!exp || exp->kind != 2) { strcpy(msg, "rejected: bad exp"); return; } // @note Missing, text, a fraction or true all fail.
    if (now >= exp->num + LEEWAY) { strcpy(msg, "rejected: expired"); return; } // @note exp is the first second the token is no longer good. The leeway forgives a clock that is a little off.
    const Item *iss = get(&claims, "iss"), *aud = get(&claims, "aud"), *sub = get(&claims, "sub"), *role = get(&claims, "role");
    if (!iss || iss->kind != 1 || strcmp(iss->text, ISSUER)) { strcpy(msg, "rejected: wrong issuer"); return; }
    if (!aud || aud->kind != 1 || strcmp(aud->text, AUDIENCE)) { strcpy(msg, "rejected: wrong audience"); return; } // @note A token made for another service must not work here, even with a real signature.
    snprintf(msg, 256, "accepted sub=%s role=%s", sub ? sub->text : "?", role ? role->text : "?");
    // @end
}

static void payload(char *out, const char *role, const char *aud, const char *exp) {
    sprintf(out, "{\"iss\":\"https://auth.example.test\",\"sub\":\"alice\",\"aud\":\"%s\",\"role\":\"%s\",\"iat\":1700000000%s}", aud, role, exp);
}

static void show(const char *label, const char *token, long now) {
    char msg[256];
    verify(token, now, msg);
    printf("%s: %s\n", label, msg);
}

int main(void) {
    const char *header = "{\"alg\":\"HS256\",\"typ\":\"JWT\"}";
    const char *exp = ",\"exp\":1700000900";
    const long now = 1700000300;
    char p[300], token[700], other[800], hpart[64], ppart[400];

    // @step demo
    payload(p, "user", "shop-api", exp);
    sign(header, p, token);
    printf("token         : %s\n", token);

    // RFC 7515 appendix A.1: the published example and its key
    unsigned char a1_key[64];
    size_t a1_len = 0;
    b64d("AyM1SysPpbyDfgZld3umj1qzKObwVMkoqQ-EstJQLr_T-1qS0gZH75aKtMN3Yj0iPS4hcgUuTwjAzZr1Z9CAow", 86, a1_key, &a1_len);
    const char a1_input[] = "eyJ0eXAiOiJKV1QiLA0KICJhbGciOiJIUzI1NiJ9.eyJpc3MiOiJqb2UiLA0KICJleHAiOjEzMDA4MTkzODAsDQogImh0dHA6Ly9leGFtcGxlLmNvbS9pc19yb290Ijp0cnVlfQ";
    unsigned char a1_mac[32];
    unsigned int a1_outlen = 32;
    HMAC(EVP_sha256(), a1_key, (int)a1_len, (const unsigned char *)a1_input, strlen(a1_input), a1_mac, &a1_outlen);
    char a1_sig[48];
    b64e(a1_mac, 32, a1_sig);
    printf("rfc 7515 A.1  : %s\n", strcmp(a1_sig, "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk") ? "WRONG" : "ok"); // @note The signature in the RFC's own example, made by our code.

    show("genuine       ", token, now);

    const char *d1 = strchr(token, '.'), *d2 = strchr(d1 + 1, '.');
    payload(p, "admin", "shop-api", exp);
    b64e((const unsigned char *)p, strlen(p), ppart);
    snprintf(other, sizeof other, "%.*s.%s%s", (int)(d1 - token), token, ppart, d2); // @note Someone changed user to admin and kept the old signature.
    show("edited role   ", other, now);

    const char *none = "{\"alg\":\"none\",\"typ\":\"JWT\"}";
    b64e((const unsigned char *)none, strlen(none), hpart);
    snprintf(other, sizeof other, "%s.%s.", hpart, ppart); // @note A token that claims to need no signature at all.
    show("alg none      ", other, now);

    show("expired       ", token, now + 700); // @note The same genuine token, 700 seconds later: 1000 seconds after it was made, long past its 900.

    payload(p, "user", "admin-api", exp);
    sign(header, p, other); // @note Signed with the right key, for a different service.
    show("other aud     ", other, now);

    payload(p, "user", "shop-api", ",\"exp\":\"1700000900\"");
    sign(header, p, other);
    show("exp as text   ", other, now);

    payload(p, "user", "shop-api", "");
    sign(header, p, other);
    show("no exp        ", other, now);

    snprintf(other, sizeof other, "%.*s", (int)(d2 - token), token);
    show("two parts     ", other, now);

    snprintf(other, sizeof other, "%s=", token);
    show("padding added ", other, now); // @note The alphabet check refuses the = at the end.
    // @end
    return 0;
}
