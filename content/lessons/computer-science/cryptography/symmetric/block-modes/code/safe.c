// Day-to-day use: seal and open a record with AES-256-GCM (OpenSSL EVP).
// Build: gcc safe.c -o safe -lcrypto
#include <openssl/evp.h>
#include <openssl/rand.h>
#include <stdio.h>
#include <string.h>

static unsigned char key[32];

// @step seal
// out = nonce(12) || ciphertext || tag(16). Returns its length, or -1.
static int seal(const char *rid, const unsigned char *pt, int len, unsigned char *out) {
  int n, total;
  if (RAND_bytes(out, 12) != 1) return -1;  // @note A fresh random nonce for every message. Reusing one with the same key breaks GCM.
  EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
  EVP_EncryptInit_ex(c, EVP_aes_256_gcm(), NULL, key, out);
  EVP_EncryptUpdate(c, NULL, &n, (const unsigned char *)rid, (int)strlen(rid));  // @note A NULL output means "this is AAD". The record id is authenticated, not encrypted.
  EVP_EncryptUpdate(c, out + 12, &n, pt, len);
  total = n;
  EVP_EncryptFinal_ex(c, out + 12 + total, &n);
  EVP_CIPHER_CTX_ctrl(c, EVP_CTRL_GCM_GET_TAG, 16, out + 12 + total);  // @note Always take the full 16-byte tag.
  EVP_CIPHER_CTX_free(c);
  return 12 + total + 16;
}
// @end

// @step open
// Returns the plaintext length, or -1 when the record is rejected.
static int open_sealed(const char *rid, const unsigned char *blob, int len, unsigned char *out) {
  if (len < 12 + 16) return -1;  // @note Reject truncated input first. A short blob cannot hold a full tag.
  int n, total, ok;
  EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
  EVP_DecryptInit_ex(c, EVP_aes_256_gcm(), NULL, key, blob);
  EVP_DecryptUpdate(c, NULL, &n, (const unsigned char *)rid, (int)strlen(rid));
  EVP_DecryptUpdate(c, out, &n, blob + 12, len - 28);
  total = n;
  EVP_CIPHER_CTX_ctrl(c, EVP_CTRL_GCM_SET_TAG, 16, (void *)(blob + len - 16));
  ok = EVP_DecryptFinal_ex(c, out + total, &n);  // @note Final is where the tag is checked. Only trust the output when this returns 1.
  EVP_CIPHER_CTX_free(c);
  return ok == 1 ? total : -1;
}
// @end

int main(void) {
  // @step key
  // In production the key comes from a KMS or secret manager, never from source code.
  if (RAND_bytes(key, sizeof key) != 1) return 1;  // @note 32 random bytes from the operating system. This is the only secret.
  // @end

  unsigned char blob[128], plain[128];
  const char *msg = "PAY 100 TO ALICE";
  int len = seal("record:7", (const unsigned char *)msg, (int)strlen(msg), blob);
  int n = open_sealed("record:7", blob, len, plain);
  if (len < 0 || n < 0) return 1;
  printf("opened: %.*s\n", n, plain);

  // @step tamper
  unsigned char forged[128];
  memcpy(forged, blob, (size_t)len);
  forged[14] ^= 1;  // @note Flip one bit of the ciphertext.
  if (open_sealed("record:7", forged, len, plain) < 0) printf("tampered: rejected\n");
  if (open_sealed("record:8", blob, len, plain) < 0) printf("tampered: rejected\n");  // @note A valid blob moved to another record also fails.
  // @end
  return 0;
}
