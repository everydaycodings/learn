// The same message encoded, hashed and encrypted with OpenSSL (libcrypto).
#include <openssl/evp.h>
#include <openssl/rand.h>
#include <stdio.h>
#include <string.h>

// @step encrypt
// Only the demo below calls this with a nonce it chose itself. Real code calls seal().
// Writes nonce, ciphertext and a 16-byte tag to out, and returns the total length (or -1).
static int seal_with_nonce(const unsigned char key[16], const unsigned char nonce[12], const unsigned char *plain, int n, unsigned char *out) {
    int len = 0, total = 0, ok = 0;
    EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
    memcpy(out, nonce, 12);
    ok = EVP_EncryptInit_ex(c, EVP_aes_128_gcm(), NULL, key, nonce) == 1 && EVP_EncryptUpdate(c, out + 12, &len, plain, n) == 1;
    total = len;
    ok = ok && EVP_EncryptFinal_ex(c, out + 12 + total, &len) == 1;
    total += len;
    ok = ok && EVP_CIPHER_CTX_ctrl(c, EVP_CTRL_GCM_GET_TAG, 16, out + 12 + total) == 1; // @note The 16-byte tag goes after the ciphertext. AES-GCM checks it when it decrypts.
    EVP_CIPHER_CTX_free(c);
    return ok ? 12 + total + 16 : -1;
}
// @end

// @step nonce
static int seal(const unsigned char key[16], const unsigned char *plain, int n, unsigned char *out) {
    unsigned char nonce[12];
    if (RAND_bytes(nonce, 12) != 1) return -1; // @note A fresh random 12-byte nonce for every message. This is the function real code uses.
    return seal_with_nonce(key, nonce, plain, n, out);
}
// @end

// @step open
// Returns the plaintext length, or -1 when the key is wrong or anything changed.
static int unseal(const unsigned char key[16], const unsigned char *blob, int blen, unsigned char *out) {
    int len = 0, total = 0, ok = 0;
    EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
    ok = EVP_DecryptInit_ex(c, EVP_aes_128_gcm(), NULL, key, blob) == 1 && EVP_DecryptUpdate(c, out, &len, blob + 12, blen - 28) == 1;
    total = len;
    ok = ok && EVP_CIPHER_CTX_ctrl(c, EVP_CTRL_GCM_SET_TAG, 16, (void *)(blob + blen - 16)) == 1;
    ok = ok && EVP_DecryptFinal_ex(c, out + total, &len) == 1; // @note Needs the right key, and the tag must match, or this fails and the output must be thrown away.
    EVP_CIPHER_CTX_free(c);
    return ok ? total + len : -1;
}
// @end

static void print_hex(const unsigned char *b, int n) {
    for (int i = 0; i < n; i++) printf("%02x", b[i]);
    printf("\n");
}

int main(void) {
    const unsigned char message[] = "Hi Bob";
    const int n = 6;

    // @step encode
    char encoded[16];
    EVP_EncodeBlock((unsigned char *)encoded, message, n); // @note Encoding: a different spelling of the same bytes. There is no key anywhere.
    unsigned char decoded[16];
    int dlen = EVP_DecodeBlock(decoded, (unsigned char *)encoded, (int)strlen(encoded)); // @note Anyone can undo it. This text has no = signs, so the length is exact. (OpenSSL counts = signs as bytes: subtract them.)
    // @end

    // @step hash
    unsigned char digest[32];
    unsigned int dl = 0;
    EVP_Digest(message, n, digest, &dl, EVP_sha256(), NULL); // @note Hashing: 32 bytes written as 64 hex characters. There is no function that goes back.
    unsigned char again[32];
    EVP_Digest(message, n, again, &dl, EVP_sha256(), NULL);
    // @end

    // @step show
    unsigned char key[16], fixed_nonce[12] = {0}, blob[64], plain[64], zero_key[16] = {0};
    for (int i = 0; i < 16; i++) key[i] = (unsigned char)i; // @note A demo key, printed on this page, so it protects nothing. Real keys come from a secure random generator.
    fixed_nonce[11] = 1; // @note Fixed ONLY so the output below is the same every run. Never choose nonces like this in real code.
    printf("message    : %s\n", message);
    printf("encoded    : %s\n", encoded);
    printf("decoded    : %.*s (no key needed)\n", dlen, decoded);
    printf("hashed     : ");
    print_hex(digest, 32);
    printf("hash again : %s\n", memcmp(digest, again, 32) == 0 ? "same" : "different");
    int blen = seal_with_nonce(key, fixed_nonce, message, n, blob);
    printf("encrypted  : ");
    print_hex(blob, blen);
    int plen = unseal(key, blob, blen, plain);
    printf("right key  : %.*s\n", plen, plain);
    printf("wrong key  : %s\n", unseal(zero_key, blob, blen, plain) < 0 ? "rejected" : "opened");
    unsigned char b1[64], b2[64];
    seal(key, message, n, b1);
    seal(key, message, n, b2);
    printf("two real seals differ : %s\n", memcmp(b1, b2, (size_t)blen) != 0 ? "yes" : "no");
    // @end
    return 0;
}
