// Decrypt one 'cenc' sample: AES-128 counter mode, with the counter running on across the sample's protected ranges.
// Build: gcc cenc-decrypt.c -o cenc-decrypt -lcrypto
#include <openssl/evp.h>
#include <stdio.h>
#include <string.h>

static const unsigned char KEY[16] = {0x8a, 0x2f, 0x2a, 0x11, 0x2c, 0x8b, 0x2b, 0xb3, 0x23, 0x50, 0xdf, 0x1d, 0xc6, 0xe9, 0x3a, 0xe1};  // the content key, from the license in a real player
static const unsigned char IV[8] = {0x9f, 0x3b, 0x7a, 0x1c, 0x52, 0xd0, 0xe4, 0x68};  // 8 bytes, from this sample's entry in senc
static const int SUBSAMPLES[2][2] = {{5, 21}, {5, 19}};  // {clear bytes, protected bytes}, from the same entry
static const char *SAMPLE_HEX = "0000001665a7c00401097b20ae4a92f8906549b7007e71dab6190000001441ad89eedef6c6e8aea1a2a868b6f7da09fdca50";

// @step counter
static void counter_block(const unsigned char *iv, unsigned char *out) {
  memcpy(out, iv, 8);  // @note The IV fills the first 8 bytes. The last 8 are the block counter, which starts at 0 for every sample.
  memset(out + 8, 0, 8);
}
// @end

static EVP_CIPHER_CTX *new_stream(void) {
  unsigned char block[16];
  counter_block(IV, block);
  EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
  EVP_EncryptInit_ex(c, EVP_aes_128_ctr(), NULL, KEY, block);  // @note CTR mode: encrypting and decrypting are the same XOR with the keystream.
  return c;
}

// @step decrypt
static void decrypt(const unsigned char *sample, int len, unsigned char *out, int restart) {
  EVP_CIPHER_CTX *stream = new_stream();
  int o = 0, n;
  memcpy(out, sample, len);
  for (int k = 0; k < 2; k++) {
    o += SUBSAMPLES[k][0];  // @note Clear bytes are skipped: copied as they are, and they use up no keystream.
    if (restart) { EVP_CIPHER_CTX_free(stream); stream = new_stream(); }  // @note The mistake: starting the counter over inside one sample.
    EVP_EncryptUpdate(stream, out + o, &n, sample + o, SUBSAMPLES[k][1]);
    o += SUBSAMPLES[k][1];
  }
  EVP_CIPHER_CTX_free(stream);
}
// @end

// @step show
int main(void) {
  unsigned char sample[64], good[64], wrong[64], block[16];
  int len = (int)strlen(SAMPLE_HEX) / 2;
  for (int i = 0; i < len; i++) sscanf(SAMPLE_HEX + 2 * i, "%2hhx", &sample[i]);
  counter_block(IV, block);
  printf("counter block ");
  for (int i = 0; i < 16; i++) printf("%02x", block[i]);
  printf("\n");
  int before = 0, o = 0;
  for (int k = 0; k < 2; k++) {
    printf("subsample %d: keystream starts at block %d, byte %d\n", k, before / 16, before % 16);  // @note Bytes before it count straight through, so it starts mid-block when they are not a multiple of 16.
    before += SUBSAMPLES[k][1];
  }
  decrypt(sample, len, good, 0);
  decrypt(sample, len, wrong, 1);
  for (int k = 0; k < 2; k++) {
    printf("nal %d: %.*s\n", k, SUBSAMPLES[k][1], good + o + SUBSAMPLES[k][0]);
    o += SUBSAMPLES[k][0] + SUBSAMPLES[k][1];
  }
  printf("restarted counter, nal 1: ");
  for (int i = o - SUBSAMPLES[1][1]; i < o; i++) printf("%02x", wrong[i]);
  printf("\n");
  return 0;
}
// @end
