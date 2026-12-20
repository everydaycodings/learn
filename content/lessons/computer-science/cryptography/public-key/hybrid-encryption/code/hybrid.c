// Hybrid encryption with a toy capsule: Alice locks a file for Bob, who has published one public number.
// The capsule uses the clock of 23 (as in the Diffie-Hellman lesson). The key derivation (HKDF-SHA-256) and the lock (AES-128-GCM) are real.
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define P 23
#define G 5
#define BOB_SK 15
#define BOB_PK 19 /* Bob keeps 15 and publishes 5^15 mod 23 = 19 */
#define MAX_CHUNKS 3
#define CHUNK 10
#define TAG 16

static const char FILE_TEXT[] = "Beauty is truth, truth beauty";
static const unsigned char HEADER[] = "keats.txt";
static const char LABEL[] = "toy-hybrid v1";

static int pw(int b, int e) { int r = 1; while (e-- > 0) r = r * b % P; return r; }

// @step capsule
static void encap(int pk_r, int e, int *enc, int *shared) {
    *enc = pw(G, e);       // @note Alice's throwaway number e gives the public enc (5^e) and, with Bob's public number, the shared number. Both come from one e.
    *shared = pw(pk_r, e);
}

static int decap(int enc, int sk, int *shared) {
    if (enc < 2 || enc > P - 2) return 0; // @note Refuse 0, 1 and 22 (and anything off the clock): they force the shared number to one of two values.
    *shared = pw(enc, sk);                // @note Bob raises enc to his private number and gets Alice's number without ever seeing e.
    return 1;
}
// @end

// @step derive
static void derive_key(int shared, int enc, int pk_r, unsigned char key[16]) {
    unsigned char zeros[32] = {0}, prk[32], ikm[1] = {(unsigned char)shared}, info[sizeof LABEL + 2];
    unsigned int n = 32;
    size_t l = sizeof LABEL - 1;
    memcpy(info, LABEL, l);
    info[l] = (unsigned char)enc;       // @note The label says what the key is for. enc and Bob's public number tie the key to this capsule and this recipient.
    info[l + 1] = (unsigned char)pk_r;
    info[l + 2] = 1;                    // @note HKDF-Expand for one block of 32 bytes: HMAC(prk, info, 0x01). We keep the first 16 bytes for AES-128.
    HMAC(EVP_sha256(), zeros, 32, ikm, 1, prk, &n); // @note HKDF-Extract with no salt (32 zero bytes). Never use the shared number itself as a key.
    unsigned char block[32];
    HMAC(EVP_sha256(), prk, 32, info, l + 3, block, &n);
    memcpy(key, block, 16);
}
// @end

// @step nonce
static void counter_nonce(int index, int last, unsigned char n[12]) {
    memset(n, 0, 12);
    n[7] = index >> 24; n[8] = index >> 16; n[9] = index >> 8; n[10] = index; // @note Seven zero bytes, then the chunk number in four bytes...
    n[11] = last ? 1 : 0; // @note ...then 1 for the last chunk. A counter is safe here only because the key is new for every package.
}
// @end

static void check(int ok) { if (!ok) { fprintf(stderr, "openssl failed\n"); exit(1); } }

// Seals (enc=1) or opens (enc=0) one chunk. Returns the output length, or -1 when the tag does not match.
static int gcm(int enc, const unsigned char key[16], int index, int last, const unsigned char *in, int len, unsigned char *out) {
    unsigned char nonce[12];
    int n = 0, total = 0;
    counter_nonce(index, last, nonce);
    EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
    check(EVP_CipherInit_ex(c, EVP_aes_128_gcm(), NULL, key, nonce, enc));
    check(EVP_CipherUpdate(c, NULL, &n, HEADER, (int)strlen((const char *)HEADER))); // associated data
    if (enc) {
        check(EVP_CipherUpdate(c, out, &n, in, len)); total = n;
        check(EVP_CipherFinal_ex(c, out + total, &n));
        check(EVP_CIPHER_CTX_ctrl(c, EVP_CTRL_GCM_GET_TAG, TAG, out + total));
        total += TAG;
    } else {
        len -= TAG;
        check(EVP_CIPHER_CTX_ctrl(c, EVP_CTRL_GCM_SET_TAG, TAG, (void *)(in + len)));
        check(EVP_CipherUpdate(c, out, &n, in, len)); total = n;
        if (EVP_CipherFinal_ex(c, out + total, &n) <= 0) total = -1;
    }
    EVP_CIPHER_CTX_free(c);
    return total;
}

typedef struct { int len; unsigned char b[CHUNK + TAG]; } Blob;

// @step seal
static int seal_file(int pk_r, int e, const char *file, int count, Blob *sealed, unsigned char key[16]) {
    int enc, shared, flen = (int)strlen(file);
    encap(pk_r, e, &enc, &shared);
    derive_key(shared, enc, pk_r, key);
    for (int i = 0; i < count; i++) {
        int n = flen - i * CHUNK < CHUNK ? flen - i * CHUNK : CHUNK;
        sealed[i].len = gcm(1, key, i, i == count - 1, (const unsigned char *)file + i * CHUNK, n, sealed[i].b); // @note The file name is the associated data: checked, not hidden. The last chunk is sealed as the last.
    }
    return enc;
}
// @end

// @step open
// Returns the plaintext length, or -1 when anything is wrong. `out` is only to be used when the answer is not -1.
static int open_file(int sk, int pk, int enc, const Blob *sealed, int count, unsigned char *out) {
    int shared, total = 0;
    unsigned char key[16];
    if (!decap(enc, sk, &shared) || count == 0) return -1; // @note No chunks at all is a cut-off file too. Without this line it would open as an empty file.
    derive_key(shared, enc, pk, key);
    for (int i = 0; i < count; i++) {
        int n = gcm(0, key, i, i == count - 1, sealed[i].b, sealed[i].len, out + total); // @note Bob treats the chunk he received last as the last one, so a cut-off file fails here.
        if (n < 0) return -1; // @note One bad chunk and nothing is handed back.
        total += n;
    }
    return total; // @note Plaintext is released only after every chunk has been checked.
}
// @end

static void hex(const unsigned char *b, int n) { for (int i = 0; i < n; i++) printf("%02x", b[i]); }

int main(void) {
    Blob sealed[MAX_CHUNKS], work[MAX_CHUNKS];
    unsigned char key[16], out[64];
    int count = (int)(strlen(FILE_TEXT) + CHUNK - 1) / CHUNK, enc, alice, bob;
    enc = seal_file(BOB_PK, 6, FILE_TEXT, count, sealed, key);
    encap(BOB_PK, 6, &enc, &alice);
    decap(enc, BOB_SK, &bob);
    printf("enc=%d alice=%d bob=%d\nkey ", enc, alice, bob);
    hex(key, 16);
    printf("\n");
    for (int i = 0; i < count; i++) { printf("chunk %d ", i + 1); hex(sealed[i].b, sealed[i].len); printf("\n"); }

    // @step attacks
    int n = open_file(BOB_SK, BOB_PK, enc, sealed, count, out);
    printf("opened: %.*s\n", n, out);
    memcpy(work, sealed, sizeof sealed);
    work[0].b[0] ^= 1; // @note One flipped bit in chunk 1.
    printf("edited chunk: %s\n", open_file(BOB_SK, BOB_PK, enc, work, count, out) < 0 ? "rejected" : "accepted");
    printf("last chunk dropped: %s\n", open_file(BOB_SK, BOB_PK, enc, sealed, 2, out) < 0 ? "rejected" : "accepted"); // @note Chunks 1 and 2 are untouched, but chunk 2 was not sealed as the last, so its check fails.
    printf("all chunks dropped: %s\n", open_file(BOB_SK, BOB_PK, enc, sealed, 0, out) < 0 ? "rejected" : "accepted");
    Blob swapped[MAX_CHUNKS] = {sealed[1], sealed[0], sealed[2]};
    printf("chunks swapped: %s\n", open_file(BOB_SK, BOB_PK, enc, swapped, count, out) < 0 ? "rejected" : "accepted"); // @note The chunk number is in every nonce, so order matters.
    printf("enc 31 (not 8): %s\n", open_file(BOB_SK, BOB_PK, 31, sealed, count, out) < 0 ? "refused" : "accepted"); // @note 31 is 8 on the clock, but it is not a value Bob accepts.
    printf("wrong recipient: %s\n", open_file(7, pw(G, 7), enc, sealed, count, out) < 0 ? "rejected" : "accepted"); // @note Carol (private 7, public 17) cannot open a package made for Bob.
    // @end
    return 0;
}
