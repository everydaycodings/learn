#include <openssl/bn.h>
#include <openssl/crypto.h>
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static const char CHANNEL_KEY[] = "key shared by the owner and the server";
static BN_CTX *ctx;

typedef struct { BIGNUM *n, *n2, *lam, *mu; } Key;

// @step keygen
static void keygen(Key *k) {
    BIGNUM *p = BN_new(), *q = BN_new(), *p1 = BN_new(), *q1 = BN_new(), *phi = BN_new(), *g = BN_new();
    k->n = BN_new(); k->n2 = BN_new(); k->lam = BN_new(); k->mu = BN_new();
    do {
        BN_generate_prime_ex(p, 1024, 0, NULL, NULL, NULL);  // @note OpenSSL finds a random 1024-bit prime and checks it. Writing your own prime search is a mistake.
        BN_generate_prime_ex(q, 1024, 0, NULL, NULL, NULL);
        BN_mul(k->n, p, q, ctx);
    } while (BN_cmp(p, q) == 0 || BN_num_bits(k->n) != 2048);  // @note 2048 bits: about 112 bits of security, the smallest size current guidance accepts.
    BN_sub(p1, p, BN_value_one());
    BN_sub(q1, q, BN_value_one());
    BN_mul(phi, p1, q1, ctx);
    BN_gcd(g, k->n, phi, ctx);
    if (!BN_is_one(g)) { fprintf(stderr, "bad primes\n"); exit(1); }
    BN_gcd(g, p1, q1, ctx);
    BN_div(k->lam, NULL, phi, g, ctx);
    BN_mod_inverse(k->mu, k->lam, k->n, ctx);
    BN_sqr(k->n2, k->n, ctx);
    BN_free(p); BN_free(q); BN_free(p1); BN_free(q1); BN_free(phi); BN_free(g);
}
// @end

// @step encrypt
static int encrypt(const Key *k, const BIGNUM *m, BIGNUM *c) {
    if (BN_is_negative(m) || BN_cmp(m, k->n) >= 0) return 0;  // @note A number of n or more would wrap round and decrypt as something else.
    BIGNUM *r = BN_new(), *g = BN_new(), *t = BN_new();
    do {
        BN_priv_rand_range(r, k->n);  // @note A fresh random r each time, from OpenSSL's secure random source.
        BN_gcd(g, r, k->n, ctx);
    } while (BN_is_zero(r) || !BN_is_one(g));
    BN_mod_exp(t, r, k->n, k->n2, ctx);
    BN_mul(c, m, k->n, ctx);
    BN_add_word(c, 1);
    BN_mod_mul(c, c, t, k->n2, ctx);
    BN_free(r); BN_free(g); BN_free(t);
    return 1;
}
// @end

// @step add
static void add(const Key *k, BIGNUM *out, const BIGNUM *c1, const BIGNUM *c2) {
    BN_mod_mul(out, c1, c2, k->n2, ctx);
}
// @end

// @step decrypt
static int decrypt(const Key *k, const BIGNUM *c, BIGNUM *m) {
    BIGNUM *g = BN_new();
    BN_gcd(g, c, k->n, ctx);
    int ok = !BN_is_zero(c) && !BN_is_negative(c) && BN_cmp(c, k->n2) < 0 && BN_is_one(g);  // @note Zero, or a multiple of p or q, is not a valid ciphertext. Refuse it before doing sums with it.
    if (ok) {
        BN_mod_exp(m, c, k->lam, k->n2, ctx);
        BN_sub_word(m, 1);
        BN_div(m, NULL, m, k->n, ctx);
        BN_mod_mul(m, m, k->mu, k->n, ctx);
    }
    BN_free(g);
    return ok;
}
// @end

// @step tag
static void tag(const BIGNUM *c, unsigned char out[32]) {
    char *s = BN_bn2dec(c);
    unsigned int len = 32;
    HMAC(EVP_sha256(), CHANNEL_KEY, strlen(CHANNEL_KEY), (unsigned char *)s, strlen(s), out, &len);  // @note A MAC over the exact ciphertext. It stops changes in transit; it cannot prove the server added honestly.
    OPENSSL_free(s);
}

static int accept(const BIGNUM *c, const unsigned char t[32]) {
    unsigned char mine[32];
    tag(c, mine);
    return CRYPTO_memcmp(mine, t, 32) == 0;  // @note Constant-time comparison of the two tags.
}
// @end

int main(void) {
    ctx = BN_CTX_new();
    Key k;
    keygen(&k);
    printf("modulus n: %d bits, ciphertext: at most %d bytes\n", BN_num_bits(k.n), (BN_num_bits(k.n2) + 7) / 8);
    BIGNUM *m = BN_new(), *a = BN_new(), *b = BN_new(), *s = BN_new(), *x = BN_new(), *y = BN_new(), *mauled = BN_new(), *out = BN_new();
    BN_set_word(m, 123456); encrypt(&k, m, a);
    BN_set_word(m, 654321); encrypt(&k, m, b);
    add(&k, s, a, b);
    unsigned char t[32];
    tag(s, t);
    decrypt(&k, s, out);
    char *d = BN_bn2dec(out);
    printf("sum decrypts to %s\n", d);
    OPENSSL_free(d);
    BN_set_word(m, 5); encrypt(&k, m, x); encrypt(&k, m, y);
    printf("same message twice, same ciphertext: %s\n", BN_cmp(x, y) == 0 ? "true" : "false");
    BN_set_word(m, 1000); encrypt(&k, m, x);
    add(&k, mauled, s, x);
    decrypt(&k, mauled, out);
    d = BN_bn2dec(out);
    printf("mauled result without a tag decrypts to %s\n", d);
    OPENSSL_free(d);
    printf("mauled result with a tag: %s\n", accept(mauled, t) ? "accepted" : "refused");
    printf("untouched result with a tag: %s\n", accept(s, t) ? "accepted" : "refused");
    BN_add_word(BN_copy(m, k.n), 5);
    printf("message n + 5 refused: %s\n", encrypt(&k, m, x) ? "no" : "yes");
    BN_zero(m);
    printf("ciphertext 0 refused: %s\n", decrypt(&k, m, out) ? "no" : "yes");
    return 0;
}
