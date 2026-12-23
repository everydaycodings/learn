// Build Lighthouse's init data for three DRM systems, then read the PlayReady one back the way a player would.
// Build: gcc pssh-build.c -o pssh-build -lcrypto
#include <openssl/evp.h>
#include <stdio.h>
#include <string.h>

#define KID "7c745cac571cf7d74128e25c83c9a84e"
#define COMMON "1077efecc0b24d02ace33c1e52e2fb4b"
#define WIDEVINE "edef8ba979d64acea3c827dcd51d21ed"
#define PLAYREADY "9a04f07998404286ab92e65be0885f95"
#define NAMESPACE "http://schemas.microsoft.com/DRM/2007/03/PlayReadyHeader"
#define CBCS 0x63626373u  // the four letters "cbcs" as one number, how Widevine's data writes the scheme

static char err[160];

static int unhex(const char *s, unsigned char *out) { int n = (int)strlen(s) / 2; for (int i = 0; i < n; i++) { unsigned v; sscanf(s + 2 * i, "%2x", &v); out[i] = (unsigned char)v; } return n; }
static void hex(char *out, const unsigned char *b, int n) { for (int i = 0; i < n; i++) sprintf(out + 2 * i, "%02x", b[i]); out[2 * n] = 0; }
static void put_be32(unsigned char *p, unsigned n) { p[0] = n >> 24; p[1] = n >> 16; p[2] = n >> 8; p[3] = n; }
static unsigned get_be32(const unsigned char *p) { return (unsigned)p[0] << 24 | p[1] << 16 | p[2] << 8 | p[3]; }
static void put_le32(unsigned char *p, unsigned n) { p[0] = n; p[1] = n >> 8; p[2] = n >> 16; p[3] = n >> 24; }
static unsigned get_le(const unsigned char *p, int n) { unsigned v = 0; for (int i = 0; i < n; i++) v |= (unsigned)p[i] << (8 * i); return v; }
static void b64_encode(char *out, const unsigned char *b, int n) { out[EVP_EncodeBlock((unsigned char *)out, b, n)] = 0; }

// @step guid-swap
// Returns NULL when it is fine, or the reason it is not.
static const char *guid_swap(const char *kid, char *out) {
  int ok = strlen(kid) == 32;
  for (int i = 0; ok && i < 32; i++) ok = (kid[i] >= '0' && kid[i] <= '9') || (kid[i] >= 'a' && kid[i] <= 'f');
  if (!ok) return "key ID must be 32 lowercase hex digits";
  unsigned char b[16], s[16];
  unhex(kid, b);
  // @note A GUID is written as 4 bytes, 2 bytes, 2 bytes, then 8 bytes. PlayReady writes the first three groups backwards (little-endian) and the last group as it is.
  static const int order[8] = {3, 2, 1, 0, 5, 4, 7, 6};
  for (int i = 0; i < 8; i++) s[i] = b[order[i]];
  memcpy(s + 8, b + 8, 8);
  hex(out, s, 16);
  return NULL;
}
// @end

// @step common
static int pssh(unsigned char *out, int version, const char *system_id, const char *kid, const unsigned char *data, int data_len) {
  int o = 8;
  out[o++] = version; out[o++] = 0; out[o++] = 0; out[o++] = 0;
  o += unhex(system_id, out + o);
  if (version == 1) { put_be32(out + o, 1); o += 4; o += unhex(kid, out + o); }  // @note Only version 1 lists key IDs outside the system's own data. Version 0 leaves them inside the data.
  put_be32(out + o, data_len); o += 4;
  memcpy(out + o, data, data_len); o += data_len;
  put_be32(out, o); memcpy(out + 4, "pssh", 4);
  return o;
}

static int common_pssh(unsigned char *out, const char *kid) { return pssh(out, 1, COMMON, kid, NULL, 0); }  // @note The W3C common system: version 1, the key ID, and no data at all.
// @end

// @step widevine
static int varint(unsigned char *out, unsigned long n) {
  int o = 0;
  while (n > 127) { out[o++] = (n % 128) | 128; n /= 128; }
  out[o++] = n;
  return o;
}

static int widevine_data(unsigned char *out, const char *kid, const char *content_id, unsigned long scheme) {
  // @note Protobuf writes each field as a tag, then the value. 0x12 is field 2 (key_id, length-delimited), 0x22 is field 4 (content_id), 0x48 is field 9 (protection_scheme, a number).
  int o = 0, n = (int)strlen(content_id);
  out[o++] = 0x12; out[o++] = 16; o += unhex(kid, out + o);
  out[o++] = 0x22; out[o++] = n; memcpy(out + o, content_id, n); o += n;
  out[o++] = 0x48;
  return o + varint(out + o, scheme);
}

static int widevine_pssh(unsigned char *out, const char *kid) {
  unsigned char data[64];
  int n = widevine_data(data, kid, "lighthouse", CBCS);
  return pssh(out, 0, WIDEVINE, NULL, data, n);
}
// @end

// @step playready-header
static void playready_header(char *xml, const char *kid) {
  char swapped[33], value[64];
  unsigned char raw[16];
  guid_swap(kid, swapped);
  unhex(swapped, raw);
  b64_encode(value, raw, 16);  // @note The KID in the header is the swapped GUID, in base64. Writing it unswapped is the classic bug.
  sprintf(xml, "<WRMHEADER xmlns=\"%s\" version=\"4.3.0.0\"><DATA><PROTECTINFO><KIDS><KID ALGID=\"AESCBC\" VALUE=\"%s\"></KID></KIDS></PROTECTINFO>"
               "<LA_URL>https://license.example.com/playready</LA_URL></DATA></WRMHEADER>", NAMESPACE, value);
}
// @end

// @step playready-object
static int playready_object(unsigned char *out, const char *xml) {
  int n = (int)strlen(xml), text = 2 * n;
  put_le32(out, 10 + text);
  out[4] = 1; out[5] = 0;
  out[6] = 1; out[7] = 0;  // @note One record: type 1 (a PlayReady Header), its length, its text. All little-endian, unlike the pssh box around it.
  out[8] = text; out[9] = text >> 8;
  for (int i = 0; i < n; i++) { out[10 + 2 * i] = xml[i]; out[11 + 2 * i] = 0; }  // @note The header is UTF-16, two bytes per letter.
  return 10 + text;
}
// @end

// @step read-back
static const char *read_object(const unsigned char *b, int len, char *xml) {
  if (len < 10) return "PlayReady Object is shorter than 10 bytes";
  unsigned total = get_le(b, 4);
  if ((int)total != len) { sprintf(err, "length field says %u but there are %d bytes", total, len); return err; }
  if (get_le(b + 4, 2) == 0) return "record count is 0";
  unsigned kind = get_le(b + 6, 2), n = get_le(b + 8, 2);  // @note This toy reads the first record only.
  if (10 + (int)n > len) { sprintf(err, "record says %u bytes but %d are left", n, len - 10); return err; }
  if (kind != 1) return "first record is not a PlayReady Header";
  if (n % 2) return "header text has an odd number of bytes";
  for (unsigned i = 0; i < n / 2; i++) xml[i] = (char)b[10 + 2 * i];
  xml[n / 2] = 0;
  return NULL;
}

static const char *header_kid(const char *xml, char *out) {
  const char *p = strstr(xml, "VALUE=\""), *q = p ? strchr(p + 7, '"') : NULL;
  if (!q) return "no KID in the header";
  char text[64];
  unsigned char raw[64];
  int n = (int)(q - (p + 7));
  memcpy(text, p + 7, n); text[n] = 0;
  int pad = n > 0 && text[n - 1] == '=' ? (n > 1 && text[n - 2] == '=' ? 2 : 1) : 0;
  int got = EVP_DecodeBlock(raw, (unsigned char *)text, n) - pad;
  if (got != 16) { sprintf(err, "KID is %d bytes, not 16", got); return err; }
  char h[33];
  hex(h, raw, 16);
  return guid_swap(h, out);  // @note Swapping again undoes the swap: this is the key ID the license server looks up.
}

static const char *pssh_payload(const unsigned char *box, int len, char *system, const unsigned char **data, int *data_len) {
  if (len < 32 || memcmp(box + 4, "pssh", 4) != 0 || (int)get_be32(box) != len) return "not exactly one pssh box";
  if (box[8] > 1) { sprintf(err, "pssh version %d is not 0 or 1", box[8]); return err; }
  int o = 28 + (box[8] == 1 ? 4 + 16 * (int)get_be32(box + 28) : 0);
  if (o + 4 > len) return "pssh is cut short";
  int size = (int)get_be32(box + o);
  if (o + 4 + size != len) { sprintf(err, "pssh data size is %d but %d bytes are left", size, len - o - 4); return err; }
  hex(system, box + 12, 16);
  *data = box + o + 4; *data_len = size;
  return NULL;
}
// @end

// @step show
static void refused(const char *name, const char *e) { if (e) printf("%s: refused: %s\n", name, e); }

int main(void) {
  char swapped[33], b64[64], text[1024], system[33], kid[33];
  unsigned char raw[16], common[128], wv_data[64], wv[128], obj[1024], pr[1100], bad[1100];
  char h[2400];
  guid_swap(KID, swapped);
  unhex(swapped, raw);
  b64_encode(b64, raw, 16);
  printf("key ID %s\nPlayReady order %s\nPlayReady base64 %s\n", KID, swapped, b64);
  int nc = common_pssh(common, KID), nd = widevine_data(wv_data, KID, "lighthouse", CBCS), nw = widevine_pssh(wv, KID);
  hex(h, common, nc); printf("common pssh %d bytes %s\n", nc, h);
  hex(h, wv_data, nd); printf("widevine data %d bytes %s\n", nd, h);
  hex(h, wv, 28); printf("widevine pssh %d bytes %s...\n", nw, h);
  char xml[600];
  playready_header(xml, KID);
  printf("playready header %d characters\n%s\n", (int)strlen(xml), xml);
  int no = playready_object(obj, xml);
  hex(h, obj, 10); printf("playready object %d bytes, begins %s\n", no, h);
  int np = pssh(pr, 0, PLAYREADY, NULL, obj, no);
  printf("playready pssh %d bytes\n", np);
  const unsigned char *payload; int pl;
  pssh_payload(pr, np, system, &payload, &pl);
  read_object(payload, pl, text);
  header_kid(text, kid);
  printf("read back: %s %s\n", system, kid);

  refused("short key ID", guid_swap("7c745cac", kid));
  refused("object one byte short", read_object(obj, no - 1, text));
  memcpy(bad, obj, no); bad[4] = 0; bad[5] = 0;
  refused("record count 0", read_object(bad, no, text));
  memcpy(bad, obj, no); bad[8] = 255; bad[9] = 255;
  refused("record longer than the object", read_object(bad, no, text));
  memcpy(bad, obj, no); bad[8] = (no - 11) & 255; bad[9] = (no - 11) >> 8;
  refused("odd record length", read_object(bad, no, text));
  memcpy(bad, obj, no); bad[6] = 2;
  refused("record of type 2", read_object(bad, no, text));
  refused("header without a KID", header_kid("<WRMHEADER></WRMHEADER>", kid));
  refused("KID of 3 bytes", header_kid("<KID VALUE=\"AAAA\"></KID>", kid));
  memcpy(bad, wv, nw); bad[8] = 2;
  refused("pssh version 2", pssh_payload(bad, nw, system, &payload, &pl));
  refused("pssh cut short", pssh_payload(pr, np - 1, system, &payload, &pl));
  return 0;
}
// @end
