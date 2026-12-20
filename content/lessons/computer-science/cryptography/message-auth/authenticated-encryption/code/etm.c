// Encrypt-then-MAC from two parts: AES-128-CTR for secrecy, HMAC-SHA-256 for the seal. OpenSSL.
// Build: gcc etm.c -o etm -lcrypto
#include <openssl/crypto.h>
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

// @step key
static const unsigned char ENC_KEY[16] = {0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15}; // @note The encryption key. In real code it comes from a key store, and it is random.
static const char *MAC_KEY = "mac-key-4f9a2c"; // @note A second, separate key for the seal. Never use one key for both jobs.
// @end

static void ctr(const unsigned char *in, int len, const unsigned char nonce[12], unsigned char *out) {
  unsigned char iv[16] = {0};
  memcpy(iv, nonce, 12);
  iv[15] = 1; // @note CTR starts from the 12-byte nonce followed by a 4-byte counter that starts at 1.
  int n;
  EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
  EVP_EncryptInit_ex(c, EVP_aes_128_ctr(), NULL, ENC_KEY, iv);
  EVP_EncryptUpdate(c, out, &n, in, len); // @note XOR with the keystream. Encrypting and decrypting are the same call.
  EVP_CIPHER_CTX_free(c);
}

// @step cover
static void tag_for(const char *header, const unsigned char nonce[12], const unsigned char *ct, int len, unsigned char tag[32]) {
  unsigned char buf[256], *p = buf;
  size_t hl = strlen(header);
  memcpy(p, header, hl); p += hl;
  memcpy(p, nonce, 12); p += 12;
  memcpy(p, ct, (size_t)len); p += len; // @note Everything the receiver will act on: the header, the nonce, the ciphertext and both lengths.
  for (int i = 7; i >= 0; i--) *p++ = (unsigned char)((uint64_t)hl >> (8 * i));
  for (int i = 7; i >= 0; i--) *p++ = (unsigned char)((uint64_t)len >> (8 * i));
  unsigned int n;
  HMAC(EVP_sha256(), MAC_KEY, (int)strlen(MAC_KEY), buf, (size_t)(p - buf), tag, &n);
}
// @end

// @step seal
static void seal(const char *header, const unsigned char nonce[12], const unsigned char *pt, int len, unsigned char *ct, unsigned char tag[32]) {
  ctr(pt, len, nonce, ct); // @note Encrypt first.
  tag_for(header, nonce, ct, len, tag); // @note Then seal what was sent, not what was meant. The tag is over the ciphertext.
}
// @end

// @step open
static int open_sealed(const char *header, const unsigned char nonce[12], const unsigned char *ct, int len, const unsigned char tag[32], unsigned char *pt) {
  unsigned char want[32];
  tag_for(header, nonce, ct, len, want);
  if (CRYPTO_memcmp(want, tag, 32) != 0) return -1; // @note Check the seal first, with a comparison that takes the same time wherever the two differ.
  ctr(ct, len, nonce, pt); // @note Only now is it safe to decrypt. A forged message never reaches the cipher.
  return 0;
}
// @end

static void hex(const unsigned char *b, int n) {
  for (int i = 0; i < n; i++) printf("%02x", b[i]);
  printf("\n");
}

int main(void) {
  const char *header = "v1|row=17";
  unsigned char nonce[12] = {0x20, 0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27, 0x28, 0x29, 0x2a, 0x2b}; // @note Fixed here so the output can be checked. In real code it is fresh for every message.
  const unsigned char *msg = (const unsigned char *)"PAY 100 TO ALICE";
  unsigned char ct[16], tag[32], plain[17] = {0};
  seal(header, nonce, msg, 16, ct, tag);
  printf("header     : %s\n", header);
  printf("nonce      : "); hex(nonce, 12);
  printf("ciphertext : "); hex(ct, 16);
  printf("tag        : "); hex(tag, 32);
  if (open_sealed(header, nonce, ct, 16, tag, plain) != 0) return 1;
  printf("opened     : %s\n", plain);

  // @step tamper
  unsigned char edited[16];
  memcpy(edited, ct, 16);
  edited[0] ^= 1; // @note Flip one bit of the ciphertext.
  if (open_sealed(header, nonce, edited, 16, tag, plain) != 0) printf("edited ciphertext : rejected\n"); // @note A flipped bit, and a different header over the same ciphertext. Both are covered by the tag.
  if (open_sealed("v1|row=42", nonce, ct, 16, tag, plain) != 0) printf("edited header     : rejected\n");
  // @end
  return 0;
}
