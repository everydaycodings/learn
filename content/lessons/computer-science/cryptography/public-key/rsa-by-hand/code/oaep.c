// RSA-OAEP with OpenSSL 3.   Build: gcc oaep.c -lcrypto
#include <openssl/evp.h>
#include <openssl/rsa.h>
#include <stdio.h>
#include <string.h>

static EVP_PKEY_CTX *oaep_ctx(EVP_PKEY *key, int enc) {
  EVP_PKEY_CTX *ctx = EVP_PKEY_CTX_new(key, NULL);
  if (enc) EVP_PKEY_encrypt_init(ctx); else EVP_PKEY_decrypt_init(ctx);
  EVP_PKEY_CTX_set_rsa_padding(ctx, RSA_PKCS1_OAEP_PADDING);  // @note Choose OAEP. The default would be the old PKCS#1 v1.5 padding.
  EVP_PKEY_CTX_set_rsa_oaep_md(ctx, EVP_sha256());  // @note The OAEP hash. Its default is SHA-1, so name SHA-256 explicitly.
  EVP_PKEY_CTX_set_rsa_mgf1_md(ctx, EVP_sha256());  // @note The hash inside the mask function. Set it to the same one.
  return ctx;
}

int main(void) {
  // @step keys
  EVP_PKEY *key = EVP_RSA_gen(3072);  // @note 3072-bit modulus. The public exponent defaults to 65537, the value nearly everyone uses. One object holds both halves.
  // @end

  const unsigned char message[] = "attack at dawn";  // @note RSA locks only a short message: at most 3072/8 - 2*32 - 2 = 318 bytes here. Real systems lock a random key, not a document.
  size_t mlen = strlen((const char *)message);
  unsigned char ct[512], again[512], pt[512];
  size_t clen = sizeof ct, alen = sizeof again, plen = sizeof pt;

  // @step encrypt
  EVP_PKEY_CTX *enc = oaep_ctx(key, 1);
  EVP_PKEY_encrypt(enc, ct, &clen, message, mlen);  // @note Needs only the public half. OAEP adds fresh random bytes first, so every run gives a different result.
  printf("ciphertext bytes: %zu\n", clen);  // @note Always as long as the modulus: 384 bytes for 3072 bits.
  // @end

  // @step decrypt
  EVP_PKEY_CTX *dec = oaep_ctx(key, 0);
  EVP_PKEY_decrypt(dec, pt, &plen, ct, clen);  // @note Needs the private half. Unlocking undoes the power, then OAEP checks its own structure.
  printf("decrypted: %.*s\n", (int)plen, pt);
  // @end

  // @step fresh
  EVP_PKEY_encrypt(enc, again, &alen, message, mlen);  // @note The same message under the same key...
  printf("same ciphertext twice: %s\n", (alen == clen && memcmp(ct, again, clen) == 0) ? "True" : "False");  // @note ...gives a different ciphertext. Textbook RSA would give an identical one.
  // @end

  // @step tamper
  ct[10] ^= 1;  // @note Flip one bit of the ciphertext.
  plen = sizeof pt;
  if (EVP_PKEY_decrypt(dec, pt, &plen, ct, clen) <= 0)  // @note OpenSSL returns one failure for every kind of problem, so the caller cannot tell which check failed.
    printf("tampered: rejected\n");  // @note Never tell the sender why. Different messages for different failures are what padding oracle attacks feed on.
  // @end

  EVP_PKEY_CTX_free(enc);
  EVP_PKEY_CTX_free(dec);
  EVP_PKEY_free(key);
  return 0;
}
