// ChaCha20-Poly1305 with OpenSSL's EVP interface.
#include <openssl/evp.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

// @step setup
// The test values from RFC 8439 section 2.8.2, so the output can be compared with the standard.
// In a real program the key comes from RAND_bytes() and every message gets 12 fresh random bytes.
static uint8_t key[32]; // @note 32 bytes. The only secret in the program.
static const uint8_t nonce[12] = {0x07, 0, 0, 0, 0x40, 0x41, 0x42, 0x43, 0x44, 0x45, 0x46, 0x47}; // @note 12 bytes. Not secret, but it must never repeat under one key.
static const uint8_t aad[12] = {0x50, 0x51, 0x52, 0x53, 0xc0, 0xc1, 0xc2, 0xc3, 0xc4, 0xc5, 0xc6, 0xc7}; // @note Associated data: sent in the clear but protected by the tag.

// Returns the message length, or -1 if the tag does not match.
static int run(int encrypt, const uint8_t *nonce, const uint8_t *aad, int aad_len, const uint8_t *in, int len, uint8_t *out, uint8_t tag[16]) {
    EVP_CIPHER_CTX *ctx = EVP_CIPHER_CTX_new();
    int n = 0, total = 0, ok = 1;
    EVP_CipherInit_ex(ctx, EVP_chacha20_poly1305(), NULL, key, nonce, encrypt); // @note The cipher is chosen by name. The nonce is 12 bytes by default.
    if (aad_len) EVP_CipherUpdate(ctx, NULL, &n, aad, aad_len); // @note A call with no output buffer feeds in associated data.
    if (!encrypt) EVP_CIPHER_CTX_ctrl(ctx, EVP_CTRL_AEAD_SET_TAG, 16, tag); // @note On the way in, the tag goes in before the final call.
    EVP_CipherUpdate(ctx, out, &n, in, len);
    total = n;
    ok = EVP_CipherFinal_ex(ctx, out + total, &n) > 0; // @note Returns 0 or less if the tag does not match.
    if (encrypt) EVP_CIPHER_CTX_ctrl(ctx, EVP_CTRL_AEAD_GET_TAG, 16, tag);
    EVP_CIPHER_CTX_free(ctx);
    return ok ? total : -1;
}
static void print_hex(const char *label, const uint8_t *b, int n) {
    printf("%s ", label);
    for (int i = 0; i < n; i++) printf("%02x", b[i]);
    printf("\n");
}
// @end

int main(void) {
    for (int i = 0; i < 32; i++) key[i] = (uint8_t)(0x80 + i);
    const char *message = "Ladies and Gentlemen of the class of '99: If I could offer you only one tip for the future, sunscreen would be it.";
    int len = (int)strlen(message);
    uint8_t ct[128], tag[16], back[128];

    // @step seal
    run(1, nonce, aad, 12, (const uint8_t *)message, len, ct, tag);
    print_hex("ciphertext:", ct, len);
    print_hex("tag:", tag, 16); // @note Poly1305 over the associated data and the ciphertext. RFC 8439 gives 1ae10b59...0691 for this input.
    // @end

    // @step open
    int got = run(0, nonce, aad, 12, ct, len, back, tag); // @note Checks the tag first, and only then reports the message as good.
    printf("opened: %.*s\n", got, (const char *)back);
    // @end

    // @step tamper
    uint8_t forged[128];
    memcpy(forged, ct, (size_t)len);
    forged[0] ^= 1; // @note Flip one bit of the ciphertext.
    if (run(0, nonce, aad, 12, forged, len, back, tag) < 0) printf("tampered: rejected\n"); // @note Any change to ciphertext, tag, nonce or associated data ends up here.
    if (run(0, nonce, (const uint8_t *)"other", 5, ct, len, back, tag) < 0) printf("wrong associated data: rejected\n");
    // @end

    // @step reuse
    // The mistake. Two different messages sealed under the same key and the same nonce.
    const char *p1 = "meet me at the bridge at nine", *p2 = "the vault opens at midnight!!";
    uint8_t c1[32], c2[32], t1[16], t2[16], x[32], same = 1;
    run(1, nonce, NULL, 0, (const uint8_t *)p1, 29, c1, t1); // @note Same key, same nonce: the same keystream is XORed into both messages.
    run(1, nonce, NULL, 0, (const uint8_t *)p2, 29, c2, t2);
    for (int i = 0; i < 29; i++) {
        x[i] = c1[i] ^ c2[i]; // @note The keystream cancels. What is left is the first message XOR the second.
        same &= x[i] == (uint8_t)(p1[i] ^ p2[i]);
    }
    printf("xor of ciphertexts equals xor of messages: %s\n", same ? "true" : "false");
    for (int i = 0; i < 29; i++) x[i] ^= (uint8_t)p1[i]; // @note Anyone who guesses or knows one message reads the other.
    printf("second message from the first: %.29s\n", (const char *)x);
    // @end
    return 0;
}
