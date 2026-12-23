// A remember-me cookie that is split into a selector and a validator: issue it, redeem it with rotation, refuse bad ones, and catch a copy.
// OpenSSL for SHA-256 and the constant-time compare. The "random" values are fixed so the output is the same every run; a real server uses RAND_bytes.
#include <openssl/crypto.h>
#include <openssl/sha.h>
#include <stdio.h>
#include <string.h>

#define DAY 86400L
#define LIFE (30 * DAY)
#define GRACE 10L

static const char *POOL[] = {
    "b40fa6ad1c2d7ad2dce0e9418b48d40860b75181c377f8c65fdbfc84fbea5362",
    "a342e5d8eadd1f845348569f3f47fbd5a02e817879fcf18f897a8e2a580f7b41",
    "95b4f9fd20940abbb109b14c8c9b7648761eda4cab44648543d695ae2b76b87c",
    "d8b0ee12fd3eaeb77d3a7061852ed50401abab0d7b28be97c34dab4c09540e72",
    "e4d430c21d053694dcad7ee624c864d86255860af5e18a6db9928443ccd1e1d4",
    "64ff44a4612d352c3d2261a413b49c285bc86ad45cee4d94a617ed4edc453339",
    "193942c35ecefb34cb86c6d7cd4c1e858e0acd1e4ae96b84ad9066532ea41cbf",
};
static int used = 0;

typedef struct { int live; char selector[13], user[16], hash[65], prev[65]; long rotated, expires; } Row;
static Row rows[8]; // the table the database keeps, looked up by selector

static void rnd(char *out, int n) { // n pretend-random bytes as 2n hex characters
    memcpy(out, POOL[used++], 2 * n);
    out[2 * n] = 0;
}

static void sha(const char *text, char out[65]) {
    unsigned char d[32];
    SHA256((const unsigned char *)text, strlen(text), d);
    for (int i = 0; i < 32; i++) sprintf(out + 2 * i, "%02x", d[i]);
}

static int same(const char *a, const char *b) { return CRYPTO_memcmp(a, b, 64) == 0; }
static int live_rows(void) { int n = 0; for (int i = 0; i < 8; i++) n += rows[i].live; return n; }
static Row *find(const char *selector) {
    for (int i = 0; i < 8; i++) if (rows[i].live && strcmp(rows[i].selector, selector) == 0) return &rows[i];
    return NULL;
}
static int hex_run(const char *s, int n) {
    for (int i = 0; i < n; i++) if (!((s[i] >= '0' && s[i] <= '9') || (s[i] >= 'a' && s[i] <= 'f'))) return 0;
    return 1;
}

// @step issue
static void issue(char *cookie, const char *user, long now) {
    char selector[13], validator[65];
    rnd(selector, 6); rnd(validator, 32); /* @note The selector (12 hex characters) finds the row. The validator (64 hex characters, 256 bits) is the secret. */
    Row *r = rows;
    while (r->live) r++;
    r->live = 1; strcpy(r->selector, selector); strcpy(r->user, user); r->prev[0] = 0; r->rotated = now; r->expires = now + LIFE;
    sha(validator, r->hash); /* @note Only the hash of the validator is stored. A copy of this table is not a copy of any cookie. */
    sprintf(cookie, "%s:%s", selector, validator);
}
// @end

// @step redeem
static const char *redeem(const char *value, long now, char *user, char *cookie) {
    user[0] = 0; cookie[0] = 0;
    if (strlen(value) != 77 || value[12] != ':' || !hex_run(value, 12) || !hex_run(value + 13, 64)) return "malformed"; /* @note Wrong shape: refuse before touching the table. */
    char selector[13];
    memcpy(selector, value, 12); selector[12] = 0;
    Row *r = find(selector);
    if (!r) return "unknown"; /* @note Never issued, or already revoked. */
    char h[65];
    sha(value + 13, h);
    if (same(h, r->hash)) { /* @note Constant-time compare of two hashes: the time taken says nothing about where they differ. */
        if (now >= r->expires) { r->live = 0; return "expired"; } /* @note The expiry is fixed when the cookie is issued. Rotating does not extend it. */
        char validator[65];
        rnd(validator, 32);
        strcpy(r->prev, r->hash); sha(validator, r->hash); r->rotated = now; /* @note Rotation: a new validator at every use. The old hash is kept for a few seconds only. */
        strcpy(user, r->user); sprintf(cookie, "%s:%s", selector, validator);
        return "ok";
    }
    if (r->prev[0] && same(h, r->prev) && now - r->rotated <= GRACE && now < r->expires) {
        strcpy(user, r->user); /* @note The validator replaced a moment ago: two tabs sent the same cookie. Let this one in, give no new cookie. */
        return "race";
    }
    r->live = 0; /* @note A known selector with an old or invented validator. Assume the cookie was copied and end this device's token. */
    return "theft";
}
// @end

static void show(const char *why, const char *user, const char *cookie) {
    if (!strcmp(why, "ok")) printf("ok, %s, new cookie %s", user, cookie);
    else if (!strcmp(why, "race")) printf("race, %s, no new cookie", user);
    else printf("%s", why);
}

int main(void) {
    char c0[80], c1[80], c2[80], u[16], nc[80], wrong[80];
    const char *why;
    issue(c0, "alice", 0);
    printf("issue                    : cookie %s\n", c0);
    printf("stored                   : hash %s\n", find("b40fa6ad1c2d")->hash);
    why = redeem(c0, DAY, u, c1);
    printf("day 1                    : "); show(why, u, c1); printf("\n");
    why = redeem(c0, DAY + 3, u, nc);
    printf("day 1 + 3 s, old cookie  : "); show(why, u, nc); printf("\n");
    why = redeem(c0, 2 * DAY, u, nc);
    printf("day 2, old cookie        : "); show(why, u, nc); printf(", rows left %d\n", live_rows());
    why = redeem(c1, 2 * DAY, u, nc);
    printf("day 2, newest cookie     : "); show(why, u, nc); printf("\n");
    why = redeem("", 0, u, nc);
    printf("empty cookie             : %s\n", why);
    why = redeem("hello", 0, u, nc);
    printf("not a cookie             : %s\n", why);
    snprintf(wrong, sizeof wrong, "ffffffffffff:%064d", 0);
    why = redeem(wrong, 0, u, nc);
    printf("unknown selector         : %s\n", why);
    issue(c2, "alice", 0);
    why = redeem(c2, LIFE, u, nc);
    printf("exactly 30 days later    : %s\n", why);
    issue(c2, "alice", 0);
    snprintf(wrong, sizeof wrong, "%.12s:%064d", c2, 0);
    why = redeem(wrong, 60, u, nc);
    printf("wrong validator          : %s, rows left %d\n", why, live_rows());
    return 0;
}
