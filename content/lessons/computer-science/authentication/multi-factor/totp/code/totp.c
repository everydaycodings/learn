// One-time codes the way RFC 4226 and RFC 6238 describe them, with alice's secret. HMAC comes from OpenSSL.
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

static const char *ALICE = "HKOF44NQJWBPNQPHUCNV2PZENCWOAE2X"; /* the secret shown to alice as text, base32 */
static const long long NOW = 1700000000;                       /* a moment in unix seconds: 20 seconds into step 56666666 */

// @step base32
static size_t base32_decode(const char *text, uint8_t *out) {
    const char *alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    uint32_t buffer = 0;
    int bits = 0;
    size_t n = 0;
    for (const char *p = text; *p && *p != '='; p++) {
        const char *at = strchr(alphabet, *p);
        if (!at) continue;                          /* spaces and dashes are skipped */
        buffer = (buffer << 5) | (uint32_t)(at - alphabet); /* @note Each letter is five bits: its place in the alphabet. */
        bits += 5;
        if (bits >= 8) {                            /* @note Whenever eight bits are ready, they make one byte. Spare bits at the end are dropped. */
            out[n++] = (uint8_t)(buffer >> (bits - 8));
            bits -= 8;
        }
    }
    return n;
}
// @end

// @step hotp
static void hotp(const uint8_t *key, size_t key_len, uint64_t counter, int digits, char *out) {
    uint8_t msg[8];
    for (int i = 7; i >= 0; i--) { msg[i] = counter & 255; counter >>= 8; } /* @note The counter as 8 bytes, biggest byte first (big-endian). */
    uint8_t digest[EVP_MAX_MD_SIZE];
    unsigned int len = 0;
    HMAC(EVP_sha1(), key, (int)key_len, msg, 8, digest, &len); /* @note HMAC-SHA-1: 20 bytes that only someone with the key can make. */
    int offset = digest[19] & 0x0f;                            /* @note The last 4 bits of the last byte pick where to read. */
    uint32_t number = (((uint32_t)digest[offset] & 0x7f) << 24) | ((uint32_t)digest[offset + 1] << 16) |
                      ((uint32_t)digest[offset + 2] << 8) | digest[offset + 3]; /* @note Four bytes from there, with the top bit cleared. */
    uint32_t mod = 1;
    for (int i = 0; i < digits; i++) mod *= 10;
    snprintf(out, 16, "%0*u", digits, number % mod); /* @note Keep the last digits and pad with zeros, so 026920 stays six characters. */
}
// @end

// @step totp
static long long time_step(long long secs) { return secs / 30; } /* @note TOTP is HOTP whose counter is the number of whole 30-second steps since 1970. */

static void totp(const uint8_t *key, size_t n, long long secs, int digits, char *out) {
    hotp(key, n, (uint64_t)time_step(secs), digits, out);
}
// @end

// @step verify
static int same_text(const char *a, const char *b) {
    size_t la = strlen(a), lb = strlen(b);
    unsigned diff = (unsigned)(la ^ lb);
    for (size_t i = 0; i < la && i < lb; i++) diff |= (unsigned char)a[i] ^ (unsigned char)b[i]; /* @note A comparison that takes the same time wherever the texts differ. */
    return diff == 0;
}

static const char *verify(const uint8_t *key, size_t n, const char *code, long long at, long long last, long long *step_out) {
    long long here = time_step(at), replay = -1;
    for (long long step = here - 1; step <= here + 1; step++) { /* @note Look one step back and one forward, for clocks that disagree a little. */
        char want[16];
        hotp(key, n, (uint64_t)step, 6, want);
        if (!same_text(want, code)) continue;
        if (step > last) { *step_out = step; return "accepted"; }
        replay = step; /* @note The code is right but its step was already used, or is older than one that was. Refuse it. */
    }
    *step_out = replay;
    return replay >= 0 ? "replay" : "wrong";
}
// @end

// @step demo
static void show(const char *label, const char *value) { printf("%-22s : %s\n", label, value); }

int main(void) {
    char code[16], line[256];
    const uint8_t *rfc = (const uint8_t *)"12345678901234567890";
    hotp(rfc, 20, 0, 6, code); show("rfc4226 counter 0", code);
    hotp(rfc, 20, 9, 6, code); show("rfc4226 counter 9", code);
    totp(rfc, 20, 59, 8, code); show("rfc6238 t=59, 8 digits", code);
    uint8_t key[32];
    size_t n = base32_decode(ALICE, key);
    show("alice secret", ALICE);
    snprintf(line, sizeof line, "otpauth://totp/example.com:alice@example.com?secret=%s&issuer=example.com&algorithm=SHA1&digits=6&period=30", ALICE); /* @note What the QR code carries. The app reads the secret from it. */
    show("alice uri", line);
    snprintf(line, sizeof line, "%lld", time_step(NOW)); show("alice step", line);
    totp(key, n, NOW, 6, code); show("alice code", code);
    long long last = -1;
    const char *labels[] = {"submit code", "submit it again", "step before (slow)", "next code, 30 s later", "code from 120 s ago"};
    long long codes_at[] = {NOW, NOW, NOW - 30, NOW + 30, NOW - 90};
    long long checked_at[] = {NOW, NOW, NOW, NOW + 30, NOW + 30};
    for (int i = 0; i < 5; i++) {
        long long step;
        totp(key, n, codes_at[i], 6, code);
        const char *result = verify(key, n, code, checked_at[i], last, &step);
        if (result[0] == 'a') last = step; /* @note Only an accepted code moves lastStep forward. */
        if (step < 0) snprintf(line, sizeof line, "%s", result);
        else snprintf(line, sizeof line, "%s step %lld", result, step);
        show(labels[i], line);
    }
    return 0;
}
// @end
