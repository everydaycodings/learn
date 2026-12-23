// Read the protection boxes of a CENC file: pssh, sinf (frma, schm, tenc) and senc, and refuse a senc that does not fit.
// Build: gcc cenc-boxes.c -o cenc-boxes
#include <stdint.h>
#include <stdio.h>
#include <string.h>

static const char *FILE_HEX =
    "0000003470737368010000001077efecc0b24d02ace33c1e52e2fb4b000000017c745cac571cf7d74128e25c83c9a84e00000000"
    "0000005073696e660000000c66726d6161766331000000147363686d0000000063656e630001000000000028736368690000002074656e"
    "6300000000000001087c745cac571cf7d74128e25c83c9a84e"
    "0000005273656e6300000002000000039f3b7a1c52d0e46800020005000000150005000000139f3b7a1c52d0e46900020005000000160005"
    "000000149f3b7a1c52d0e46a0002000500000015000500000015";
static const char *SIZES_BAD = "0000005273656e6300000002000000039f3b7a1c52d0e46800020005000000150005000000139f3b7a1c52d0e46900020005000000150005000000129f3b7a1c52d0e46a0002000500000015000500000015";
static const char *COUNT_BAD = "0000003c73656e6300000002000000029f3b7a1c52d0e46800020005000000150005000000139f3b7a1c52d0e4690002000500000016000500000014";
static const int SIZES[3] = {50, 52, 52}; // sample sizes, which a real player reads from the trun box

static int unhex(const char *s, uint8_t *out) {
  int n = (int)strlen(s) / 2;
  for (int i = 0; i < n; i++) sscanf(s + 2 * i, "%2hhx", &out[i]);
  return n;
}
static uint32_t u32at(const uint8_t *d, int o) { return (uint32_t)d[o] << 24 | d[o + 1] << 16 | d[o + 2] << 8 | d[o + 3]; }
static int u16at(const uint8_t *d, int o) { return d[o] << 8 | d[o + 1]; }
static void hexp(const uint8_t *b, int n) { for (int i = 0; i < n; i++) printf("%02x", b[i]); }

// @step boxes
typedef struct { char kind[5]; int p, end; } Box;
// Reads the boxes in d[start, end) into out. Returns how many, or -1 for a damaged size.
static int boxes(const uint8_t *d, int start, int end, Box *out) {
  int n = 0;
  while (start < end) {
    uint32_t size = u32at(d, start);
    if (size < 8 || start + (int)size > end) return -1;  // @note A box that is too small or runs past its parent is damage, not data.
    memcpy(out[n].kind, d + start + 4, 4);
    out[n].kind[4] = 0;
    out[n].p = start + 8;
    out[n].end = start + (int)size;
    n++;
    start += (int)size;
  }
  return n;
}
// @end

// @step senc
// senc is not self-describing: the IV size comes from tenc, the sample sizes from trun.
// Prints one line per sample when it fits. Returns 0, or -1 after filling err.
static int read_senc(const uint8_t *d, int len, int iv_size, const int *sizes, int nsizes, int show, char *err) {
  Box b[1];
  boxes(d, 0, len, b);
  int p = b[0].p, end = b[0].end;
  int with_sub = (d[p + 3] & 2) != 0;  // @note Flag bit 2 says each entry has subsamples. Without it (audio) the whole sample is encrypted.
  int count = (int)u32at(d, p + 4);
  if (count != nsizes) { sprintf(err, "senc has %d entries but the track has %d samples", count, nsizes); return -1; }
  int o = p + 8;
  for (int i = 0; i < count; i++) {
    if (o + iv_size > end) { sprintf(err, "sample %d: senc ends %d bytes too early", i, o + iv_size - end); return -1; }
    int iv_at = o;
    o += iv_size;
    long long total = 0;
    int n = 0, first = o + 2;
    if (with_sub) {
      if (o + 2 > end) { sprintf(err, "sample %d: senc ends %d bytes too early", i, o + 2 - end); return -1; }
      n = u16at(d, o);
      o += 2;
      if (o + 6 * n > end) { sprintf(err, "sample %d: senc ends %d bytes too early", i, o + 6 * n - end); return -1; }
      for (int k = 0; k < n; k++) total += u16at(d, o + 6 * k) + (long long)u32at(d, o + 6 * k + 2);
      o += 6 * n;
      if (total != sizes[i]) { sprintf(err, "sample %d: subsamples cover %lld bytes, sample is %d bytes", i, total, sizes[i]); return -1; }  // @note The ranges must tile the sample exactly. Any gap or overlap means the file is wrong, so stop.
    }
    if (show) {
      printf("  sample %d: IV ", i);
      hexp(d + iv_at, iv_size);
      printf(", subsamples");
      for (int k = 0; k < n; k++) printf(" %d+%u", u16at(d, first + 6 * k), u32at(d, first + 6 * k + 2));
      printf("\n");
    }
  }
  if (o != end) { sprintf(err, "%d bytes left over after %d samples (is the IV size %d right?)", end - o, count, iv_size); return -1; }
  return 0;
}
// @end

// @step walk
static int iv_size;
static const uint8_t *senc;
static int senc_len;

static void walk(const uint8_t *d, int start, int end) {
  Box b[16];
  int n = boxes(d, start, end, b);
  for (int i = 0; i < n; i++) {
    int p = b[i].p, e = b[i].end;
    if (!strcmp(b[i].kind, "sinf") || !strcmp(b[i].kind, "schi")) walk(d, p, e);  // @note sinf and schi are containers: look inside. The others are leaves.
    else if (!strcmp(b[i].kind, "pssh")) {
      int k = (int)u32at(d, p + 20);  // @note Version 1 lists key IDs. Version 0 has no list, and then the data is all there is.
      printf("pssh version %d, system ", d[p]);
      hexp(d + p + 4, 4); printf("-"); hexp(d + p + 8, 2); printf("-"); hexp(d + p + 10, 2); printf("-"); hexp(d + p + 12, 2); printf("-"); hexp(d + p + 14, 6);
      printf(", %d key ID, %u data bytes\n", k, u32at(d, p + 24 + 16 * k));
      for (int j = 0; j < k; j++) { printf("  key ID "); hexp(d + p + 24 + 16 * j, 16); printf("\n"); }
    } else if (!strcmp(b[i].kind, "frma")) printf("frma %.4s\n", d + p);
    else if (!strcmp(b[i].kind, "schm")) printf("schm %.4s\n", d + p + 4);
    else if (!strcmp(b[i].kind, "tenc")) {
      iv_size = d[p + 7];  // @note One byte: how long each sample's IV is. senc needs it to know where one entry ends.
      printf("tenc protected %d, IV size %d, key ID ", d[p + 6], d[p + 7]);
      hexp(d + p + 8, 16);
      printf("\n");
    } else if (!strcmp(b[i].kind, "senc")) { senc = d + p - 8; senc_len = e - (p - 8); }
  }
}

int main(void) {
  static uint8_t file[512], bad_sizes[128], bad_count[128];
  char err[160];
  int len = unhex(FILE_HEX, file);
  walk(file, 0, len);
  printf("senc 3 samples\n");
  read_senc(senc, senc_len, iv_size, SIZES, 3, 1, err);
  int n1 = unhex(SIZES_BAD, bad_sizes), n2 = unhex(COUNT_BAD, bad_count);
  if (read_senc(bad_sizes, n1, 8, SIZES, 3, 0, err)) printf("bad sizes: %s\n", err);
  if (read_senc(senc, senc_len, 16, SIZES, 3, 0, err)) printf("bad iv: %s\n", err);
  if (read_senc(bad_count, n2, 8, SIZES, 3, 0, err)) printf("bad count: %s\n", err);
  return 0;
}
// @end
