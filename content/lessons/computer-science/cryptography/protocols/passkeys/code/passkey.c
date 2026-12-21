// A small passkey-style login with Ed25519 and OpenSSL 3 (gcc passkey.c -lcrypto).
// The seeds are the private keys of RFC 8032 section 7.1, tests 1 and 2, so the public keys can be checked against the RFC. Real keys are made inside the device from a random generator.
// This is the idea in about eighty lines, not the WebAuthn byte format. The webauthn listing does the real format.
#include <stdio.h>
#include <string.h>
#include <openssl/evp.h>

static const char *ORIGINS[] = {"https://shop.example"}; /* the origins the server accepts: scheme, host and port, exact */
#define N_ORIGINS 1

static size_t unhex(const char *s, unsigned char *out) {
    size_t n = strlen(s) / 2;
    for (size_t i = 0; i < n; i++) { unsigned v; sscanf(s + 2 * i, "%2x", &v); out[i] = (unsigned char)v; }
    return n;
}
static void print_hex(const unsigned char *b, size_t n) { for (size_t i = 0; i < n; i++) printf("%02x", b[i]); }
static EVP_PKEY *from_seed(const char *hex) { unsigned char s[32]; unhex(hex, s); return EVP_PKEY_new_raw_private_key(EVP_PKEY_ED25519, NULL, s, 32); }
static void public_of(EVP_PKEY *k, unsigned char out[32]) { size_t n = 32; EVP_PKEY_get_raw_public_key(k, out, &n); }

// @step key
static EVP_PKEY *alice, *mallory;
static EVP_PKEY *device_keys[1]; /* @note The device keeps one key per site ID, and finds it by that ID alone. It has no key for sh0p.example, so it cannot sign for it. */
static const char *device_ids[1] = {"shop.example"};
static unsigned char account_alice[32]; /* @note The server stores only the public key. Nothing in this table can sign. */
// @end

// @step challenge
typedef struct { unsigned char c[32]; int expires, live; } Issued;
static Issued issued[16];
static int count = 0;

static unsigned char *issue(int now) {
    char label[32];
    snprintf(label, sizeof label, "challenge %d", ++count);
    Issued *r = &issued[count];
    unsigned len = 32;
    EVP_Digest(label, strlen(label), r->c, &len, EVP_sha256(), NULL); /* @note Fixed so every language prints the same. A real server uses 32 bytes from a secure random generator. */
    r->expires = now + 120; r->live = 1; /* @note Each challenge is stored with an expiry time. Clearing the live flag when it is used makes it single use. */
    return r->c;
}
// @end

// @step browser
static int browser_allows(const char *origin, const char *rp_id) { /* @note The browser, not the website, decides this. A page may only ask for its own domain, or a parent of it. */
    const char *host = strncmp(origin, "https://", 8) == 0 ? origin + 8 : origin;
    size_t h = strlen(host), r = strlen(rp_id);
    return strcmp(host, rp_id) == 0 || (h > r && host[h - r - 1] == '.' && strcmp(host + h - r, rp_id) == 0);
}

static size_t signed_message(const char *rp_id, const char *origin, const unsigned char *challenge, unsigned char *out) {
    int n = snprintf((char *)out, 200, "%s|%s|", rp_id, origin); /* @note The origin is part of what is signed. The browser writes it, so the website cannot choose it. */
    memcpy(out + n, challenge, 32);
    return (size_t)n + 32;
}
// @end

static int ed_sign(EVP_PKEY *k, const unsigned char *m, size_t n, unsigned char sig[64]) {
    EVP_MD_CTX *ctx = EVP_MD_CTX_new();
    size_t len = 64;
    int ok = EVP_DigestSignInit(ctx, NULL, NULL, NULL, k) == 1 && EVP_DigestSign(ctx, sig, &len, m, n) == 1;
    EVP_MD_CTX_free(ctx);
    return ok;
}

// @step device
/* Returns 0 and fills problem when the browser or device will not sign. */
static int device_sign(const char *origin, const char *rp_id, const unsigned char *challenge, unsigned char sig[64], char *problem) {
    if (!browser_allows(origin, rp_id)) { sprintf(problem, "browser refuses: %s does not fit %s", rp_id, origin); return 0; }
    for (int i = 0; i < 1; i++) {
        if (strcmp(device_ids[i], rp_id)) continue;
        unsigned char m[200];
        return ed_sign(device_keys[i], m, signed_message(rp_id, origin, challenge, m), sig);
    }
    sprintf(problem, "device: no passkey for %s", rp_id);
    return 0;
}
// @end

// @step server
static const char *server_check(const unsigned char *account, const char *origin, const unsigned char *challenge, const unsigned char sig[64], int now) {
    Issued *rec = NULL;
    for (int i = 1; i <= count; i++) if (issued[i].live && memcmp(issued[i].c, challenge, 32) == 0) rec = &issued[i];
    if (!rec) return "rejected: unknown or used challenge";
    rec->live = 0; /* @note Clear the challenge whatever happens next, so a failed try cannot be repeated with the same one. */
    if (now >= rec->expires) return "rejected: challenge expired";
    int allowed = 0;
    for (int i = 0; i < N_ORIGINS; i++) allowed |= strcmp(origin, ORIGINS[i]) == 0; /* @note An exact match against a list, never strncmp or strstr. */
    if (!allowed) return "rejected: origin not allowed";
    unsigned char m[200];
    size_t n = signed_message("shop.example", origin, challenge, m); /* @note The server rebuilds the message from its own site ID, the origin it received and the challenge it issued. */
    EVP_PKEY *key = EVP_PKEY_new_raw_public_key(EVP_PKEY_ED25519, NULL, account, 32);
    EVP_MD_CTX *ctx = EVP_MD_CTX_new();
    int good = key && ctx && EVP_DigestVerifyInit(ctx, NULL, NULL, NULL, key) == 1 && EVP_DigestVerify(ctx, sig, 64, m, n) == 1; /* @note Exactly 1 means a good signature. Anything else is a refusal. */
    EVP_MD_CTX_free(ctx);
    EVP_PKEY_free(key);
    return good ? "accepted" : "rejected: bad signature";
}
// @end

static void show(const char *name, const char *text) { printf("%-17s: %s\n", name, text); }

int main(void) {
    alice = from_seed("9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60");
    mallory = from_seed("4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb");
    device_keys[0] = alice;
    public_of(alice, account_alice);
    printf("alice public     : "); print_hex(account_alice, 32); printf("\n");
    // @step cases
    unsigned char sig[64], m[200], *c;
    char problem[128], hex[129];
    c = issue(0);
    device_sign("https://shop.example", "shop.example", c, sig, problem);
    show("genuine login", server_check(account_alice, "https://shop.example", c, sig, 1));
    for (int i = 0; i < 64; i++) sprintf(hex + 2 * i, "%02x", sig[i]);
    show("signature", hex);
    show("replayed login", server_check(account_alice, "https://shop.example", c, sig, 2));
    device_sign("https://sh0p.example", "sh0p.example", issue(0), sig, problem);
    show("lookalike page", problem);
    device_sign("https://sh0p.example", "shop.example", issue(0), sig, problem);
    show("lookalike as shop", problem);
    c = issue(0);
    ed_sign(alice, m, signed_message("shop.example", "https://sh0p.example", c, m), sig);
    show("origin rewritten", server_check(account_alice, "https://shop.example", c, sig, 1));
    c = issue(0);
    ed_sign(mallory, m, signed_message("shop.example", "https://shop.example", c, m), sig);
    show("other user's key", server_check(account_alice, "https://shop.example", c, sig, 1));
    c = issue(0);
    device_sign("https://shop.example", "shop.example", c, sig, problem);
    show("answered late", server_check(account_alice, "https://shop.example", c, sig, 121));
    // @end
    EVP_PKEY_free(alice);
    EVP_PKEY_free(mallory);
    return 0;
}
