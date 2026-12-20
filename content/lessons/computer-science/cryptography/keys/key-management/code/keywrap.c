// Envelope encryption around AES-GCM: a stored record, a key ring, rewrapping and the retire check.
// OpenSSL supplies AES-GCM. Everything around it is written here.
// Every key and nonce below is a DEMO value written as readable text. A real key is random bytes.
#include <openssl/evp.h>
#include <stdio.h>
#include <string.h>

#define NONCE 12
#define KEY 16
#define TAG 16
#define WRAPPED (NONCE + KEY + TAG) /* 44 bytes: nonce, locked data key, tag */
#define HEADER (1 + WRAPPED + NONCE) /* 57 bytes before the locked file */

typedef struct { unsigned char id; const unsigned char *key; } Entry;
typedef struct { unsigned char primary; Entry keys[4]; int n; } Ring;

static const unsigned char *held(const Ring *r, int id) {
    for (int i = 0; i < r->n; i++) if (r->keys[i].id == id) return r->keys[i].key;
    return NULL;
}

// @step aead
static int seal(const unsigned char *key, const unsigned char *nonce, const unsigned char *aad, int aad_len,
                const unsigned char *data, int len, unsigned char *out) {
    EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
    int n, total;
    EVP_EncryptInit_ex(c, EVP_aes_128_gcm(), NULL, key, nonce);
    EVP_EncryptUpdate(c, NULL, &n, aad, aad_len);
    EVP_EncryptUpdate(c, out, &n, data, len);
    total = n;
    EVP_EncryptFinal_ex(c, out + total, &n);
    EVP_CIPHER_CTX_ctrl(c, EVP_CTRL_GCM_GET_TAG, TAG, out + total + n); // @note The locked bytes with the 16-byte tag on the end.
    EVP_CIPHER_CTX_free(c);
    return total + n + TAG;
}

static int unseal(const unsigned char *key, const unsigned char *nonce, const unsigned char *aad, int aad_len,
                  const unsigned char *locked, int len, unsigned char *out) {
    if (len < TAG) return -1;
    EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
    int n, total, ok;
    EVP_DecryptInit_ex(c, EVP_aes_128_gcm(), NULL, key, nonce);
    EVP_DecryptUpdate(c, NULL, &n, aad, aad_len);
    EVP_DecryptUpdate(c, out, &n, locked, len - TAG);
    total = n;
    EVP_CIPHER_CTX_ctrl(c, EVP_CTRL_GCM_SET_TAG, TAG, (void *)(locked + len - TAG));
    ok = EVP_DecryptFinal_ex(c, out + total, &n) > 0;
    EVP_CIPHER_CTX_free(c);
    return ok ? total + n : -1; // @note A wrong key, nonce or associated data, or one changed byte, all end here. Nothing is returned.
}
// @end

// @step wrap
static int wrap_aad(unsigned char *out, int key_id, const char *context) {
    out[0] = (unsigned char)key_id; // @note The key version and the context are bound to the wrapped key.
    memcpy(out + 1, context, strlen(context));
    return 1 + (int)strlen(context);
}

/* The file is bound to its context only. The version is left out, because rewrapping changes it and must not touch the file. */
static int data_aad(unsigned char *out, const char *context) {
    memcpy(out, context, strlen(context));
    return (int)strlen(context);
}

static int wrap_key(const unsigned char *kek, int key_id, const char *context, const unsigned char *dek, const unsigned char *nonce, unsigned char *out) {
    unsigned char aad[64];
    int n = wrap_aad(aad, key_id, context);
    memcpy(out, nonce, NONCE); // @note The nonce is stored in front: 12 + 16 + 16 = 44 bytes.
    return NONCE + seal(kek, nonce, aad, n, dek, KEY, out + NONCE);
}

static int unwrap_key(const unsigned char *kek, int key_id, const char *context, const unsigned char *wrapped, unsigned char *dek) {
    unsigned char aad[64];
    int n = wrap_aad(aad, key_id, context);
    return unseal(kek, wrapped, aad, n, wrapped + NONCE, WRAPPED - NONCE, dek);
}
// @end

// @step ring
static int choose_key(const Ring *r, int write, int key_id) {
    if (write) return held(r, r->primary) ? r->primary : -1; // @note New work always goes to the primary. A version that was only added is not the primary.
    return held(r, key_id) ? key_id : -1; // @note Old records go to the version written inside them.
}

static int can_retire(const Ring *r, int key_id, const unsigned char *used, int n) {
    for (int i = 0; i < n; i++) if (used[i] == key_id) return 0;
    return held(r, key_id) && key_id != r->primary; // @note Three reasons to say no: not held, still primary, or a record still names it.
}
// @end

// @step record
static int seal_record(const Ring *r, const unsigned char *dek, const unsigned char *pt, int len, const char *context,
                       const unsigned char *wrap_nonce, const unsigned char *data_nonce, unsigned char *out) {
    unsigned char aad[64];
    int id = choose_key(r, 1, 0), n = data_aad(aad, context);
    out[0] = (unsigned char)id;
    wrap_key(held(r, id), id, context, dek, wrap_nonce, out + 1);
    memcpy(out + 1 + WRAPPED, data_nonce, NONCE);
    return HEADER + seal(dek, data_nonce, aad, n, pt, len, out + HEADER); // @note Stored as key id, wrapped key, file nonce, locked file with its tag.
}

/* Returns the reason a record cannot be opened, or NULL after writing the file to out. */
static const char *open_record(const Ring *r, const unsigned char *rec, int len, const char *context, unsigned char *out, int *out_len) {
    static char msg[64];
    unsigned char dek[KEY], aad[64];
    if (len < HEADER + TAG) return "too short to be a record"; // @note A record is at least the 57 fixed bytes and a 16-byte tag.
    if (choose_key(r, 0, rec[0]) < 0) {
        snprintf(msg, sizeof msg, "key version %d is not in the ring", rec[0]);
        return msg;
    }
    if (unwrap_key(held(r, rec[0]), rec[0], context, rec + 1, dek) < 0) return "the wrapped key was rejected";
    *out_len = unseal(dek, rec + 1 + WRAPPED, aad, data_aad(aad, context), rec + HEADER, len - HEADER, out);
    return *out_len < 0 ? "the file was rejected" : NULL;
}
// @end

// @step rewrap
static int rewrap(const Ring *r, const unsigned char *rec, int len, const char *context, const unsigned char *wrap_nonce, unsigned char *out) {
    unsigned char dek[KEY], file[256];
    int n;
    if (open_record(r, rec, len, context, file, &n)) return -1; // @note Opening first proves the record is genuine and the context is right.
    unwrap_key(held(r, rec[0]), rec[0], context, rec + 1, dek);
    int id = choose_key(r, 1, 0);
    out[0] = (unsigned char)id;
    wrap_key(held(r, id), id, context, dek, wrap_nonce, out + 1); // @note Only the small wrapped key is made again, under the primary and with a new nonce.
    memcpy(out + 1 + WRAPPED, rec + 1 + WRAPPED, len - 1 - WRAPPED); // @note The file nonce and the locked file are copied untouched: no file is read or rewritten.
    return len;
}
// @end

// @step demo
static void nonce(unsigned char *out, const char *kind, int n) {
    memcpy(out, kind, 4); // @note DEMO nonces, so every language prints the same bytes. Real nonces are random.
    memcpy(out + 4, "nonce-", 6);
    out[10] = (unsigned char)('0' + n / 10);
    out[11] = (unsigned char)('0' + n % 10);
}

static void hex(const unsigned char *b, int n) {
    for (int i = 0; i < n; i++) printf("%02x", b[i]);
    printf("\n");
}

int main(void) {
    const unsigned char *kek_v1 = (const unsigned char *)"kek-v1-demo-only", *kek_v2 = (const unsigned char *)"kek-v2-demo-only"; // @note DEMO ONLY. Readable text so you can see them. Real keys are random.
    const unsigned char *dek[3] = {(const unsigned char *)"dek-ana-demo-001", (const unsigned char *)"dek-ben-demo-002", (const unsigned char *)"dek-cy-demo-0003"};
    const char *photo[3] = {"sunrise on the beach", "birthday cake, candles lit", "mountain trail in fog"};
    const char *context[3] = {"cust=ana;file=1", "cust=ben;file=2", "cust=cy;file=3"};
    Ring v1 = {1, {{1, kek_v1}}, 1};
    Ring both = {2, {{1, kek_v1}, {2, kek_v2}}, 2};
    unsigned char rec[3][256], wn[NONCE], dn[NONCE], out[256], pt[256];
    int len[3], plen, n2;

    for (int i = 0; i < 3; i++) {
        nonce(wn, "wrap", i + 1);
        nonce(dn, "data", i + 1);
        len[i] = seal_record(&v1, dek[i], (const unsigned char *)photo[i], (int)strlen(photo[i]), context[i], wn, dn, rec[i]);
    }
    printf("ana record       : ");
    hex(rec[0], len[0]);
    open_record(&v1, rec[0], len[0], context[0], pt, &plen);
    printf("ana opens        : %.*s\n", plen, pt);
    printf("in ben's slot    : rejected (%s)\n", open_record(&v1, rec[0], len[0], context[1], pt, &plen)); // @note The same bytes, read as Ben's file. The context is bound to the wrapped key, so it is refused.
    nonce(wn, "wrap", 11);
    n2 = rewrap(&both, rec[0], len[0], context[0], wn, out);
    printf("ana rewrapped    : ");
    hex(out, n2);
    printf("locked file same : %s\n", memcmp(out + HEADER, rec[0] + HEADER, len[0] - HEADER) == 0 ? "yes" : "no");
    printf("v1 key on it     : rejected (%s)\n", open_record(&v1, out, n2, context[0], pt, &plen)); // @note The old main key alone cannot open a record that now names version 2.
    unsigned char used[3] = {out[0], rec[1][0], rec[2][0]};
    int still = 0;
    for (int i = 0; i < 3; i++) still += used[i] == 1;
    printf("retire v1 now    : %s, %d records still use it\n", can_retire(&both, 1, used, 3) ? "yes" : "no", still); // @note Two records still name version 1.
    unsigned char r2[256], r3[256];
    nonce(wn, "wrap", 12);
    rewrap(&both, rec[1], len[1], context[1], wn, r2);
    nonce(wn, "wrap", 13);
    rewrap(&both, rec[2], len[2], context[2], wn, r3);
    used[1] = r2[0];
    used[2] = r3[0];
    printf("retire v1 later  : %s\n", can_retire(&both, 1, used, 3) ? "yes, no record names it" : "no");
    return 0;
}
// @end
