// Hide a message in the lowest bit of a picture's colour values. Standard C only.
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define W 48
#define H 32
#define N (W * H * 3)
#define KEY 20261220u

static const char *MESSAGE = "MEET AT 6";

static uint32_t lcg(uint32_t s) { return s * 1664525u + 1013904223u; }  // @note A tiny number generator, 32 bits wide. It makes the same noise and the same order everywhere.

// @step picture
static void make_picture(int px[N]) {
  uint32_t s = 12345;
  int k = 0;
  for (int y = 0; y < H; y++) {
    for (int x = 0; x < W; x++) {
      s = lcg(s);
      int n = (s >> 24) & 3;  // @note Camera-like noise, 0 to 3, added to red, green and blue alike.
      int r = 70 + 3 * y, g = 120 + 2 * y, b = 200 + y;  // @note Sky, lighter towards the horizon.
      if ((x - 36) * (x - 36) + (y - 8) * (y - 8) <= 25) { r = 240; g = 200; b = 70; }  // @note The sun: every pixel within 5 steps of (36, 8).
      int tri = abs((x * 2) % 16 - 8);
      if (y >= 20 + (tri >> 1)) { r = 50 + 2 * y - 40; g = 120 + (tri << 2); b = 60; }  // @note Zigzag hills along the bottom.
      px[k++] = r + n; px[k++] = g + n; px[k++] = b + n;  // @note Three numbers per pixel, each 0 to 255, row by row.
    }
  }
}
// @end

// @step bits
// Writes the length (two bytes) and the data as bits, top bit first. Returns how many bits.
static int stream(const unsigned char *data, int len, int *bits) {
  unsigned char head[2] = {(unsigned char)(len >> 8), (unsigned char)(len & 255)};  // @note Two length bytes first, so the reader knows where to stop.
  int k = 0;
  for (int i = 0; i < 2; i++) for (int j = 7; j >= 0; j--) bits[k++] = (head[i] >> j) & 1;
  for (int i = 0; i < len; i++) for (int j = 7; j >= 0; j--) bits[k++] = (data[i] >> j) & 1;  // @note Each byte becomes eight bits, the top bit first.
  return k;
}
// @end

// @step hide
// order may be NULL. Returns 0, or -1 when the message does not fit.
static int hide(const int *px, int *out, const unsigned char *data, int len, const int *order) {
  static int bits[N];
  int count = stream(data, len, bits);
  if (count > N) return -1;  // @note One bit per value is all the room there is.
  memcpy(out, px, N * sizeof(int));  // @note Work on a copy, so the cover stays as it was.
  for (int i = 0; i < count; i++) {
    int at = order ? order[i] : i;  // @note Without a key the bits go in from the top. With one, to the places the key picks.
    out[at] = (out[at] & ~1) | bits[i];  // @note Clear the lowest bit, then put the message bit there.
  }
  return 0;
}
// @end

// @step reveal
// Returns the message length, or 0 when the length field cannot be right.
static int reveal(const int *px, const int *order, unsigned char *out) {
  int n = 0;
  for (int i = 0; i < 16; i++) n = n * 2 + (px[order ? order[i] : i] & 1);  // @note The first 16 bits are the length in bytes. Only the lowest bit of each place is read.
  if (16 + n * 8 > N) return 0;  // @note A length that cannot fit means this is not our message (wrong key, or a damaged picture).
  for (int k = 0; k < n; k++) {
    int v = 0;
    for (int j = 0; j < 8; j++) v = v * 2 + (px[order ? order[16 + k * 8 + j] : 16 + k * 8 + j] & 1);  // @note Eight bits back into one byte.
    out[k] = (unsigned char)v;
  }
  return n;
}
// @end

// @step spread
static void keyed_order(int *order, uint32_t key) {
  for (int i = 0; i < N; i++) order[i] = i;
  uint32_t s = key;
  for (int i = N - 1; i > 0; i--) {  // @note A shuffle of all the places 0 to N-1, steered by the key.
    s = lcg(s);
    int j = (int)((s >> 8) % (uint32_t)(i + 1));
    int t = order[i]; order[i] = order[j]; order[j] = t;
  }
}
// @end

int main(void) {
  static int cover[N], stego[N], spread[N], order[N], wrong[N];
  unsigned char got[N / 8];
  const unsigned char *msg = (const unsigned char *)MESSAGE;
  int len = (int)strlen(MESSAGE);

  make_picture(cover);
  printf("picture  : %d x %d, %d values, room for %d bytes\n", W, H, N, (N - 16) / 8);
  printf("first six: %d %d %d %d %d %d\n", cover[0], cover[1], cover[2], cover[3], cover[4], cover[5]);

  hide(cover, stego, msg, len, NULL);
  int changed = 0, biggest = 0;
  for (int i = 0; i < N; i++) {
    int d = abs(cover[i] - stego[i]);
    if (d) changed++;
    if (d > biggest) biggest = d;
  }
  static int bits[N];
  printf("hidden   : %d bits, %d values changed, biggest change %d\n", stream(msg, len, bits), changed, biggest);
  int n = reveal(stego, NULL, got);
  printf("revealed : %.*s\n", n, got);

  keyed_order(order, KEY);
  hide(cover, spread, msg, len, order);
  printf("spread   : first places %d %d %d %d %d\n", order[0], order[1], order[2], order[3], order[4]);
  n = reveal(spread, order, got);
  printf("spread revealed : %.*s\n", n, got);
  keyed_order(wrong, KEY + 1);
  n = reveal(spread, wrong, got);
  printf("wrong key reads it : %s\n", (n == len && memcmp(got, msg, len) == 0) ? "true" : "false");
  return 0;
}
