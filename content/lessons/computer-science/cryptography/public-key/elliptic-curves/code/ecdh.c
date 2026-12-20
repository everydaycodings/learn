// P-256 key agreement with OpenSSL 3. Build: gcc ecdh.c -lcrypto
// The private keys are the ones in RFC 5903 section 8.1, so the answer can be checked against the RFC. Real keys come from a random generator.
#include <openssl/core_names.h>
#include <openssl/ec.h>
#include <openssl/obj_mac.h>
#include <openssl/evp.h>
#include <openssl/param_build.h>
#include <stdio.h>
#include <string.h>

static const char *ALICE = "C88F01F510D9AC3F70A292DAA2316DE544E9AAB8AFE84049C62A9C57862D1433";
static const char *BOB = "C6EF9C5D78AE012A011164ACB397CE2088685D8F06BF9BE0B283AB46476BEE53";

static void hexprint(const char *label, const unsigned char *b, size_t n) {
    printf("%s", label);
    for (size_t i = 0; i < n; i++) printf("%02x", b[i]);
    printf("\n");
}

static void unhex(const char *h, unsigned char *out) {
    for (int i = 0; i < 32; i++) sscanf(h + 2 * i, "%2hhx", &out[i]);
}

// Build a key from a private number and/or a public point. NULL means "not given".
static EVP_PKEY *make_key(const unsigned char *priv, const unsigned char *pub) {
    OSSL_PARAM_BLD *bld = OSSL_PARAM_BLD_new();
    OSSL_PARAM_BLD_push_utf8_string(bld, OSSL_PKEY_PARAM_GROUP_NAME, "prime256v1", 0); // @note P-256 under its OpenSSL name. The name picks all its numbers.
    BIGNUM *d = NULL;
    unsigned char own[65];
    if (priv) {
        d = BN_bin2bn(priv, 32, NULL); // @note The private key is just a number.
        EC_GROUP *grp = EC_GROUP_new_by_curve_name(NID_X9_62_prime256v1);
        EC_POINT *q = EC_POINT_new(grp);
        EC_POINT_mul(grp, q, d, NULL, NULL, NULL); // @note Hop the generator d times to get the public point. This one call is the whole idea of the lesson.
        EC_POINT_point2oct(grp, q, POINT_CONVERSION_UNCOMPRESSED, own, 65, NULL);
        EC_POINT_free(q); EC_GROUP_free(grp);
        OSSL_PARAM_BLD_push_BN(bld, OSSL_PKEY_PARAM_PRIV_KEY, d);
        pub = own;
    }
    if (pub) OSSL_PARAM_BLD_push_octet_string(bld, OSSL_PKEY_PARAM_PUB_KEY, pub, 65);
    OSSL_PARAM *params = OSSL_PARAM_BLD_to_param(bld);
    EVP_PKEY_CTX *ctx = EVP_PKEY_CTX_new_from_name(NULL, "EC", NULL);
    EVP_PKEY *key = NULL;
    EVP_PKEY_fromdata_init(ctx);
    if (EVP_PKEY_fromdata(ctx, &key, priv ? EVP_PKEY_KEYPAIR : EVP_PKEY_PUBLIC_KEY, params) <= 0) key = NULL; // @note Loading a public point checks that it is on the curve, and fails if not.
    EVP_PKEY_CTX_free(ctx); OSSL_PARAM_free(params); OSSL_PARAM_BLD_free(bld); BN_free(d);
    return key;
}

static size_t public_point(EVP_PKEY *key, unsigned char out[65]) {
    size_t n = 0;
    EVP_PKEY_get_octet_string_param(key, OSSL_PKEY_PARAM_PUB_KEY, out, 65, &n); // @note The standard way to send a point: 04, then x and y as 32 bytes each, 65 bytes in all.
    return n;
}

static size_t agree(EVP_PKEY *mine, EVP_PKEY *theirs, unsigned char out[32]) {
    size_t n = 32;
    EVP_PKEY_CTX *ctx = EVP_PKEY_CTX_new(mine, NULL);
    EVP_PKEY_derive_init(ctx);
    EVP_PKEY_derive_set_peer(ctx, theirs); // @note Hop the other side's point our private-key times.
    EVP_PKEY_derive(ctx, out, &n); // @note Only the x coordinate comes back, 32 bytes.
    EVP_PKEY_CTX_free(ctx);
    return n;
}

int main(void) {
    unsigned char a_priv[32], b_priv[32], a_pub[65], b_pub[65], sa[32], sb[32];
    unhex(ALICE, a_priv); unhex(BOB, b_priv);
    // @step keys
    EVP_PKEY *alice = make_key(a_priv, NULL), *bob = make_key(b_priv, NULL); // @note From a private number, make_key finds the public point and builds the key.
    public_point(alice, a_pub); public_point(bob, b_pub);
    hexprint("alice public x: ", a_pub + 1, 32);
    hexprint("bob public x  : ", b_pub + 1, 32);
    // @end

    // @step agree
    EVP_PKEY *alice_pub = make_key(NULL, a_pub), *bob_pub = make_key(NULL, b_pub); // @note Rebuild each side's view of the other from the 65 bytes that were sent.
    agree(alice, bob_pub, sa); // @note Alice's private key with Bob's public point.
    agree(bob, alice_pub, sb); // @note Bob does the same with Alice's point and lands on the same place.
    hexprint("alice secret  : ", sa, 32);
    hexprint("bob secret    : ", sb, 32);
    printf("match         : %s\n", memcmp(sa, sb, 32) == 0 ? "True" : "False");
    // @end

    // @step validate
    unsigned char bad[65];
    memcpy(bad, b_pub, 65);
    bad[64] ^= 1; // @note Change the last bit of y. The point no longer lies on the curve.
    if (make_key(NULL, bad) == NULL) printf("off-curve     : rejected\n"); // @note A good library says no here. Code that skips this check is open to the invalid-curve attack.
    // @end
    return 0;
}
