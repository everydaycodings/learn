// Email codes and the rest of the checks: a six-digit code with a tries limit, a keyed hash, a send limit and a safe "next" address. OpenSSL for the hashes and the secure generator.
// The "random" bytes of the demo are fixed, so every run prints the same text.
#include <openssl/crypto.h>
#include <openssl/hmac.h>
#include <openssl/rand.h>
#include <openssl/sha.h>
#include <stdio.h>
#include <string.h>

#define TTL 600        /* a code works for 10 minutes */
#define TRIES 5        /* wrong guesses before the code is locked */
#define SEND_LIMIT 3   /* mails per address in one window */
#define SEND_WINDOW 3600
#define SERVER_KEY "magic-demo-key" /* lives in server config, never in the table */
#define ALICE "alice@example.com"

static void to_hex(const unsigned char *b, int n, char *out) {
    for (int i = 0; i < n; i++) sprintf(out + 2 * i, "%02x", b[i]);
}

// @step code
static void make_code(const unsigned char four[4], char out[7]) {
    unsigned int n = ((unsigned)four[0] << 24) | (four[1] << 16) | (four[2] << 8) | four[3];
    snprintf(out, 7, "%06u", n % 1000000u); /* @note Four random bytes make a number up to about 4.3 billion. Taking it modulo a million leaves a code of six digits. The leftover bias is under 0.0003 percent. */
}

static void mac_code(const char *user, const char *code, char out[65]) {
    char msg[64];
    unsigned char m[32];
    unsigned int len = 32;
    int n = snprintf(msg, sizeof msg, "%s|%s", user, code);
    HMAC(EVP_sha256(), SERVER_KEY, (int)strlen(SERVER_KEY), (const unsigned char *)msg, n, m, &len);
    to_hex(m, 32, out); /* @note A keyed hash (HMAC). A plain hash of a six-digit code would be cracked in under a second from a stolen table. This one needs a key that is not in the table. */
}
// @end

static struct { char user[32], mac[65]; int expires, tries, used; } row;

static void issue(const char *user, const unsigned char four[4], int now, char code[7]) {
    make_code(four, code);
    strcpy(row.user, user);
    mac_code(user, code, row.mac);
    row.expires = now + TTL;
    row.tries = 0;
    row.used = 0;
}

// @step check
static void check(const char *user, const char *guess, int now, char *out) {
    char m[65];
    if (strcmp(row.user, user) != 0) { strcpy(out, "unknown"); return; }
    if (row.used) { strcpy(out, "already used"); return; }
    if (now >= row.expires) { strcpy(out, "expired"); return; }
    if (row.tries >= TRIES) { strcpy(out, "locked"); return; } /* @note After five wrong guesses even the right code is refused. Only a new code, with a new count, starts over. */
    mac_code(user, guess, m);
    if (CRYPTO_memcmp(row.mac, m, 64) == 0) {
        row.used = 1; /* @note Single use, as with a link. */
        snprintf(out, 80, "signed in as %s", user);
        return;
    }
    row.tries++; /* @note Every wrong guess is counted before the answer is given. */
    if (row.tries >= TRIES) strcpy(out, "wrong, locked");
    else snprintf(out, 80, "wrong, %d left", TRIES - row.tries);
}
// @end

static int sent[16], nsent = 0;

// @step limits
static int allow_send(int now) {
    int k = 0;
    for (int i = 0; i < nsent; i++)
        if (now - sent[i] < SEND_WINDOW) sent[k++] = sent[i]; /* @note Only sends from the last hour count. */
    nsent = k;
    if (nsent >= SEND_LIMIT) return 0;
    sent[nsent++] = now;
    return 1;
}

static const char *safe_next(const char *next) {
    size_t n = strlen(next);
    if (n == 0 || n > 200) return "/";
    if (next[0] != '/' || next[1] == '/' || next[1] == '\\') return "/"; /* @note Only a path on this site: one slash, then not a second slash or a backslash. Browsers read //evil.example and /\evil.example as another site. */
    for (size_t i = 0; i < n; i++)
        if ((unsigned char)next[i] < 0x20 || next[i] == 0x7f) return "/"; /* @note Browsers delete tabs and line breaks inside an address, so /(tab)/evil.example becomes //evil.example. Control characters are refused. */
    return next;
}
// @end

static void line(const char *label, const char *value) { printf("%-27s: %s\n", label, value); }

static void sha_user(int i, char out[65]) {
    char msg[64];
    unsigned char h[32];
    int n = snprintf(msg, sizeof msg, "%s|%06d", ALICE, i);
    SHA256((const unsigned char *)msg, n, h);
    to_hex(h, 32, out);
}

int main(void) {
    unsigned char fresh[4], four[4] = {0x1a, 0x2b, 0x3c, 0x4d};
    char code[7], res[80], lab[48], buf[65], plain[65];
    RAND_bytes(fresh, 4);
    make_code(fresh, code);
    snprintf(res, sizeof res, "%d digits, 1000000 possible", (int)strlen(code));
    line("real code", res);
    issue(ALICE, four, 0, code);
    line("code", code);
    memcpy(buf, row.mac, 16); buf[16] = 0;
    line("stored (hmac, first 16)", buf);
    const char *guesses[5] = {"000000", "000001", "000002", "000003", "000004"};
    for (int i = 0; i < 5; i++) {
        check(ALICE, guesses[i], 10, res);
        snprintf(lab, sizeof lab, "guess %s", guesses[i]);
        line(lab, res);
    }
    check(ALICE, code, 11, res); line("right code, now", res);
    snprintf(res, sizeof res, "%d in %d", TRIES, 1000000); line("chance in 5 tries", res);
    issue(ALICE, four, 20, code);
    check(ALICE, code, 21, res); line("new code, right", res);
    check(ALICE, code, 22, res); line("same code again", res);
    issue(ALICE, four, 30, code);
    check(ALICE, code, 630, res); line("code, 10 minutes late", res);
    int times[4] = {0, 10, 20, 30};
    res[0] = 0;
    for (int i = 0; i < 4; i++) {
        strcat(res, allow_send(times[i]) ? "sent" : "refused");
        if (i < 3) strcat(res, ", ");
    }
    line("sends at 0, 10, 20, 30", res);
    line("send again at 3601", allow_send(3601) ? "sent" : "refused");
    const char *cases[8][2] = {{"a path", "/settings"}, {"a path with a query", "/a?b=1"}, {"another site", "https://evil.example/"}, {"two slashes", "//evil.example"}, {"slash then backslash", "/\\evil.example"}, {"slash, tab, slash", "/\t/evil.example"}, {"a line break inside", "/ok\r\nSet-Cookie: x=1"}, {"empty", ""}};
    for (int i = 0; i < 8; i++) {
        snprintf(lab, sizeof lab, "next, %s", cases[i][0]);
        line(lab, safe_next(cases[i][1]));
    }
    unsigned char h[32];
    char msg[64];
    int n = snprintf(msg, sizeof msg, "%s|%s", ALICE, code);
    SHA256((const unsigned char *)msg, n, h);
    to_hex(h, 32, plain);
    int found = -1, keyed = 0;
    for (int i = 0; i < 1000000; i++) {
        sha_user(i, buf);
        if (found < 0 && strcmp(buf, plain) == 0) found = i;
        if (strcmp(buf, row.mac) == 0) keyed++;
    }
    snprintf(res, sizeof res, "code %06d found after %d guesses", found, found + 1);
    line("stolen table, plain hash", res);
    snprintf(res, sizeof res, "%d matches in 1000000 guesses, no key", keyed);
    line("stolen table, keyed hash", res);
    return 0;
}
