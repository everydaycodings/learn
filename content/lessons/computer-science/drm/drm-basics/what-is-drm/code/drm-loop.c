// A toy DRM loop: encrypt a film once, a license server that wraps the content key for one device, and a CDM that unwraps it.
// This is a toy of our own. Real license formats differ, and some are not public. The keys are made-up demo values.
// OpenSSL supplies AES counter mode and AES key wrap (RFC 3394).
#include <openssl/evp.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

#define RENTAL_ENDS 7 /* the last day a license lets the film play */

static void unhex(const char *s, unsigned char *out) {
    for (int i = 0; s[2 * i]; i++) { unsigned v; sscanf(s + 2 * i, "%2x", &v); out[i] = (unsigned char)v; }
}
static void tohex(const unsigned char *b, int n, char *out) {
    for (int i = 0; i < n; i++) sprintf(out + 2 * i, "%02x", b[i]);
}

static const char *KEY_ID = "7c745cac571cf7d74128e25c83c9a84e";
static unsigned char CONTENT_KEY[16], IV[8];
static unsigned char PHONE_KEY[16], TV_KEY[16];
/* the license server knows each device's secret key; alice has paid for the key ID, bob has not */
static const unsigned char *device_key(const char *name) {
    return !strcmp(name, "alice-phone") ? PHONE_KEY : !strcmp(name, "bob-tv") ? TV_KEY : NULL;
}
static int entitled(const char *user, const char *key_id) { return !strcmp(user, "alice") && !strcmp(key_id, KEY_ID); }

// @step film
static void ctr(const unsigned char *key, const unsigned char *iv, const unsigned char *in, int n, unsigned char *out) {
    unsigned char counter[16] = {0};
    memcpy(counter, iv, 8); // @note The counter block is the 8-byte IV, then an 8-byte counter that starts at 0.
    EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
    int len;
    EVP_EncryptInit_ex(c, EVP_aes_128_ctr(), NULL, key, counter);
    EVP_EncryptUpdate(c, out, &len, in, n); // @note Counter mode makes a stream of bytes and XORs it with the data. Running it again with the same key and IV undoes it.
    EVP_CIPHER_CTX_free(c);
}
// @end

/* RFC 3394 through OpenSSL. Returns the output length, or -1 when the 8-byte check fails. */
static int wrap(int encrypt, const unsigned char *kek, const unsigned char *in, int n, unsigned char *out) {
    EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
    EVP_CIPHER_CTX_set_flags(c, EVP_CIPHER_CTX_FLAG_WRAP_ALLOW);
    int len, fin, ok = EVP_CipherInit_ex(c, EVP_aes_128_wrap(), NULL, kek, NULL, encrypt);
    ok = ok && EVP_CipherUpdate(c, out, &len, in, n) && EVP_CipherFinal_ex(c, out + len, &fin);
    EVP_CIPHER_CTX_free(c);
    return ok ? len + fin : -1;
}

// @step server
static int issue_license(const char *user, const char *device, const char *key_id, unsigned char *license, const char **why) {
    if (!entitled(user, key_id)) { *why = "not entitled"; return -1; } // @note Entitlement comes first: no payment, no license, whatever the device.
    const unsigned char *dk = device_key(device);
    if (!dk) { *why = "unknown device"; return -1; } // @note A key can only be wrapped for a device the server knows a secret for.
    unsigned char payload[24];
    memcpy(payload, CONTENT_KEY, 16);
    for (int i = 0; i < 8; i++) payload[16 + i] = (unsigned char)((uint64_t)RENTAL_ENDS >> (56 - 8 * i)); // @note The rule travels inside the wrapped data, so editing it breaks the check.
    return wrap(1, dk, payload, 24, license); // @note AES key wrap (RFC 3394): 24 bytes in, 32 bytes out. Only the device key opens it.
}
// @end

// @step cdm
static int cdm_open(const unsigned char *device_key, const unsigned char *license, int n, int today, unsigned char *key, const char **why) {
    unsigned char payload[40];
    if (wrap(0, device_key, license, n, payload) != 24) { *why = "unwrap check failed"; return -1; } // @note Unwrap checks an 8-byte value on the way out. A wrong key or an edited license fails here.
    if (today > payload[23]) { *why = "license expired"; return -1; } // @note The CDM, not the player, enforces the rule. (The end day is below 256, so one byte holds it.)
    memcpy(key, payload, 16); // @note The content key stays inside the CDM. In this toy that is only a promise; real CDMs get help from the system.
    return 0;
}
// @end

// @step play
static void play(const char *user, const char *device, int today, const unsigned char *film, int n, const char *cdm_device, char *out) {
    unsigned char license[40], key[16], clear[64];
    const char *why = "";
    int len = issue_license(user, device, KEY_ID, license, &why); // @note The player found the key ID in the file and asks the server for a license.
    if (len < 0 || cdm_open(device_key(cdm_device), license, len, today, key, &why) < 0) { sprintf(out, "refused, %s", why); return; }
    ctr(key, IV, film, n, clear);
    sprintf(out, "plays \"%.*s\"", n, clear); // @note The CDM decrypts and the screen shows the frames.
}
// @end

static void show(const char *label, const char *text) { printf("%-24s: %s\n", label, text); }

int main(void) {
    unhex("8a2f2a112c8b2bb32350df1dc6e93ae1", CONTENT_KEY);
    unhex("f0e1d2c3b4a59687", IV);
    unhex("0d1e2f3a4b5c6d7e8f90a1b2c3d4e5f6", PHONE_KEY);
    unhex("9f8e7d6c5b4a39281706f5e4d3c2b1a0", TV_KEY);
    char line[200];
    unsigned char kek[16], rfc[16], wrapped[24];
    for (int i = 0; i < 16; i++) kek[i] = (unsigned char)i;
    unhex("00112233445566778899aabbccddeeff", rfc);
    tohex(wrapped, wrap(1, kek, rfc, 16, wrapped), line);
    show("key wrap test", line); /* RFC 3394 section 4.1 */
    unsigned char film[19], license[40];
    const char *text = "Lighthouse, frame 1";
    int n = (int)strlen(text);
    ctr(CONTENT_KEY, IV, (const unsigned char *)text, n, film);
    show("key ID", KEY_ID);
    tohex(film, n, line);
    show("encrypted film", line);
    const char *why;
    int len = issue_license("alice", "alice-phone", KEY_ID, license, &why);
    char hex[100];
    tohex(license, len, hex);
    sprintf(line, "%d bytes %s", len, hex);
    show("alice, phone (license)", line);
    play("alice", "alice-phone", 3, film, n, "alice-phone", line); show("alice, phone", line);
    play("mallory", "alice-phone", 3, film, n, "alice-phone", line); show("mallory, phone", line);
    play("alice", "old-laptop", 3, film, n, "old-laptop", line); show("alice, old laptop", line);
    play("alice", "alice-phone", 3, film, n, "bob-tv", line); show("copy on bob's tv", line);
    play("alice", "alice-phone", 9, film, n, "alice-phone", line); show("alice, phone, day 9", line);

    // @step limit
    unsigned char holder[40], clear[32];
    wrap(0, PHONE_KEY, license, len, holder); // @note Anyone who holds the device key can do exactly what the CDM does.
    ctr(holder, IV, film, n, clear);
    tohex(holder, 16, hex);
    sprintf(line, "%s plays \"%.*s\"", hex, n, clear);
    show("device key holder", line);
    // @end
    return 0;
}
