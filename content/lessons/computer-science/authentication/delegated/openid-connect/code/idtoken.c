// An ID token checked the way OpenID Connect Core 1.0 section 3.1.3.7 asks, with ES256 from OpenSSL 3.0 (EVP interface).
// C has no JSON parser, so this one reads only what a token's header and claims need: a flat object of text and whole numbers, with no spaces.
// The keys are test keys: anyone can read the private ones here. Build: gcc idtoken.c -lcrypto
#include <openssl/bn.h>
#include <openssl/core_names.h>
#include <openssl/ecdsa.h>
#include <openssl/evp.h>
#include <openssl/param_build.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static const char ISSUER[] = "https://accounts.example.com";
static const char CLIENT[] = "printshop-web"; // printshop's client_id at example.com
static const char NONCE[] = "n-0S6_WzA2Mjf3kQp9XvTg"; // stored in alice's session before she was sent away
static const long NOW = 1700000100;
static const long LEEWAY = 30; // seconds of clock difference we forgive
static const char ALPHABET[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

typedef struct { const char *kid, *d, *x, *y; } Key; // d is the secret number (hex); x and y are the public point (base64url)
static const Key K1 = {"k1", "c9afa9d845ba75166b5c215767b1d6934e50c3db36e89b127b8a622b120f6721", "YP7UuiVanTHJYet0xjVtaMBJuJI7Yfps5mliLmDyn7Y", "eQP-EAi4vJmkGunpVii8ZPLxsgwtfp9Rd6PClNRGIpk"}; // RFC 6979 appendix A.2.5
static const Key K2 = {"k2", "7f1e3a5c9b2d4e60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8", "nWCYQnDDZvgZXHeQ52gDK5fNpk0grlHHgVExg25hlvI", "9GaO7yy8YpxOXr_hm2YrvtGfWq-ylN1EvMjWx_KYK6I"};
static const Key MALLORY = {"k1", "1f2e3d4c5b6a79880716253443526170899a8b7c6d5e4f30211203948576a5b4", "1H5l7--Kx6K-RY4hMBk7Mr60WHV-IDd67XmU5XT71nQ", "prNsOg7tShxXgBz4Ahfgni1mJnX50AEfPUHwkni5DW0"}; // writes k1, is not
// What example.com publishes at its jwks_uri: public keys only, each with a key id.
static const Key *const JWKS[] = {&K1};

// @step encoding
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

// A key made from the public point, and from the secret number as well when d is given.
static EVP_PKEY *make_key(const char *x, const char *y, const char *d) {
    unsigned char point[65] = {4}, xb[48], yb[48];
    size_t xn, yn;
    if (!b64d(x, strlen(x), xb, &xn) || !b64d(y, strlen(y), yb, &yn) || xn != 32 || yn != 32) return NULL;
    memcpy(point + 1, xb, 32);
    memcpy(point + 33, yb, 32);
    OSSL_PARAM_BLD *bld = OSSL_PARAM_BLD_new();
    OSSL_PARAM_BLD_push_utf8_string(bld, OSSL_PKEY_PARAM_GROUP_NAME, "prime256v1", 0);
    OSSL_PARAM_BLD_push_octet_string(bld, OSSL_PKEY_PARAM_PUB_KEY, point, 65);
    BIGNUM *secret = NULL;
    if (d) {
        BN_hex2bn(&secret, d);
        OSSL_PARAM_BLD_push_BN(bld, OSSL_PKEY_PARAM_PRIV_KEY, secret);
    }
    OSSL_PARAM *params = OSSL_PARAM_BLD_to_param(bld);
    EVP_PKEY *key = NULL;
    EVP_PKEY_CTX *ctx = EVP_PKEY_CTX_new_from_name(NULL, "EC", NULL);
    if (EVP_PKEY_fromdata_init(ctx) != 1 || EVP_PKEY_fromdata(ctx, &key, d ? EVP_PKEY_KEYPAIR : EVP_PKEY_PUBLIC_KEY, params) != 1) key = NULL; // @note Reading the point refuses one that is not on the curve.
    EVP_PKEY_CTX_free(ctx);
    OSSL_PARAM_free(params);
    OSSL_PARAM_BLD_free(bld);
    BN_free(secret);
    return key;
}

// @step sign
static void sign(const char *payload, const Key *key, const char *header, char *token) {
    char fallback[80], input[600], sigtext[96];
    if (!header) {
        snprintf(fallback, sizeof fallback, "{\"alg\":\"ES256\",\"kid\":\"%s\",\"typ\":\"JWT\"}", key->kid); // @note The kid in the header says which published key to use. Mallory's key writes k1 and hopes.
        header = fallback;
    }
    size_t n = b64e((const unsigned char *)header, strlen(header), input);
    input[n++] = '.'; // @note The signature covers these exact characters: both parts as base64url, joined by a dot.
    n += b64e((const unsigned char *)payload, strlen(payload), input + n);
    EVP_PKEY *pkey = make_key(key->x, key->y, key->d);
    EVP_MD_CTX *ctx = EVP_MD_CTX_new();
    unsigned char der[80];
    size_t derlen = sizeof der;
    EVP_DigestSignInit(ctx, NULL, EVP_sha256(), NULL, pkey);
    EVP_DigestSign(ctx, der, &derlen, (const unsigned char *)input, n);
    const unsigned char *p = der;
    ECDSA_SIG *sig = d2i_ECDSA_SIG(NULL, &p, (long)derlen); // @note OpenSSL gives a DER wrapper. JWS wants the two numbers r and s, 32 bytes each, side by side.
    unsigned char raw[64];
    BN_bn2binpad(ECDSA_SIG_get0_r(sig), raw, 32);
    BN_bn2binpad(ECDSA_SIG_get0_s(sig), raw + 32, 32);
    b64e(raw, 64, sigtext);
    snprintf(token, 800, "%s.%s", input, sigtext);
    ECDSA_SIG_free(sig);
    EVP_MD_CTX_free(ctx);
    EVP_PKEY_free(pkey);
}
// @end

static int signature_ok(const char *input, size_t len, const unsigned char *sig, size_t siglen, const Key *key) {
    EVP_PKEY *pkey = make_key(key->x, key->y, NULL);
    if (!pkey || siglen != 64) { EVP_PKEY_free(pkey); return 0; }
    ECDSA_SIG *s = ECDSA_SIG_new();
    ECDSA_SIG_set0(s, BN_bin2bn(sig, 32, NULL), BN_bin2bn(sig + 32, 32, NULL));
    unsigned char der[80], *p = der;
    int derlen = i2d_ECDSA_SIG(s, &p);
    EVP_MD_CTX *ctx = EVP_MD_CTX_new();
    EVP_DigestVerifyInit(ctx, NULL, EVP_sha256(), NULL, pkey);
    int ok = derlen > 0 && EVP_DigestVerify(ctx, der, (size_t)derlen, (const unsigned char *)input, len) == 1; // @note Returns 1 for good, 0 for a bad signature. Test it exactly: a nonzero test also accepts the error value -1.
    EVP_MD_CTX_free(ctx);
    ECDSA_SIG_free(s);
    EVP_PKEY_free(pkey);
    return ok;
}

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

static int has_text(const Object *o, const char *key, const char *want) {
    const Item *it = get(o, key);
    return it && it->kind == 1 && !strcmp(it->text, want);
}

static int read_part(const char *part, size_t len, Object *o) {
    unsigned char data[400];
    size_t n;
    if (len > 500 || !b64d(part, len, data, &n)) return 0;
    data[n] = 0;
    if (strlen((const char *)data) != n) return 0; // a zero byte inside would cut the text short
    return parse_object((const char *)data, o);
}

static const char *validate(const char *token, const Key *const *jwks, int nkeys, const char *nonce, long now, char *msg) {
    // @step decode
    const char *dot1 = strchr(token, '.');
    const char *dot2 = dot1 ? strchr(dot1 + 1, '.') : NULL;
    Object header, claims;
    unsigned char sig[100];
    size_t siglen;
    if (!dot2 || strchr(dot2 + 1, '.')) return "rejected: malformed"; // @note Exactly three parts. Anything else is not a signed token, so stop before looking inside.
    if (!read_part(token, (size_t)(dot1 - token), &header) || !read_part(dot1 + 1, (size_t)(dot2 - dot1 - 1), &claims) || strlen(dot2 + 1) > 120 || !b64d(dot2 + 1, strlen(dot2 + 1), sig, &siglen)) return "rejected: malformed";
    // @end
    // @step signature
    if (!has_text(&header, "alg", "ES256")) return "rejected: algorithm"; // @note The relying party decides the algorithm, not the token. "none" and "HS256" are both refused.
    const Key *key = NULL;
    for (int i = 0; i < nkeys; i++) if (has_text(&header, "kid", jwks[i]->kid)) key = jwks[i]; // @note Pick the key by its id. An id we do not know means no key, never a guess.
    if (!key) return "rejected: unknown key";
    if (!signature_ok(token, (size_t)(dot2 - token), sig, siglen, key)) return "rejected: bad signature"; // @note The signature is checked on the characters that arrived, with a key we fetched ourselves.
    // @end
    // @step claims
    if (!has_text(&claims, "iss", ISSUER)) return "rejected: wrong issuer"; // @note Exactly the issuer we asked. A token from another provider with a valid signature of its own still fails here.
    const Item *azp = get(&claims, "azp");
    if (!has_text(&claims, "aud", CLIENT) || (azp && !has_text(&claims, "azp", CLIENT))) return "rejected: wrong audience"; // @note The token must be made for this app. A token for another app is real, but not for us.
    const Item *exp = get(&claims, "exp");
    if (!exp || exp->kind != 2 || now >= exp->num + LEEWAY) return "rejected: expired"; // @note exp is the first second the token is no longer good.
    // @end
    // @step nonce
    if (!nonce || !has_text(&claims, "nonce", nonce)) return "rejected: nonce mismatch"; // @note The nonce must be there and equal the one stored in this browser's session. A missing one never matches.
    snprintf(msg, 128, "accepted sub=%s", get(&claims, "sub") ? get(&claims, "sub")->text : "?");
    return msg;
    // @end
}

static void payload(char *out, const char *iss, const char *sub, const char *aud, const char *nonce) {
    char tail[64] = "";
    if (nonce[0]) snprintf(tail, sizeof tail, ",\"nonce\":\"%s\"", nonce);
    snprintf(out, 300, "{\"iss\":\"%s\",\"sub\":\"%s\",\"aud\":\"%s\",\"exp\":1700000600,\"iat\":1700000000,\"auth_time\":1699999950%s}", iss, sub, aud, tail);
}

static void show(const char *label, const char *token, long now) {
    char msg[128];
    printf("%-14s: %s\n", label, validate(token, JWKS, 1, NONCE, now, msg));
}

int main(void) {
    char body[300], token[800], other[800], text[400];
    unsigned char raw[400];
    size_t n;
    payload(body, ISSUER, "248289761001", CLIENT, NONCE);
    sign(body, &K1, NULL, token);
    const char *d1 = strchr(token, '.'), *d2 = strchr(d1 + 1, '.');
    b64d(token, (size_t)(d1 - token), raw, &n); raw[n] = 0;
    printf("header        : %s\n", raw);
    b64d(d1 + 1, (size_t)(d2 - d1 - 1), raw, &n); raw[n] = 0;
    printf("payload       : %s\n", raw);

    // RFC 7515 appendix A.3: the published ES256 example and its key, checked by our code
    const char a3_input[] = "eyJhbGciOiJFUzI1NiJ9.eyJpc3MiOiJqb2UiLA0KICJleHAiOjEzMDA4MTkzODAsDQogImh0dHA6Ly9leGFtcGxlLmNvbS9pc19yb290Ijp0cnVlfQ";
    const char a3_sig[] = "DtEhU3ljbEg8L38VWAfUAqOyKAM6-Xx-F4GawxaepmXFCgfTjDxw5djxLa8ISlSApmWQxfKTUJqPP3-Kg6NU1Q";
    const Key a3_key = {"", NULL, "f83OJ3D2xF1Bg8vub9tLe1gHMzV76e8Tus9uPHvRVEU", "x_FEzRu9m36HLN_tue659LNpXW6pCyStikYjKIWI5a0"};
    b64d(a3_sig, strlen(a3_sig), raw, &n);
    printf("rfc 7515 A.3  : %s\n", signature_ok(a3_input, strlen(a3_input), raw, n, &a3_key) ? "ok" : "WRONG"); // @note The signature in the RFC's own example, checked by our code.

    show("genuine", token, NOW);
    sign(body, &MALLORY, NULL, other);
    show("wrong key", other, NOW); // @note Signed with Mallory's key but claiming to be k1.
    payload(text, ISSUER, "1", CLIENT, NONCE);
    b64e((const unsigned char *)text, strlen(text), (char *)raw);
    snprintf(other, sizeof other, "%.*s.%s.%s", (int)(d1 - token), token, (char *)raw, d2 + 1);
    show("edited sub", other, NOW); // @note Someone changed the user and kept the old signature.
    b64e((const unsigned char *)"{\"alg\":\"none\",\"kid\":\"k1\",\"typ\":\"JWT\"}", 37, text);
    snprintf(other, sizeof other, "%s.%.*s.", text, (int)(d2 - d1 - 1), d1 + 1);
    show("alg none", other, NOW); // @note A token that says it needs no signature at all.
    sign(body, &K1, "{\"alg\":\"HS256\",\"kid\":\"k1\",\"typ\":\"JWT\"}", other);
    show("alg HS256", other, NOW);
    sign(body, &K2, NULL, other);
    show("unknown kid", other, NOW);
    payload(text, "https://accounts.example.org", "248289761001", CLIENT, NONCE);
    sign(text, &K1, NULL, other);
    show("wrong iss", other, NOW);
    payload(text, ISSUER, "248289761001", "photoprint-app", NONCE);
    sign(text, &K1, NULL, other);
    show("other app", other, NOW); // @note Signed by the right provider, for a different app.
    show("expired", token, NOW + 700); // @note The same genuine token, 700 seconds later.
    payload(text, ISSUER, "248289761001", CLIENT, "n-an-old-one");
    sign(text, &K1, NULL, other);
    show("wrong nonce", other, NOW);
    payload(text, ISSUER, "248289761001", CLIENT, "");
    sign(text, &K1, NULL, other);
    show("no nonce", other, NOW);
    return 0;
}
