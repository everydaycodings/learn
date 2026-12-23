// Codes by text message, done carefully: an unbiased six-digit code, only a keyed hash stored, expiry, tries, single use and resend limits.
// Time and random bytes are passed in, so every run prints the same lines. HMAC-SHA-256 comes from OpenSSL.
#include <openssl/crypto.h>
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

#define MOD 1000000ULL
#define TTL 300      /* seconds a code lives */
#define TRIES 3      /* wrong answers allowed per code */
#define GAP 30       /* seconds between two sends */
#define PER_HOUR 3   /* sends allowed in any hour */
#define LIMIT32 ((4294967296ULL / MOD) * MOD) /* 4294000000 */

static const uint8_t KEY[32] = {
    0x9f, 0x2c, 0x61, 0xd0, 0xa4, 0x7b, 0xe8, 0x35, 0x12, 0xc7, 0xe0, 0xf9, 0x4a, 0x1d, 0x6b, 0x38,
    0xe5, 0x02, 0x7f, 0xc3, 0xb8, 0xa9, 0x4d, 0x16, 0x0e, 0x75, 0xc2, 0xa3, 0xf1, 0xb0, 0x8d, 0x47}; /* the server's secret, never sent to a phone */

// @step bias
static uint64_t chances(uint64_t values, uint64_t code) {
    return values / MOD + (code < values % MOD ? 1 : 0); // @note How many of `values` equally likely inputs end on `code` after % 1000000.
}

static int unbiased_code(const uint8_t *data, int len, char out[7]) {
    for (int i = 0; i + 4 <= len; i += 4) {
        uint64_t v = ((uint64_t)data[i] << 24) | (data[i + 1] << 16) | (data[i + 2] << 8) | data[i + 3];
        if (v < LIMIT32) {
            snprintf(out, 7, "%06llu", (unsigned long long)(v % MOD)); // @note Below the limit, every code has exactly the same number of inputs.
            return 1;
        }
    }
    return 0; // @note Every block was thrown away. The caller must supply more random bytes.
}
// @end

// @step issue
typedef struct { char hash[65]; int expires; int tries; int used; int has; } Rec;
typedef struct { int sends[8]; int n_sends; Rec rec; } Acct;

static void hash_code(const char *code, char out[65]) {
    char msg[32];
    uint8_t d[32];
    unsigned len = 0;
    int m = snprintf(msg, sizeof msg, "alice:%s", code);
    HMAC(EVP_sha256(), KEY, 32, (const uint8_t *)msg, m, d, &len); // @note Keyed, because a bare hash of six digits can be undone in a million tries.
    for (int i = 0; i < 32; i++) snprintf(out + 2 * i, 3, "%02x", d[i]);
}

static const char *issue(Acct *a, int now, const uint8_t *data, int len, char code[7]) {
    if (a->n_sends && now - a->sends[a->n_sends - 1] < GAP) return "too-soon"; // @note Resend limits protect the user's phone and your SMS bill.
    int recent = 0;
    for (int i = 0; i < a->n_sends; i++) if (now - a->sends[i] < 3600) recent++;
    if (recent >= PER_HOUR) return "limit";
    if (!unbiased_code(data, len, code)) return "need-more-bytes";
    a->sends[a->n_sends++] = now;
    hash_code(code, a->rec.hash); // @note Only the hash, the expiry and the counters are stored. The code itself goes to the SMS provider and is forgotten.
    a->rec.expires = now + TTL;
    a->rec.tries = TRIES;
    a->rec.used = 0;
    a->rec.has = 1;
    return "sent";
}
// @end

// @step check
static const char *check(Acct *a, const char *typed, int now) {
    char buf[32], h[65];
    while (*typed == ' ') typed++; // trim spaces at both ends
    snprintf(buf, sizeof buf, "%s", typed);
    for (int i = (int)strlen(buf) - 1; i >= 0 && buf[i] == ' '; i--) buf[i] = 0;
    Rec *r = &a->rec;
    if (buf[0] == 0) return "empty"; // @note An empty answer is refused without spending a try.
    if (!r->has) return "no-code";
    if (r->used) return "used"; // @note Single use: a code that worked once never works again.
    if (now >= r->expires) return "expired"; // @note The code is dead at its expiry second, not one second later.
    if (r->tries <= 0) return "too-many-tries"; // @note Checked before the comparison, so a locked code cannot confirm a guess.
    hash_code(buf, h);
    if (CRYPTO_memcmp(h, r->hash, 64) == 0) {
        r->used = 1;
        return "accepted";
    }
    r->tries--; // @note A wrong answer costs one try.
    return "wrong";
}
// @end

// @step demo
static void show(const char *label, const char *value) { printf("%-24s : %s\n", label, value); }

int main(void) {
    const uint8_t ff[4] = {255, 255, 255, 255};
    const uint8_t b1[8] = {255, 255, 255, 255, 42, 92, 145, 7}; /* the first block is thrown away, the second makes the code */
    const uint8_t b2[4] = {17, 200, 3, 99};
    const uint8_t b3[4] = {5, 5, 5, 5};
    char line[96], code[7];

    snprintf(line, sizeof line, "%llu chances", (unsigned long long)chances(1ULL << 24, 0));
    show("24-bit naive, code 000000", line);
    snprintf(line, sizeof line, "%llu chances", (unsigned long long)chances(1ULL << 24, 999999));
    show("24-bit naive, code 999999", line);
    snprintf(line, sizeof line, "%llu chances", (unsigned long long)chances(1ULL << 32, 0));
    show("32-bit naive, code 000000", line);
    snprintf(line, sizeof line, "%llu chances", (unsigned long long)chances(1ULL << 32, 999999));
    show("32-bit naive, code 999999", line);
    show("block ffffffff", unbiased_code(ff, 4, code) ? code : "none, ask for more bytes");
    unbiased_code(b1, 8, code);
    show("blocks ffffffff 2a5c9107", code);

    Acct a = {0};
    char first[7], second[7], third[7];
    const char *res = issue(&a, 1000, b1, 8, first);
    snprintf(line, sizeof line, "%s, code %s", res, first);
    show("send at 1000", line);
    snprintf(line, sizeof line, "%.16s...", a.rec.hash);
    show("stored hash", line);
    snprintf(line, sizeof line, "%d and %d", a.rec.expires, a.rec.tries);
    show("stored expiry and tries", line);
    show("resend at 1010", issue(&a, 1010, b2, 4, code));
    res = issue(&a, 1040, b2, 4, second);
    snprintf(line, sizeof line, "%s, code %s", res, second);
    show("resend at 1040", line);
    res = issue(&a, 1100, b3, 4, third);
    snprintf(line, sizeof line, "%s, code %s", res, third);
    show("resend at 1100", line);
    show("resend at 1200", issue(&a, 1200, b3, 4, code));
    show("first code at 1110", check(&a, first, 1110)); // @note Each send replaces the stored record, so earlier codes stop working.
    show("empty answer", check(&a, "  ", 1110));
    snprintf(line, sizeof line, "%d", a.rec.tries);
    show("tries left", line);
    show("newest code", check(&a, third, 1111));
    show("same code again", check(&a, third, 1112));

    Acct b = {0};
    char sent_b[7];
    issue(&b, 2000, b2, 4, sent_b);
    snprintf(line, sizeof line, "%s", check(&b, "000001", 2010));
    for (int n = 2; n <= 3; n++) {
        char t[8];
        snprintf(t, sizeof t, "00000%d", n);
        snprintf(line + strlen(line), sizeof line - strlen(line), ", %s", check(&b, t, 2010));
    }
    show("three wrong answers", line);
    show("right code after them", check(&b, sent_b, 2020));

    Acct c = {0}, d = {0};
    char sent_c[7];
    issue(&c, 3000, b2, 4, sent_c);
    show("one second before expiry", check(&c, sent_c, 3299));
    issue(&d, 3000, b2, 4, code);
    show("at the expiry second", check(&d, sent_c, 3300));
    return 0;
}
// @end
