// The server side of alice's second factor: replay, a limit on wrong guesses, recovery codes stored hashed, and a phishing relay. HMAC and SHA-256 come from OpenSSL.
#include <ctype.h>
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

static const uint8_t KEY[20] = {0x3a, 0x9c, 0x5e, 0x71, 0xb0, 0x4d, 0x82, 0xf6, 0xc1, 0xe7, 0xa0, 0x9b, 0x5d, 0x3f, 0x24, 0x68, 0xac, 0xe0, 0x13, 0x57}; /* alice's 20-byte secret */
static const long long NOW = 1700000000; /* the moment alice types her code: 20 seconds into step 56666666 */
#define LIMIT 5  /* wrong submissions before the account locks */
#define WINDOW 1 /* steps either side of now that are accepted */

static void hotp(long long counter, char *out) {
    uint8_t msg[8], digest[EVP_MAX_MD_SIZE];
    unsigned int len = 0;
    for (int i = 7; i >= 0; i--) { msg[i] = counter & 255; counter >>= 8; }
    HMAC(EVP_sha1(), KEY, 20, msg, 8, digest, &len);
    int o = digest[19] & 0x0f;
    uint32_t n = (((uint32_t)digest[o] & 0x7f) << 24) | ((uint32_t)digest[o + 1] << 16) | ((uint32_t)digest[o + 2] << 8) | digest[o + 3];
    snprintf(out, 16, "%06u", n % 1000000);
}

// @step account
typedef struct { long long last_step; int fails; int locked; char recovery[65]; } Account; /* recovery[0] == 0 means used up */

static void recovery_hash(const char *code, char *hex) {
    char clean[32];
    size_t n = 0;
    for (const char *p = code; *p && n < 31; p++) if (*p != '-') clean[n++] = (char)toupper((unsigned char)*p);
    uint8_t h[32];
    unsigned int len = 0;
    EVP_Digest(clean, n, h, &len, EVP_sha256(), NULL); /* @note Recovery codes are random with 80 bits, so a fast hash is enough. A password would need a slow one. */
    for (int i = 0; i < 32; i++) sprintf(hex + 2 * i, "%02x", h[i]);
}

static Account new_account(void) {
    Account a = {-1, 0, 0, ""};
    recovery_hash("ZK4M-7QP2-VN8T-XH3R", a.recovery); /* @note Only hashes are stored. A stolen database does not give working codes. */
    return a;
}
// @end

// @step login
static int same_text(const char *a, const char *b) {
    size_t la = strlen(a), lb = strlen(b);
    unsigned diff = (unsigned)(la ^ lb);
    for (size_t i = 0; i < la && i < lb; i++) diff |= (unsigned char)a[i] ^ (unsigned char)b[i];
    return diff == 0;
}

static void second_factor(Account *a, const char *code, long long now, char *out) {
    if (a->locked) { strcpy(out, "locked"); return; } /* @note Checked first: a locked account does not even look at the code, so a guess cannot be confirmed. */
    long long here = now / 30;
    for (long long step = here - WINDOW; step <= here + WINDOW; step++) {
        char want[16];
        hotp(step, want);
        if (same_text(want, code) && step > a->last_step) { /* @note A step at or below last_step was used already. */
            a->last_step = step;
            a->fails = 0;
            sprintf(out, "accepted step %lld", step);
            return;
        }
    }
    a->fails++; /* @note A wrong code and a replayed code both count as failures. */
    if (a->fails >= LIMIT) a->locked = 1;
    strcpy(out, "refused");
}

static const char *redeem_recovery(Account *a, const char *code) {
    char h[65];
    recovery_hash(code, h);
    if (a->recovery[0] && strcmp(h, a->recovery) == 0) {
        a->recovery[0] = 0; /* @note Single use: it is removed the moment it works. */
        return "accepted";
    }
    return "refused";
}
// @end

// @step demo
static void show(const char *label, const char *value) { printf("%-26s : %s\n", label, value); }

int main(void) {
    char typed[16], out[64], line[64];
    hotp(NOW / 30, typed); /* what alice reads from her app and types into the fake page */
    Account a = new_account();
    second_factor(&a, typed, NOW + 12, out); show("relay, 12 s after typing", out);
    second_factor(&a, typed, NOW + 13, out); show("alice's own submit", out); /* @note The attacker used the code first, so alice's genuine attempt is the replay. */
    Account b = new_account();
    second_factor(&b, typed, NOW + 45, out); show("relay, 45 s after typing", out);
    Account c = new_account();
    int guesses = 0;
    for (int g = 0; g < 1000000; g++) {
        guesses++;
        snprintf(line, sizeof line, "%06d", g);
        second_factor(&c, line, NOW, out); /* @note The attacker counts up from 000000. A code that matches would be accepted, so the limit has to stop it. */
        if (c.locked || c.fails == 0) break;
    }
    if (c.locked) snprintf(line, sizeof line, "locked after %d guesses", guesses); else snprintf(line, sizeof line, "got in");
    show("brute force, limit 5", line);
    snprintf(line, sizeof line, "%d in 1000000", guesses * (2 * WINDOW + 1));
    show("chance in those guesses", line);
    hotp(NOW / 30, typed);
    second_factor(&c, typed, NOW, out); show("alice's right code now", out);
    Account d = new_account();
    snprintf(line, sizeof line, "%.16s...", d.recovery);
    show("stored recovery hash", line);
    show("recovery code", redeem_recovery(&d, "zk4m-7qp2-vn8t-xh3r"));
    show("recovery code again", redeem_recovery(&d, "ZK4M-7QP2-VN8T-XH3R"));
    return 0;
}
// @end
