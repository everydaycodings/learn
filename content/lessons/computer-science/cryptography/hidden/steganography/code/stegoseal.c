// Encrypt with AES-256-GCM first, then hide the sealed bytes in a picture.   Build: gcc stegoseal.c -lcrypto
#include <openssl/evp.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define W 48
#define H 32
#define N (W * H * 3)

static unsigned char KEY[32], NONCE[12];  // @note Fixed demo values (set in main), so the output is the same every run. A real key is random, secret and never in source code, and a real nonce is fresh for every message.

static unsigned lcg(unsigned s) { return s * 1664525u + 1013904223u; }

static void make_picture(int *px) {  // the same picture as the previous listing
  unsigned s = 12345;
  int k = 0;
  for (int y = 0; y < H; y++)
    for (int x = 0; x < W; x++) {
      s = lcg(s);
      int n = (s >> 24) & 3;
      int r = 70 + 3 * y, g = 120 + 2 * y, b = 200 + y;
      if ((x - 36) * (x - 36) + (y - 8) * (y - 8) <= 25) { r = 240; g = 200; b = 70; }
      int tri = abs((x * 2) % 16 - 8);
      if (y >= 20 + (tri >> 1)) { r = 50 + 2 * y - 40; g = 120 + (tri << 2); b = 60; }
      px[k++] = r + n; px[k++] = g + n; px[k++] = b + n;
    }
}

static int stream(const unsigned char *data, int len, int *bits) {
  int k = 0;
  for (int i = -2; i < len; i++) {
    int byte = i == -2 ? len >> 8 : i == -1 ? len & 255 : data[i];
    for (int j = 7; j >= 0; j--) bits[k++] = (byte >> j) & 1;
  }
  return k;
}

static int hide(const int *px, int *out, const unsigned char *data, int len) {
  static int bits[N];
  int count = stream(data, len, bits);
  memcpy(out, px, N * sizeof(int));
  for (int i = 0; i < count; i++) out[i] = (out[i] & ~1) | bits[i];
  return count;
}

static int reveal(const int *px, unsigned char *out) {
  int n = 0;
  for (int i = 0; i < 16; i++) n = n * 2 + (px[i] & 1);
  if (16 + n * 8 > N) return 0;
  for (int k = 0; k < n; k++) {
    int v = 0;
    for (int j = 0; j < 8; j++) v = v * 2 + (px[16 + k * 8 + j] & 1);
    out[k] = (unsigned char)v;
  }
  return n;
}

// @step seal
static int aad_of(const int *px, unsigned char *aad) {
  aad[0] = W; aad[1] = H;
  for (int i = 0; i < N; i++) aad[2 + i] = (unsigned char)(px[i] & 254);  // @note Everything about the picture except its lowest bits. Hiding never changes these, so sender and reader get the same bytes.
  return 2 + N;
}

// One-shot GCM. Returns the plaintext length, or -1 when the tag does not fit.
static int gcm(int enc, const unsigned char *aad, int aad_len, const unsigned char *in, int len, unsigned char *out, unsigned char *tag) {
  EVP_CIPHER_CTX *ctx = EVP_CIPHER_CTX_new();
  int n = 0, ok;
  EVP_CipherInit_ex(ctx, EVP_aes_256_gcm(), NULL, KEY, NONCE, enc);  // @note AES-256-GCM with the demo key and nonce.
  EVP_CipherUpdate(ctx, NULL, &n, aad, aad_len);  // @note The picture's upper bits are authenticated: the tag fails if they change.
  EVP_CipherUpdate(ctx, out, &n, in, len);
  if (!enc) EVP_CIPHER_CTX_ctrl(ctx, EVP_CTRL_GCM_SET_TAG, 16, tag);
  ok = EVP_CipherFinal_ex(ctx, out + n, &n);  // @note When opening, this is where the tag is checked.
  if (enc) EVP_CIPHER_CTX_ctrl(ctx, EVP_CTRL_GCM_GET_TAG, 16, tag);
  EVP_CIPHER_CTX_free(ctx);
  return ok > 0 ? len : -1;
}

static int seal(const int *px, const char *message, unsigned char *blob) {
  static unsigned char aad[2 + N];
  int len = (int)strlen(message), aad_len = aad_of(px, aad);
  memcpy(blob, NONCE, 12);  // @note Encrypt first. The result is nonce, then ciphertext, then the 16-byte tag.
  gcm(1, aad, aad_len, (const unsigned char *)message, len, blob + 12, blob + 12 + len);
  return 12 + len + 16;
}
// @end

// @step open
// Returns the message length, or -1 when it is missing, damaged or changed.
static int open_sealed(const int *px, char *out) {
  static unsigned char aad[2 + N], blob[N / 8];
  int n = reveal(px, blob);  // @note Find the bytes in the lowest bits, exactly as before.
  if (n < 28) return -1;  // @note Too short to hold a nonce and a tag.
  int aad_len = aad_of(px, aad);
  memcpy(NONCE, blob, 12);  // @note The nonce travels in front of the ciphertext, so the reader takes it from there.
  int len = gcm(0, aad, aad_len, blob + 12, n - 28, (unsigned char *)out, blob + n - 16);  // @note The tag is checked before the plaintext is trusted.
  if (len < 0) return -1;  // @note Damaged or changed: say so, and hand back nothing at all.
  out[len] = 0;
  return len;
}
// @end

static void verdict(const char *label, const int *px) {
  char got[64];
  printf("%s: ", label);
  if (open_sealed(px, got) < 0) printf("rejected\n");
  else printf("accepted: %s\n", got);
}

int main(void) {
  for (int i = 0; i < 32; i++) KEY[i] = (unsigned char)i;
  static int cover[N], stego[N], changed_px[N];
  static unsigned char blob[64];
  unsigned char demo_nonce[12];
  for (int i = 0; i < 12; i++) demo_nonce[i] = (unsigned char)(0xa0 + i);
  memcpy(NONCE, demo_nonce, 12);

  make_picture(cover);
  int blob_len = seal(cover, "MEET AT 6", blob);

  // @step hide
  int used = hide(cover, stego, blob, blob_len);  // @note The hidden bytes now look like random noise, because that is what ciphertext is.
  // @end
  int changed = 0;
  for (int i = 0; i < N; i++) if (cover[i] != stego[i]) changed++;
  printf("sealed   : %d bytes, ", blob_len);
  for (int i = 0; i < blob_len; i++) printf("%02x", blob[i]);
  printf("\nhidden   : %d bits, %d values changed\n", used, changed);
  char got[64];
  open_sealed(stego, got);
  printf("opened   : %s\n", got);

  // @step attack
  memcpy(changed_px, stego, sizeof stego); changed_px[40] ^= 1;
  verdict("one hidden bit flipped         ", changed_px);  // @note Changes the ciphertext, so the tag fails.
  memcpy(changed_px, stego, sizeof stego); changed_px[used + 100] ^= 2;
  verdict("one upper bit changed elsewhere", changed_px);  // @note Not a hidden bit at all, but the tag covers the picture, so it fails too.
  for (int i = 0; i < N; i++) changed_px[i] = stego[i] + 1;
  verdict("whole picture brightened by 1  ", changed_px);  // @note Every lowest bit flips, so the message is damaged.
  memcpy(changed_px, stego, sizeof stego); changed_px[used + 100] ^= 1;
  verdict("unused lowest bit flipped      ", changed_px);  // @note Past the end of the message there is nothing to protect, so this is not noticed.
  // @end
  return 0;
}
