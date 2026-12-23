// Read a version 1 tenc box and work out which blocks of a protected range the 'cbcs' pattern encrypts.
// Build: gcc cbcs-pattern.c -o cbcs-pattern
#include <stdio.h>
#include <string.h>

static const char *TENC_HEX = "0000003174656e6301000000001901007c745cac571cf7d74128e25c83c9a84e106c0e4b9d27a5f1830be2d4c7a951368f";

static void hex(char *out, const unsigned char *b, int n) { for (int i = 0; i < n; i++) sprintf(out + 2 * i, "%02x", b[i]); }

// @step parse
typedef struct { int crypt, skip, protected_flag, iv_size; char kid[33], constant[33]; } Tenc;

// b is the payload, after the 8-byte box header. Returns NULL when it is fine, or the reason it is not.
static const char *parse_tenc(const unsigned char *b, int len, Tenc *t, char *buf) {
  if (len < 24) { sprintf(buf, "tenc is %d bytes, needs at least 24", len); return buf; }
  if (b[0] > 1) { sprintf(buf, "tenc version %d is not 0 or 1", b[0]); return buf; }
  t->crypt = b[5] >> 4; t->skip = b[5] & 15;  // @note Version 1 keeps the pattern in one byte: crypt_byte_block in the high 4 bits, skip_byte_block in the low 4 bits. 0x19 is 1 and 9.
  t->protected_flag = b[6]; t->iv_size = b[7];
  hex(t->kid, b + 8, 16);
  t->constant[0] = 0;
  if (t->iv_size != 0 && t->iv_size != 8 && t->iv_size != 16) { sprintf(buf, "per-sample IV size %d is not 0, 8 or 16", t->iv_size); return buf; }
  const unsigned char *rest = b + 24;
  int n = len - 24;
  if (t->protected_flag == 1 && t->iv_size == 0) {  // @note No IV per sample: one constant IV for the whole track follows the key ID, with its own size byte.
    if (n == 0) return "per-sample IV size is 0 but there is no constant IV size";
    if (rest[0] != 8 && rest[0] != 16) { sprintf(buf, "constant IV size %d is not 8 or 16", rest[0]); return buf; }
    if (n != 1 + rest[0]) { sprintf(buf, "constant IV size is %d but %d IV bytes follow", rest[0], n - 1); return buf; }
    hex(t->constant, rest + 1, rest[0]);
  }
  return NULL;
}
// @end

// @step runs
static const char *runs(int size, int crypt, int skip, int out[][2], int *count, char *buf) {
  *count = 0;
  if (crypt == 0 && skip > 0) { sprintf(buf, "pattern %d:%d would encrypt nothing", crypt, skip); return buf; }
  int blocks = size / 16;  // @note Only whole 16-byte blocks are encrypted. The partial block at the end, size % 16 bytes, stays clear.
  if (skip == 0) {  // @note A pattern with no skip, such as 0:0 or 10:0, encrypts every whole block.
    if (blocks > 0) { out[0][0] = 0; out[0][1] = blocks * 16; *count = 1; }
    return NULL;
  }
  for (int b = 0; b < blocks; b += crypt + skip, (*count)++) {
    out[*count][0] = b * 16;
    out[*count][1] = (b + crypt < blocks ? b + crypt : blocks) * 16;
  }
  return NULL;
}
// @end

// @step show
static void describe(int size, int crypt, int skip, const char *note) {
  int r[64][2], n;
  char buf[128];
  runs(size, crypt, skip, r, &n, buf);
  printf("%d bytes at %d:%d%s: encrypt ", size, crypt, skip, note);
  if (n == 0) printf("nothing");
  for (int i = 0; i < n; i++) printf("%s%d-%d", i ? " " : "", r[i][0], r[i][1]);
  printf(", partial block at the end: %d bytes\n", size % 16);
}

int main(void) {
  unsigned char tenc[64], bad[64];
  char buf[128];
  int len = (int)strlen(TENC_HEX) / 2;
  for (int i = 0; i < len; i++) sscanf(TENC_HEX + 2 * i, "%2hhx", &tenc[i]);
  const unsigned char *payload = tenc + 8;
  int plen = len - 8;
  Tenc t;
  parse_tenc(payload, plen, &t, buf);
  printf("tenc version 1, pattern %d:%d, protected %d, per-sample IV size %d\n", t.crypt, t.skip, t.protected_flag, t.iv_size);
  printf("  key ID %s\n", t.kid);
  printf("  constant IV %s\n", t.constant);
  describe(407, t.crypt, t.skip, "");
  describe(176, 2, 3, "");
  describe(165, 0, 0, ", no subsamples");
  describe(21, t.crypt, t.skip, "");
  describe(15, t.crypt, t.skip, "");
  int r[64][2], n;
  const char *e = runs(100, 0, 9, r, &n, buf);
  if (e) printf("pattern 0:9: refused: %s\n", e);
  Tenc u;
  memcpy(bad, payload, 24);
  e = parse_tenc(bad, 24, &u, buf);
  printf("no constant IV: refused: %s\n", e);
  memcpy(bad, payload, 24); bad[24] = 12; memcpy(bad + 25, payload + 25, 12);
  e = parse_tenc(bad, 37, &u, buf);
  printf("constant IV size 12: refused: %s\n", e);
  e = parse_tenc(payload, 30, &u, buf);
  printf("constant IV cut short: refused: %s\n", e);
  memcpy(bad, payload, plen); bad[0] = 2;
  e = parse_tenc(bad, plen, &u, buf);
  printf("version 2: refused: %s\n", e);
  return 0;
}
// @end
