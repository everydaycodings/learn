// AES-256-GCM with OpenSSL 3.   Build: gcc gcm.c -lcrypto
#include <openssl/evp.h>
#include <openssl/rand.h>
#include <stdio.h>
#include <string.h>

// One-shot GCM. Returns plaintext length, or -1 when authentication fails.
static int gcm(int enc, const unsigned char *key, const unsigned char *iv,
               const unsigned char *aad, int aad_len,
               const unsigned char *in, int len, unsigned char *out, unsigned char *tag) {
  EVP_CIPHER_CTX *ctx = EVP_CIPHER_CTX_new();  // @note OpenSSL keeps all cipher state in a context object.
  int n = 0, total = 0, ok = 1;
  EVP_CipherInit_ex(ctx, EVP_aes_256_gcm(), NULL, key, iv, enc);  // @note Selects AES-256-GCM and loads the key and the 12-byte nonce. enc is 1 to encrypt, 0 to decrypt.
  EVP_CipherUpdate(ctx, NULL, &n, aad, aad_len);  // @note A NULL output means this data is authenticated only, not encrypted.
  EVP_CipherUpdate(ctx, out, &n, in, len);        // @note The actual encrypt or decrypt of the message bytes.
  total = n;
  if (!enc) EVP_CIPHER_CTX_ctrl(ctx, EVP_CTRL_GCM_SET_TAG, 16, tag);  // @note When decrypting, hand OpenSSL the tag we received so it can compare.
  ok = EVP_CipherFinal_ex(ctx, out + total, &n);  // @note When decrypting this is where the tag is checked. It returns 0 on forgery.
  if (enc) EVP_CIPHER_CTX_ctrl(ctx, EVP_CTRL_GCM_GET_TAG, 16, tag);  // @note When encrypting, collect the 16-byte tag that authenticates everything.
  EVP_CIPHER_CTX_free(ctx);
  return ok > 0 ? total : -1;
}

int main(void) {
  // @step key
  // In production the key comes from a KMS or secret manager, never from source code.
  unsigned char key[32];
  RAND_bytes(key, sizeof key);  // @note 32 bytes from OpenSSL's CSPRNG. This is the only secret in the program.
  // @end

  const unsigned char *msg = (const unsigned char *)"transfer $100 to alice";  // @note The message, as UTF-8 bytes.
  const unsigned char *aad = (const unsigned char *)"user:42";  // @note Associated data is authenticated but NOT encrypted. Binds the message to its context.
  int len = (int)strlen((const char *)msg), aad_len = (int)strlen((const char *)aad);

  // @step nonce
  unsigned char sealed[12 + 64 + 16];  // @note Layout: 12-byte nonce, then ciphertext, then 16-byte tag.
  RAND_bytes(sealed, 12);  // @note A fresh random 96-bit nonce for every message. Reusing one with the same key breaks GCM completely.
  // @end

  // @step encrypt
  gcm(1, key, sealed, aad, aad_len, msg, len, sealed + 12, sealed + 12 + len);  // @note Ciphertext lands right after the nonce, the tag right after the ciphertext.
  int total = 12 + len + 16;
  printf("sealed   : ");
  for (int i = 0; i < total; i++) printf("%02x", sealed[i]);  // @note Print the whole package as hex. The nonce is not secret, only unique.
  printf("\n");
  // @end

  // @step decrypt
  unsigned char plain[64] = {0};
  gcm(0, key, sealed, aad, aad_len, sealed + 12, len, plain, sealed + 12 + len);  // @note Decrypt: nonce, ciphertext and tag are read back from the same layout.
  printf("decrypted: %s\n", plain);  // @note Same text we started with, and we know nobody altered it.
  // @end

  // @step tamper
  sealed[15] ^= 1;  // @note Flip a single bit inside the ciphertext.
  if (gcm(0, key, sealed, aad, aad_len, sealed + 12, len, plain, sealed + 12 + len) < 0)  // @note The tag no longer matches, so the call reports failure.
    printf("tampered : authentication failed\n");  // @note Never use the output after a failure. Reject the message and move on.
  // @end
  return 0;
}
