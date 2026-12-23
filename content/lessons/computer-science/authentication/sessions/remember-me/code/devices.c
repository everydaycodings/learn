// The devices page and the break-it lab: list remembered devices, revoke one or all, change the password, see what a leaked table gives, and compare rotation on and off.
// OpenSSL for SHA-256 and the constant-time compare. The "random" values are fixed so the output is the same every run; a real server uses RAND_bytes.
#include <openssl/crypto.h>
#include <openssl/sha.h>
#include <stdio.h>
#include <stdlib.h>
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
    "77b494255f694ee6d7f073180bab9ac1e5b3f006109e6a8a1fc26b81a7e3fff1",
    "2010d060bdfed948dc572c1ace52581fad3e51986148e843be01054140d619b2",
    "8f19286009685b8bf72997480909f7145ab3c62de1354f8e6b312db3a9971693",
    "f288cffd0603821f0ecf4c4a20ec976d58fff4d4c5c76f7d9ff98ac5ea920906",
    "47ffdde7fe4c7c7777b042cdbad5406987f258a197f8920963fb98cd057f7a68",
    "7e7a3c52bb7249cc0fada06748dfa5bdba704ab7973fb211bd1c469b0346bbf3",
    "277ee9e56cb227988278277f432cb56925d45af709ec248de26cdcac5c37eb7f",
    "829da741aa7a2f50df89a0180d1169aac1f03cbfcc02b382ef0a2aee5b4c0376",
    "ee08eb502006828b34e2b2d4b0cb6c11bc054ff0cef708511e7023ee0d4da74d",
};
static int used_pool = 0;
static int rotate = 1;

typedef struct { int live; char selector[13], user[16], device[16], hash[65], prev[65]; long rotated, used, expires; } Row;
static Row rows[8]; // the table the database keeps, looked up by selector

static void rnd(char *out, int n) { // n pretend-random bytes as 2n hex characters
    memcpy(out, POOL[used_pool++], 2 * n);
    out[2 * n] = 0;
}
static void sha(const char *text, char out[65]) {
    unsigned char d[32];
    SHA256((const unsigned char *)text, strlen(text), d);
    for (int i = 0; i < 32; i++) sprintf(out + 2 * i, "%02x", d[i]);
}
static char *sel_of(const char *cookie, char out[13]) { memcpy(out, cookie, 12); out[12] = 0; return out; }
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

static void issue(char *cookie, const char *user, const char *device, long now) {
    char selector[13], validator[65];
    rnd(selector, 6); rnd(validator, 32);
    Row *r = rows;
    while (r->live) r++;
    r->live = 1; strcpy(r->selector, selector); strcpy(r->user, user); strcpy(r->device, device);
    r->prev[0] = 0; r->rotated = now; r->used = now; r->expires = now + LIFE;
    sha(validator, r->hash);
    sprintf(cookie, "%s:%s", selector, validator);
}

static const char *redeem(const char *value, long now, char *cookie) {
    cookie[0] = 0;
    if (strlen(value) != 77 || value[12] != ':' || !hex_run(value, 12) || !hex_run(value + 13, 64)) return "malformed";
    char selector[13];
    memcpy(selector, value, 12); selector[12] = 0;
    Row *r = find(selector);
    if (!r) return "unknown";
    char h[65];
    sha(value + 13, h);
    if (same(h, r->hash)) {
        if (now >= r->expires) { r->live = 0; return "expired"; }
        r->used = now;
        if (!rotate) return "ok";
        char validator[65];
        rnd(validator, 32);
        strcpy(r->prev, r->hash); sha(validator, r->hash); r->rotated = now;
        sprintf(cookie, "%s:%s", selector, validator);
        return "ok";
    }
    if (r->prev[0] && same(h, r->prev) && now - r->rotated <= GRACE && now < r->expires) return "race";
    r->live = 0;
    return "theft";
}

// @step devices
static void devices(const char *user) {
    int order[8], n = 0;
    for (int i = 0; i < 8; i++) if (rows[i].live && strcmp(rows[i].user, user) == 0) order[n++] = i;
    for (int a = 1; a < n; a++) { // @note Most recently used first (a small insertion sort).
        int v = order[a], b = a - 1;
        while (b >= 0 && (rows[order[b]].used < rows[v].used || (rows[order[b]].used == rows[v].used && strcmp(rows[order[b]].selector, rows[v].selector) > 0))) { order[b + 1] = order[b]; b--; }
        order[b + 1] = v;
    }
    for (int k = 0; k < n; k++) {
        Row *r = &rows[order[k]];
        printf("  %-7s %s  last used day %ld, expires day %ld\n", r->device, r->selector, r->used / DAY, r->expires / DAY); /* @note Name, selector and times. The hash and the validator are never listed. */
    }
}
// @end

// @step revoke
static int revoke(const char *user, const char *selector) {
    Row *r = find(selector);
    if (!r || strcmp(r->user, user) != 0) return 0; /* @note A user may only revoke a row that is theirs. Without this check, anyone could end anyone's login by guessing a selector. */
    r->live = 0;
    return 1;
}
// @end

// @step revoke-all
static int revoke_all(const char *user, const char *keep) {
    int n = 0;
    for (int i = 0; i < 8; i++)
        if (rows[i].live && strcmp(rows[i].user, user) == 0 && strcmp(rows[i].selector, keep) != 0) { rows[i].live = 0; n++; } /* @note Used for "log out everywhere" (keep the device that asked) and for a password change (keep nothing). */
    return n;
}
// @end

static void say(const char *label, const char *text) { printf("%-32s: %s\n", label, text); }
static const char *why(const char *value, long now) { char nc[80]; return redeem(value, now, nc); }

int main(void) {
    char laptop[80], phone[80], tablet[80], text[160], label[64], nc[80], sel[13];
    issue(laptop, "alice", "laptop", 0);
    issue(phone, "alice", "phone", 0);
    issue(tablet, "alice", "tablet", 0);
    redeem(phone, 2 * DAY, nc); strcpy(phone, nc);
    redeem(laptop, 5 * DAY, nc); strcpy(laptop, nc);
    printf("devices on day 6 (most recent first)\n");
    devices("alice");
    say("mallory revokes the phone", revoke("mallory", sel_of(phone, sel)) ? "removed" : "refused");
    int ok = revoke("alice", sel_of(phone, sel));
    snprintf(text, sizeof text, "%s, %d left", ok ? "removed" : "refused", live_rows());
    say("alice revokes the phone", text);
    say("phone cookie on day 7", why(phone, 7 * DAY));
    int n = revoke_all("alice", sel_of(laptop, sel));
    snprintf(text, sizeof text, "%d removed, %d left", n, live_rows());
    say("log out everywhere, keep laptop", text);
    n = revoke_all("alice", "");
    snprintf(text, sizeof text, "%d removed, %d left", n, live_rows());
    say("password changed", text);

    // A copy of the whole table. Is anything in it a cookie?
    char cookie[80], plain[80], leaked[80];
    issue(cookie, "alice", "laptop", 8 * DAY);
    snprintf(plain, sizeof plain, "%.12s:%s", cookie, cookie + 13); // the design that stores the validator as it is
    snprintf(text, sizeof text, "the table holds alice's cookie: %s", strcmp(plain, cookie) == 0 ? "yes" : "no");
    say("leak, plain validators stored", text);
    snprintf(leaked, sizeof leaked, "%.12s:%s", cookie, find(sel_of(cookie, sel))->hash);
    const char *w = why(leaked, 9 * DAY);
    snprintf(text, sizeof text, "table value as a cookie: %s, rows left %d", w, live_rows());
    say("leak, hashes stored", text);

    // The same stolen copy, with rotation off and on.
    for (int pass = 0; pass < 2; pass++) {
        rotate = pass;
        const char *name = rotate ? "rotation on" : "rotation off";
        char mine[80], copy[80];
        issue(mine, "alice", "laptop", 0);
        strcpy(copy, mine);
        w = redeem(mine, 3 * DAY, nc);
        if (nc[0]) strcpy(mine, nc);
        snprintf(label, sizeof label, "%s, alice day 3", name); say(label, w);
        snprintf(label, sizeof label, "%s, thief day 10", name); say(label, why(copy, 10 * DAY));
        if (rotate) {
            snprintf(label, sizeof label, "%s, alice day 11", name);
            snprintf(text, sizeof text, "%s (the row is gone, she types her password)", why(mine, 11 * DAY));
            say(label, text);
        } else {
            snprintf(label, sizeof label, "%s, thief day 29", name); say(label, why(copy, 29 * DAY));
            snprintf(label, sizeof label, "%s, alice day 30", name); say(label, why(mine, 30 * DAY));
        }
    }
    return 0;
}
