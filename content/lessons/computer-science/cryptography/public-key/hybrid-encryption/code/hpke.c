// HPKE base mode (RFC 9180) built by hand from X25519, HMAC-SHA-256 and AES-128-GCM: DHKEM(X25519, HKDF-SHA256), HKDF-SHA256, AES-128-GCM.
// First it reproduces the RFC's appendix A.1.1 test vector, then it locks a fresh file for a fresh recipient and tries seven attacks.
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <openssl/rand.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef unsigned char u8;
static const u8 KEM_SUITE[5] = {'K', 'E', 'M', 0x00, 0x20};                                   // DHKEM(X25519, HKDF-SHA256)
static const u8 SUITE[10] = {'H', 'P', 'K', 'E', 0x00, 0x20, 0x00, 0x01, 0x00, 0x01};         // KEM, KDF (HKDF-SHA256), AEAD (AES-128-GCM)
static const u8 HEADER[] = "keats.txt";

static void check(int ok) { if (!ok) { fprintf(stderr, "openssl failed\n"); exit(1); } }
static void mac(const u8 *key, int klen, const u8 *data, int dlen, u8 out[32]) { unsigned n = 32; check(HMAC(EVP_sha256(), key, klen, data, dlen, out, &n) != NULL); }

// @step kdf
static void extract(const u8 *salt, int slen, const u8 *ikm, int ilen, u8 out[32]) {
    static const u8 zeros[32] = {0};
    mac(slen ? salt : zeros, slen ? slen : 32, ikm, ilen, out); // @note HKDF-Extract. An empty salt means 32 zero bytes.
}

static void expand(const u8 prk[32], const u8 *info, int ilen, int n, u8 *out) {
    u8 buf[256], block[32];
    memcpy(buf, info, ilen);
    buf[ilen] = 1; // @note HKDF-Expand for one block. Every length used here is 32 bytes or less, so one block is enough.
    mac(prk, 32, buf, ilen + 1, block);
    memcpy(out, block, n);
}

// The labeled forms put the name, version and suite in front, so a key made for one purpose can never be mistaken for another.
static void labeled_extract(const u8 *suite, int sl, const u8 *salt, int salt_len, const char *label, const u8 *ikm, int ilen, u8 out[32]) {
    u8 buf[256];
    int n = 0, ll = (int)strlen(label);
    memcpy(buf, "HPKE-v1", 7); n += 7;
    memcpy(buf + n, suite, sl); n += sl;
    memcpy(buf + n, label, ll); n += ll;
    if (ilen) memcpy(buf + n, ikm, ilen);
    extract(salt, salt_len, buf, n + ilen, out);
}

static void labeled_expand(const u8 *suite, int sl, const u8 prk[32], const char *label, const u8 *info, int ilen, int len, u8 *out) {
    u8 buf[256];
    int n = 0, ll = (int)strlen(label);
    buf[n++] = len >> 8; buf[n++] = len;
    memcpy(buf + n, "HPKE-v1", 7); n += 7;
    memcpy(buf + n, suite, sl); n += sl;
    memcpy(buf + n, label, ll); n += ll;
    if (ilen) memcpy(buf + n, info, ilen);
    expand(prk, buf, n + ilen, len, out);
}
// @end

// @step kem
static void public_of(const u8 sk[32], u8 pk[32]) {
    EVP_PKEY *k = EVP_PKEY_new_raw_private_key(EVP_PKEY_X25519, NULL, sk, 32);
    size_t n = 32;
    check(k && EVP_PKEY_get_raw_public_key(k, pk, &n));
    EVP_PKEY_free(k);
}

static int dh(const u8 sk[32], const u8 pk[32], u8 out[32]) {
    EVP_PKEY *k = EVP_PKEY_new_raw_private_key(EVP_PKEY_X25519, NULL, sk, 32);
    EVP_PKEY *p = EVP_PKEY_new_raw_public_key(EVP_PKEY_X25519, NULL, pk, 32);
    EVP_PKEY_CTX *c = EVP_PKEY_CTX_new(k, NULL);
    size_t n = 32;
    int ok = EVP_PKEY_derive_init(c) == 1 && EVP_PKEY_derive_set_peer(c, p) == 1 && EVP_PKEY_derive(c, out, &n) == 1; // @note OpenSSL fails when the result is all zeros, as RFC 9180 section 7.1.4 demands.
    EVP_PKEY_CTX_free(c); EVP_PKEY_free(p); EVP_PKEY_free(k);
    return ok;
}

static void kem_secret(const u8 d[32], const u8 enc[32], const u8 pk_r[32], u8 shared[32]) {
    u8 eae[32], context[64];
    memcpy(context, enc, 32); memcpy(context + 32, pk_r, 32); // @note The context is enc followed by the recipient's public key: both public keys are in the key.
    labeled_extract(KEM_SUITE, 5, NULL, 0, "eae_prk", d, 32, eae);
    labeled_expand(KEM_SUITE, 5, eae, "shared_secret", context, 64, 32, shared);
}

static void encap(const u8 sk_e[32], const u8 pk_r[32], u8 enc[32], u8 shared[32]) {
    u8 d[32];
    public_of(sk_e, enc); // @note enc is the throwaway public key. It travels with the message.
    check(dh(sk_e, pk_r, d));
    kem_secret(d, enc, pk_r, shared);
}

static int decap(const u8 enc[32], const u8 sk_r[32], u8 shared[32]) {
    u8 d[32], pk_r[32];
    if (!dh(sk_r, enc, d)) return 0;
    public_of(sk_r, pk_r);
    kem_secret(d, enc, pk_r, shared);
    return 1;
}
// @end

// @step schedule
static void key_schedule(const u8 shared[32], const u8 *info, int ilen, u8 key[16], u8 base_nonce[12]) {
    u8 context[65], secret[32];
    context[0] = 0; // @note The first byte is the mode: 0 is base mode.
    labeled_extract(SUITE, 10, NULL, 0, "psk_id_hash", NULL, 0, context + 1); // @note Base mode has no pre-shared key, so this hashes the empty string.
    labeled_extract(SUITE, 10, NULL, 0, "info_hash", info, ilen, context + 33); // @note info is whatever the application wants bound to the key, such as a protocol name.
    labeled_extract(SUITE, 10, shared, 32, "secret", NULL, 0, secret);
    labeled_expand(SUITE, 10, secret, "key", context, 65, 16, key);
    labeled_expand(SUITE, 10, secret, "base_nonce", context, 65, 12, base_nonce);
}
// @end

// @step aead
static void nonce_for(const u8 base[12], int seq, u8 n[12]) {
    memcpy(n, base, 12);
    for (int i = 0; i < 4; i++) n[11 - i] ^= (u8)(seq >> (8 * i)); // @note The base nonce XOR the message counter. Safe only because the key is new for every setup.
}

// Seals (enc=1) or opens (enc=0). Returns the output length, or -1 when the tag does not match.
static int aead(int enc, const u8 key[16], const u8 base[12], int seq, const u8 *aad, int alen, const u8 *in, int len, u8 *out) {
    u8 nonce[12];
    int n = 0, total = 0;
    nonce_for(base, seq, nonce);
    EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
    check(EVP_CipherInit_ex(c, EVP_aes_128_gcm(), NULL, key, nonce, enc));
    if (alen) check(EVP_CipherUpdate(c, NULL, &n, aad, alen));
    if (enc) {
        check(EVP_CipherUpdate(c, out, &n, in, len)); total = n;
        check(EVP_CipherFinal_ex(c, out + total, &n));
        check(EVP_CIPHER_CTX_ctrl(c, EVP_CTRL_GCM_GET_TAG, 16, out + total));
        total += 16;
    } else {
        len -= 16;
        check(EVP_CIPHER_CTX_ctrl(c, EVP_CTRL_GCM_SET_TAG, 16, (void *)(in + len)));
        check(EVP_CipherUpdate(c, out, &n, in, len)); total = n;
        if (EVP_CipherFinal_ex(c, out + total, &n) <= 0) total = -1;
    }
    EVP_CIPHER_CTX_free(c);
    return total;
}
// @end

typedef struct { int len; u8 b[10 + 16]; } Blob;
static const u8 APP[] = "hpke lesson v1"; // info string: it says which application this key is for.

static int header_for(int last, u8 aad[16]) { memcpy(aad, HEADER, 9); aad[9] = last ? 1 : 0; return 10; } // the last-chunk mark is part of the associated data

// @step roundtrip
static void lock(const u8 pk_r[32], const u8 *info, int ilen, const u8 *file, int flen, u8 enc[32], Blob *cts, int count) {
    u8 sk_e[32], shared[32], key[16], base[12], aad[16];
    check(RAND_bytes(sk_e, 32) == 1); // @note A fresh throwaway key for every file. Reuse it and the next two files share a key and a nonce.
    encap(sk_e, pk_r, enc, shared);
    key_schedule(shared, info, ilen, key, base);
    for (int i = 0; i < count; i++) {
        int n = flen - i * 10 < 10 ? flen - i * 10 : 10, al = header_for(i == count - 1, aad); // @note The associated data carries the last-chunk mark, so a cut-off file fails.
        cts[i].len = aead(1, key, base, i, aad, al, file + i * 10, n, cts[i].b);
    }
}

static int unlock(const u8 sk_r[32], const u8 *info, int ilen, const u8 enc[32], const Blob *cts, int count, u8 *out) {
    u8 shared[32], key[16], base[12], aad[16];
    int total = 0;
    if (count == 0 || !decap(enc, sk_r, shared)) return -1; // @note No chunks at all is a cut-off file too. Without this line it would open as an empty file.
    key_schedule(shared, info, ilen, key, base);
    for (int i = 0; i < count; i++) {
        int al = header_for(i == count - 1, aad);
        int n = aead(0, key, base, i, aad, al, cts[i].b, cts[i].len, out + total); // @note The counter is the chunk position: dropping or swapping a chunk breaks the nonce.
        if (n < 0) return -1; // @note One bad chunk and nothing is handed back.
        total += n;
    }
    return total;
}
// @end

static void unhex(const char *s, u8 *out) { for (; s[0]; s += 2) { unsigned v; sscanf(s, "%2x", &v); *out++ = (u8)v; } }
static void hexstr(const u8 *b, int n, char *out) { for (int i = 0; i < n; i++) sprintf(out + 2 * i, "%02x", b[i]); }
static const char *ok(int b) { return b ? "ok" : "FAILED"; }

int main(void) {
    // @step vector
    u8 sk_e[32], sk_r[32], pk_r[32], info[20], pt[29], enc0[32], shared0[32], key0[16], base0[12], ct[64], again[32];
    char h[200];
    unhex("52c4a758a802cd8b936eceea314432798d5baf2d7e9235dc084ab1b9cfa2f736", sk_e);
    unhex("4612c550263fc8ad58375df3f557aac531d26850903e55a9f23f21d8534e8ac8", sk_r);
    unhex("4f6465206f6e2061204772656369616e2055726e", info);
    unhex("4265617574792069732074727574682c20747275746820626561757479", pt);
    public_of(sk_r, pk_r);
    encap(sk_e, pk_r, enc0, shared0);
    hexstr(enc0, 32, h);
    printf("rfc 9180 A.1.1 enc            : %s\n", ok(!strcmp(h, "37fda3567bdbd628e88668c3c8d7e97d1d1253b6d4ea6d44c150f741f1bf4431")));
    hexstr(shared0, 32, h);
    printf("rfc 9180 A.1.1 shared secret  : %s\n", ok(!strcmp(h, "fe0e18c9f024ce43799ae393c7e8fe8fce9d218875e8227b0187c04e7d2ea1fc")));
    key_schedule(shared0, info, 20, key0, base0);
    hexstr(key0, 16, h); hexstr(base0, 12, h + 32);
    printf("rfc 9180 A.1.1 key and nonce  : %s\n", ok(!strcmp(h, "4531685d41d65f03dc48f6b8302c05b056d890e5accaaf011cff4b7d")));
    const char *want[2] = {"f938558b5d72f1a23810b4be2ab4f84331acc02fc97babc53a52ae8218a355a96d8770ac83d07bea87e13c512a", "af2d7e9ac9ae7e270f46ba1f975be53c09f8d875bdc8535458c2494e8a6eab251c03d0c22a56b8ca42c2063b84"};
    int all = 1;
    for (int i = 0; i < 2; i++) {
        char aad[16];
        int al = sprintf(aad, "Count-%d", i), n = aead(1, key0, base0, i, (u8 *)aad, al, pt, 29, ct);
        hexstr(ct, n, h);
        all = all && !strcmp(h, want[i]);
    }
    printf("rfc 9180 A.1.1 ciphertexts    : %s\n", ok(all));
    printf("rfc 9180 A.1.1 recipient side : %s\n", ok(decap(enc0, sk_r, again) && !memcmp(again, shared0, 32)));
    // @end

    u8 sk_bob[32], pk_bob[32], enc[32], out[64];
    const char *file = "Beauty is truth, truth beauty";
    Blob cts[3], work[3];
    check(RAND_bytes(sk_bob, 32) == 1);
    public_of(sk_bob, pk_bob);
    lock(pk_bob, APP, 14, (const u8 *)file, 29, enc, cts, 3);
    int n = unlock(sk_bob, APP, 14, enc, cts, 3, out);
    printf("round trip, 3 chunks          : %.*s\n", n, out);

    // @step attacks
    memcpy(work, cts, sizeof cts);
    work[0].b[0] ^= 1;
    printf("changed ciphertext            : %s\n", unlock(sk_bob, APP, 14, enc, work, 3, out) < 0 ? "rejected" : "accepted");
    printf("wrong info                    : %s\n", unlock(sk_bob, (const u8 *)"another app", 11, enc, cts, 3, out) < 0 ? "rejected" : "accepted"); // @note The same key pair and enc, but a different info string gives a different key.
    u8 other[32];
    check(RAND_bytes(other, 32) == 1);
    printf("wrong recipient               : %s\n", unlock(other, APP, 14, enc, cts, 3, out) < 0 ? "rejected" : "accepted");
    printf("last chunk dropped            : %s\n", unlock(sk_bob, APP, 14, enc, cts, 2, out) < 0 ? "rejected" : "accepted");
    printf("all chunks dropped            : %s\n", unlock(sk_bob, APP, 14, enc, cts, 0, out) < 0 ? "rejected" : "accepted");
    Blob swapped[3] = {cts[1], cts[0], cts[2]};
    printf("chunks reordered              : %s\n", unlock(sk_bob, APP, 14, enc, swapped, 3, out) < 0 ? "rejected" : "accepted");
    u8 zero[32] = {0};
    printf("all-zero enc                  : %s\n", unlock(sk_bob, APP, 14, zero, cts, 3, out) < 0 ? "rejected" : "accepted"); // @note A hostile enc of 32 zero bytes makes the Diffie-Hellman result all zeros. RFC 9180 says to abort, and the library does.
    // @end
    return 0;
}
