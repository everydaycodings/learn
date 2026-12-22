// A non-interactive Schnorr proof of knowing a secret, in the 2048-bit group of RFC 3526 (group 14). OpenSSL 3.0 for big numbers and SHA-256.
// The challenge is made as RFC 8235 section 2.3 says: SHA-256 over g, t, y and the message, each with its length in front as 4 bytes.
#include <openssl/bn.h>
#include <openssl/sha.h>
#include <stdio.h>
#include <string.h>

// @step group
static const char *P_HEX =
    "FFFFFFFF FFFFFFFF C90FDAA2 2168C234 C4C6628B 80DC1CD1"
    "29024E08 8A67CC74 020BBEA6 3B139B22 514A0879 8E3404DD"
    "EF9519B3 CD3A431B 302B0A6D F25F1437 4FE1356D 6D51C245"
    "E485B576 625E7EC6 F44C42E9 A637ED6B 0BFF5CB6 F406B7ED"
    "EE386BFB 5A899FA5 AE9F2411 7C4B1FE6 49286651 ECE45B3D"
    "C2007CB8 A163BF05 98DA4836 1C55D39A 69163FA8 FD24CF5F"
    "83655D23 DCA3AD96 1C62F356 208552BB 9ED52907 7096966D"
    "670C354E 4ABC9804 F1746C08 CA18217C 32905E46 2E36CE3B"
    "E39E772C 180E8603 9B2783A2 EC07A28F B5C55DF0 6F4C52C9"
    "DE2BCBF6 95581718 3995497C EA956AE5 15D22618 98FA0510"
    "15728E5A 8AACAA68 FFFFFFFF FFFFFFFF";  // @note RFC 3526 section 3. A safe prime: p = 2q + 1 with q prime as well.
#define SIZE 256 /* bytes in a 2048-bit number */
static BIGNUM *P, *Q, *G; // @note Q is the prime order of the group we work in, (p - 1) / 2. G = 2 is a square modulo p, because p is 7 modulo 8, so it generates the group of q elements.
static BN_CTX *ctx;

static void setup(void) {
    ctx = BN_CTX_new();
    P = BN_new(); Q = BN_new(); G = BN_new();
    char hex[2 * SIZE + 1];
    size_t k = 0;
    for (const char *c = P_HEX; *c; c++)
        if (*c != ' ') hex[k++] = *c; // the RFC writes the number in groups of 8 digits; the spaces go
    hex[k] = 0;
    BN_hex2bn(&P, hex);
    BN_rshift1(Q, P); // p is odd, so shifting right by one gives (p - 1) / 2
    BN_set_word(G, 2);
}
// @end

// @step random
static BIGNUM *random_scalar(void) {
    BIGNUM *limit = BN_dup(Q), *n = BN_new();
    BN_sub_word(limit, 1);
    BN_rand_range(n, limit); // @note OpenSSL's secure random generator, uniform from 0 to q - 2.
    BN_add_word(n, 1); // @note Shifted to 1 to q - 1, so a zero exponent cannot happen.
    BN_free(limit);
    return n;
}
// @end

// @step challenge
static void put(unsigned char *buf, size_t *n, const BIGNUM *num, const unsigned char *raw, size_t len) {
    if (num) { BN_bn2binpad(num, buf + *n + 4, SIZE); len = SIZE; }
    else memcpy(buf + *n + 4, raw, len);
    buf[*n] = len >> 24; buf[*n + 1] = len >> 16; buf[*n + 2] = len >> 8; buf[*n + 3] = len; // @note The length goes first, so ab+c and a+bc cannot hash alike.
    *n += 4 + len;
}

static BIGNUM *challenge(const BIGNUM *y, const BIGNUM *t, const char *message) {
    unsigned char buf[4 * 4 + 3 * SIZE + 64], digest[32];
    size_t n = 0;
    put(buf, &n, G, NULL, 0); put(buf, &n, t, NULL, 0); put(buf, &n, y, NULL, 0); // @note g, t, y and the message are all inside the hash. Leave out t or y and anyone can forge a proof.
    put(buf, &n, NULL, (const unsigned char *)message, strlen(message));
    SHA256(buf, n, digest);
    BIGNUM *c = BN_bin2bn(digest, 32, NULL);
    BN_mod(c, c, Q, ctx); // @note 256 bits, far below q, so no reduction happens. A cheater has 1 chance in 2^256.
    return c;
}
// @end

// @step prove
static void prove(const BIGNUM *x, const char *message, const BIGNUM *r, BIGNUM *t, BIGNUM *s) {
    BIGNUM *y = BN_new(), *cx = BN_new();
    BN_mod_exp(y, G, x, P, ctx);
    BN_mod_exp(t, G, r, P, ctx); // @note Message 1, made by the prover alone: t = g^r.
    BIGNUM *c = challenge(y, t, message); // @note Message 2 is a hash, so no verifier has to be online.
    BN_mod_mul(cx, c, x, Q, ctx);
    BN_mod_add(s, r, cx, Q, ctx); // @note Message 3: s = r + c*x mod q.
    BN_free(y); BN_free(cx); BN_free(c);
}
// @end

// @step verify
static int in_group(const BIGNUM *a) {
    BIGNUM *e = BN_new();
    BN_mod_exp(e, a, Q, P, ctx);
    int ok = BN_cmp(a, BN_value_one()) > 0 && BN_cmp(a, P) < 0 && BN_is_one(e); // @note Must be a member of the group of q elements, and not 0, 1 or a number outside it.
    BN_free(e);
    return ok;
}

static int verify(const BIGNUM *y, const BIGNUM *t, const BIGNUM *s, const char *message) {
    if (!in_group(y) || !in_group(t)) return 0;
    if (BN_is_negative(s) || BN_cmp(s, Q) >= 0) return 0; // @note s + q would otherwise give a second proof for the same statement.
    BIGNUM *c = challenge(y, t, message), *l = BN_new(), *r = BN_new(), *yc = BN_new();
    BN_mod_exp(l, G, s, P, ctx);
    BN_mod_exp(yc, y, c, P, ctx);
    BN_mod_mul(r, t, yc, P, ctx);
    int ok = BN_cmp(l, r) == 0; // @note Same check as the toy: g^s = t * y^c.
    BN_free(c); BN_free(l); BN_free(r); BN_free(yc);
    return ok;
}
// @end

// @step extract
static BIGNUM *extract(const BIGNUM *c1, const BIGNUM *s1, const BIGNUM *c2, const BIGNUM *s2) {
    BIGNUM *dc = BN_new(), *ds = BN_new(), *inv = BN_new(), *x = BN_new();
    BN_mod_sub(dc, c1, c2, Q, ctx);
    BN_mod_sub(ds, s1, s2, Q, ctx);
    BN_mod_inverse(inv, dc, Q, ctx);
    BN_mod_mul(x, ds, inv, Q, ctx); // @note One r used twice: s1 - s2 = (c1 - c2)*x, so the secret comes out by one division.
    BN_free(dc); BN_free(ds); BN_free(inv);
    return x;
}
// @end

// @step run
static const char *yes(int v) { return v ? "true" : "false"; }

int main(void) {
    setup();
    BIGNUM *x = random_scalar(), *y = BN_new(), *r = random_scalar();
    BIGNUM *t = BN_new(), *s = BN_new(), *t2 = BN_new(), *s2 = BN_new(), *t3 = BN_new(), *s3 = BN_new(), *tmp = BN_new(), *zero = BN_new(), *one = BN_new();
    BN_mod_exp(y, G, x, P, ctx);
    BN_zero(zero); BN_one(one);
    prove(x, "log me in", r, t, s);
    printf("group          : RFC 3526 group 14, p has %d bits, q has %d bits\n", BN_num_bits(P), BN_num_bits(Q));
    BN_mod_exp(tmp, G, Q, P, ctx);
    printf("order of g     : g^q mod p = 1 is %s\n", yes(BN_is_one(tmp)));
    printf("proof          : t and s are %d bytes each\n", SIZE);
    printf("verify         : accepted=%s\n", yes(verify(y, t, s, "log me in")));
    printf("other message  : accepted=%s\n", yes(verify(y, t, s, "log me out")));
    BN_add(tmp, x, one); BN_mod_exp(tmp, G, tmp, P, ctx);
    printf("other key      : accepted=%s\n", yes(verify(tmp, t, s, "log me in")));
    BN_add(tmp, s, one);
    printf("tampered s     : accepted=%s\n", yes(verify(y, t, tmp, "log me in")));
    BN_add(tmp, s, Q);
    printf("s + q          : accepted=%s\n", yes(verify(y, t, tmp, "log me in")));
    printf("t = 0          : accepted=%s\n", yes(verify(y, zero, s, "log me in")));
    printf("y = 1          : accepted=%s\n", yes(verify(one, one, zero, "log me in")));
    prove(x, "log me out", r, t2, s2);
    BIGNUM *c1 = challenge(y, t, "log me in"), *c2 = challenge(y, t2, "log me out");
    BIGNUM *got = extract(c1, s, c2, s2);
    printf("one r twice    : secret recovered=%s\n", yes(BN_cmp(got, x) == 0));
    BIGNUM *r3 = random_scalar();
    prove(x, "log me out", r3, t3, s3);
    BIGNUM *c3 = challenge(y, t3, "log me out");
    BIGNUM *got3 = extract(c1, s, c3, s3);
    printf("fresh r each   : secret recovered=%s\n", yes(BN_cmp(got3, x) == 0));
    return 0;
}
// @end
