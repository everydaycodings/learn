// A toy license server that reads a device's security level from a vendor-signed certificate and grants keys per level and per
// screen cable (HDCP). A toy of our own: real certificate formats and policies are not public. Keys come from fixed seeds, so every run prints the same text.
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <openssl/evp.h>
#include <openssl/sha.h>

typedef uint8_t u8;
typedef struct { EVP_PKEY *key; u8 cert[113]; } Device;

static const char *KEY_ID = "7c745cac571cf7d74128e25c83c9a84e";
static const char *OTHER_KEY_ID = "11112222333344445555666677778888";
static const char *HDCP_NAME[] = {"none", "1.4", "2.2", "2.3"};
static const char *REVOKED_MODELS[] = {"oldtv-x1"}; /* a whole model: every device built like it */
static const char *REVOKED_DEVICES[] = {"bobtv-02"}; /* one single device */
static EVP_PKEY *VENDOR, *ROGUE;
static u8 VENDOR_PUB[32];

static void unhex(const char *s, u8 *out) { for (size_t i = 0; s[2 * i]; i++) sscanf(s + 2 * i, "%2hhx", &out[i]); }
static EVP_PKEY *pair(const char *seed_text, u8 *pub) {
    u8 seed[32]; size_t n = 32;
    SHA256((const u8 *)seed_text, strlen(seed_text), seed);
    EVP_PKEY *k = EVP_PKEY_new_raw_private_key(EVP_PKEY_ED25519, NULL, seed, 32);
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

// @step certificate
static void make_device(Device *d, const char *model, const char *id, const char *level, EVP_PKEY *issuer) {
    char s[32]; u8 pub[32];
    snprintf(s, sizeof s, "%s sign", id); d->key = pair(s, pub);
    memcpy(d->cert, model, 8); memcpy(d->cert + 8, id, 8); d->cert[16] = level[0]; memcpy(d->cert + 17, pub, 32); /* @note The certificate body: 8-byte model, 8-byte device ID, one level character ("1" or "3") and the device's public key. 49 bytes. */
    sign_msg(issuer, "cert:", d->cert, 49, d->cert + 49); /* @note The vendor signs the body. The level is inside what is signed, so it cannot be changed afterwards. */
}
// @end

// @step request
static void make_request(const Device *d, const char *key_id, char hdcp, EVP_PKEY *signer, u8 *req) {
    unhex(key_id, req); req[16] = (u8)hdcp; memcpy(req + 17, d->cert, 113); /* @note The key ID, the HDCP version the CDM reports for the screen cable ("0" none, "1" 1.4, "2" 2.2, "3" 2.3) and the certificate. 130 bytes. */
    sign_msg(signer, "requ:", req, 130, req + 130); /* @note The device signs all of it. Only the holder of the device key can make this signature. */
}
// @end

// @step decide
/* claimed is whatever the page wrote beside the request, such as "level=L1". It is never read. */
static void decide(const u8 *req, size_t len, const char *claimed, char *out, size_t cap) {
    (void)claimed;
    if (len != 194) { snprintf(out, cap, "refused: bad request length"); return; }
    const u8 *cert = req + 17;
    if (!verify(VENDOR_PUB, "cert:", cert, 49, cert + 49)) { snprintf(out, cap, "refused: certificate not signed by the vendor"); return; } /* @note The chain check: did the vendor sign this certificate, level byte included? */
    if (!verify(cert + 17, "requ:", req, 130, req + 130)) { snprintf(out, cap, "refused: bad request signature"); return; } /* @note The request was signed with the key in the certificate. */
    char model[9] = {0}, id[9] = {0}, level = (char)cert[16], hex[33];
    memcpy(model, cert, 8); memcpy(id, cert + 8, 8);
    if (!strcmp(model, REVOKED_MODELS[0])) { snprintf(out, cap, "refused: model revoked"); return; } /* @note Revoke a model and every device of it is refused. */
    if (!strcmp(id, REVOKED_DEVICES[0])) { snprintf(out, cap, "refused: device revoked"); return; } /* @note Or revoke one device and its siblings still work. */
    if (level != '1' && level != '3') { snprintf(out, cap, "refused: unknown level"); return; } /* @note A level this server does not know is refused, even when the vendor signed it. */
    for (int i = 0; i < 16; i++) snprintf(hex + 2 * i, 3, "%02x", req[i]);
    if (strcmp(hex, KEY_ID)) { snprintf(out, cap, "refused: unknown key ID"); return; }
    int hdcp = (int)req[16] - 48;
    if (hdcp < 0 || hdcp > 3) { snprintf(out, cap, "refused: unknown HDCP value"); return; }
    char tracks[16] = "sd"; /* @note Every level gets standard definition. */
    if (level == '1' && hdcp >= 1) strcat(tracks, ",hd"); /* @note High definition: hardware-backed (L1) and at least HDCP 1.4 on the cable. */
    if (level == '1' && hdcp >= 2) strcat(tracks, ",uhd"); /* @note 4K: hardware-backed (L1) and at least HDCP 2.2. A software device could report any HDCP value, so its report is not trusted for this. */
    snprintf(out, cap, "ok: level=L%c hdcp=%s tracks=%s", level, HDCP_NAME[hdcp], tracks);
}
// @end

static void show(const char *label, const u8 *req, size_t len, const char *claimed) {
    char out[96];
    decide(req, len, claimed, out, sizeof out);
    printf("%-42s: %s\n", label, out);
}

int main(void) {
    VENDOR = pair("toy vendor ca", VENDOR_PUB);
    u8 unused[32];
    ROGUE = pair("toy rogue ca", unused);
    Device phone, tv, tv_revoked, old_tv, laptop, rogue_phone, odd_level;
    make_device(&phone, "phone-a1", "alice-01", "1", VENDOR);
    make_device(&tv, "tv4k-b02", "bobtv-01", "1", VENDOR);
    make_device(&tv_revoked, "tv4k-b02", "bobtv-02", "1", VENDOR);
    make_device(&old_tv, "oldtv-x1", "oldtv-01", "1", VENDOR);
    make_device(&laptop, "lapsoft1", "lap-0001", "3", VENDOR);
    make_device(&rogue_phone, "phone-a1", "rogue-01", "1", ROGUE);
    make_device(&odd_level, "phone-a1", "odd-0001", "9", VENDOR);
    u8 r[194];
    make_request(&phone, KEY_ID, '2', phone.key, r); show("alice phone, L1, HDCP 2.2", r, 194, "");
    make_request(&phone, KEY_ID, '1', phone.key, r); show("alice phone, L1, HDCP 1.4", r, 194, "");
    make_request(&phone, KEY_ID, '0', phone.key, r); show("alice phone, L1, no HDCP", r, 194, "");
    make_request(&tv, KEY_ID, '3', tv.key, r); show("bob tv, L1, HDCP 2.3", r, 194, "");
    make_request(&laptop, KEY_ID, '3', laptop.key, r); show("laptop, L3, HDCP 2.3", r, 194, "");
    show("laptop, page claims level=L1", r, 194, "level=L1");
    r[33] = '1'; show("laptop certificate, level edited 3 to 1", r, 194, "");
    make_request(&phone, KEY_ID, '1', phone.key, r); r[16] = '2'; show("phone request, HDCP edited 1.4 to 2.2", r, 194, "");
    make_request(&rogue_phone, KEY_ID, '2', rogue_phone.key, r); show("phone certificate from a rogue vendor", r, 194, "");
    make_request(&old_tv, KEY_ID, '2', old_tv.key, r); show("revoked model oldtv-x1", r, 194, "");
    make_request(&tv_revoked, KEY_ID, '2', tv_revoked.key, r); show("revoked device bobtv-02, same model as tv", r, 194, "");
    make_request(&odd_level, KEY_ID, '2', odd_level.key, r); show("vendor-signed certificate with level 9", r, 194, "");
    make_request(&phone, KEY_ID, '9', phone.key, r); show("signed request with HDCP value 9", r, 194, "");
    make_request(&phone, OTHER_KEY_ID, '2', phone.key, r); show("unknown key ID", r, 194, "");
    make_request(&phone, KEY_ID, '2', phone.key, r); show("request cut by one byte", r + 1, 193, "");
    show("empty request", r, 0, "");
    return 0;
}
