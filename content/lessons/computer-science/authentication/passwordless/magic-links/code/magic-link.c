// Magic links: make a random token, keep only its hash, and confirm it once, in time, in the browser that asked. OpenSSL for the hash, the compare and the secure generator.
// The "random" bytes of the demo are a counter that looks random, so every run prints the same text.
#include <openssl/crypto.h>
#include <openssl/rand.h>
#include <openssl/sha.h>
#include <stdio.h>
#include <string.h>

#define TTL 600       /* a link works for 10 minutes */
#define MAX_ACTIVE 3  /* live links one account may hold */
#define GENERIC "If that address has an account, we sent a link."

static const char *USERS[] = {"alice@example.com", "bob@example.com"};

static void pretend(int n, unsigned char out[32]) {
    for (int j = 0; j < 32; j++) out[j] = (unsigned char)((n * 53 + j * 29 + 11) % 256);
}

static void to_hex(const unsigned char *b, int n, char *out) {
    for (int i = 0; i < n; i++) sprintf(out + 2 * i, "%02x", b[i]);
}

// @step make
static void make_token(const unsigned char raw[32], char out[65]) {
    to_hex(raw, 32, out); /* @note 32 bytes from a secure random generator, written as 64 hex characters. That is 256 bits: nobody can guess it, so the token itself is the whole secret. */
}

static void hash_token(const char *token, char out[65]) {
    unsigned char h[32];
    SHA256((const unsigned char *)token, strlen(token), h);
    to_hex(h, 32, out); /* @note The table keeps only this fingerprint. A fast hash is right here: the token is random and 256 bits long, so there is nothing to guess and a slow hash would only cost time. */
}
// @end

typedef struct {
    char user[32], hash[65], device[16];
    int expires, used, live;
} Row;

static Row rows[8]; /* what the server keeps */
static int nrows = 0, nmails = 0;

static int same(const char *a, const char *b) {
    return strlen(a) == strlen(b) && CRYPTO_memcmp(a, b, strlen(a)) == 0;
}

// @step request
static const char *request_link(const char *email, const char *device, const char *token, int now) {
    int known = 0;
    for (int i = 0; i < 2; i++) known |= strcmp(USERS[i], email) == 0;
    if (!known) return GENERIC; /* @note The same answer for an address with no account, so the form cannot be used to find out who has one. No mail is sent. */
    int live = 0, oldest = -1;
    for (int i = 0; i < nrows; i++) {
        if (strcmp(rows[i].user, email) == 0 && !rows[i].used && now < rows[i].expires) {
            if (oldest < 0) oldest = i;
            live++;
        }
    }
    if (live >= MAX_ACTIVE) { /* @note A fourth link retires the oldest live one, so one account never holds many working links. */
        for (int i = oldest; i < nrows - 1; i++) rows[i] = rows[i + 1];
        nrows--;
    }
    Row *r = &rows[nrows++];
    strcpy(r->user, email);
    hash_token(token, r->hash); /* @note The device is the id from a cookie set in the browser that asked. The token itself is not stored, only its hash. */
    strcpy(r->device, device);
    r->expires = now + TTL;
    r->used = 0;
    nmails++;
    return GENERIC;
}
// @end

static const char *preview(const char *token) { (void)token; return "confirm page"; } /* a GET shows a page with a button and changes nothing */

// @step confirm
static void confirm(const char *token, const char *device, int now, char *out) {
    char h[65];
    hash_token(token, h);
    Row *row = NULL;
    for (int i = 0; i < nrows && !row; i++)
        if (same(rows[i].hash, h)) row = &rows[i]; /* @note Hash what arrived and look for that hash. The compare does not stop at the first difference. */
    if (!row) { strcpy(out, "unknown"); return; }
    if (row->used) { strcpy(out, "already used"); return; }
    if (now >= row->expires) { strcpy(out, "expired"); return; } /* @note The link is dead from the very second its time is up. */
    if (!same(row->device, device)) { strcpy(out, "wrong device"); return; } /* @note Another browser holds the link. It is refused and the link is not used up, so the real owner can still finish. */
    row->used = 1; /* @note Single use. A real table does this as one UPDATE ... WHERE used = false, so two clicks at once cannot both win. */
    snprintf(out, 80, "signed in as %s", row->user);
}
// @end

static void line(const char *label, const char *value) { printf("%-27s: %s\n", label, value); }

int main(void) {
    unsigned char raw[32], fresh[32];
    char t[10][65], res[80], num[16];
    RAND_bytes(fresh, 32);
    make_token(fresh, t[0]);
    snprintf(res, sizeof res, "%d hex characters, 256 bits", (int)strlen(t[0]));
    line("real token", res);
    pretend(1, raw); make_token(raw, t[1]);
    char hh[65];
    hash_token(t[1], hh);
    char cut[17] = {0};
    memcpy(cut, t[1], 16); line("token, first 16", cut);
    memcpy(cut, hh, 16); line("stored hash, first 16", cut);
    line("request, alice", request_link("alice@example.com", "d-4f2a", t[1], 0));
    pretend(8, raw); make_token(raw, t[2]);
    line("request, nobody", request_link("nobody@example.com", "d-1", t[2], 0));
    snprintf(num, sizeof num, "%d", nmails); line("mails sent", num);
    snprintf(res, sizeof res, "%s, link %s", preview(t[1]), rows[0].used ? "used" : "still unused");
    line("scanner GET", res);
    confirm(t[1], "d-4f2a", 30, res); line("alice POST", res);
    confirm(t[1], "d-4f2a", 31, res); line("alice POST again", res);
    nrows = 0;
    pretend(2, raw); make_token(raw, t[3]);
    request_link("alice@example.com", "d-4f2a", t[3], 100);
    confirm(t[3], "d-9b11", 110, res); line("other browser", res);
    confirm(t[3], "d-4f2a", 111, res); line("right browser after", res);
    nrows = 0;
    pretend(3, raw); make_token(raw, t[4]);
    request_link("alice@example.com", "d-4f2a", t[4], 200);
    confirm(t[4], "d-4f2a", 800, res); line("ten minutes late", res);
    pretend(9, raw); make_token(raw, t[5]);
    confirm(t[5], "d-4f2a", 5, res); line("never issued", res);
    nrows = 0;
    for (int i = 0; i < 4; i++) {
        pretend(4 + i, raw); make_token(raw, t[6 + i]);
        request_link("alice@example.com", "d-4f2a", t[6 + i], i);
    }
    snprintf(num, sizeof num, "%d", nrows); line("live after 4 requests", num);
    confirm(t[6], "d-4f2a", 5, res); line("oldest of the four", res);
    return 0;
}
