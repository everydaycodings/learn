// A small key ring for envelope encryption, with real random keys: encrypt, open, rotate, rewrap, retire.
// AES-GCM and the random bytes come from OpenSSL. Run it: every attack at the end must print "rejected".
// The return value of RAND_bytes is ignored here to keep the lines short. In real code, stop if it is not 1.
#include <openssl/evp.h>
#include <openssl/rand.h>
#include <stdio.h>
#include <string.h>

#define NONCE 12
#define KEY 16
#define TAG 16
#define WRAPPED (NONCE + KEY + TAG)
#define HEADER (1 + WRAPPED + NONCE)

// A blob is nonce, locked bytes, tag. Returns its length.
static int locked(const unsigned char *key, const unsigned char *aad, int aad_len, const unsigned char *data, int len, unsigned char *out) {
    EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
    int n, total;
    RAND_bytes(out, NONCE); // @note A fresh random nonce for every call. Safe up to 2^32 calls under one key (NIST SP 800-38D).
    EVP_EncryptInit_ex(c, EVP_aes_128_gcm(), NULL, key, out);
    EVP_EncryptUpdate(c, NULL, &n, aad, aad_len);
    EVP_EncryptUpdate(c, out + NONCE, &n, data, len);
    total = n;
    EVP_EncryptFinal_ex(c, out + NONCE + total, &n);
    EVP_CIPHER_CTX_ctrl(c, EVP_CTRL_GCM_GET_TAG, TAG, out + NONCE + total + n);
    EVP_CIPHER_CTX_free(c);
    return NONCE + total + n + TAG;
}

static int unlocked(const unsigned char *key, const unsigned char *aad, int aad_len, const unsigned char *blob, int len, unsigned char *out) {
    if (len < NONCE + TAG) return -1;
    EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
    int n, total, ok;
    EVP_DecryptInit_ex(c, EVP_aes_128_gcm(), NULL, key, blob);
    EVP_DecryptUpdate(c, NULL, &n, aad, aad_len);
    EVP_DecryptUpdate(c, out, &n, blob + NONCE, len - NONCE - TAG);
    total = n;
    EVP_CIPHER_CTX_ctrl(c, EVP_CTRL_GCM_SET_TAG, TAG, (void *)(blob + len - TAG));
    ok = EVP_DecryptFinal_ex(c, out + total, &n) > 0; // @note The tag is checked first. Nothing is used if it fails.
    EVP_CIPHER_CTX_free(c);
    return ok ? total + n : -1;
}

static int aad_of(unsigned char *out, int id, const char *context) {
    out[0] = (unsigned char)id;
    memcpy(out + 1, context, strlen(context));
    return 1 + (int)strlen(context);
}

// @step ring
typedef struct { unsigned char ids[4]; unsigned char keys[4][KEY]; int n; unsigned char primary; } KeyRing;

static void ring_new(KeyRing *r) {
    r->n = 1; r->ids[0] = 1; r->primary = 1;
    RAND_bytes(r->keys[0], KEY); // @note In production the main keys live in a KMS or HSM and never reach this process. Here they are random bytes in memory.
}

static const unsigned char *ring_key(const KeyRing *r, int id) {
    for (int i = 0; i < r->n; i++) if (r->ids[i] == id) return r->keys[i];
    return NULL;
}

static void ring_print(const KeyRing *r) {
    printf("[");
    for (int i = 0; i < r->n; i++) printf("%s%d", i ? ", " : "", r->ids[i]);
    printf("]");
}
// @end

// @step encrypt
static int encrypt(const KeyRing *r, const char *context, const char *plaintext, unsigned char *out) {
    unsigned char dek[KEY], aad[64];
    RAND_bytes(dek, KEY); // @note A new data key for every file, from the operating system's generator.
    out[0] = r->primary;
    int w = locked(ring_key(r, r->primary), aad, aad_of(aad, r->primary, context), dek, KEY, out + 1); // @note The key id and the context are bound to the wrapped key.
    return 1 + w + locked(dek, (const unsigned char *)context, (int)strlen(context), (const unsigned char *)plaintext, (int)strlen(plaintext), out + 1 + w); // @note Key id, wrapped key, then the file with its own nonce and tag.
}
// @end

// @step decrypt
// Returns NULL after writing the file to out, or the reason it cannot be opened.
static const char *decrypt(const KeyRing *r, const char *context, const unsigned char *rec, int len, unsigned char *out, int *out_len) {
    static char msg[64];
    unsigned char dek[KEY], aad[64];
    if (len < HEADER + TAG) return "too short to be a record";
    if (!ring_key(r, rec[0])) {
        snprintf(msg, sizeof msg, "key version %d is not in the ring", rec[0]); // @note A retired version is gone. The record names it, the ring cannot help.
        return msg;
    }
    if (unlocked(ring_key(r, rec[0]), aad, aad_of(aad, rec[0], context), rec + 1, WRAPPED, dek) < 0) return "the wrapped key was rejected";
    *out_len = unlocked(dek, (const unsigned char *)context, (int)strlen(context), rec + 1 + WRAPPED, len - 1 - WRAPPED, out);
    return *out_len < 0 ? "the file was rejected" : NULL;
}
// @end

// @step rotate
static int add_key(KeyRing *r) {
    int version = r->ids[r->n - 1] + 1;
    r->ids[r->n] = (unsigned char)version;
    RAND_bytes(r->keys[r->n++], KEY); // @note Adding a key changes nothing yet: the primary is still the old one.
    return version;
}

static void make_primary(KeyRing *r, int version) {
    r->primary = (unsigned char)version; // @note From now on new files use this version. Old ones still open with the version written in them.
}

static int rewrap(const KeyRing *r, const char *context, const unsigned char *rec, int len, unsigned char *out) {
    unsigned char dek[KEY], aad[64], file[256];
    int n;
    if (decrypt(r, context, rec, len, file, &n)) return -1;
    unlocked(ring_key(r, rec[0]), aad, aad_of(aad, rec[0], context), rec + 1, WRAPPED, dek);
    out[0] = r->primary;
    locked(ring_key(r, r->primary), aad, aad_of(aad, r->primary, context), dek, KEY, out + 1); // @note Only the small data key is wrapped again. The file bytes are not touched.
    memcpy(out + 1 + WRAPPED, rec + 1 + WRAPPED, len - 1 - WRAPPED);
    return len;
}

// Returns the number of records still using the version, or -1 if it is the primary or not held.
static int retire(KeyRing *r, int version, unsigned char recs[][256], int count) {
    int users = 0, at = -1;
    for (int i = 0; i < count; i++) users += recs[i][0] == version;
    for (int i = 0; i < r->n; i++) if (r->ids[i] == version) at = i;
    if (at < 0 || version == r->primary) return -1;
    if (users) return users; // @note Never remove a version while something is stored under it.
    for (int i = at; i < r->n - 1; i++) { r->ids[i] = r->ids[i + 1]; memcpy(r->keys[i], r->keys[i + 1], KEY); }
    r->n--;
    return 0;
}
// @end

// @step demo
static const char *NAME[4] = {"ana", "ben", "cy", "ana 2"};
static const char *CONTEXT[4] = {"cust=ana;file=1", "cust=ben;file=2", "cust=cy;file=3", "cust=ana;file=4"};
static const char *DATA[4] = {"sunrise on the beach", "birthday cake, candles lit", "mountain trail in fog", "sunrise again"};

int main(void) {
    KeyRing ring;
    unsigned char store[4][256], again[256], backup[256], bad[256], out[256], keep[4][256];
    int len[4], again_len, backup_len, n, nlen;
    ring_new(&ring);
    for (int i = 0; i < 3; i++) {
        len[i] = encrypt(&ring, CONTEXT[i], DATA[i], store[i]);
        char label[32];
        snprintf(label, sizeof label, "sealed %s", NAME[i]);
        printf("%-19s: %d bytes, key id %d\n", label, len[i], store[i][0]);
    }
    again_len = encrypt(&ring, CONTEXT[0], DATA[0], again);
    printf("two seals differ   : %s\n", again_len != len[0] || memcmp(again, store[0], len[0]) ? "yes" : "no"); // @note Same file, same key, different bytes: the nonces are fresh.
    decrypt(&ring, CONTEXT[0], store[0], len[0], out, &n);
    printf("ana opens          : %.*s\n", n, out);
    memcpy(backup, store[0], len[0]); // @note A copy that a backup system took before the rotation.
    backup_len = len[0];

    int version = add_key(&ring);
    make_primary(&ring, version);
    char label[32];
    snprintf(label, sizeof label, "rotate to v%d", version);
    printf("%-19s: ring holds ", label);
    ring_print(&ring);
    printf(", primary %d\n", ring.primary);
    printf("old ana still opens: %s\n", decrypt(&ring, CONTEXT[0], store[0], len[0], out, &n) ? "no" : "yes");
    len[3] = encrypt(&ring, CONTEXT[3], DATA[3], store[3]);
    printf("new upload key id  : %d\n", store[3][0]);
    int users = retire(&ring, 1, store, 4);
    if (users > 0) printf("retire v1 now      : refused, %d records still use it\n", users); // @note The guard from the exercises. Three files still name version 1.

    int moved = 0, same = 1;
    for (int i = 0; i < 4; i++) {
        memcpy(keep[i], store[i], len[i]);
        if (store[i][0] != ring.primary) {
            rewrap(&ring, CONTEXT[i], keep[i], len[i], store[i]);
            moved++;
        }
        same = same && memcmp(store[i] + HEADER, keep[i] + HEADER, len[i] - HEADER) == 0;
    }
    printf("rewrapped          : %d records, key ids now [%d], locked files unchanged: %s\n", moved, ring.primary, same ? "yes" : "no");

    printf("-- attacks that must fail --\n");
    printf("moved to ben's slot: rejected (%s)\n", decrypt(&ring, CONTEXT[1], store[0], len[0], out, &n)); // @note Ana's whole record read as Ben's file. The context bound to the wrapped key does not match.
    memcpy(bad, store[0], len[0]);
    bad[0] = 1;
    printf("key id edited to 1 : rejected (%s)\n", decrypt(&ring, CONTEXT[0], bad, len[0], out, &n)); // @note A different version is chosen, and the wrong main key cannot unwrap.
    memcpy(bad, store[0], len[0]);
    bad[HEADER] ^= 1;
    printf("one bit flipped    : rejected (%s)\n", decrypt(&ring, CONTEXT[0], bad, len[0], out, &n));
    memcpy(bad, store[0], len[0]);
    memcpy(bad + 1, store[1] + 1, WRAPPED); // @note A wrapped key swapped in from another customer's record.
    printf("ben's key in ana   : rejected (%s)\n", decrypt(&ring, CONTEXT[0], bad, len[0], out, &nlen));

    retire(&ring, 1, store, 4);
    printf("retire v1          : done, ring holds ");
    ring_print(&ring);
    printf("\n");
    printf("old backup of ana  : rejected (%s)\n", decrypt(&ring, CONTEXT[0], backup, backup_len, out, &n)); // @note A backup older than the rotation needs the version you just retired. A restore test would have caught this.
    return 0;
}
// @end
