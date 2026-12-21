// The practical pattern: short-lived signed access tokens (Ed25519, with a kid), and opaque refresh tokens kept only as hashes.
// The JSON reader handles only a flat object of text and whole numbers, with no spaces. Build: gcc session.c -lcrypto
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <openssl/sha.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static const char ISSUER[] = "https://auth.example.test";
static const char AUDIENCE[] = "shop-api";
static const long LEEWAY = 30;
static const char ALPHABET[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

static size_t b64e(const unsigned char *in, size_t n, char *out) {
    size_t len = 0;
    for (size_t i = 0; i < n; i += 3) {
        unsigned v = (unsigned)in[i] << 16 | (i + 1 < n ? (unsigned)in[i + 1] << 8 : 0) | (i + 2 < n ? in[i + 2] : 0);
        size_t chars = n - i >= 3 ? 4 : n - i + 1;
        for (size_t k = 0; k < chars; k++) out[len++] = ALPHABET[(v >> (18 - 6 * k)) & 63];
    }
    out[len] = 0;
    return len;
}

static int b64d(const char *text, size_t len, unsigned char *out, size_t *outlen) {
    if (len % 4 == 1) return 0;
    unsigned acc = 0;
    int bits = 0;
    size_t n = 0;
    for (size_t i = 0; i < len; i++) {
        const char *p = memchr(ALPHABET, text[i], 64);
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
    return acc == 0;
}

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
    if (strlen((const char *)data) != n) return 0;
    return parse_object((const char *)data, o);
}

static void unhex(const char *hex, unsigned char *out) {
    for (int i = 0; hex[2 * i]; i++) sscanf(hex + 2 * i, "%2hhx", &out[i]);
}

static void tohex(const unsigned char *b, size_t n, char *out) {
    for (size_t i = 0; i < n; i++) sprintf(out + 2 * i, "%02x", b[i]);
}

// @step keys
// The issuer's private seeds are RFC 8032 section 7.1 tests 1 and 2. Real keys come from a random generator and stay on the issuer.
static const char *SEEDS[][2] = {
    {"k1", "9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60"},
    {"k2", "4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb"},
};
// What a server that checks tokens holds: public keys only, by key id. k2 signs now. k1 is retired but still listed, until its last token has expired.
typedef struct { const char *kid, *pub; } KeyEntry;
static const KeyEntry KEY_SET[] = {
    {"k1", "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a"}, // @note A fixed list inside our own code. The kid picks an entry from it. It is never a file name, a URL or a database query.
    {"k2", "3d4017c3e843895a92b70aa74d1b7ebc9c982ccf2ec4968cc0cd55f12af4660c"},
};

static void issue(const char *kid, const char *header, const char *payload, char *token) {
    char h[160], p[300];
    if (!header) { snprintf(h, sizeof h, "{\"alg\":\"EdDSA\",\"kid\":\"%s\",\"typ\":\"at+jwt\"}", kid); header = h; } // @note typ at+jwt says this is an access token (RFC 9068). An ID token from the same issuer would carry a different typ.
    if (!payload) { snprintf(p, sizeof p, "{\"iss\":\"https://auth.example.test\",\"sub\":\"alice\",\"aud\":\"shop-api\",\"iat\":1700000000,\"exp\":1700000900,\"jti\":\"a-%s\"}", kid); payload = p; }
    char input[700];
    size_t n = b64e((const unsigned char *)header, strlen(header), input);
    input[n++] = '.';
    n += b64e((const unsigned char *)payload, strlen(payload), input + n);
    unsigned char seed[32], sig[64];
    unhex(strcmp(kid, "k1") ? SEEDS[1][1] : SEEDS[0][1], seed);
    EVP_PKEY *key = EVP_PKEY_new_raw_private_key(EVP_PKEY_ED25519, NULL, seed, 32);
    EVP_MD_CTX *ctx = EVP_MD_CTX_new();
    size_t siglen = 64;
    EVP_DigestSignInit(ctx, NULL, NULL, NULL, key);
    EVP_DigestSign(ctx, sig, &siglen, (const unsigned char *)input, n); // @note Ed25519 needs no hash choice and no random nonce. The same input always gives the same 64 bytes.
    EVP_MD_CTX_free(ctx);
    EVP_PKEY_free(key);
    char sig64[100];
    b64e(sig, 64, sig64);
    snprintf(token, 900, "%s.%s", input, sig64);
}
// @end

static int check(const unsigned char pub[32], const char *msg, size_t len, const unsigned char sig[64]) {
    EVP_PKEY *key = EVP_PKEY_new_raw_public_key(EVP_PKEY_ED25519, NULL, pub, 32);
    EVP_MD_CTX *ctx = EVP_MD_CTX_new();
    EVP_DigestVerifyInit(ctx, NULL, NULL, NULL, key);
    int ok = EVP_DigestVerify(ctx, sig, 64, (const unsigned char *)msg, len) == 1; // @note Returns 1 for good, 0 for a bad signature. Test it exactly: a nonzero test also accepts the error value -1.
    EVP_MD_CTX_free(ctx);
    EVP_PKEY_free(key);
    return ok;
}

static void verify(const char *token, long now, const KeyEntry *keys, int nkeys, char *out) {
    // @step verify
    const char *dot1 = strchr(token, '.');
    const char *dot2 = dot1 ? strchr(dot1 + 1, '.') : NULL;
    if (!dot2 || strchr(dot2 + 1, '.')) { strcpy(out, "rejected: malformed"); return; }
    Object header, claims;
    unsigned char sig[100];
    size_t siglen = 0, sig_chars = strlen(dot2 + 1);
    if (!read_part(token, (size_t)(dot1 - token), &header) || sig_chars > 90 || !b64d(dot2 + 1, sig_chars, sig, &siglen)) { strcpy(out, "rejected: malformed"); return; }
    const Item *alg = get(&header, "alg"), *typ = get(&header, "typ"), *kid = get(&header, "kid");
    if (!alg || alg->kind != 1 || strcmp(alg->text, "EdDSA")) { strcpy(out, "rejected: algorithm"); return; } // @note The algorithm is fixed by our key set, which holds only Ed25519 keys. A header that asks for HS256 or none is refused before any key is touched.
    if (!typ || typ->kind != 1 || strcmp(typ->text, "at+jwt")) { strcpy(out, "rejected: wrong type"); return; } // @note A signed ID token, or a token for another purpose, is refused here even though the issuer signed it.
    const char *pub_hex = NULL;
    for (int i = 0; kid && kid->kind == 1 && i < nkeys; i++) if (!strcmp(keys[i].kid, kid->text)) pub_hex = keys[i].pub; // @note A lookup in a fixed set. A kid we do not know is a rejection, never a reason to fetch anything.
    if (!pub_hex) { strcpy(out, "rejected: unknown key"); return; }
    unsigned char pub[32];
    unhex(pub_hex, pub);
    if (siglen != 64 || !check(pub, token, (size_t)(dot2 - token), sig)) { strcpy(out, "rejected: bad signature"); return; } // @note The signed text is everything before the second dot, exactly as it arrived. A signature of the wrong length is refused before it is read.
    if (!read_part(dot1 + 1, (size_t)(dot2 - dot1 - 1), &claims)) { strcpy(out, "rejected: malformed"); return; }
    const Item *exp = get(&claims, "exp");
    if (!exp || exp->kind != 2) { strcpy(out, "rejected: bad exp"); return; }
    if (now >= exp->num + LEEWAY) { strcpy(out, "rejected: expired"); return; } // @note A short life is the revocation plan for access tokens: this one is good for 900 seconds.
    const Item *iss = get(&claims, "iss"), *aud = get(&claims, "aud"), *sub = get(&claims, "sub");
    if (!iss || iss->kind != 1 || strcmp(iss->text, ISSUER)) { strcpy(out, "rejected: wrong issuer"); return; }
    if (!aud || aud->kind != 1 || strcmp(aud->text, AUDIENCE)) { strcpy(out, "rejected: wrong audience"); return; }
    snprintf(out, 200, "accepted sub=%s", sub ? sub->text : "?");
    // @end
}

// @step refresh
typedef struct { char hash[65]; int family, used; } Record;
static Record store[16]; // sha256 of a refresh token -> its record. The tokens themselves are never stored.
static int nstore = 0, revoked[16], issued = 0; // revoked: families of tokens that must stop working

static void sum(const char *text, unsigned char out[32]) { SHA256((const unsigned char *)text, strlen(text), out); }

static void new_refresh(int family, char *token) {
    char text[40];
    unsigned char digest[32];
    snprintf(text, sizeof text, "demo refresh token %d", ++issued);
    sum(text, digest);
    b64e(digest, 32, token); // @note Fixed here so the output repeats. A real server fills 32 bytes from the operating system's random generator (RAND_bytes).
    sum(token, digest);
    tohex(digest, 32, store[nstore].hash); // @note A plain SHA-256 is enough for a value with 256 bits of randomness: there is nothing to guess, so no salt or slow hash is needed. A stolen table cannot be turned back into tokens.
    store[nstore].family = family;
    store[nstore++].used = 0;
}

static void rotate(const char *token, char *msg, char *next) {
    unsigned char digest[32];
    char hash[65];
    sum(token, digest);
    tohex(digest, 32, hash);
    next[0] = 0;
    Record *r = NULL;
    for (int i = 0; i < nstore; i++) if (!strcmp(store[i].hash, hash)) r = &store[i];
    if (!r) { strcpy(msg, "rejected: unknown token"); return; }
    if (revoked[r->family]) { strcpy(msg, "rejected: family revoked"); return; }
    if (r->used) { revoked[r->family] = 1; strcpy(msg, "rejected: reuse detected, family revoked"); return; } // @note A token that was already exchanged is being shown again. The honest client holds the newer one, so someone has a copy. Cancel the whole family.
    r->used = 1; // @note In a real database this is one atomic update (set used where used is false), or two requests at once could both win.
    new_refresh(r->family, next);
    sprintf(msg, "accepted, token %d issued", issued);
}
// @end

static void show(const char *label, const char *token, long now, const KeyEntry *keys, int nkeys) {
    char out[256];
    verify(token, now, keys, nkeys, out);
    printf("%s: %s\n", label, out);
}

int main(void) {
    // @step demo
    const long now = 1700000300;
    char t1[900], t2[900], other[1200], msg[100], r1[64], r2[64], r3[64], unused[64];
    issue("k2", NULL, NULL, t2);
    issue("k1", NULL, NULL, t1);
    show("access k2          ", t2, now, KEY_SET, 2);
    show("access k1          ", t1, now, KEY_SET, 2); // @note Tokens signed with the old key keep working while it stays in the set.
    show("k1 removed         ", t1, now, KEY_SET + 1, 1); // @note After rotation is finished, the old key leaves the set and its tokens stop working.

    // What someone who knows our public key could send. None of it gets in.
    const char *d1 = strchr(t2, '.'), *d2 = strchr(d1 + 1, '.');
    char hpart[100], mac64[64];
    const char *h = "{\"alg\":\"HS256\",\"kid\":\"k2\",\"typ\":\"at+jwt\"}";
    b64e((const unsigned char *)h, strlen(h), hpart);
    snprintf(other, sizeof other, "%s.%.*s", hpart, (int)(d2 - d1 - 1), d1 + 1);
    unsigned char pub[32], mac[32];
    unsigned int maclen = 32;
    unhex(KEY_SET[1].pub, pub);
    HMAC(EVP_sha256(), pub, 32, (const unsigned char *)other, strlen(other), mac, &maclen); // @note The public key is public, so anyone can use its bytes as an HMAC secret. A server that lets the header choose HS256 would accept this.
    b64e(mac, 32, mac64);
    snprintf(other + strlen(other), 100, ".%s", mac64);
    show("alg HS256 + pubkey ", other, now, KEY_SET, 2);

    h = "{\"alg\":\"none\",\"kid\":\"k2\",\"typ\":\"at+jwt\"}";
    b64e((const unsigned char *)h, strlen(h), hpart);
    snprintf(other, sizeof other, "%s.%.*s.", hpart, (int)(d2 - d1 - 1), d1 + 1);
    show("alg none           ", other, now, KEY_SET, 2);

    issue("k2", "{\"alg\":\"EdDSA\",\"kid\":\"../../etc\",\"typ\":\"at+jwt\"}", NULL, other);
    show("kid ../../etc      ", other, now, KEY_SET, 2);
    issue("k2", "{\"alg\":\"EdDSA\",\"kid\":\"k2\",\"typ\":\"id+jwt\"}", NULL, other);
    show("id token           ", other, now, KEY_SET, 2);

    const char *p = "{\"iss\":\"https://auth.example.test\",\"sub\":\"root\",\"aud\":\"shop-api\",\"iat\":1700000000,\"exp\":1700000900,\"jti\":\"a-k2\"}";
    char ppart[300];
    b64e((const unsigned char *)p, strlen(p), ppart);
    snprintf(other, sizeof other, "%.*s.%s%s", (int)(d1 - t2), t2, ppart, d2);
    show("edited sub         ", other, now, KEY_SET, 2);
    show("expired            ", t2, now + 700, KEY_SET, 2);

    new_refresh(1, r1);
    printf("login              : token 1 issued, store holds %d record\n", nstore);
    printf("store key 1        : %s\n", store[0].hash);
    rotate(r1, msg, r2);
    printf("rotate 1           : %s\n", msg);
    rotate(r2, msg, r3);
    printf("rotate 2           : %s\n", msg);
    rotate(r1, msg, unused);
    printf("replay 1           : %s\n", msg); // @note The attacker, or the honest client, shows token 1 again after it was exchanged.
    rotate(r3, msg, unused);
    printf("rotate 3           : %s\n", msg); // @note Token 3 was valid a moment ago. The family is revoked, so now the user has to sign in again.
    rotate("not-a-token", msg, unused);
    printf("random string      : %s\n", msg);
    // @end
    return 0;
}
