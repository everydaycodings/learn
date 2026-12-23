// Package and lock three tiny samples: the boxes a packager writes (tenc, pssh) and one media segment (moof with senc, saiz, saio, then mdat).
// Build: gcc package.c -o package -lcrypto
#include <openssl/evp.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

static const char *KID_HEX = "7c745cac571cf7d74128e25c83c9a84e"; /* made up for this course */
static const char *KEY_HEX = "8a2f2a112c8b2bb32350df1dc6e93ae1";
static const char *SYSTEM_HEX = "1077efecc0b24d02ace33c1e52e2fb4b"; /* the system ID for "any player" */
static const uint64_t IV0 = 0x9F3B7A1C52D0E468ULL; /* the first sample's IV; every sample after it gets one more */
static const char *SAMPLES[3] = {"the lamp turns slowly", "one flash every 10s", "keeper climbs 92 steps"};

typedef struct { unsigned char b[512]; int n; } Buf;

static void unhex(const char *h, unsigned char *out) { for (int i = 0; h[2 * i]; i++) { unsigned v; sscanf(h + 2 * i, "%2x", &v); out[i] = (unsigned char)v; } }
static void hex(const unsigned char *b, int n) { for (int i = 0; i < n; i++) printf("%02x", b[i]); }
static void put(Buf *o, const void *p, int n) { memcpy(o->b + o->n, p, n); o->n += n; }
static void put32(Buf *o, uint32_t v) { unsigned char x[4] = {v >> 24, v >> 16, v >> 8, v}; put(o, x, 4); }

// @step boxes
// A box is a 32-bit size (header included), a 4-letter type, then the body. open_box writes the header, close_box fills the size in.
static int open_box(Buf *o, const char *type) { int at = o->n; put32(o, 0); put(o, type, 4); return at; } // @note The size is not known yet, so remember where it goes.
static void close_box(Buf *o, int at) { uint32_t s = o->n - at; o->b[at] = s >> 24; o->b[at + 1] = s >> 16; o->b[at + 2] = s >> 8; o->b[at + 3] = s; }
static int open_full(Buf *o, const char *type, int version, uint32_t flags) { // @note Most boxes begin with one byte of version and three bytes of flags.
  int at = open_box(o, type);
  unsigned char vf[4] = {version, flags >> 16, flags >> 8, flags};
  put(o, vf, 4);
  return at;
}
// @end

// @step iv
static void iv_for(int i, unsigned char out[8]) {
  uint64_t v = IV0 + (uint64_t)i; // @note One more for each sample. The rule is only that no IV repeats under one key.
  for (int k = 0; k < 8; k++) out[k] = v >> (56 - 8 * k);
}
// @end

// @step encrypt
static void lock(const unsigned char *in, int n, const unsigned char iv[8], unsigned char *out) {
  unsigned char key[16], counter[16] = {0};
  unhex(KEY_HEX, key);
  memcpy(counter, iv, 8); // @note The 16-byte counter block: the 8-byte IV, then an 8-byte block counter that starts at 0 for every sample.
  EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
  int len = 0;
  EVP_EncryptInit_ex(c, EVP_aes_128_ctr(), NULL, key, counter);
  EVP_EncryptUpdate(c, out, &len, in, n); // @note Counter mode makes a keystream and XORs it in: same length out as in, and the same call unlocks it.
  EVP_CIPHER_CTX_free(c);
}
// @end

// @step protection
static void protection(Buf *tenc, Buf *pssh) {
  unsigned char kid[16], sys[16];
  unhex(KID_HEX, kid); unhex(SYSTEM_HEX, sys);
  int at = open_full(tenc, "tenc", 0, 0);
  const unsigned char head[4] = {0, 0, 1, 8}; // @note is_protected 1, per-sample IV size 8, then the key ID. A player reads the key ID from here.
  put(tenc, head, 4); put(tenc, kid, 16);
  close_box(tenc, at);
  at = open_full(pssh, "pssh", 1, 0);
  put(pssh, sys, 16); put32(pssh, 1); put(pssh, kid, 16); put32(pssh, 0); // @note Version 1 lists key IDs itself. System ID, one key ID, no system data: enough for Clear Key.
  close_box(pssh, at);
}
// @end

// @step segment
typedef struct { Buf moof, trun, saiz, saio, senc, mdat; int data_offset, iv_offset; } Segment;

static void make(Segment *s, unsigned char locked[3][32], const int len[3], unsigned char ivs[3][8], int data_offset, int iv_offset) {
  memset(s, 0, sizeof *s);
  Buf *m = &s->moof;
  int moof = open_box(m, "moof");
  int at = open_full(m, "mfhd", 0, 0); put32(m, 1); close_box(m, at);
  int traf = open_box(m, "traf");
  at = open_full(m, "tfhd", 0, 0x020000); put32(m, 1); close_box(m, at);
  at = open_full(m, "tfdt", 0, 0); put32(m, 0); close_box(m, at);
  int trun = m->n;
  at = open_full(m, "trun", 0, 0x701); put32(m, 3); put32(m, data_offset);
  for (int i = 0; i < 3; i++) { put32(m, 1000); put32(m, len[i]); put32(m, i == 0 ? 0x02000000 : 0x01010000); } // @note Per sample: duration, size, flags (the first is a keyframe).
  close_box(m, at);
  int saiz = m->n;
  at = open_full(m, "saiz", 0, 0); m->b[m->n++] = 0; put32(m, 3); for (int i = 0; i < 3; i++) m->b[m->n++] = 8; close_box(m, at);
  int saio = m->n;
  at = open_full(m, "saio", 0, 0); put32(m, 1); put32(m, iv_offset); close_box(m, at);
  int senc = m->n;
  at = open_full(m, "senc", 0, 0); put32(m, 3); for (int i = 0; i < 3; i++) put(m, ivs[i], 8); close_box(m, at); // @note Sample auxiliary info: here only the 8-byte IV of each sample.
  close_box(m, traf); close_box(m, moof);
  memcpy(s->trun.b, m->b + trun, saiz - trun); s->trun.n = saiz - trun;
  memcpy(s->saiz.b, m->b + saiz, saio - saiz); s->saiz.n = saio - saiz;
  memcpy(s->saio.b, m->b + saio, senc - saio); s->saio.n = senc - saio;
  memcpy(s->senc.b, m->b + senc, traf + (m->n - traf) - senc); s->senc.n = m->n - senc;
  int md = open_box(&s->mdat, "mdat");
  for (int i = 0; i < 3; i++) put(&s->mdat, locked[i], len[i]);
  close_box(&s->mdat, md);
  s->data_offset = data_offset; s->iv_offset = iv_offset;
}

static void segment(Segment *s, unsigned char locked[3][32], const int len[3], unsigned char ivs[3][8]) {
  make(s, locked, len, ivs, 0, 0);
  int size = s->moof.n; // @note The moof's size does not depend on the offsets, so measure it first, then fill them in.
  int iv_start = size - s->senc.n + 16; // the first IV sits after senc's header, version and count: 8 + 4 + 4 bytes
  make(s, locked, len, ivs, size + 8, iv_start); // @note trun's data offset counts from the start of the moof to the first byte after the mdat header. saio counts from the start of the moof to the first IV.
}
// @end

// @step show
int main(void) {
  unsigned char ivs[3][8], locked[3][32], back[32];
  int len[3];
  for (int i = 0; i < 3; i++) {
    iv_for(i, ivs[i]);
    len[i] = (int)strlen(SAMPLES[i]);
    lock((const unsigned char *)SAMPLES[i], len[i], ivs[i], locked[i]);
  }
  Buf tenc = {0}, pssh = {0};
  protection(&tenc, &pssh);
  Segment s;
  segment(&s, locked, len, ivs);
  printf("tenc %d: ", tenc.n); hex(tenc.b, tenc.n); printf("\n");
  printf("pssh %d: ", pssh.n); hex(pssh.b, pssh.n); printf("\n");
  for (int i = 0; i < 3; i++) { printf("sample %d: iv ", i); hex(ivs[i], 8); printf(" clear \"%s\" locked ", SAMPLES[i]); hex(locked[i], len[i]); printf("\n"); }
  Buf *parts[] = {&s.trun, &s.saiz, &s.saio, &s.senc, &s.mdat};
  const char *names[] = {"trun", "saiz", "saio", "senc", "mdat"};
  for (int i = 0; i < 5; i++) { printf("%s %d: ", names[i], parts[i]->n); hex(parts[i]->b, parts[i]->n); printf("\n"); }
  printf("segment %d bytes: moof %d, mdat %d\n", s.moof.n + s.mdat.n, s.moof.n, s.mdat.n);
  printf("trun data offset %d = moof %d + 8; saio offset %d points at ", s.data_offset, s.moof.n, s.iv_offset);
  hex(s.moof.b + s.iv_offset, 8); printf("\n");
  printf("unlocked: ");
  for (int i = 0; i < 3; i++) { lock(locked[i], len[i], ivs[i], back); back[len[i]] = 0; printf("%s%s", i ? " | " : "", back); } // @note The same function with the same IV gives the clear text back.
  printf("\n");
  return 0;
}
// @end
