// API keys: make a key with a prefix and a checksum, read it back, keep only a hash of its secret, and check it. OpenSSL for the hash and the secure generator.
// The "random" bytes of the demo are a counter that looks random, so every run prints the same text.
#include <openssl/crypto.h>
#include <openssl/rand.h>
#include <openssl/sha.h>
#include <stdio.h>
#include <string.h>

#define KEY_LEN 67

static void crc_hex(const char *text, size_t n, char out[9]) {
    unsigned int c = 0xffffffffu;
    for (size_t i = 0; i < n; i++) {
        c ^= (unsigned char)text[i];
        for (int k = 0; k < 8; k++) c = (c & 1) ? 0xedb88320u ^ (c >> 1) : c >> 1;
    }
    snprintf(out, 9, "%08x", c ^ 0xffffffffu);
}

static void to_hex(const unsigned char *b, int n, char *out) {
    for (int i = 0; i < n; i++) sprintf(out + 2 * i, "%02x", b[i]);
}

// @step make
static void make_key(const char *env, const unsigned char *id, const unsigned char *secret, char out[KEY_LEN + 1]) {
    char idh[9], sech[41], crc[9];
    to_hex(id, 4, idh);
    to_hex(secret, 20, sech);
    int n = snprintf(out, KEY_LEN + 1, "exa_%s_%s_%s", env, idh, sech); /* @note Service name, environment, a public id (4 bytes) and the secret (20 bytes, 160 bits), all joined by underscores. Bytes are written as hex. */
    crc_hex(out, n, crc);
    snprintf(out + n, KEY_LEN + 1 - n, "_%s", crc); /* @note The checksum is a CRC-32 of everything before it, written as 8 hex characters. It catches typos. It is not secret and not a defence. */
}
// @end

static void pretend(int n, unsigned char id[4], unsigned char secret[20]) {
    for (int j = 0; j < 4; j++) id[j] = (n * 53 + j * 29 + 3 * 17 + 11) % 256;
    for (int j = 0; j < 20; j++) secret[j] = (n * 53 + j * 29 + 7 * 17 + 11) % 256;
}

// @step parse
typedef struct { char env[5], id[9], secret[41]; } Parsed;

static const char *parse_key(const char *key, Parsed *p) {
    if (key[0] == '\0') return "empty"; /* @note An empty key is its own answer, so the log says what really happened. */
    int ok = strlen(key) == KEY_LEN && strncmp(key, "exa_", 4) == 0 && (strncmp(key + 4, "live_", 5) == 0 || strncmp(key + 4, "test_", 5) == 0);
    if (ok) {
        const int under[] = {3, 8, 17, 58}; /* the underscores sit at fixed places */
        for (int i = 0; i < KEY_LEN; i++) {
            int is_under = 0;
            for (int k = 0; k < 4; k++) is_under |= (i == under[k]);
            if (i < 9) continue;
            char c = key[i];
            if (is_under ? c != '_' : !((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'))) ok = 0;
        }
    }
    if (!ok) return "shape"; /* @note Anything that is not exactly this shape is refused before any database is asked: wrong length, capital letters, other characters. */
    char crc[9];
    crc_hex(key, 58, crc);
    if (strcmp(crc, key + 59) != 0) return "checksum"; /* @note A typo or a cut-off paste fails here, with no database work. */
    memcpy(p->env, key + 4, 4); p->env[4] = 0;
    memcpy(p->id, key + 9, 8); p->id[8] = 0;
    memcpy(p->secret, key + 18, 40); p->secret[40] = 0;
    return "ok";
}
// @end

// @step store
static void hash_secret(const char *secret, char out[65]) {
    unsigned char h[32];
    SHA256((const unsigned char *)secret, strlen(secret), h); /* @note A plain fast hash is right here. The secret is 160 random bits, so there is nothing to guess; a slow hash would only slow every request. */
    to_hex(h, 32, out);
}

typedef struct { int used; char id[9], label[16], env[5], hash[65], scope[16]; int revoked; } Row;
typedef struct { Row rows[8]; int lookups; } Store;

static void issue(Store *s, const char *label, const char *env, const unsigned char *id, const unsigned char *secret, const char *scope, char key[KEY_LEN + 1]) {
    make_key(env, id, secret, key);
    Parsed p;
    parse_key(key, &p);
    Row *r = &s->rows[0];
    r->used = 1; r->revoked = 0;
    strcpy(r->id, p.id); strcpy(r->label, label); strcpy(r->env, env); strcpy(r->scope, scope);
    hash_secret(p.secret, r->hash); /* @note The row holds the id, a hash of the secret and the rules. The secret itself is never written down. */
} /* @note The caller got the key in "key" and shows it once. The server keeps no copy. */
// @end

// @step verify
static void verify(Store *s, const char *key, const char *need, char out[64]) {
    Parsed p;
    const char *why = parse_key(key, &p);
    if (strcmp(why, "ok") != 0) { snprintf(out, 64, "refused: %s", why); return; }
    s->lookups++;
    Row *r = strcmp(s->rows[0].id, p.id) == 0 ? &s->rows[0] : NULL; /* @note The id is public, so looking it up by id is fine. The secret part never goes into a query. */
    if (!r) { strcpy(out, "refused: unknown"); return; }
    char h[65];
    hash_secret(p.secret, h);
    if (CRYPTO_memcmp(r->hash, h, 64) != 0) { strcpy(out, "refused: wrong"); return; } /* @note Compare hashes in constant time. A match on the id alone proves nothing. */
    if (r->revoked) { strcpy(out, "refused: revoked"); return; } /* @note Checked after the secret, so a guesser never learns which ids are revoked. */
    if (strcmp(r->scope, need) != 0) { strcpy(out, "refused: scope"); return; } /* @note Least privilege: this key may read invoices, nothing else. */
    snprintf(out, 64, "ok (%s)", r->label);
}
// @end

int main(void) {
    unsigned char rb[24];
    RAND_bytes(rb, 24);
    char real[KEY_LEN + 1];
    make_key("live", rb, rb + 4, real);
    Parsed p;
    printf("real key from the secure generator: %d characters, shape %s\n", (int)strlen(real), parse_key(real, &p));
    char c9[9];
    crc_hex("123456789", 9, c9);
    printf("crc32 of \"123456789\"              : %s\n", c9);

    Store s;
    memset(&s, 0, sizeof s);
    unsigned char idb[4], secb[20], oid[4], osec[20];
    pretend(1, idb, secb);
    pretend(2, oid, osec);
    char key[KEY_LEN + 1], out[64];
    issue(&s, "billing-report", "live", idb, secb, "invoices:read", key);
    parse_key(key, &p);
    printf("key, shown once                   : %s\n", key);
    printf("parts                             : env %s, id %s, secret %.8s...\n", p.env, p.id, p.secret);
    Row *r = &s.rows[0];
    printf("stored row                        : id %s, hash %.16s..., scopes %s\n", p.id, r->hash, r->scope);
    int found = strstr(r->hash, p.secret) || strstr(r->id, p.secret) || strstr(r->label, p.secret);
    printf("secret anywhere in the store      : %s\n", found ? "yes" : "no");
    verify(&s, key, "invoices:read", out);   printf("good key                          : %s\n", out);
    verify(&s, key, "invoices:write", out);  printf("good key, wants invoices:write    : %s\n", out);
    verify(&s, "", "invoices:read", out);    printf("empty key                         : %s\n", out);
    char typo[KEY_LEN + 1];
    strcpy(typo, key);
    typo[KEY_LEN - 1] = key[KEY_LEN - 1] == '0' ? '1' : '0';
    verify(&s, typo, "invoices:read", out);  printf("one character changed             : %s\n", out);
    char other[KEY_LEN + 1];
    make_key("live", oid, osec, other);
    verify(&s, other, "invoices:read", out); printf("unknown id                        : %s\n", out);
    make_key("live", idb, osec, other);
    verify(&s, other, "invoices:read", out); printf("right id, wrong secret            : %s\n", out);
    char body[KEY_LEN + 1], crc[9];
    snprintf(body, sizeof body, "exa_live_%s_%.40s", p.id, r->hash);
    int n = (int)strlen(body);
    crc_hex(body, n, crc);
    snprintf(body + n, sizeof body - n, "_%s", crc);
    verify(&s, body, "invoices:read", out);  printf("the stored hash used as the key   : %s\n", out);
    r->revoked = 1;
    verify(&s, key, "invoices:read", out);   printf("after revoking                    : %s\n", out);
    printf("database lookups                  : %d of 8 requests\n", s.lookups);
    return 0;
}
