// A small, complete double ratchet (Signal specification) with X25519, HKDF-SHA256, HMAC-SHA256 and AES-128-GCM, on fixed test keys.
// For learning. Real products use libsignal. The listing ends by attacking its own receiver and printing what was refused.
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

typedef unsigned char u8;
#define MAX_SKIP 10   // most keys one message may make us skip
#define MAX_STORED 20 // most skipped keys kept in all: the oldest goes first
#define MAX_CT 96
static const u8 AD0[] = "alice+bob ratchet v1"; // stands for the identity keys X3DH puts in the associated data
#define AD0_LEN 20

static void mac(const u8 *key, int klen, const u8 *data, int dlen, u8 out[32]) {
    unsigned int len = 32;
    HMAC(EVP_sha256(), key, klen, data, (size_t)dlen, out, &len);
}
static void sha(const char *s, u8 out[32]) { EVP_Digest(s, strlen(s), out, NULL, EVP_sha256(), NULL); }
static void be32(uint32_t n, u8 out[4]) { out[0] = (u8)(n >> 24); out[1] = (u8)(n >> 16); out[2] = (u8)(n >> 8); out[3] = (u8)n; }

// @step kdf
// HKDF-SHA256 (RFC 5869), for at most 64 bytes: extract, then one or two expand blocks.
static void hkdf(const u8 *secret, int slen, const u8 *salt, int saltlen, const char *info, u8 *out, int n) {
    u8 prk[32], block[32], buf[32 + 64 + 1];
    mac(salt, saltlen, secret, slen, prk);
    int il = (int)strlen(info), have = 0, prev = 0;
    for (int i = 1; have < n; i++) {
        memcpy(buf, block, (size_t)prev);
        memcpy(buf + prev, info, (size_t)il);
        buf[prev + il] = (u8)i;
        mac(prk, 32, buf, prev + il + 1, block);
        prev = 32;
        int take = n - have < 32 ? n - have : 32;
        memcpy(out + have, block, (size_t)take);
        have += take;
    }
}

static void kdf_ck(const u8 ck[32], u8 mk[32], u8 next[32]) {
    const u8 one = 1, two = 2;
    mac(ck, 32, &one, 1, mk); // @note One HMAC with the constant 1 gives the message key, one with 2 gives the next chain key. The chain key then forgets the old one.
    mac(ck, 32, &two, 1, next);
}

static void kdf_rk(const u8 rk[32], const u8 dh_out[32], u8 new_rk[32], u8 ck[32]) {
    u8 o[64];
    hkdf(dh_out, 32, rk, 32, "ratchet root v1", o, 64); // @note The root key is the salt and the Diffie-Hellman output is the secret. The first 32 bytes are the new root key, the last 32 the new chain key.
    memcpy(new_rk, o, 32);
    memcpy(ck, o + 32, 32);
}
// @end

// @step lock
static void lock_keys(const u8 mk[32], u8 key[16], u8 nonce[12]) {
    u8 zero[32] = {0}, o[28];
    hkdf(mk, 32, zero, 32, "ratchet message v1", o, 28); // @note A message key is used once, so a key and a nonce made from it are used once too.
    memcpy(key, o, 16);
    memcpy(nonce, o + 16, 12);
}

// Returns the length of ciphertext plus the 16-byte tag.
static int seal(const u8 mk[32], const u8 *pt, int ptlen, const u8 *ad, int adlen, u8 *out) {
    u8 key[16], nonce[12];
    int n = 0, f = 0;
    lock_keys(mk, key, nonce);
    EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
    EVP_EncryptInit_ex(c, EVP_aes_128_gcm(), NULL, key, nonce);
    EVP_EncryptUpdate(c, NULL, &n, ad, adlen);
    EVP_EncryptUpdate(c, out, &n, pt, ptlen);
    EVP_EncryptFinal_ex(c, out + n, &f);
    EVP_CIPHER_CTX_ctrl(c, EVP_CTRL_GCM_GET_TAG, 16, out + n);
    EVP_CIPHER_CTX_free(c);
    return n + 16;
}

// Returns the plaintext length, or -1 when the check fails.
static int open_(const u8 mk[32], const u8 *blob, int bloblen, const u8 *ad, int adlen, u8 *out) {
    if (bloblen < 16) return -1;
    u8 key[16], nonce[12], tag[16];
    int n = 0, f = 0, ctlen = bloblen - 16;
    memcpy(tag, blob + ctlen, 16);
    lock_keys(mk, key, nonce);
    EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
    EVP_DecryptInit_ex(c, EVP_aes_128_gcm(), NULL, key, nonce);
    EVP_DecryptUpdate(c, NULL, &n, ad, adlen);
    EVP_DecryptUpdate(c, out, &n, blob, ctlen);
    EVP_CIPHER_CTX_ctrl(c, EVP_CTRL_GCM_SET_TAG, 16, tag);
    int ok = EVP_DecryptFinal_ex(c, out + n, &f);
    EVP_CIPHER_CTX_free(c);
    return ok > 0 ? n : -1;
}
// @end

// @step keys
static void public_of(const u8 priv[32], u8 pub[32]) {
    EVP_PKEY *k = EVP_PKEY_new_raw_private_key(EVP_PKEY_X25519, NULL, priv, 32);
    size_t len = 32;
    EVP_PKEY_get_raw_public_key(k, pub, &len);
    EVP_PKEY_free(k);
}

// Returns 1 and fills out, or 0 when the result is refused.
static int dh(const u8 priv[32], const u8 pub[32], u8 out[32]) {
    static const u8 zero[32] = {0};
    EVP_PKEY *k = EVP_PKEY_new_raw_private_key(EVP_PKEY_X25519, NULL, priv, 32);
    EVP_PKEY *p = EVP_PKEY_new_raw_public_key(EVP_PKEY_X25519, NULL, pub, 32);
    EVP_PKEY_CTX *ctx = EVP_PKEY_CTX_new(k, NULL);
    size_t len = 32;
    int ok = EVP_PKEY_derive_init(ctx) > 0 && EVP_PKEY_derive_set_peer(ctx, p) > 0 && EVP_PKEY_derive(ctx, out, &len) > 0;
    EVP_PKEY_CTX_free(ctx);
    EVP_PKEY_free(p);
    EVP_PKEY_free(k);
    return ok && memcmp(out, zero, 32) != 0; // @note A low-order public key gives an all-zero secret that anyone can predict. Refuse it, as RFC 7748 section 6.1 says.
}

static void priv_of(const char *who, int i, u8 out[32]) {
    char label[64];
    snprintf(label, sizeof label, "ratchet test %s key %d", who, i); // @note Fixed test keys, so every run and every language prints the same bytes. Real code draws fresh private keys from the system's random source.
    sha(label, out);
}
// @end

// @step state
typedef struct { u8 pub[32]; uint32_t n; u8 mk[32]; } Skipped;
typedef struct {
    u8 dhs_priv[32], dhs_pub[32], dhr[32], rk[32], cks[32], ckr[32];
    int has_dhr, has_cks, has_ckr;
    uint32_t ns, nr, pn;
    Skipped skipped[MAX_STORED];
    int nskipped;
    u8 fresh[6][32];
    int nfresh;
} State; // copying a State copies everything, so a copy is all the "work area" a receiver needs
typedef struct { u8 pub[32]; uint32_t pn, n; u8 ct[MAX_CT]; int ctlen; } Msg;

// The header is public: the sender's current ratchet key, how long the previous chain was, and this message's number.
static void header(const Msg *m, u8 out[40]) { memcpy(out, m->pub, 32); be32(m->pn, out + 32); be32(m->n, out + 36); } // @note The header is public: the sender's current ratchet key, how long the previous chain was, and this message's number.

static void take_fresh(State *s) {
    memcpy(s->dhs_priv, s->fresh[0], 32);
    memmove(s->fresh, s->fresh[1], (size_t)(--s->nfresh) * 32);
    public_of(s->dhs_priv, s->dhs_pub);
}

static void init_alice(State *s, const u8 sk[32], const u8 bob_pub[32], u8 fresh[][32], int nfresh) {
    memset(s, 0, sizeof *s);
    memcpy(s->fresh, fresh, (size_t)nfresh * 32);
    s->nfresh = nfresh;
    take_fresh(s);
    u8 d[32];
    dh(s->dhs_priv, bob_pub, d);
    kdf_rk(sk, d, s->rk, s->cks); // @note Alice already knows Bob's first public key, so she can make a sending chain before he has said anything.
    memcpy(s->dhr, bob_pub, 32);
    s->has_dhr = s->has_cks = 1;
}

static void init_bob(State *s, const u8 sk[32], const u8 priv[32], u8 fresh[][32], int nfresh) {
    memset(s, 0, sizeof *s);
    memcpy(s->dhs_priv, priv, 32);
    public_of(priv, s->dhs_pub);
    memcpy(s->rk, sk, 32);
    memcpy(s->fresh, fresh, (size_t)nfresh * 32);
    s->nfresh = nfresh;
}

// A short fingerprint of everything the state holds, field by field (no padding bytes involved).
static void fingerprint(const State *s, char out[65]) {
    u8 b[4096], h[32];
    int n = 0;
    memcpy(b + n, s->dhs_priv, 32); n += 32;
    if (s->has_dhr) { memcpy(b + n, s->dhr, 32); n += 32; }
    memcpy(b + n, s->rk, 32); n += 32;
    if (s->has_cks) { memcpy(b + n, s->cks, 32); n += 32; }
    if (s->has_ckr) { memcpy(b + n, s->ckr, 32); n += 32; }
    be32(s->ns, b + n); be32(s->nr, b + n + 4); be32(s->pn, b + n + 8); n += 12;
    for (int i = 0; i < s->nskipped; i++) { memcpy(b + n, s->skipped[i].pub, 32); be32(s->skipped[i].n, b + n + 32); memcpy(b + n + 36, s->skipped[i].mk, 32); n += 68; }
    EVP_Digest(b, (size_t)n, h, NULL, EVP_sha256(), NULL);
    for (int i = 0; i < 32; i++) sprintf(out + 2 * i, "%02x", h[i]);
}
// @end

// @step send
static void encrypt(State *s, const char *text, Msg *m) {
    u8 mk[32], next[32], ad[AD0_LEN + 40];
    kdf_ck(s->cks, mk, next);
    memcpy(m->pub, s->dhs_pub, 32);
    m->pn = s->pn;
    m->n = s->ns;
    memcpy(s->cks, next, 32); // @note The old chain key is overwritten here, and mk is a local variable: after this function returns, the key for this message exists nowhere.
    s->ns++;
    memcpy(ad, AD0, AD0_LEN);
    header(m, ad + AD0_LEN); // @note The header goes in as associated data: it is not hidden, but changing it breaks the check.
    m->ctlen = seal(mk, (const u8 *)text, (int)strlen(text), ad, AD0_LEN + 40, m->ct);
}
// @end

// @step skip
static const char *skip_to(State *t, uint32_t until) {
    if (!t->has_ckr) return NULL;
    if ((uint64_t)t->nr + MAX_SKIP < until) return "too many skipped messages"; // @note The header says how far to skip, and anyone can write a header. Without this limit one forged message could make us compute billions of keys.
    while (t->nr < until) {
        u8 mk[32], next[32];
        kdf_ck(t->ckr, mk, next);
        if (t->nskipped == MAX_STORED) { memmove(t->skipped, t->skipped + 1, (MAX_STORED - 1) * sizeof(Skipped)); t->nskipped--; }
        Skipped *k = &t->skipped[t->nskipped++];
        memcpy(k->pub, t->dhr, 32);
        k->n = t->nr;
        memcpy(k->mk, mk, 32); // @note A skipped key is kept so the late message can still open. Each one is a key that has not been deleted yet, so it weakens forward secrecy until it is used or dropped.
        memcpy(t->ckr, next, 32);
        t->nr++;
    }
    return NULL;
}
// @end

// @step ratchet
static const char *dh_ratchet(State *t, const u8 pub[32]) {
    u8 d[32];
    t->pn = t->ns; t->ns = 0; t->nr = 0;
    memcpy(t->dhr, pub, 32);
    t->has_dhr = 1;
    if (!dh(t->dhs_priv, pub, d)) return "the Diffie-Hellman result is all zeros";
    kdf_rk(t->rk, d, t->rk, t->ckr); // @note First the receiving chain, from our old private key and their new public key.
    t->has_ckr = 1;
    take_fresh(t); // @note Then a brand new key pair of our own. This is what mixes in a secret the thief of an old state never saw.
    if (!dh(t->dhs_priv, pub, d)) return "the Diffie-Hellman result is all zeros";
    kdf_rk(t->rk, d, t->rk, t->cks);
    t->has_cks = 1;
    return NULL;
}
// @end

// @step receive
// Returns NULL and fills plain when the message opens, else the reason. `s` changes only on success.
static const char *decrypt(State *s, const Msg *m, u8 *plain, int *plen) {
    State t = *s; // @note Work on a copy. The real state is replaced only at the very end, and only if the message authenticates.
    u8 ad[AD0_LEN + 40];
    memcpy(ad, AD0, AD0_LEN);
    header(m, ad + AD0_LEN);
    for (int i = 0; i < t.nskipped; i++) {
        if (memcmp(t.skipped[i].pub, m->pub, 32) == 0 && t.skipped[i].n == m->n) {
            *plen = open_(t.skipped[i].mk, m->ct, m->ctlen, ad, sizeof ad, plain);
            if (*plen < 0) return "the check failed";
            memmove(t.skipped + i, t.skipped + i + 1, (size_t)(t.nskipped - i - 1) * sizeof(Skipped)); // @note A stored key is used once and then deleted.
            t.nskipped--;
            *s = t;
            return NULL;
        }
    }
    const char *e;
    if (!t.has_dhr || memcmp(m->pub, t.dhr, 32) != 0) {
        if ((e = skip_to(&t, m->pn)) || (e = dh_ratchet(&t, m->pub))) return e;
    }
    if (m->n < t.nr) return "this message number was already used"; // @note A replay lands here: its key was used and deleted.
    if ((e = skip_to(&t, m->n))) return e;
    u8 mk[32], next[32];
    kdf_ck(t.ckr, mk, next);
    memcpy(t.ckr, next, 32);
    t.nr++;
    *plen = open_(mk, m->ct, m->ctlen, ad, sizeof ad, plain);
    if (*plen < 0) return "the check failed"; // @note A forged message ends here and the caller still holds the old state, untouched.
    *s = t;
    return NULL;
}
// @end

// @step demo
static void line(const char *name, const char *e, const u8 *plain, int plen, const State *s) {
    if (e) printf("%-26s: refused (%s), stored keys %d\n", name, e, s->nskipped);
    else printf("%-26s: opened %.*s, stored keys %d\n", name, plen, plain, s->nskipped);
}

int main(void) {
    u8 sk[32], bob0[32], af[4][32], bf[4][32], bob_pub[32];
    sha("ratchet test shared secret", sk); // stands for the secret X3DH or PQXDH agreed
    for (int i = 0; i < 4; i++) { priv_of("alice", i + 1, af[i]); priv_of("bob", i + 1, bf[i]); }
    priv_of("bob", 0, bob0);
    public_of(bob0, bob_pub);
    State alice, bob;
    init_alice(&alice, sk, bob_pub, af, 4);
    init_bob(&bob, sk, bob0, bf, 4);
    const char *from = "AABBAABA";
    const char *text[] = {"hi bob", "lunch at noon?", "yes, noon works", "see you at the cafe", "on my way", "running 5 minutes late", "no problem", "arrived"};
    Msg first[8], m;
    u8 plain[MAX_CT];
    int plen;
    for (int i = 0; i < 8; i++) {
        int a = from[i] == 'A';
        encrypt(a ? &alice : &bob, text[i], &m);
        decrypt(a ? &bob : &alice, &m, plain, &plen);
        first[i] = m;
        printf("%d %s  pub %02x%02x%02x%02x pn %u n %u  ct %02x%02x%02x%02x  opened: %.*s\n", i + 1, a ? "alice -> bob" : "bob -> alice", m.pub[0], m.pub[1], m.pub[2], m.pub[3], m.pn, m.n, m.ct[0], m.ct[1], m.ct[2], m.ct[3], plen, plain);
    }

    // Alice sends four more. Number 4 arrives first, number 2 never arrives.
    const char *names[] = {"one", "two", "three", "four"};
    Msg later[4];
    for (int i = 0; i < 4; i++) encrypt(&alice, names[i], &later[i]);
    for (int k = 0; k < 3; k++) {
        int i = (int[]){3, 0, 2}[k];
        char name[40];
        snprintf(name, sizeof name, "delivered %s", names[i]);
        const char *e = decrypt(&bob, &later[i], plain, &plen);
        line(name, e, plain, plen, &bob);
    }

    char kept[65], now[65];
    fingerprint(&bob, kept);
    Msg fifth;
    State alice_copy = alice;
    encrypt(&alice_copy, "five", &fifth);
    Msg forged = fifth, changed = fifth, huge = fifth, zero = fifth;
    forged.ct[0] ^= 1;
    changed.n = fifth.n + 1;
    huge.n = 1000000;
    memset(zero.pub, 0, 32);
    zero.pn = 0;
    const char *names2[] = {"replay of three", "replay of message 1", "forged message", "changed number in header", "n = 1000000", "all-zero public key"};
    const Msg *attacks[] = {&later[2], &first[0], &forged, &changed, &huge, &zero};
    for (int i = 0; i < 6; i++) {
        const char *e = decrypt(&bob, attacks[i], plain, &plen);
        char shown[80];
        snprintf(shown, sizeof shown, e ? "refused (%s)" : "ACCEPTED", e);
        fingerprint(&bob, now);
        printf("%-26s: %s, state unchanged: %s\n", names2[i], shown, strcmp(kept, now) == 0 ? "yes" : "NO");
    }
    const char *e = decrypt(&bob, &fifth, plain, &plen);
    line("genuine five", e, plain, plen, &bob);
    return 0;
}
// @end
