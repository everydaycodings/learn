// A Clear Key license server: read a license request, look up the keys, answer with a JWK Set. Rejects what it cannot trust.
// Build: gcc clearkey-license.c -o clearkey-license -lcrypto
// C has no JSON reader in the standard library, so this one is a small scanner for exactly what a request needs.
// Toy limits: at most 8 key IDs, and a backslash inside a string is skipped but not decoded.
#include <stdio.h>
#include <string.h>

static const char *KEY_ID = "7c745cac571cf7d74128e25c83c9a84e";  // key ID -> content key, made up for this course
static const char *KEY = "8a2f2a112c8b2bb32350df1dc6e93ae1";

static int unhex(const char *s, unsigned char *out) {
  for (int i = 0; s[i * 2]; i++) { unsigned v; sscanf(s + i * 2, "%2x", &v); out[i] = (unsigned char)v; }
  return (int)strlen(s) / 2;
}
static void to_hex(const unsigned char *b, int n, char *out) {
  for (int i = 0; i < n; i++) sprintf(out + i * 2, "%02x", b[i]);
}

// @step base64url
static const char ALPHA[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

static void b64url_encode(const unsigned char *raw, int n, char *out) {  // @note RFC 4648 section 5 alphabet (- and _), and no = padding at the end.
  int o = 0;
  for (int i = 0; i < n; i += 3) {
    int left = n - i < 3 ? n - i : 3;
    unsigned v = (raw[i] << 16) | (left > 1 ? raw[i + 1] << 8 : 0) | (left > 2 ? raw[i + 2] : 0);
    for (int j = 0; j <= left; j++) out[o++] = ALPHA[(v >> (18 - 6 * j)) & 63];
  }
  out[o] = 0;
}

static int b64url_decode(const char *text, unsigned char *out) {  // returns the length, or -1
  int n = (int)strlen(text), bits = 0, o = 0;
  unsigned acc = 0;
  if (n % 4 == 1) return -1;
  for (int i = 0; i < n; i++) {
    const char *p = strchr(ALPHA, text[i]);
    if (!p || !text[i]) return -1;  // @note Only the 64 characters are allowed, so "=" and spaces are refused.
    acc = (acc << 6) | (unsigned)(p - ALPHA);
    bits += 6;
    if (bits >= 8) { bits -= 8; out[o++] = (acc >> bits) & 255; acc &= (1u << bits) - 1; }
  }
  char again[64];
  b64url_encode(out, o, again);
  return strcmp(again, text) == 0 ? o : -1;  // @note Encoding the result must give the text back, which rules out non-zero spare bits.
}
// @end

// @step parse-request
static void ws(const char **p) { while (**p == ' ' || **p == '\n' || **p == '\t' || **p == '\r') (*p)++; }

static int skip_string(const char **p) {
  if (**p != '"') return 0;
  for ((*p)++; **p != '"'; (*p)++) {
    if (**p == 0 || (unsigned char)**p < 0x20) return 0;
    if (**p == '\\') (*p)++;
  }
  (*p)++;
  return 1;
}

static int skip_value(const char **p, int depth) {  // checks that the text is valid JSON, and moves past one value
  ws(p);
  if (depth > 16) return 0;
  if (**p == '"') return skip_string(p);
  if (**p == '[' || **p == '{') {
    char close = **p == '[' ? ']' : '}';
    int obj = close == '}';
    (*p)++; ws(p);
    if (**p == close) { (*p)++; return 1; }
    for (;;) {
      ws(p);
      if (obj && (!skip_string(p) || (ws(p), *(*p)++ != ':'))) return 0;
      if (!skip_value(p, depth + 1)) return 0;
      ws(p);
      if (**p == ',') { (*p)++; continue; }
      if (**p == close) { (*p)++; return 1; }
      return 0;
    }
  }
  if (!strncmp(*p, "true", 4)) { *p += 4; return 1; }
  if (!strncmp(*p, "false", 5)) { *p += 5; return 1; }
  if (!strncmp(*p, "null", 4)) { *p += 4; return 1; }
  const char *s = *p;  // a number: -, digits, optional fraction, optional exponent
  if (**p == '-') (*p)++;
  if (**p < '0' || **p > '9') return 0;
  while (**p >= '0' && **p <= '9') (*p)++;
  if (**p == '.') { (*p)++; if (**p < '0' || **p > '9') return 0; while (**p >= '0' && **p <= '9') (*p)++; }
  if (**p == 'e' || **p == 'E') { (*p)++; if (**p == '+' || **p == '-') (*p)++; if (**p < '0' || **p > '9') return 0; while (**p >= '0' && **p <= '9') (*p)++; }
  return *p > s;
}

static int is_json(const char *text) { const char *p = text; if (!skip_value(&p, 0)) return 0; ws(&p); return *p == 0; }

// copies the contents of a string value into out; returns 0 if the value at p is not a string
static int take_string(const char **p, char *out, int cap) {
  const char *s = *p;
  if (!skip_string(p)) return 0;
  int n = (int)(*p - s) - 2;
  if (n >= cap) n = cap - 1;
  memcpy(out, s + 1, n); out[n] = 0;
  return 1;
}

// Returns 0 and fills kids and type, or an error code.
static const char *parse_request(const char *text, char kids[8][64], int *count, char type[32]) {
  if (!is_json(text)) return "bad-json";
  const char *p = text; ws(&p);
  int have_kids = 0, have_type = 0;
  *count = 0;
  if (*p != '{') return "bad-shape";
  p++; ws(&p);
  while (*p != '}') {
    char key[16]; int ok;
    take_string(&p, key, sizeof key); ws(&p); p++; ws(&p);  // the key, then ":"
    if (!strcmp(key, "kids")) {
      if (*p != '[') return "bad-shape";
      have_kids = 1; *count = 0; p++; ws(&p);
      while (*p != ']') {
        if (*count == 8 || !take_string(&p, kids[*count], 64)) return "bad-shape";  // @note Every element of "kids" must be a string.
        (*count)++; ws(&p);
        if (*p == ',') { p++; ws(&p); }
      }
      p++;
    } else if (!strcmp(key, "type")) {
      ok = take_string(&p, type, 32);
      if (!ok) return "bad-shape";
      have_type = 1;
    } else {
      skip_value(&p, 0);
    }
    ws(&p);
    if (*p == ',') { p++; ws(&p); }
  }
  if (!have_kids || *count == 0 || !have_type) return "bad-shape";  // @note "kids" must be a non-empty list of strings and "type" a string.
  if (strcmp(type, "temporary") && strcmp(type, "persistent-license")) return "bad-type";  // @note These are the two MediaKeySessionType values.
  for (int i = 0; i < *count; i++) {
    unsigned char raw[64];
    if (b64url_decode(kids[i], raw) != 16) return "bad-kid";  // @note A key ID is exactly 16 bytes, written in base64url without padding.
    to_hex(raw, 16, kids[i]);
  }
  return 0;
}
// @end

// @step build-license
static const char *serve(const char *text, char *out) {
  char kids[8][64], type[32];
  int count;
  const char *err = parse_request(text, kids, &count, type);
  if (err) return err;
  unsigned char key[16], kid[16];
  char k_b64[32], kid_b64[32];
  strcpy(out, "{\"keys\":[");
  for (int i = 0; i < count; i++) {
    if (strcmp(kids[i], KEY_ID)) return "unknown-kid";  // @note All or nothing: one unknown key ID refuses the whole request.
    unhex(KEY, key); unhex(kids[i], kid);
    b64url_encode(key, 16, k_b64); b64url_encode(kid, 16, kid_b64);
    sprintf(out + strlen(out), "%s{\"kty\":\"oct\",\"k\":\"%s\",\"kid\":\"%s\"}", i ? "," : "", k_b64, kid_b64);  // @note A JWK Set: kty "oct" is a symmetric key, k its value, kid its name.
  }
  sprintf(out + strlen(out), "],\"type\":\"%s\"}", type);
  return 0;
}
// @end

int main(void) {
  unsigned char raw[16], back[64];
  char kid_b64[32], unknown_b64[32], hex[64], request[512], license[1024], text[512];
  unhex(KEY_ID, raw); b64url_encode(raw, 16, kid_b64);
  unhex("00112233445566778899aabbccddeeff", raw); b64url_encode(raw, 16, unknown_b64);
  printf("kid b64url: %s\n", kid_b64);
  to_hex(back, b64url_decode(kid_b64, back), hex);
  printf("kid back: %s\n", hex);
  sprintf(request, "{\"kids\":[\"%s\"],\"type\":\"temporary\"}", kid_b64);
  printf("request: %s\n", request);
  serve(request, license);
  printf("license: %s\n", license);
  char *k = strstr(license, "\"k\":\"") + 5;
  k[22] = 0;  // the "k" value is 22 characters
  to_hex(back, b64url_decode(k, back), hex);
  printf("key back: %s\n", hex);
  const char *labels[] = {"bad json", "kids not a list", "type permanent", "padded kid", "unknown kid", "mixed kids", "empty text", "not an object", "empty kids", "no type", "kid in hex"};
  const char *forms[] = {"{\"kids\":[\"%s\"],\"type\":\"temporary\",}", "{\"kids\":\"%s\",\"type\":\"temporary\"}", "{\"kids\":[\"%s\"],\"type\":\"permanent\"}",
                         "{\"kids\":[\"%s==\"],\"type\":\"temporary\"}", "{\"kids\":[\"%s\"],\"type\":\"temporary\"}", "{\"kids\":[\"%s\",\"%s\"],\"type\":\"temporary\"}",
                         "", "[]", "{\"kids\":[],\"type\":\"temporary\"}", "{\"kids\":[\"%s\"]}", "{\"kids\":[\"7c745cac571cf7d74128e25c83c9a84e\"],\"type\":\"temporary\"}"};
  for (int i = 0; i < 11; i++) {
    if (i == 4) sprintf(text, forms[i], unknown_b64);
    else if (i == 5) sprintf(text, forms[i], kid_b64, unknown_b64);
    else if (i == 6 || i == 7 || i == 8 || i == 10) strcpy(text, forms[i]);
    else sprintf(text, forms[i], kid_b64);
    printf("refused %s: %s\n", labels[i], serve(text, license));
  }
  return 0;
}
