// ECB, CBC and CTR written by hand on top of ONE AES block call (OpenSSL EVP).
// Build: gcc modes.c -o modes -lcrypto
#include <openssl/evp.h>
#include <stdio.h>
#include <string.h>

static const unsigned char KEY[16] = {0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15};
static const unsigned char IV[16] = {16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31};
static const unsigned char NONCE[12] = {32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43};
static const unsigned char TEXT[48] = "PAY 100 TO ALICEPAY 100 TO ALICEPAY 900 TO MALLO"; // three blocks

// @step block
static void block(const unsigned char in[16], unsigned char out[16]) {
  EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
  int n;
  if (!c || !EVP_EncryptInit_ex(c, EVP_aes_128_ecb(), NULL, KEY, NULL)) abort();  // @note ECB on one block is just "AES on 16 bytes". Never use ECB for more than that.
  EVP_CIPHER_CTX_set_padding(c, 0);  // @note Without this OpenSSL appends a padding block.
  if (!EVP_EncryptUpdate(c, out, &n, in, 16) || n != 16) abort();
  EVP_CIPHER_CTX_free(c);
}
// @end

static void xor_into(unsigned char *dst, const unsigned char *a, const unsigned char *b, size_t n) {
  for (size_t i = 0; i < n; i++) dst[i] = a[i] ^ b[i];  // @note n may be under 16 for a short last CTR block.
}

// @step ecb
static void ecb(const unsigned char *in, unsigned char *out, size_t len) {
  for (size_t i = 0; i < len; i += 16) block(in + i, out + i);  // @note Every block is encrypted alone, so equal plaintext blocks give equal ciphertext blocks.
}
// @end

// @step cbc
static void cbc(const unsigned char *in, unsigned char *out, size_t len) {
  const unsigned char *prev = IV;
  for (size_t i = 0; i < len; i += 16) {
    unsigned char x[16];
    xor_into(x, in + i, prev, 16);  // @note Mix in the previous ciphertext block first. This chaining hides repeats.
    block(x, out + i);
    prev = out + i;
  }  // @note Whole blocks only. Real data needs padding (PKCS#7), and CBC alone does not detect tampering.
}
// @end

// @step ctr
static void ctr(const unsigned char *in, unsigned char *out, size_t len) {
  unsigned char counter[16], ks[16];
  memcpy(counter, NONCE, 12);  // @note 12-byte nonce plus a 32-bit counter. The counter starts at 1.
  for (size_t i = 0; i < len; i += 16) {
    unsigned int n = (unsigned int)(i / 16 + 1);
    counter[12] = n >> 24; counter[13] = n >> 16; counter[14] = n >> 8; counter[15] = n;
    block(counter, ks);  // @note We encrypt the counter, not the data, and XOR the result in. No padding, any length.
    xor_into(out + i, in + i, ks, len - i < 16 ? len - i : 16);
  }
}
// @end

static void show(const char *name, const unsigned char *b, size_t len) {
  printf("%s ", name);
  for (size_t i = 0; i < len; i++) printf("%02x", b[i]);
  printf("\n");
}

int main(void) {
  // @step main
  unsigned char out[48];
  ecb(TEXT, out, 48); show("ecb", out, 48);  // @note The first two 16-byte groups are identical, because the first two plaintext blocks are.
  cbc(TEXT, out, 48); show("cbc", out, 48);
  ctr(TEXT, out, 48); show("ctr", out, 48);
  // @end
  return 0;
}
