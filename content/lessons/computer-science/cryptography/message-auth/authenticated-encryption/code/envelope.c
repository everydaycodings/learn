// A stored record: version byte, key id, nonce, ciphertext and tag, sealed with AES-256-GCM (OpenSSL EVP).
// Build: gcc envelope.c -o envelope -lcrypto
#include <openssl/evp.h>
#include <openssl/rand.h>
#include <stdio.h>
#include <string.h>

#define VERSION 1 // @note The first byte of every record. When the format changes, old and new records can be told apart.

// @step key
// In production the keys come from a KMS or secret manager, never from source code.
static unsigned char key7[32]; // @note A key ring with one entry: key id 7. A new key gets a new id, so old records still open while new ones use the new key.
// @end

// @step seal
// Returns the record length: header(2) || nonce(12) || ciphertext || tag(16).
static int seal(unsigned char key_id, const char *context, const unsigned char *pt, int len, unsigned char *out) {
  int n, total;
  out[0] = VERSION; out[1] = key_id; // @note The header is stored in the open. It tells the reader how to open the record.
  if (RAND_bytes(out + 2, 12) != 1) return -1; // @note A fresh random nonce for every record. Safe for up to 2^32 records per key.
  EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
  EVP_EncryptInit_ex(c, EVP_aes_256_gcm(), NULL, key7, out + 2);
  EVP_EncryptUpdate(c, NULL, &n, out, 2); // @note The header and the context (which row this belongs to) are sealed too, though neither is encrypted.
  EVP_EncryptUpdate(c, NULL, &n, (const unsigned char *)context, (int)strlen(context));
  EVP_EncryptUpdate(c, out + 14, &n, pt, len);
  total = n;
  EVP_EncryptFinal_ex(c, out + 14 + total, &n);
  EVP_CIPHER_CTX_ctrl(c, EVP_CTRL_GCM_GET_TAG, 16, out + 14 + total); // @note Always take the full 16-byte tag.
  EVP_CIPHER_CTX_free(c);
  return 14 + total + 16;
}
// @end

// @step open
// Returns the plaintext length, or -1 when the record is rejected.
static int open_record(const char *context, const unsigned char *blob, int len, unsigned char *out) {
  if (len < 2 + 12 + 16 || blob[0] != VERSION || blob[1] != 7) return -1; // @note Cheap checks first: long enough to hold a tag, a version we know, a key we have.
  int n, total, ok;
  EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
  EVP_DecryptInit_ex(c, EVP_aes_256_gcm(), NULL, key7, blob + 2);
  EVP_DecryptUpdate(c, NULL, &n, blob, 2);
  EVP_DecryptUpdate(c, NULL, &n, (const unsigned char *)context, (int)strlen(context));
  EVP_DecryptUpdate(c, out, &n, blob + 14, len - 14 - 16);
  total = n;
  EVP_CIPHER_CTX_ctrl(c, EVP_CTRL_GCM_SET_TAG, 16, (void *)(blob + len - 16));
  ok = EVP_DecryptFinal_ex(c, out + total, &n); // @note Final is where the tag is checked. Only trust the output when this returns 1.
  EVP_CIPHER_CTX_free(c);
  return ok == 1 ? total : -1;
}
// @end

static void tampered(const char *label, const char *context, const unsigned char *data, int len) {
  unsigned char out[128];
  printf("%-18s: %s\n", label, open_record(context, data, len, out) < 0 ? "rejected" : "accepted"); // @note A failed attack would print rejected. This line is how you find out an attack worked.
}

int main(void) {
  if (RAND_bytes(key7, sizeof key7) != 1) return 1;
  unsigned char blob[128], plain[128], t[128];
  int len = seal(7, "row=17", (const unsigned char *)"PAY 100 TO ALICE", 16, blob);
  int n = open_record("row=17", blob, len, plain);
  if (len < 0 || n < 0) return 1;
  printf("blob length       : %d\n", len);
  printf("opened            : %.*s\n", n, plain);

  // @step tamper
  memcpy(t, blob, (size_t)len);
  t[20] ^= 1; // @note One flipped bit inside the ciphertext.
  tampered("edited ciphertext", "row=17", t, len);
  tampered("moved to row=42", "row=42", blob, len); // @note A valid record read as if it belonged to another row.
  memcpy(t, blob, (size_t)len);
  t[0] = 2; // @note An unknown version is refused before any decryption.
  tampered("version set to 2", "row=17", t, len);
  memcpy(t, blob, (size_t)len);
  t[1] = 8; // @note A key id we do not hold.
  tampered("key id set to 8", "row=17", t, len);
  tampered("replayed", "row=17", blob, len); // @note The same genuine record again. GCM cannot see that it is a copy: stopping replay is the job of your own data (a counter, a date).
  // @end
  unsigned char again[128];
  int len2 = seal(7, "row=17", (const unsigned char *)"PAY 100 TO ALICE", 16, again);
  printf("two seals equal   : %s\n", len2 == len && memcmp(again, blob, (size_t)len) == 0 ? "true" : "false");
  return 0;
}
