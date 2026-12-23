// Decrypt one 'cbcs' sample: AES-128-CBC on a pattern of blocks, the chain restarting at the constant IV in every subsample.
// Build: gcc cbcs-decrypt.c -o cbcs-decrypt -lcrypto
#include <openssl/evp.h>
#include <stdio.h>
#include <string.h>

static const unsigned char KEY[16] = {0x8a, 0x2f, 0x2a, 0x11, 0x2c, 0x8b, 0x2b, 0xb3, 0x23, 0x50, 0xdf, 0x1d, 0xc6, 0xe9, 0x3a, 0xe1};  // the content key, from the license in a real player
static const unsigned char IV[16] = {0x6c, 0x0e, 0x4b, 0x9d, 0x27, 0xa5, 0xf1, 0x83, 0x0b, 0xe2, 0xd4, 0xc7, 0xa9, 0x51, 0x36, 0x8f};  // the constant IV, 16 bytes, from the tenc box
static const int SUBSAMPLES[2][2] = {{5, 21}, {5, 19}};  // {clear bytes, protected bytes}, from senc
static const int PATTERN[2] = {1, 9};  // {crypt_byte_block, skip_byte_block}, from tenc
static const char *SAMPLE_HEX = "00000016656c3738cd7dce2cbef657d4bcfbf0051b6c6f776c7900000014416bf64328192a760e60925cde3061a71d313073";

// @step runs
static int runs(int size, int crypt, int skip, int out[][2]) {
  int blocks = size / 16;  // @note Only whole 16-byte blocks count. A partial block at the end is never encrypted.
  int n = 0;
  if (skip == 0) {
    if (blocks > 0) { out[0][0] = 0; out[0][1] = blocks * 16; n = 1; }
    return n;
  }
  for (int b = 0; b < blocks; b += crypt + skip, n++) {  // @note Encrypt crypt blocks, step over skip blocks, and repeat. 1 and 9 means block 0, block 10, block 20 and so on.
    out[n][0] = b * 16;
    out[n][1] = (b + crypt < blocks ? b + crypt : blocks) * 16;
  }
  return n;
}
// @end

// @step check
static const char *check(int size, int nsub, const int subs[][2], const int pat[2], int iv_len, char *buf) {
  if (iv_len != 16) { sprintf(buf, "IV is %d bytes, CBC needs 16", iv_len); return buf; }
  if (pat[0] == 0 && pat[1] == 0 && nsub > 0) return "pattern 0:0 with subsamples is ambiguous: ffmpeg refuses it and Chromium encrypts every block";  // @note Implementations disagree about 0:0 for video, so a reader that refuses it never guesses wrong.
  int total = 0;
  for (int k = 0; k < nsub; k++) total += subs[k][0] + subs[k][1];
  if (total != size) { sprintf(buf, "subsamples cover %d bytes, sample is %d bytes", total, size); return buf; }
  return NULL;
}
// @end

// @step decrypt
static const char *decrypt(const unsigned char *sample, int len, int nsub, const int subs[][2], const int pat[2], const unsigned char *iv, int iv_len, int never_restart, unsigned char *out, char *buf) {
  const char *problem = check(len, nsub, subs, pat, iv_len, buf);
  if (problem) return problem;
  memcpy(out, sample, len);
  unsigned char prev[16];
  memcpy(prev, iv, 16);
  int o = 0;
  for (int k = 0; k < nsub; k++) {
    o += subs[k][0];  // @note The clear bytes are skipped: copied as they are.
    int spans[64][2], n = runs(subs[k][1], pat[0], pat[1], spans);
    unsigned char data[2048], plain[2048 + 16];
    int dl = 0, tmp = 0;
    for (int i = 0; i < n; i++) {
      spans[i][0] += o; spans[i][1] += o;
      memcpy(data + dl, sample + spans[i][0], spans[i][1] - spans[i][0]);  // @note The encrypted blocks of this subsample, side by side. The clear blocks between them are left out of the chain.
      dl += spans[i][1] - spans[i][0];
    }
    if (!never_restart) memcpy(prev, iv, 16);  // @note The chain starts again at the IV for every subsample. This is the line the mistake leaves out.
    EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
    EVP_DecryptInit_ex(c, EVP_aes_128_cbc(), NULL, KEY, prev);
    EVP_CIPHER_CTX_set_padding(c, 0);
    EVP_DecryptUpdate(c, plain, &tmp, data, dl);  // @note One CBC decryption over all the encrypted blocks of the subsample: each block is chained to the one before it.
    EVP_CIPHER_CTX_free(c);
    int u = 0;
    for (int i = 0; i < n; i++) {
      memcpy(out + spans[i][0], plain + u, spans[i][1] - spans[i][0]);
      u += spans[i][1] - spans[i][0];
    }
    if (dl > 0) memcpy(prev, data + dl - 16, 16);  // @note The last ciphertext block is what the next link would be chained to, if the chain went on.
    o += subs[k][1];
  }
  return NULL;
}
// @end

// @step show
static void refused(const unsigned char *sample, int nsub, const int subs[][2], const int pat[2], const unsigned char *iv, int iv_len) {
  unsigned char out[64];
  char buf[128];
  const char *e = decrypt(sample, 50, nsub, subs, pat, iv, iv_len, 0, out, buf);
  if (e) printf("refused: %s\n", e); else printf("accepted\n");
}

static void hex(const unsigned char *b, int n) { for (int i = 0; i < n; i++) printf("%02x", b[i]); }

int main(void) {
  unsigned char sample[64], clear[64], wrong[64];
  char buf[128];
  int len = (int)strlen(SAMPLE_HEX) / 2;
  for (int i = 0; i < len; i++) sscanf(SAMPLE_HEX + 2 * i, "%2hhx", &sample[i]);
  decrypt(sample, len, 2, SUBSAMPLES, PATTERN, IV, 16, 0, clear, buf);
  printf("constant IV "); hex(IV, 16); printf("\n");
  int off = 0, r[64][2];
  for (int k = 0; k < 2; k++) {
    runs(SUBSAMPLES[k][1], PATTERN[0], PATTERN[1], r);
    int c = SUBSAMPLES[k][0], p = SUBSAMPLES[k][1];
    printf("subsample %d: encrypted %d-%d, clear after it %d-%d\n", k, off + c + r[0][0], off + c + r[0][1], off + c + r[0][1], off + c + p);
    off += c + p;
  }
  printf("nal 0: %.21s\n", clear + 5);
  printf("nal 1: %.19s\n", clear + 31);
  printf("readable without the key: \"%.5s\" and \"%.3s\"\n", sample + 21, sample + 47);
  decrypt(sample, len, 2, SUBSAMPLES, PATTERN, IV, 16, 1, wrong, buf);
  printf("chain not restarted, nal 1: "); hex(wrong + 31, 19); printf("\n");
  printf("8-byte IV: "); refused(sample, 2, SUBSAMPLES, PATTERN, IV, 8);
  const int zero[2] = {0, 0};
  printf("pattern 0:0 for video: "); refused(sample, 2, SUBSAMPLES, zero, IV, 16);
  const int short_subs[2][2] = {{5, 21}, {5, 18}};
  printf("subsamples add up to 49: "); refused(sample, 2, short_subs, PATTERN, IV, 16);
  int sizes[2] = {21, 15};
  for (int i = 0; i < 2; i++) {
    int n = runs(sizes[i], PATTERN[0], PATTERN[1], r), done = 0;
    for (int j = 0; j < n; j++) done += r[j][1] - r[j][0];
    printf("protected size %d: %d bytes decrypted, %d left clear\n", sizes[i], done, sizes[i] - done);
  }
  return 0;
}
// @end
