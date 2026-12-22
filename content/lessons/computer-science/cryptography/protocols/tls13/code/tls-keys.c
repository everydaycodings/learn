// TLS 1.3 key schedule, recomputed from the published trace in RFC 8448 section 3 ("Simple 1-RTT Handshake").
// Build: gcc tls-keys.c -lcrypto   (OpenSSL 3.0 or newer)
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <openssl/sha.h>
#include <stdio.h>
#include <string.h>

static int nib(char c) { return c <= '9' ? c - '0' : c - 'a' + 10; }
static size_t unhex(const char *s, unsigned char *out) {
    size_t n = strlen(s) / 2;
    for (size_t i = 0; i < n; i++) out[i] = (unsigned char)(nib(s[2 * i]) * 16 + nib(s[2 * i + 1]));
    return n;
}
static void show(const char *name, const unsigned char *b, size_t n) {
    printf("%s: ", name);
    for (size_t i = 0; i < n; i++) printf("%02x", b[i]);
    printf("\n");
}

// @step inputs
static const char *CLIENT_PRIVATE = "49af42ba7f7994852d713ef2784bcbcaa7911de26adc5642cb634540e7ea5005"; // @note The client's X25519 private key from the RFC. A test value: never use it for anything real.
static const char *SERVER_PUBLIC = "c9828876112095fe66762bdbf7c672e156d6cc253b833df1dd69b1b04e751f0f"; // @note The server's key share, read from its ServerHello.
static const char *CLIENT_HELLO = "010000c00303cb34ecb1e78163ba1c38c6dacb196a6dffa21a8d9912ec18a2ef6283024dece7000006130113031302010000910000000b0009000006736572766572ff01000100000a00140012001d0017001800190100010101020103010400230000003300260024001d002099381de560e4bd43d23d8e435a7dbafeb3c06e51c13cae4d5413691e529aaf2c002b0003020304000d0020001e040305030603020308040805080604010501060102010402050206020202002d00020101001c00024001"; // @note The whole ClientHello message, 196 bytes, with its type and length at the front.
static const char *SERVER_HELLO = "020000560303a6af06a4121860dc5e6e60249cd34c95930c8ac5cb1434dac155772ed3e2692800130100002e00330024001d0020c9828876112095fe66762bdbf7c672e156d6cc253b833df1dd69b1b04e751f0f002b00020304"; // @note The whole ServerHello, 90 bytes.
static const char *HASH_TO_CERT_VERIFY = "edb7725fa7a3473b031ec8ef65a2485493900138a2b91291407d7951a06110ed"; // @note SHA-256 of ClientHello through CertificateVerify. The server's Finished is a MAC over it.
static const char *HASH_TO_SERVER_FINISHED = "9608102a0f1ccc6db6250b7b7e417b1a000eaada3daae4777a7686c9ff83df13"; // @note SHA-256 of ClientHello through the server's Finished, as printed in the RFC. The application keys come from it.
static const char *RECORD = "1703030043a23f7054b62c94d0affafe8228ba55cbefacea42f914aa66bcab3f2b9819a8a5b46b395bd54a9a20441e2b62974e1f5a6292a2977014bd1e3deae63aeebb21694915e4"; // @note The first locked record the client sends after the handshake: 72 bytes.
// @end

// @step helpers
static void hmac256(const unsigned char *key, const unsigned char *msg, size_t n, unsigned char out[32]) {
    unsigned int len = 32;
    HMAC(EVP_sha256(), key, 32, msg, n, out, &len);
}

static void expand_label(const unsigned char *secret, const char *label, const unsigned char *context, size_t clen, size_t length, unsigned char *out) {
    unsigned char info[128], t[32];
    size_t n = 0, ll = strlen(label);
    info[n++] = (unsigned char)(length >> 8); // @note The HkdfLabel: the wanted length in two bytes, the label with "tls13 " in front, then the context, each with its own length byte.
    info[n++] = (unsigned char)length;
    info[n++] = (unsigned char)(6 + ll);
    memcpy(info + n, "tls13 ", 6); n += 6;
    memcpy(info + n, label, ll); n += ll;
    info[n++] = (unsigned char)clen;
    memcpy(info + n, context, clen); n += clen;
    info[n++] = 1; // @note HKDF-Expand for 32 bytes or fewer is a single HMAC over info plus the counter byte 1. Enough for everything here.
    hmac256(secret, info, n, t);
    memcpy(out, t, length);
}

static void derive_secret(const unsigned char *secret, const char *label, const unsigned char hash[32], unsigned char out[32]) {
    expand_label(secret, label, hash, 32, 32, out); // @note Derive-Secret is Expand-Label with the transcript hash as the context.
}

static int open_record(const unsigned char *key, const unsigned char *iv, unsigned long long seq, const unsigned char *rec, size_t n, unsigned char *inner, size_t *inner_len) {
    unsigned char nonce[12];
    memcpy(nonce, iv, 12);
    for (int i = 0; i < 8; i++) nonce[4 + i] ^= (unsigned char)(seq >> (56 - 8 * i)); // @note The record number, as 8 bytes padded on the left to 12, XORed into the IV.
    EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
    int len = 0, len2 = 0;
    EVP_DecryptInit_ex(c, EVP_aes_128_gcm(), NULL, key, nonce);
    EVP_DecryptUpdate(c, NULL, &len, rec, 5); // @note The 5-byte header is authenticated but not encrypted. One flipped bit anywhere fails the tag.
    EVP_DecryptUpdate(c, inner, &len, rec + 5, (int)(n - 5 - 16));
    EVP_CIPHER_CTX_ctrl(c, EVP_CTRL_GCM_SET_TAG, 16, (void *)(rec + n - 16));
    int ok = EVP_DecryptFinal_ex(c, inner + len, &len2) > 0;
    EVP_CIPHER_CTX_free(c);
    size_t m = (size_t)(len + len2);
    while (m > 0 && inner[m - 1] == 0) m--; // @note Padding is zeros, and the content type is the last byte that is not zero.
    *inner_len = m;
    return ok;
}
// @end


int main(void) {
    unsigned char cpriv[32], spub[32], ch[256], sh[128], h_cv[32], h_sf[32], rec[128];
    unhex(CLIENT_PRIVATE, cpriv); unhex(SERVER_PUBLIC, spub); unhex(HASH_TO_CERT_VERIFY, h_cv); unhex(HASH_TO_SERVER_FINISHED, h_sf);
    size_t chn = unhex(CLIENT_HELLO, ch), shn = unhex(SERVER_HELLO, sh), recn = unhex(RECORD, rec);

    // @step shared
    unsigned char shared[32];
    size_t shared_len = 32;
    EVP_PKEY *priv = EVP_PKEY_new_raw_private_key(EVP_PKEY_X25519, NULL, cpriv, 32);
    EVP_PKEY *peer = EVP_PKEY_new_raw_public_key(EVP_PKEY_X25519, NULL, spub, 32);
    EVP_PKEY_CTX *dctx = EVP_PKEY_CTX_new(priv, NULL);
    EVP_PKEY_derive_init(dctx);
    EVP_PKEY_derive_set_peer(dctx, peer);
    EVP_PKEY_derive(dctx, shared, &shared_len);
    show("shared", shared, 32); // @note The same 32 bytes the server gets from its private key and the client's key share.
    // @end

    // @step handshake
    unsigned char empty[32], zero[32] = {0}, early[32], d1[32], handshake[32], hellos[32], s_hs[32], both[400];
    SHA256((const unsigned char *)"", 0, empty);
    hmac256(zero, zero, 32, early); // @note Extract with no pre-shared key: HMAC(salt = 32 zero bytes, input = 32 zero bytes).
    derive_secret(early, "derived", empty, d1);
    hmac256(d1, shared, 32, handshake); // @note The shared secret enters here, as the Extract input. The salt is the previous secret, passed through "derived".
    show("handshake secret", handshake, 32);
    memcpy(both, ch, chn); memcpy(both + chn, sh, shn);
    SHA256(both, chn + shn, hellos);
    derive_secret(handshake, "s hs traffic", hellos, s_hs); // @note The label says which secret, and the hash of both hellos ties it to this conversation.
    show("s hs traffic", s_hs, 32);
    // @end

    // @step traffic
    unsigned char s_key[16], s_iv[12];
    expand_label(s_hs, "key", NULL, 0, 16, s_key); // @note An AES-128 key: 16 bytes.
    expand_label(s_hs, "iv", NULL, 0, 12, s_iv); // @note The static part of the nonce: 12 bytes.
    show("s hs key", s_key, 16);
    show("s hs iv", s_iv, 12);
    // @end

    // @step finished
    unsigned char finished_key[32], verify_data[32];
    expand_label(s_hs, "finished", NULL, 0, 32, finished_key); // @note A separate key, so the Finished MAC never uses the traffic key itself.
    hmac256(finished_key, h_cv, 32, verify_data); // @note The server proves it knows the handshake secret and saw the same conversation.
    show("server finished", verify_data, 32);
    // @end

    // @step application
    unsigned char d2[32], main_secret[32], c_ap[32], c_key[16], c_iv[12];
    derive_secret(handshake, "derived", empty, d2);
    hmac256(d2, zero, 32, main_secret); // @note The second Extract has nothing new to add, so its input is 32 zero bytes.
    show("main secret", main_secret, 32);
    derive_secret(main_secret, "c ap traffic", h_sf, c_ap);
    expand_label(c_ap, "key", NULL, 0, 16, c_key);
    expand_label(c_ap, "iv", NULL, 0, 12, c_iv);
    show("c ap traffic", c_ap, 32);
    show("c ap key", c_key, 16);
    show("c ap iv", c_iv, 12);
    // @end

    // @step record
    unsigned char inner[128];
    size_t inner_len;
    open_record(c_key, c_iv, 0, rec, recn, inner, &inner_len);
    printf("record 0: type %d, content ", inner[inner_len - 1]);
    for (size_t i = 0; i + 1 < inner_len; i++) printf("%02x", inner[i]);
    printf("\n");
    rec[20] ^= 1;
    printf("one bit flipped: %s\n", open_record(c_key, c_iv, 0, rec, recn, inner, &inner_len) ? "accepted" : "rejected");
    rec[20] ^= 1;
    printf("sequence 1: %s\n", open_record(c_key, c_iv, 1, rec, recn, inner, &inner_len) ? "accepted" : "rejected");
    // @end
    EVP_PKEY_CTX_free(dctx); EVP_PKEY_free(priv); EVP_PKEY_free(peer);
    return 0;
}
