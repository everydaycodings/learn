// SHA-3 and SHAKE with OpenSSL 3. Build: gcc -o shake shake.c -lcrypto
#include <openssl/evp.h>
#include <stdio.h>
#include <string.h>

static void hex(const unsigned char *b, size_t n, char *out) {
    for (size_t i = 0; i < n; i++) sprintf(out + 2 * i, "%02x", b[i]);
}

static void shake128(const unsigned char *data, size_t len, unsigned char *out, size_t out_len) {
    EVP_MD_CTX *ctx = EVP_MD_CTX_new();
    EVP_DigestInit_ex(ctx, EVP_shake128(), NULL);
    EVP_DigestUpdate(ctx, data, len);
    EVP_DigestFinalXOF(ctx, out, out_len); // @note SHAKE128 lets you ask for any length: this call fills out_len bytes.
    EVP_MD_CTX_free(ctx);
}

// @step join
static void tag(const char *p1, const char *p2, int prefix, unsigned char out[16]) {
    unsigned char data[64];
    size_t n = 0;
    const char *parts[2] = {p1, p2};
    for (int i = 0; i < 2; i++) {
        size_t l = strlen(parts[i]);
        if (prefix) data[n++] = (unsigned char)l; // @note With prefix: each part is stored with its length first, so the boundaries count.
        memcpy(data + n, parts[i], l);
        n += l;
    }
    shake128(data, n, out, 16);
}
// @end

int main(void) {
    char h[65];
    // @step fixed
    unsigned char sum[32];
    unsigned int sl = 0;
    EVP_Digest("abc", 3, sum, &sl, EVP_sha3_256(), NULL); // @note A fixed-size hash: always 32 bytes.
    hex(sum, 32, h);
    printf("sha3-256 abc : %s\n", h);
    // @end

    // @step xof
    unsigned char lng[32], sht[16];
    shake128((const unsigned char *)"abc", 3, lng, 32);
    shake128((const unsigned char *)"abc", 3, sht, 16); // @note The same input, 16 bytes.
    hex(lng, 32, h);
    printf("shake128 32  : %s\n", h);
    hex(sht, 16, h);
    printf("shake128 16  : %s\n", h);
    printf("prefix       : %s\n", memcmp(lng, sht, 16) == 0 ? "yes" : "no"); // @note The short output is the start of the long one. Ask for 16 and 32 bytes and the first 16 are identical, so never treat them as two separate keys.
    // @end

    unsigned char t1[16], t2[16];
    tag("ab", "c", 0, t1);
    tag("a", "bc", 0, t2);
    printf("ab|c, a|bc joined  : %s\n", memcmp(t1, t2, 16) == 0 ? "same" : "different"); // @note Plain joining: ab+c and a+bc are the same bytes, so the same tag. An attacker can move the boundary.
    tag("ab", "c", 1, t1);
    tag("a", "bc", 1, t2);
    printf("with lengths       : %s\n", memcmp(t1, t2, 16) == 0 ? "same" : "different"); // @note With lengths the two inputs differ. SP 800-185 standardises this idea as TupleHash.
    return 0;
}
