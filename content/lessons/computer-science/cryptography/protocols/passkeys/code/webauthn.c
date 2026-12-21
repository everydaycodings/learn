// A server-side WebAuthn assertion check with OpenSSL 3 (gcc webauthn.c -lcrypto).
// The data is one real assertion: P-256 key from RFC 6979 A.2.5 (a test key, never use it). A real server gets these fields from the browser.
// C has no JSON parser in the standard library, so field() below reads this one fixed shape. A real server uses a JSON library.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <openssl/evp.h>
#include <openssl/x509.h>

static const char CLIENT_DATA[] = "{\"type\":\"webauthn.get\",\"challenge\":\"pqjedRPH69FRuIhfJcJFmAoEiSpwg_YaKAoUZUsbCDs\",\"origin\":\"https://shop.example\",\"crossOrigin\":false}";
static const char AUTH_HEX[] = "0f59463c606c5b0e5d3da81f36e3f7c175ac230c60e75c2144ce3b752247607c1d00000008";
static const char SIG_HEX[] = "3045022100cd39dd1703f3f1dbabe1b0d52396504090f13b723b39623421bfb1985398b4e00220563eec9eb28f51d4fbe4495250b1fe4678d1dabd6f38d3ef313c12a05517b040";
static const char PUB_HEX[] = "0460fed4ba255a9d31c961eb74c6356d68c049b8923b61fa6ce669622e60f29fb67903fe1008b8bc99a41ae9e95628bc64f2f1b20c2d7e9f5177a3c294d4462299";
static const char CHAL_HEX[] = "a6a8de7513c7ebd151b8885f25c245980a04892a7083f61a280a14654b1b083b"; /* what the server issued for this login */
static const char RP_ID[] = "shop.example";
static const char *ORIGINS[] = {"https://shop.example"};
static const unsigned STORED_COUNTER = 7;
/* the wrapper that says "a P-256 public key follows" */
static const unsigned char SPKI_P256[] = {0x30, 0x59, 0x30, 0x13, 0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01, 0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07, 0x03, 0x42, 0x00};

static size_t unhex(const char *s, unsigned char *out) {
    size_t n = strlen(s) / 2;
    for (size_t i = 0; i < n; i++) { unsigned v; sscanf(s + 2 * i, "%2x", &v); out[i] = (unsigned char)v; }
    return n;
}
static void sha256(const unsigned char *d, size_t n, unsigned char out[32]) {
    unsigned len = 32;
    EVP_Digest(d, n, out, &len, EVP_sha256(), NULL);
}
/* base64url without padding: three bytes become four characters */
static void b64url(const unsigned char *d, size_t n, char *out) {
    static const char A[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    size_t o = 0;
    for (size_t i = 0; i < n; i += 3) {
        unsigned v = d[i] << 16 | (i + 1 < n ? d[i + 1] << 8 : 0) | (i + 2 < n ? d[i + 2] : 0);
        out[o++] = A[v >> 18 & 63]; out[o++] = A[v >> 12 & 63];
        if (i + 1 < n) out[o++] = A[v >> 6 & 63];
        if (i + 2 < n) out[o++] = A[v & 63];
    }
    out[o] = 0;
}
/* Copy the value of "key" into out. Strings lose their quotes. Returns 0 when it is missing or has an escape. */
static int field(const char *json, const char *key, char *out, size_t cap) {
    char needle[32];
    snprintf(needle, sizeof needle, "\"%s\":", key);
    const char *p = strstr(json, needle);
    if (!p) return 0;
    p += strlen(needle);
    int quoted = *p == '"';
    if (quoted) p++;
    size_t n = 0;
    while (*p && *p != (quoted ? '"' : ',') && *p != (quoted ? '"' : '}')) {
        if (*p == '\\' || n + 1 >= cap) return 0;
        out[n++] = *p++;
    }
    out[n] = 0;
    return quoted ? *p == '"' : n > 0;
}

static const char *verify(const char *client, const unsigned char *auth, size_t auth_len, const unsigned char *sig, size_t sig_len, const unsigned char *chal, unsigned stored) {
    // @step parse
    size_t cl = strlen(client);
    if (cl < 2 || client[0] != '{' || client[cl - 1] != '}' || auth_len < 37) /* @note Look at lengths before indexing. Authenticator data is at least 37 bytes: 32 for the hash, 1 for flags, 4 for the counter. */
        return "rejected: authenticator data too short or client data not JSON";
    unsigned flags = auth[32];
    unsigned counter = (unsigned)auth[33] << 24 | auth[34] << 16 | auth[35] << 8 | auth[36]; /* @note The counter is four bytes, big-endian: the most significant byte first. */
    // @end

    // @step client
    char v[96], want[64];
    if (!field(client, "type", v, sizeof v) || strcmp(v, "webauthn.get")) return "rejected: wrong type";
    b64url(chal, 32, want);
    if (!field(client, "challenge", v, sizeof v) || strcmp(v, want)) return "rejected: wrong challenge"; /* @note The challenge must be the one this server issued for this login, and not used before. Here it is a plain comparison; the lesson's exercise adds the use and expiry rules. */
    int allowed = 0;
    if (field(client, "origin", v, sizeof v))
        for (size_t i = 0; i < sizeof ORIGINS / sizeof *ORIGINS; i++) allowed |= strcmp(v, ORIGINS[i]) == 0; /* @note An exact match against a list. Never strncmp, strstr or "contains": https://shop.example.evil.test starts with the right text. */
    if (!allowed) return "rejected: origin not allowed";
    if (field(client, "crossOrigin", v, sizeof v) && !strcmp(v, "true")) return "rejected: cross-origin use not expected";
    // @end

    // @step site
    unsigned char h[32];
    sha256((const unsigned char *)RP_ID, strlen(RP_ID), h);
    if (memcmp(auth, h, 32)) return "rejected: rpIdHash is for another site"; /* @note The first 32 bytes must be the SHA-256 of our own site ID. A passkey made for another site gives another hash. */
    // @end

    // @step flags
    if (!(flags & 0x01)) return "rejected: user not present"; /* @note Bit 0, UP: someone touched the device. */
    if (!(flags & 0x04)) return "rejected: user not verified"; /* @note Bit 2, UV: the device checked a fingerprint, face or PIN. We require it here. */
    if ((flags & 0x10) && !(flags & 0x08)) return "rejected: backup flags impossible"; /* @note Bit 4 (BS, backed up) can only be set when bit 3 (BE, may be backed up) is set. */
    // @end

    // @step signature
    unsigned char signed_bytes[37 + 32];
    memcpy(signed_bytes, auth, 37); /* @note The signed bytes are the authenticator data followed by the SHA-256 of the client data JSON, as exact bytes. Not the JSON itself, and not a re-encoded copy. */
    sha256((const unsigned char *)client, cl, signed_bytes + 37);
    unsigned char spki[sizeof SPKI_P256 + 65], pub[65];
    memcpy(spki, SPKI_P256, sizeof SPKI_P256);
    unhex(PUB_HEX, pub);
    memcpy(spki + sizeof SPKI_P256, pub, 65);
    const unsigned char *p = spki;
    EVP_PKEY *key = d2i_PUBKEY(NULL, &p, sizeof spki); /* @note d2i_PUBKEY reads the key and checks that the point is on the curve. NULL means refuse. */
    EVP_MD_CTX *ctx = EVP_MD_CTX_new();
    int ok = key && ctx && EVP_DigestVerifyInit(ctx, NULL, EVP_sha256(), NULL, key) == 1 &&
             EVP_DigestVerify(ctx, sig, sig_len, signed_bytes, sizeof signed_bytes) == 1; /* @note Exactly 1 means a good signature. 0 is a bad one and a negative number is an error: treat everything but 1 as a refusal. */
    EVP_MD_CTX_free(ctx);
    EVP_PKEY_free(key);
    if (!ok) return "rejected: bad signature";
    // @end

    // @step counter
    if ((counter != 0 || stored != 0) && counter <= stored) return "rejected: counter did not go up"; /* @note If either is nonzero, the new counter must be higher. Synced passkeys often send 0 every time, so 0 and 0 passes. */
    return "accepted";
    // @end
}

int main(void) {
    // @step cases
    unsigned char auth[37], sig[80], chal[32], other[37], no_uv[37], flipped[80], zero[32] = {0};
    size_t sig_len = unhex(SIG_HEX, sig);
    unhex(AUTH_HEX, auth); unhex(CHAL_HEX, chal);
    printf("signed bytes     : %d (37 authenticator data + 32 hash of client data)\n", 37 + 32);
    printf("flags            : 0x%02x UP=%d UV=%d BE=%d BS=%d\n", auth[32], auth[32] & 1, auth[32] >> 2 & 1, auth[32] >> 3 & 1, auth[32] >> 4 & 1);
    printf("counter          : %u (stored %u)\n", (unsigned)auth[33] << 24 | auth[34] << 16 | auth[35] << 8 | auth[36], STORED_COUNTER);
    memcpy(other, auth, 37); other[0] ^= 1;
    memcpy(no_uv, auth, 37); no_uv[32] &= (unsigned char)~0x04;
    memcpy(flipped, sig, sig_len); flipped[sig_len - 1] ^= 1;
    char lookalike[sizeof CLIENT_DATA];
    memcpy(lookalike, CLIENT_DATA, sizeof CLIENT_DATA);
    memcpy(strstr(lookalike, "shop"), "sh0p", 4);
    struct { const char *name; const char *client; const unsigned char *auth; size_t auth_len; const unsigned char *sig; size_t sig_len; const unsigned char *chal; unsigned stored; } cases[] = {
        {"genuine", CLIENT_DATA, auth, 37, sig, sig_len, chal, STORED_COUNTER},
        {"lookalike origin", lookalike, auth, 37, sig, sig_len, chal, STORED_COUNTER},
        {"wrong challenge", CLIENT_DATA, auth, 37, sig, sig_len, zero, STORED_COUNTER},
        {"other site's hash", CLIENT_DATA, other, 37, sig, sig_len, chal, STORED_COUNTER},
        {"user not verified", CLIENT_DATA, no_uv, 37, sig, sig_len, chal, STORED_COUNTER},
        {"flipped signature", CLIENT_DATA, auth, 37, flipped, sig_len, chal, STORED_COUNTER},
        {"empty signature", CLIENT_DATA, auth, 37, sig, 0, chal, STORED_COUNTER},
        {"replayed counter", CLIENT_DATA, auth, 37, sig, sig_len, chal, 8},
        {"36-byte auth data", CLIENT_DATA, auth, 36, sig, sig_len, chal, STORED_COUNTER},
        {"empty auth data", CLIENT_DATA, auth, 0, sig, sig_len, chal, STORED_COUNTER},
        {"empty client data", "", auth, 37, sig, sig_len, chal, STORED_COUNTER},
    };
    for (size_t i = 0; i < sizeof cases / sizeof *cases; i++)
        printf("%-17s: %s\n", cases[i].name, verify(cases[i].client, cases[i].auth, cases[i].auth_len, cases[i].sig, cases[i].sig_len, cases[i].chal, cases[i].stored));
    // @end
    return 0;
}
