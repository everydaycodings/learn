// Rotating an API key without downtime, and answering a leak: two keys at once, a grace period, a scanner for committed keys, revoke first. OpenSSL for the hash.
// Time is a number of seconds passed in, so the output is the same on every run. The helpers are the ones from the first listing.
#include <openssl/crypto.h>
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

static void make_key(const char *env, int n, char out[KEY_LEN + 1]) {
    unsigned char id[4], sec[20];
    char idh[9], sech[41], crc[9];
    for (int j = 0; j < 4; j++) id[j] = (n * 53 + j * 29 + 3 * 17 + 11) % 256;
    for (int j = 0; j < 20; j++) sec[j] = (n * 53 + j * 29 + 7 * 17 + 11) % 256;
    to_hex(id, 4, idh);
    to_hex(sec, 20, sech);
    int len = snprintf(out, KEY_LEN + 1, "exa_%s_%s_%s", env, idh, sech);
    crc_hex(out, len, crc);
    snprintf(out + len, KEY_LEN + 1 - len, "_%s", crc);
}

/* Returns 1 and fills id and secret when the shape and the checksum are right. */
static int parse_key(const char *key, char id[9], char secret[41]) {
    if (strlen(key) != KEY_LEN || strncmp(key, "exa_", 4) != 0) return 0;
    if (strncmp(key + 4, "live_", 5) != 0 && strncmp(key + 4, "test_", 5) != 0) return 0;
    for (int i = 9; i < KEY_LEN; i++) {
        char c = key[i];
        int is_under = (i == 17 || i == 58);
        if (is_under ? c != '_' : !((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'))) return 0;
    }
    char crc[9];
    crc_hex(key, 58, crc);
    if (strcmp(crc, key + 59) != 0) return 0;
    memcpy(id, key + 9, 8); id[8] = 0;
    memcpy(secret, key + 18, 40); secret[40] = 0;
    return 1;
}

static void hash_secret(const char *secret, char out[65]) {
    unsigned char h[32];
    SHA256((const unsigned char *)secret, strlen(secret), h);
    to_hex(h, 32, out);
}

typedef struct { int used; char id[9], hash[65]; int until, revoked, last_used; } Row; /* -1 means none */
typedef struct { Row rows[4]; } Store;

static void issue(Store *s, const char *key) {
    char id[9], sec[41];
    parse_key(key, id, sec);
    for (int i = 0; i < 4; i++)
        if (!s->rows[i].used) {
            Row *r = &s->rows[i];
            r->used = 1; r->until = -1; r->revoked = 0; r->last_used = -1;
            strcpy(r->id, id);
            hash_secret(sec, r->hash);
            return;
        }
}

static Row *find(Store *s, const char *id) {
    for (int i = 0; i < 4; i++)
        if (s->rows[i].used && strcmp(s->rows[i].id, id) == 0) return &s->rows[i];
    return NULL;
}

static const char *verify(Store *s, const char *key, int now) {
    char id[9], sec[41], h[65];
    if (!parse_key(key, id, sec)) return "refused: malformed";
    Row *r = find(s, id);
    if (!r) return "refused: unknown";
    hash_secret(sec, h);
    if (CRYPTO_memcmp(r->hash, h, 64) != 0) return "refused: wrong";
    if (r->revoked) return "refused: revoked";
    if (r->until >= 0 && now >= r->until) return "refused: expired";
    r->last_used = now;
    return "ok";
}

// @step grace
static void retire_at(Store *s, const char *key, int t) {
    char id[9], sec[41];
    parse_key(key, id, sec);
    find(s, id)->until = t; /* @note Give the old key an end time instead of killing it. Programs still holding it keep working until then. */
}
// @end

// @step revoke
static void revoke(Store *s, const char *key) {
    char id[9], sec[41];
    parse_key(key, id, sec);
    find(s, id)->revoked = 1; /* @note Revoking is one flag on one row, and it takes effect on the next request. This is why the server keeps a row for every key. */
}
// @end

// @step scan
static void scan(const char *text) {
    int line_no = 1;
    size_t n = strlen(text);
    for (size_t i = 0; i < n; i++) {
        if (text[i] == '\n') { line_no++; continue; }
        if (strncmp(text + i, "exa_", 4) == 0 && i + KEY_LEN <= n) { /* @note The prefix is what makes a scan cheap and precise: only text starting with exa_ is a candidate. */
            char cand[KEY_LEN + 1], id[9], sec[41];
            memcpy(cand, text + i, KEY_LEN);
            cand[KEY_LEN] = 0;
            int ok = parse_key(cand, id, sec); /* @note A candidate whose checksum fails is a typo or a made-up example. Skipping it keeps alerts rare, so people act on them. */
            printf("  line %d: %.21s... %s\n", line_no, cand, ok ? "checksum fits" : "checksum fails, skipped");
        }
    }
}
// @end

int main(void) {
    Store s;
    memset(&s, 0, sizeof s);
    // @step issue
    char old[KEY_LEN + 1], next[KEY_LEN + 1];
    make_key("live", 1, old);
    issue(&s, old); /* @note The old key is already in use by Alice's script. */
    make_key("live", 3, next);
    issue(&s, next); /* @note Make the second key while the first still works. Two keys, one program: that is the whole trick. */
    // @end
    printf("t=0    old key in use           : %s\n", verify(&s, old, 0));
    printf("t=100  old, new one issued      : %s\n", verify(&s, old, 100));
    printf("t=150  new key                  : %s\n", verify(&s, next, 150));
    retire_at(&s, old, 200);
    printf("t=199  old key, grace period    : %s\n", verify(&s, old, 199));
    printf("t=200  old key, grace is over   : %s\n", verify(&s, old, 200));
    printf("t=250  new key                  : %s\n", verify(&s, next, 250));

    char typo[KEY_LEN + 1], file[512];
    strcpy(typo, next);
    typo[KEY_LEN - 1] = next[KEY_LEN - 1] == '0' ? '1' : '0';
    snprintf(file, sizeof file, "API_URL = \"https://api.example.com\"\nAPI_KEY = \"%s\"\nTYPO_KEY = \"%s\"\n# built from commit 9fceb02d0ae598e95dc970b74767f19372d61af8\n", next, typo);
    printf("leak: scanner on the committed file\n");
    scan(file);
    revoke(&s, next);
    printf("t=300  revoked first            : %s\n", verify(&s, next, 300));
    char id[9], sec[41];
    parse_key(next, id, sec);
    printf("last use of the leaked key      : t=%d (check it against your own traffic)\n", find(&s, id)->last_used);
    char replacement[KEY_LEN + 1];
    make_key("live", 4, replacement);
    issue(&s, replacement);
    printf("t=310  replacement key          : %s\n", verify(&s, replacement, 310));
    printf("t=310  leaked key still in git  : %s\n", verify(&s, next, 310));
    return 0;
}
