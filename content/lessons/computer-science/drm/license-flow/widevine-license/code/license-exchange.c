// A toy license exchange: a device certificate chained to a vendor, a signed request with a nonce, a server that seals the key
// for one device, and a CDM that checks and opens it. This is a toy of our own, not the Widevine format (which is not public).
// The keys come from fixed seeds and the demo values are made up, so every run prints the same bytes. Real keys are random.
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <openssl/sha.h>

typedef uint8_t u8;
typedef struct { u8 id[8]; EVP_PKEY *sign, *enc; u8 cert[136]; u8 enc_pub[32]; } Device;
typedef struct { u8 n[8][16]; int count; } Seen;

static u8 KEY_ID[16], CONTENT_KEY[16], OTHER_KEY_ID[16], IV[16]; /* the IV is 8 bytes, then 8 bytes of counter */
static const char *FILM = "Lighthouse, frame 1";
static const unsigned LAST_DAY = 7; /* the policy in the license: play until day 7 */
static const char *TOKENS[] = {"alice-token", "bob-token"}; /* what the site's own backend accepts as signed in */
static const char *REVOKED[] = {"oldlap01"}; /* the server's revocation list */
static EVP_PKEY *VENDOR, *ROGUE, *SERVER;
static u8 VENDOR_PUB[32], SERVER_PUB[32];

static void unhex(const char *s, u8 *out) { for (size_t i = 0; s[2 * i]; i++) sscanf(s + 2 * i, "%2hhx", &out[i]); }
static void sha(const u8 *a, size_t la, const u8 *b, size_t lb, u8 *out) {
    u8 buf[256]; memcpy(buf, a, la); memcpy(buf + la, b, lb); SHA256(buf, la + lb, out);
}
static void sha1(const char *s, u8 *out) { SHA256((const u8 *)s, strlen(s), out); }
static void nonce(int n, u8 *out) { char s[32]; u8 h[32]; snprintf(s, sizeof s, "nonce %d", n); sha1(s, h); memcpy(out, h, 16); } /* a real device uses 16 random bytes; fixed here so the output repeats */

/* Ed25519 signs and X25519 agrees on a shared secret; the same 32-byte seed always gives the same key pair. */
// @step keys
static EVP_PKEY *pair(int type, const u8 *seed, u8 *pub) {
    EVP_PKEY *k = EVP_PKEY_new_raw_private_key(type, NULL, seed, 32); /* @note A 32-byte seed is the whole private key for both curves. */
    size_t n = 32;
    EVP_PKEY_get_raw_public_key(k, pub, &n);
    return k;
}
static void sign_msg(EVP_PKEY *k, const char *tag, const u8 *body, size_t len, u8 *sig) {
    u8 msg[256]; size_t n = 64;
    memcpy(msg, tag, 5); memcpy(msg + 5, body, len);
    EVP_MD_CTX *c = EVP_MD_CTX_new();
    EVP_DigestSignInit(c, NULL, NULL, NULL, k);
    EVP_DigestSign(c, sig, &n, msg, 5 + len);
    EVP_MD_CTX_free(c);
}
static void make_device(Device *d, const char *name, EVP_PKEY *issuer) {
    char s[32]; u8 seed[32], sign_pub[32];
    memcpy(d->id, name, 8);
    snprintf(s, sizeof s, "%s sign", name); sha1(s, seed); d->sign = pair(EVP_PKEY_ED25519, seed, sign_pub);
    snprintf(s, sizeof s, "%s enc", name); sha1(s, seed); d->enc = pair(EVP_PKEY_X25519, seed, d->enc_pub);
    memcpy(d->cert, name, 8); memcpy(d->cert + 8, sign_pub, 32); memcpy(d->cert + 40, d->enc_pub, 32); /* @note The certificate body: an 8-byte device ID and the two public keys. 72 bytes. */
    sign_msg(issuer, "cert:", d->cert, 72, d->cert + 72); /* @note The vendor signs the body. That signature is the link of the chain. */
}
// @end

// @step request
static void make_request(const Device *d, const u8 *key_id, const u8 *n, EVP_PKEY *signer, u8 *req) {
    memcpy(req, key_id, 16); memcpy(req + 16, n, 16); memcpy(req + 32, d->cert, 136); /* @note The key ID from the pssh, a fresh nonce and the device certificate: 16 + 16 + 136 bytes. */
    sign_msg(signer, "requ:", req, 168, req + 168); /* @note The device signs all of it, so nothing can be changed on the way. */
}
// @end

static int verify(const u8 *pub, const char *tag, const u8 *body, size_t len, const u8 *sig) {
    u8 msg[256];
    memcpy(msg, tag, 5); memcpy(msg + 5, body, len);
    EVP_PKEY *k = EVP_PKEY_new_raw_public_key(EVP_PKEY_ED25519, NULL, pub, 32);
    EVP_MD_CTX *c = EVP_MD_CTX_new();
    EVP_DigestVerifyInit(c, NULL, NULL, NULL, k);
    int ok = EVP_DigestVerify(c, sig, 64, msg, 5 + len) == 1;
    EVP_MD_CTX_free(c); EVP_PKEY_free(k);
    return ok;
}

static void shared(EVP_PKEY *priv, const u8 *peer_pub, u8 *out) {
    size_t n = 32;
    EVP_PKEY *peer = EVP_PKEY_new_raw_public_key(EVP_PKEY_X25519, NULL, peer_pub, 32);
    EVP_PKEY_CTX *c = EVP_PKEY_CTX_new(priv, NULL);
    EVP_PKEY_derive_init(c); EVP_PKEY_derive_set_peer(c, peer); EVP_PKEY_derive(c, out, &n);
    EVP_PKEY_CTX_free(c); EVP_PKEY_free(peer);
}

static void derive(const u8 *secret, const u8 *n, const u8 *eph, const u8 *enc_pub, u8 *okm) {
    /* HKDF (RFC 5869) with one output block: 28 bytes are 16 bytes of AES key, then a 12-byte GCM nonce. */
    u8 prk[32], t[32], info[72]; unsigned l;
    HMAC(EVP_sha256(), n, 16, secret, 32, prk, &l);
    memcpy(info, "toy-lic", 7); memcpy(info + 7, eph, 32); memcpy(info + 39, enc_pub, 32); info[71] = 1;
    HMAC(EVP_sha256(), prk, 32, info, 72, t, &l);
    memcpy(okm, t, 28);
}

static void eph_pair(const u8 *n, EVP_PKEY **k, u8 *pub) {
    u8 seed[32]; sha((const u8 *)"ephemeral", 9, n, 16, seed);
    *k = pair(EVP_PKEY_X25519, seed, pub);
}

static int seal(const u8 *okm, const u8 *aad, const u8 *plain, u8 *out) { /* 36 bytes in, 52 out */
    int l; EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
    EVP_EncryptInit_ex(c, EVP_aes_128_gcm(), NULL, okm, okm + 16);
    EVP_EncryptUpdate(c, NULL, &l, aad, 24); EVP_EncryptUpdate(c, out, &l, plain, 36);
    EVP_EncryptFinal_ex(c, out + 36, &l); EVP_CIPHER_CTX_ctrl(c, EVP_CTRL_GCM_GET_TAG, 16, out + 36);
    EVP_CIPHER_CTX_free(c);
    return 52;
}

// @step server
static const char *issue(Seen *seen, const u8 *req, size_t len, u8 *resp) {
    if (len != 232) return "malformed request";
    const u8 *cert = req + 32, *body = cert;
    if (!verify(VENDOR_PUB, "cert:", body, 72, cert + 72)) return "certificate not signed by the vendor"; /* @note The chain check: does the vendor's signature on the certificate hold? */
    for (size_t i = 0; i < sizeof REVOKED / sizeof *REVOKED; i++)
        if (!memcmp(body, REVOKED[i], 8)) return "device revoked"; /* @note A device known to be broken is refused even though its certificate is genuine. */
    if (!verify(body + 8, "requ:", req, 168, req + 168)) return "bad request signature"; /* @note The request was signed with the key in the certificate: whoever sent it holds that key. */
    if (memcmp(req, KEY_ID, 16)) return "unknown key ID";
    const u8 *n = req + 16;
    for (int i = 0; i < seen->count; i++)
        if (!memcmp(seen->n[i], n, 16)) return "nonce already used"; /* @note A request seen before is a copy. Remember a nonce only after every check above has passed. */
    memcpy(seen->n[seen->count++], n, 16);
    EVP_PKEY *eph; u8 eph_pub[32], secret[32], okm[28], plain[36], aad[24], sealed[52], head[100];
    eph_pair(n, &eph, eph_pub); /* @note A one-time key pair for this response. Fixed here for repeatable output; real servers use a random one. */
    shared(eph, body + 40, secret); /* @note The shared secret only this device can also work out. */
    derive(secret, n, eph_pub, body + 40, okm);
    memcpy(plain, KEY_ID, 16); memcpy(plain + 16, CONTENT_KEY, 16);
    plain[32] = LAST_DAY >> 24; plain[33] = LAST_DAY >> 16; plain[34] = LAST_DAY >> 8; plain[35] = LAST_DAY; /* @note The license: key ID, content key and the policy (the last day). */
    memcpy(aad, n, 16); memcpy(aad + 16, body, 8); /* @note The nonce and device ID are authenticated but not hidden. */
    seal(okm, aad, plain, sealed); /* @note AES-GCM seals it. */
    memcpy(head, n, 16); memcpy(head + 16, eph_pub, 32); memcpy(head + 48, sealed, 52);
    memcpy(resp, head, 100);
    sign_msg(SERVER, "resp:", head, 100, resp + 100); /* @note The server signs the whole response, so the CDM can tell it is genuine. */
    EVP_PKEY_free(eph);
    return NULL;
}

static const char *handle(Seen *seen, const char *token, const u8 *req, size_t len, u8 *resp) {
    int ok = 0;
    for (size_t i = 0; i < sizeof TOKENS / sizeof *TOKENS; i++) ok |= !strcmp(token, TOKENS[i]);
    if (!ok) return "not signed in"; /* @note The site's own backend checks the viewer, then forwards the request bytes unread. */
    return issue(seen, req, len, resp);
}
// @end

// @step cdm
static const char *open_license(const Device *dev, const u8 *outstanding, const u8 *resp, size_t len, unsigned today, int check_nonce, u8 *key) {
    if (len != 164) return "malformed response";
    const u8 *n = resp, *eph = resp + 16, *sealed = resp + 48;
    if (check_nonce && memcmp(n, outstanding, 16)) return "response is for a different request"; /* @note The CDM only accepts an answer to the request it made itself. */
    if (!verify(SERVER_PUB, "resp:", resp, 100, resp + 100)) return "bad server signature"; /* @note The server's public key is built into the CDM. */
    u8 secret[32], okm[28], aad[24], plain[36]; int l, ok;
    shared(dev->enc, eph, secret); /* @note Only this device's private key gives the same secret. */
    derive(secret, n, eph, dev->enc_pub, okm);
    memcpy(aad, n, 16); memcpy(aad + 16, dev->id, 8);
    EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
    EVP_DecryptInit_ex(c, EVP_aes_128_gcm(), NULL, okm, okm + 16);
    EVP_DecryptUpdate(c, NULL, &l, aad, 24); EVP_DecryptUpdate(c, plain, &l, sealed, 36);
    EVP_CIPHER_CTX_ctrl(c, EVP_CTRL_GCM_SET_TAG, 16, (void *)(sealed + 36));
    ok = EVP_DecryptFinal_ex(c, plain + 36, &l) > 0; /* @note A wrong device, or any changed byte, fails the GCM tag. */
    EVP_CIPHER_CTX_free(c);
    if (!ok) return "license cannot be opened";
    unsigned last = (unsigned)plain[32] << 24 | plain[33] << 16 | plain[34] << 8 | plain[35];
    if (today > last) return "license expired"; /* @note The CDM enforces the policy, not the page. */
    memcpy(key, plain + 16, 16); /* @note The key stays inside the CDM. In this toy that is only a promise. */
    return NULL;
}
// @end

static void ctr(const u8 *key, const u8 *in, size_t n, u8 *out) {
    int l; EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
    EVP_EncryptInit_ex(c, EVP_aes_128_ctr(), NULL, key, IV);
    EVP_EncryptUpdate(c, out, &l, in, (int)n); EVP_CIPHER_CTX_free(c);
}

static u8 FILM_CT[19];

static void show(const char *label, const char *err, const u8 *key) {
    char text[96];
    if (err) snprintf(text, sizeof text, "refused, %s", err);
    else { u8 clear[20] = {0}; ctr(key, FILM_CT, 19, clear); snprintf(text, sizeof text, "plays \"%s\"", clear); }
    printf("%-36s: %s\n", label, text);
}
static void hex8(const u8 *b, char *out) { for (int i = 0; i < 8; i++) sprintf(out + 2 * i, "%02x", b[i]); }

/* Send a request through the proxy and server, optionally change the response, hand it to a device's CDM. */
static void through(const char *label, Seen *seen, const Device *dev, const u8 *outstanding, const u8 *req, const char *token, int flip_at, const u8 *swap) {
    u8 resp[164], key[16];
    const char *err = handle(seen, token, req, 232, resp);
    if (!err) {
        if (flip_at >= 0) resp[flip_at] ^= 1;
        if (swap) memcpy(resp, swap, 164);
        err = open_license(dev, outstanding, resp, 164, 3, 1, key);
    }
    show(label, err, key);
}

int main(void) {
    u8 seed[32], tmp[32], n1[16], n2[16], n3[16], n4[16], n5[16], n60[16];
    unhex("7c745cac571cf7d74128e25c83c9a84e", KEY_ID); unhex("8a2f2a112c8b2bb32350df1dc6e93ae1", CONTENT_KEY);
    unhex("11112222333344445555666677778888", OTHER_KEY_ID); unhex("f0e1d2c3b4a59687", IV);
    sha1("toy vendor ca", seed); VENDOR = pair(EVP_PKEY_ED25519, seed, VENDOR_PUB);
    sha1("toy rogue ca", seed); ROGUE = pair(EVP_PKEY_ED25519, seed, tmp);
    sha1("toy license server", seed); SERVER = pair(EVP_PKEY_ED25519, seed, SERVER_PUB);
    Device alice, bob, old, mallory;
    make_device(&alice, "alice-01", VENDOR); make_device(&bob, "bobtv-01", VENDOR);
    make_device(&old, "oldlap01", VENDOR); make_device(&mallory, "mallory1", ROGUE);
    nonce(1, n1); nonce(2, n2); nonce(3, n3); nonce(4, n4); nonce(5, n5); nonce(60, n60);
    u8 ck[16]; memset(IV + 8, 0, 8); memcpy(ck, CONTENT_KEY, 16);
    ctr(ck, (const u8 *)FILM, 19, FILM_CT);

    u8 req[232], resp[164], other[232], key[16]; char label[40], h1[17], h2[17], digest[32];
    Seen none = {0}, fresh;
    make_request(&alice, KEY_ID, n1, alice.sign, req);
    handle(&none, "alice-token", req, 232, resp);
    SHA256(req, 232, (u8 *)digest); hex8((u8 *)digest, h1);
    SHA256(resp, 164, (u8 *)digest); hex8((u8 *)digest, h2);
    printf("%-36s: 232 bytes, sha-256 starts %s\n", "request from alice-01", h1);
    printf("%-36s: 164 bytes, sha-256 starts %s\n", "license response", h2);
    int visible = 0; /* the page sees both messages */
    for (int i = 0; i + 16 <= 232; i++) visible |= !memcmp(req + i, CONTENT_KEY, 16);
    for (int i = 0; i + 16 <= 164; i++) visible |= !memcmp(resp + i, CONTENT_KEY, 16);
    printf("%-36s: %s\n", "key bytes visible to the page", visible ? "yes" : "no");
    for (unsigned day = 3; day <= 9; day += 6) {
        snprintf(label, sizeof label, "alice-01, day %u", day);
        show(label, open_license(&alice, n1, resp, 164, day, 1, key), key);
    }
    fresh = (Seen){0}; through("no sign-in at the proxy", &fresh, &alice, n1, req, "", -1, NULL);
    fresh = (Seen){0}; memcpy(fresh.n[0], n1, 16); fresh.count = 1;
    through("replayed request", &fresh, &bob, n60, req, "bob-token", -1, NULL);
    fresh = (Seen){0}; make_request(&mallory, KEY_ID, n2, mallory.sign, other);
    through("unknown device, rogue vendor", &fresh, &mallory, n2, other, "bob-token", -1, NULL);
    fresh = (Seen){0}; make_request(&alice, KEY_ID, n3, bob.sign, other);
    through("alice-01 certificate, bobtv-01 key", &fresh, &bob, n3, other, "bob-token", -1, NULL);
    fresh = (Seen){0}; make_request(&old, KEY_ID, n4, old.sign, other);
    through("revoked device oldlap01", &fresh, &old, n4, other, "alice-token", -1, NULL);
    fresh = (Seen){0}; memcpy(other, req, 232); other[3] ^= 1;
    show("request edited in transit", handle(&fresh, "alice-token", other, 232, key), key);
    fresh = (Seen){0}; make_request(&bob, OTHER_KEY_ID, n5, bob.sign, other);
    show("unknown key ID", handle(&fresh, "bob-token", other, 232, key), key);
    fresh = (Seen){0}; through("response edited in transit", &fresh, &alice, n1, req, "alice-token", 60, NULL);
    fresh = (Seen){0}; memcpy(fresh.n[0], n1, 16); fresh.count = 1; make_request(&alice, KEY_ID, n2, alice.sign, other);
    through("old response replayed", &fresh, &alice, n2, other, "alice-token", -1, resp);
    fresh = (Seen){0}; through("alice-01 response on bobtv-01", &fresh, &bob, n60, req, "alice-token", -1, NULL);
    show("same, nonce check skipped", open_license(&bob, n1, resp, 164, 3, 0, key), key);
    return 0;
}
