// A receiver that checks the tag before it decrypts or looks at padding, and has one error. OpenSSL.
// Build: gcc oracle-fix.c -o oracle-fix -lcrypto
#include <openssl/crypto.h>
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <stdio.h>
#include <string.h>

// @step keys
static const unsigned char ENC_KEY[16] = {0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15}; // @note The encryption key. In real code it comes from a key store, and it is random.
static const char *MAC_KEY = "mac-key-4f9a2c"; // @note A second, separate key for the tag.
static const unsigned char IV[16] = {16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31}; // @note Fixed here so the output can be checked. In real code the IV is fresh and random for every message.
// @end

// Returns the output length, or -1 when OpenSSL rejects the padding while decrypting.
static int aes_cbc(const unsigned char *in, int len, const unsigned char iv[16], int encrypt, int pad, unsigned char *out) {
  int n = 0, m = 0;
  EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
  EVP_CipherInit_ex(c, EVP_aes_128_cbc(), NULL, ENC_KEY, iv, encrypt);
  EVP_CIPHER_CTX_set_padding(c, pad);
  EVP_CipherUpdate(c, out, &n, in, len);
  int ok = EVP_CipherFinal_ex(c, out + n, &m);
  EVP_CIPHER_CTX_free(c);
  return ok ? n + m : -1;
}

// @step tag
static void tag_for(const unsigned char iv[16], const unsigned char *ct, int len, unsigned char tag[32]) {
  unsigned char buf[256];
  memcpy(buf, iv, 16);
  memcpy(buf + 16, ct, (size_t)len); // @note The tag covers the IV and the ciphertext, which are exactly the bytes the receiver is about to act on.
  unsigned int n;
  HMAC(EVP_sha256(), MAC_KEY, (int)strlen(MAC_KEY), buf, (size_t)(16 + len), tag, &n);
}
// @end

// @step seal
static int seal_raw(const unsigned char *ready, int len, unsigned char *wire) {
  memcpy(wire, IV, 16);
  int n = aes_cbc(ready, len, IV, 1, 0, wire + 16); // @note Encrypt first. The input is already a whole number of blocks.
  tag_for(IV, wire + 16, n, wire + 16 + n); // @note Then tag what is sent. The wire is the IV, the ciphertext, then the 32-byte tag.
  return 16 + n + 32;
}

static int seal(const char *message, unsigned char *wire) {
  unsigned char ready[48];
  int len = (int)strlen(message), n = 16 - len % 16; // @note PKCS#7: add N bytes that each have the value N, so the length is a whole number of 16-byte blocks.
  memcpy(ready, message, (size_t)len);
  memset(ready + len, n, (size_t)n);
  return seal_raw(ready, len + n, wire);
}
// @end

// @step open
// Returns the message length, or -1: one failure, whatever went wrong.
static int open_sealed(const unsigned char *wire, int len, unsigned char *plain) {
  if (len < 64 || (len - 48) % 16 != 0) return -1; // @note The shortest valid wire is IV 16 + one block 16 + tag 32. Anything else is refused before any cipher runs.
  int ctlen = len - 48;
  unsigned char want[32];
  tag_for(wire, wire + 16, ctlen, want);
  if (CRYPTO_memcmp(want, wire + len - 32, 32) != 0) return -1; // @note The tag is checked first, with a comparison that takes the same time wherever the two differ.
  return aes_cbc(wire + 16, ctlen, wire, 0, 1, plain); // @note Only a message that passed the tag reaches the cipher and the padding check. Bad padding is the same -1: the reason belongs in a private server log, never in the reply.
}
// @end

static void hex(const unsigned char *b, int n) {
  for (int i = 0; i < n; i++) printf("%02x", b[i]);
  printf("\n");
}

static void report(const char *label, const unsigned char *w, int len) {
  unsigned char plain[256];
  printf("%s : %s\n", label, open_sealed(w, len, plain) < 0 ? "invalid message" : "opened");
}

int main(void) {
  unsigned char wire[256], plain[256];
  int len = seal("PAY 100 TO BOB", wire);
  printf("ciphertext : "); hex(wire + 16, len - 48);
  printf("tag        : "); hex(wire + len - 32, 32);
  int n = open_sealed(wire, len, plain);
  printf("opened     : %.*s\n", n, plain);

  // @step cases
  unsigned char w[256];
  memcpy(w, wire, (size_t)len); w[16] ^= 1; // @note Damage the ciphertext.
  report("bit flipped in the ciphertext", w, len);
  memcpy(w, wire, (size_t)len); w[15] ^= 1; // @note Damage the IV. This is the byte that would turn the padding invalid if the tag did not cover it.
  report("bit flipped in the iv        ", w, len);
  report("tag cut short                ", wire, len - 1);
  report("empty input                  ", wire, 0);
  memcpy(w, wire, (size_t)(len - 32)); w[len - 32] = 'x'; memcpy(w + len - 31, wire + len - 32, 32);
  report("not whole blocks             ", w, len + 1);
  memcpy(w, IV, 16); tag_for(IV, wire, 0, w + 16); // @note Nothing to decrypt. The length rule refuses it, and a valid tag does not change that.
  report("zero blocks, valid tag       ", w, 48);
  unsigned char broken[16] = "PAY 100 TO BOB\0"; // @note A sender who tags a message with broken padding. It still gets the one error.
  int bl = seal_raw(broken, 16, w);
  report("bad padding, valid tag       ", w, bl);
  // @end
  return 0;
}
