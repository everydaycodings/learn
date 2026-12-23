// A whole sign-in in one process: a provider with discovery, signing keys and key rotation, and a relying party that checks everything.
// Then four attacks, printed failing. Both sides share one process so every step can be printed; a real provider is another server reached over https.
// ES256 from OpenSSL 3.0 (EVP interface). C has no JSON parser, so this one reads a flat object of text and whole numbers, with no spaces.
// The keys are test keys: anyone can read the private ones here. Build: gcc oidc-login.c -lcrypto
#include <openssl/bn.h>
#include <openssl/core_names.h>
#include <openssl/ecdsa.h>
#include <openssl/evp.h>
#include <openssl/param_build.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static const char CLIENT[] = "printshop-web"; // printshop's client_id at example.com
static const long NOW = 1700000100;
static const long LEEWAY = 30; // seconds of clock difference we forgive
static const char ALPHABET[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

typedef struct { const char *kid, *d, *x, *y; } Key; // d is the secret number (hex); x and y are the public point (base64url)
static const Key KEYS[] = {
    {"k1", "c9afa9d845ba75166b5c215767b1d6934e50c3db36e89b127b8a622b120f6721", "YP7UuiVanTHJYet0xjVtaMBJuJI7Yfps5mliLmDyn7Y", "eQP-EAi4vJmkGunpVii8ZPLxsgwtfp9Rd6PClNRGIpk"}, // RFC 6979 appendix A.2.5
    {"k2", "7f1e3a5c9b2d4e60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8", "nWCYQnDDZvgZXHeQ52gDK5fNpk0grlHHgVExg25hlvI", "9GaO7yy8YpxOXr_hm2YrvtGfWq-ylN1EvMjWx_KYK6I"},
    {"o1", "3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f8091a2b", "1OlbxUJdwIsKjMUzuISEtK6LRzlLXav7lS3dDHC2TE0", "8HXnrvZEL_Ff3nh6AdrgziPvysOIqwYVrwi2ixkAelo"},
};
static const Key *key_of(const char *kid) {
    for (size_t i = 0; i < sizeof KEYS / sizeof KEYS[0]; i++) if (!strcmp(KEYS[i].kid, kid)) return &KEYS[i];
    return NULL;
}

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


// @step provider
typedef struct { const char *issuer, *active, *published[4]; int count; } Provider; // the key it signs with now, and the key ids at its jwks_uri

static void discovery(const Provider *p, char *out) { // @note The document at /.well-known/openid-configuration. Real ones list many more fields.
    sprintf(out, "{\"issuer\":\"%s\",\"authorization_endpoint\":\"%s/authorize\",\"token_endpoint\":\"%s/token\",\"jwks_uri\":\"%s/jwks.json\"}", p->issuer, p->issuer, p->issuer, p->issuer);
}

static void rotate(Provider *p, const char *kid) { // @note Rotation: publish the new key next to the old one, then start signing with it. The old key stays up until old tokens have expired.
    p->published[p->count++] = kid;
    p->active = kid;
}

static void id_token(const Provider *p, const char *aud, const char *sub, const char *email, const char *nonce, char *token) { // @note What the provider does after alice proves who she is: it signs a token for the app that asked, with the nonce the app sent.
    char header[80], payload[400], input[700], sigtext[96];
    snprintf(header, sizeof header, "{\"alg\":\"ES256\",\"kid\":\"%s\",\"typ\":\"JWT\"}", p->active);
    snprintf(payload, sizeof payload, "{\"iss\":\"%s\",\"sub\":\"%s\",\"aud\":\"%s\",\"exp\":1700000600,\"iat\":1700000000,\"auth_time\":1699999950,\"nonce\":\"%s\",\"email\":\"%s\"}", p->issuer, sub, aud, nonce, email);
    size_t n = b64e((const unsigned char *)header, strlen(header), input);
    input[n++] = '.';
    n += b64e((const unsigned char *)payload, strlen(payload), input + n);
    const Key *key = key_of(p->active);
    EVP_PKEY *pkey = make_key(key->x, key->y, key->d);
    EVP_MD_CTX *ctx = EVP_MD_CTX_new();
    unsigned char der[80];
    size_t derlen = sizeof der;
    EVP_DigestSignInit(ctx, NULL, EVP_sha256(), NULL, pkey);
    EVP_DigestSign(ctx, der, &derlen, (const unsigned char *)input, n);
    const unsigned char *q = der;
    ECDSA_SIG *sig = d2i_ECDSA_SIG(NULL, &q, (long)derlen);
    unsigned char raw[64];
    BN_bn2binpad(ECDSA_SIG_get0_r(sig), raw, 32);
    BN_bn2binpad(ECDSA_SIG_get0_s(sig), raw + 32, 32);
    b64e(raw, 64, sigtext);
    snprintf(token, 900, "%s.%s", input, sigtext);
    ECDSA_SIG_free(sig);
    EVP_MD_CTX_free(ctx);
    EVP_PKEY_free(pkey);
}
// @end

// The checks of the previous listing, in the same order. Returns NULL and fills claims, or the reason for refusing.
static const char *validate(const char *token, const char *const *kids, int count, const char *issuer, const char *nonce, Object *claims) {
    const char *dot1 = strchr(token, '.');
    const char *dot2 = dot1 ? strchr(dot1 + 1, '.') : NULL;
    Object header;
    unsigned char sig[100];
    size_t siglen;
    if (!dot2 || strchr(dot2 + 1, '.')) return "malformed";
    if (!read_part(token, (size_t)(dot1 - token), &header) || !read_part(dot1 + 1, (size_t)(dot2 - dot1 - 1), claims) || strlen(dot2 + 1) > 120 || !b64d(dot2 + 1, strlen(dot2 + 1), sig, &siglen)) return "malformed";
    if (!has_text(&header, "alg", "ES256")) return "algorithm";
    const Key *key = NULL;
    for (int i = 0; i < count; i++) if (has_text(&header, "kid", kids[i])) key = key_of(kids[i]);
    if (!key) return "unknown key";
    if (!signature_ok(token, (size_t)(dot2 - token), sig, siglen, key)) return "bad signature";
    if (!has_text(claims, "iss", issuer)) return "wrong issuer";
    if (!has_text(claims, "aud", CLIENT) || (get(claims, "azp") && !has_text(claims, "azp", CLIENT))) return "wrong audience";
    const Item *exp = get(claims, "exp");
    if (!exp || exp->kind != 2 || NOW >= exp->num + LEEWAY) return "expired";
    if (!has_text(claims, "nonce", nonce)) return "nonce mismatch";
    return NULL;
}

// ---- The relying party: printshop ----
typedef struct { int id; char iss[96], sub[96], email[96]; } Account;
typedef struct { char state[16]; const char *nonce; int open; } Session;
typedef struct { const char *issuer, *kids[4]; int count; } Cache; // each provider's key ids, fetched once

static Account accounts[8];
static int naccounts = 0;
static Session sessions[16]; // one entry per sign-in in progress, kept on the server
static int started = 0;
static Cache cache[2];
static const char *NONCES[] = {"n-0S6_WzA2Mjf3kQp9XvTg", "n-Bq7LxT0dYv4Hs1mUe8Kc", "n-Zk3Wm9PaR2tN6yJf5DhQ", "n-Hs5Lc8VxB1gT4uQe7Nyr", "n-Pw2Jd6RmK9aY3zFt0XbEg", "n-Ue4Gt7CnA8oL1vSq5IkMw", "n-Rd9Fh2XjB6pV0cYa3TnLs"}; // real ones are random, at least 128 bits

static void join(char *out, const char *const *kids, int count) {
    out[0] = 0;
    for (int i = 0; i < count; i++) sprintf(out + strlen(out), "%s%s", i ? " " : "", kids[i]);
}

static void fetch(Cache *c, const Provider *p) {
    c->issuer = p->issuer;
    c->count = p->count;
    for (int i = 0; i < p->count; i++) c->kids[i] = p->published[i];
}

// @step relying-party
static Session *begin(void) { // @note Alice clicks "Sign in with example.com". Printshop picks a state and a nonce, stores them in her session, and sends her to the provider with both.
    Session *s = &sessions[started];
    snprintf(s->state, sizeof s->state, "st-%d", started + 1);
    s->nonce = NONCES[started++];
    s->open = 1;
    return s;
}

static void callback(const Provider *p, const char *state, const char *token, int by_email, char *msg) {
    Session *s = NULL;
    for (int i = 0; i < started; i++) if (sessions[i].open && !strcmp(sessions[i].state, state)) s = &sessions[i];
    if (!s) { strcpy(msg, "rejected: unknown state"); return; } // @note The state must be one this server issued, and it works once. A second use of the same callback finds nothing.
    s->open = 0;
    Cache *c = !strcmp(cache[0].issuer, p->issuer) ? &cache[0] : &cache[1];
    Object claims;
    char note[96] = "";
    const char *why = validate(token, c->kids, c->count, p->issuer, s->nonce, &claims);
    if (why && !strcmp(why, "unknown key")) { // @note A key id we have never seen. The provider may have rotated, so fetch its key set again, once, and try again. Never loop.
        fetch(c, p);
        char names[32];
        join(names, c->kids, c->count);
        snprintf(note, sizeof note, "rejected: unknown key, refetched %s, ", names);
        why = validate(token, c->kids, c->count, p->issuer, s->nonce, &claims);
    }
    if (why) { snprintf(msg, 400, "%srejected: %s", note, why); return; }
    const char *iss = get(&claims, "iss")->text, *sub = get(&claims, "sub")->text, *email = get(&claims, "email")->text;
    Account *a = NULL;
    for (int i = 0; i < naccounts; i++) {
        if (by_email ? !strcmp(accounts[i].email, email) : (!strcmp(accounts[i].iss, iss) && !strcmp(accounts[i].sub, sub))) a = &accounts[i]; // @note Who is this? "iss + sub" is the provider and its id for the person. An email is only text the provider put in the token.
    }
    if (!a) {
        a = &accounts[naccounts];
        a->id = ++naccounts;
        snprintf(a->iss, sizeof a->iss, "%s", iss);
        snprintf(a->sub, sizeof a->sub, "%s", sub);
        snprintf(a->email, sizeof a->email, "%s", email);
    }
    snprintf(msg, 400, "%saccepted sub=%s, account %d", note, sub, a->id);
}
// @end

static void show(const char *label, const char *text, const char *tail) { printf("%-15s: %s%s\n", label, text, tail); }

int main(void) {
    Provider example = {"https://accounts.example.com", "k1", {"k1"}, 1};
    Provider other = {"https://login.other.example", "o1", {"o1"}, 1}; // a second provider the app also trusts
    char token[900], first[900], msg[400], names[32], doc[400];
    Session *a;

    // Discovery: ask the address, check that the document names the same issuer, then fetch the keys it points to.
    Object d;
    discovery(&example, doc);
    parse_object(doc, &d);
    snprintf(msg, sizeof msg, "issuer %s, jwks_uri %s", has_text(&d, "issuer", example.issuer) ? "matches" : "DIFFERS", get(&d, "jwks_uri")->text);
    show("discovery", msg, "");
    fetch(&cache[0], &example);
    fetch(&cache[1], &other);
    join(names, cache[0].kids, cache[0].count);
    show("jwks cache", names, "");

    a = begin();
    id_token(&example, CLIENT, "248289761001", "alice@example.com", a->nonce, first);
    callback(&example, a->state, first, 0, msg);
    show("login 1", msg, "");
    callback(&example, a->state, first, 0, msg);
    show("callback twice", msg, ""); // @note The same callback sent again.

    rotate(&example, "k2");
    join(names, example.published, example.count);
    snprintf(msg, sizeof msg, "example.com signs with %s and publishes %s", example.active, names);
    show("rotated", msg, "");
    a = begin();
    id_token(&example, CLIENT, "248289761001", "alice@example.com", a->nonce, token);
    callback(&example, a->state, token, 0, msg);
    show("login 2", msg, "");

    a = begin();
    id_token(&example, "photoprint-app", "248289761001", "alice@example.com", a->nonce, token);
    callback(&example, a->state, token, 0, msg);
    show("other app", msg, ""); // @note A real token from example.com, made for a different app.
    a = begin();
    callback(&example, a->state, first, 0, msg);
    show("replayed token", msg, ""); // @note Login 1's genuine token, sent into a new sign-in. Its nonce is the old one.
    a = begin();
    char text[200];
    b64e((const unsigned char *)"{\"alg\":\"none\",\"kid\":\"k1\",\"typ\":\"JWT\"}", 37, text);
    const char *dot1 = strchr(first, '.'), *dot2 = strchr(dot1 + 1, '.');
    snprintf(token, sizeof token, "%s.%.*s.", text, (int)(dot2 - dot1 - 1), dot1 + 1);
    callback(&example, a->state, token, 0, msg);
    show("unsigned token", msg, ""); // @note The same token with alg changed to none and the signature removed.

    // The account trap. Mallory has an account at the other provider, which lets him write any email he likes.
    a = begin();
    id_token(&other, CLIENT, "m-77", "alice@example.com", a->nonce, token);
    callback(&other, a->state, token, 1, msg);
    show("by email", msg, " (account 1 is alice's)"); // @note The token is genuine and valid. Matching on the email hands Mallory alice's account.
    a = begin();
    id_token(&other, CLIENT, "m-77", "alice@example.com", a->nonce, token);
    callback(&other, a->state, token, 0, msg);
    show("by iss + sub", msg, ""); // @note The pair (other provider, m-77) is not alice's pair. Mallory gets a new, empty account.
    return 0;
}
