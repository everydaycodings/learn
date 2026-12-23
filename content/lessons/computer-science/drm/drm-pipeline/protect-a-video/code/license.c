// A Clear Key license server with a gate in front: check the ticket, read the request, check the ticket covers the key, answer with a JWK Set.
// Build: gcc license.c -o license -lcrypto
// C has no JSON reader in the standard library, so this one is a small scanner for exactly what a request needs.
// Toy limits: at most 8 key IDs, and a backslash inside a string is skipped but not decoded.
#include <openssl/crypto.h>
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define SECRET "lighthouse-demo-secret" /* shared by the film service's backend, which mints tickets, and this server, which checks them */
#define KID "7c745cac571cf7d74128e25c83c9a84e" /* made up for this course */
#define KEY "8a2f2a112c8b2bb32350df1dc6e93ae1" /* key ID -> content key: this server knows one film */
#define OTHER "c3a1f07e92b64d58a0e7314b9d26c8f5" /* another film's key ID, which this server does not know */
#define NOW 1798000010L /* the server's clock, in seconds, fixed so every run prints the same */

static int unhex(const char *s, unsigned char *out) {
  for (int i = 0; s[i * 2]; i++) { unsigned v; sscanf(s + i * 2, "%2x", &v); out[i] = (unsigned char)v; }
  return (int)strlen(s) / 2;
}
static void to_hex(const unsigned char *b, int n, char *out) {
  for (int i = 0; i < n; i++) sprintf(out + i * 2, "%02x", b[i]);
}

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

static void b64url_of_hex(const char *h, char *out) { unsigned char raw[32]; b64url_encode(raw, unhex(h, raw), out); }

// @step ticket
static void mac(const char *payload, char out[65]) {
  unsigned char md[32];
  unsigned int n = 0;
  HMAC(EVP_sha256(), SECRET, strlen(SECRET), (const unsigned char *)payload, strlen(payload), md, &n); /* @note HMAC-SHA-256 over the text of the claims. Only the backend and this server know the secret. */
  to_hex(md, 32, out);
}

static void mint(char *out, const char *user, const char *kid, const char *device, long exp, const char *jti) {
  char payload[256], tag[65];
  snprintf(payload, sizeof payload, "%s|%s|%s|%ld|%s", user, kid, device, exp, jti); /* @note The claims: who, which film (by its key ID), which device, when it ends, and a unique ticket ID. */
  mac(payload, tag);
  snprintf(out, 400, "%s.%s", payload, tag);
}

/* Returns NULL and fills ticket_kid, or the reason it was refused. */
static const char *verify(const char *token, long now, char ticket_kid[64]) {
  const char *dot = strrchr(token, '.');
  if (!dot || dot - token >= 255) return "bad token";
  char body[256], f[5][64];
  memcpy(body, token, dot - token); body[dot - token] = 0;
  const char *p = body;
  for (int i = 0; i < 5; i++) {
    const char *end = i < 4 ? strchr(p, '|') : p + strlen(p);
    if (!end || end - p >= 64) return "bad token";
    memcpy(f[i], p, end - p); f[i][end - p] = 0;
    p = end + 1;
  }
  if (strchr(f[4], '|') || !f[3][0]) return "bad token";
  for (const char *c = f[3]; *c; c++) if (*c < '0' || *c > '9') return "bad token";
  char want[65];
  mac(body, want);
  if (strlen(dot + 1) != 64 || CRYPTO_memcmp(want, dot + 1, 64) != 0) return "bad signature"; /* @note Constant-time comparison (OpenSSL's CRYPTO_memcmp), after a length check because it reads exactly that many bytes. */
  if (now >= atol(f[3])) return "token expired"; /* @note The ticket is good for the seconds before exp. At exp it is already over. */
  strcpy(ticket_kid, f[1]);
  return NULL;
}
// @end

// @step request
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

// @step license
/* Fills out with the answer and returns the HTTP status. */
static int serve(const char *token, const char *text, long now, char *out) {
  char ticket_kid[64], kids[8][64], type[32];
  int count;
  const char *err = verify(token, now, ticket_kid);
  if (err) { strcpy(out, err); return 401; } /* @note Ticket first: a request without a good ticket is not even read. */
  err = parse_request(text, kids, &count, type);
  if (err) { strcpy(out, err); return 400; }
  for (int i = 0; i < count; i++)
    if (strcmp(kids[i], ticket_kid)) { strcpy(out, "token does not cover this key ID"); return 403; } /* @note The ticket names one film's key ID. Asking for any other key is refused, even a known one. */
  for (int i = 0; i < count; i++)
    if (strcmp(kids[i], KID)) { strcpy(out, "unknown-kid"); return 404; }
  char k_b64[32], kid_b64[32];
  strcpy(out, "{\"keys\":[");
  for (int i = 0; i < count; i++) {
    b64url_of_hex(KEY, k_b64); b64url_of_hex(kids[i], kid_b64);
    sprintf(out + strlen(out), "%s{\"kty\":\"oct\",\"k\":\"%s\",\"kid\":\"%s\"}", i ? "," : "", k_b64, kid_b64); /* @note A JWK Set: kty "oct" is a symmetric key, k its value, kid its name. */
  }
  sprintf(out + strlen(out), "],\"type\":\"%s\"}", type);
  return 200;
}
// @end

// @step show
static void ask(char *out, const char *type, const char *a, const char *b) {
  char x[32], y[32];
  b64url_of_hex(a, x);
  if (b) { b64url_of_hex(b, y); sprintf(out, "{\"kids\":[\"%s\",\"%s\"],\"type\":\"%s\"}", x, y, type); }
  else sprintf(out, "{\"kids\":[\"%s\"],\"type\":\"%s\"}", x, type);
}

int main(void) {
  char good[400], t2[400], t3[400], edited[400], request[256], two[256], wrong[256], hexkid[256], body[1024], raw_out[64];
  mint(good, "alice", KID, "alice-phone", NOW + 300, "tok-0001");
  printf("ticket %s\n", good);
  ask(request, "temporary", KID, NULL);
  printf("request %s\n", request);
  int status = serve(good, request, NOW, body);
  printf("%d %s\n", status, body);
  char *k = strstr(body, "\"k\":\"") + 5;
  k[22] = 0; /* the "k" value is 22 characters */
  unsigned char back[64];
  to_hex(back, b64url_decode(k, back), raw_out);
  printf("key back %s\n", raw_out);
  mint(t2, "alice", OTHER, "alice-phone", NOW + 300, "tok-0002");
  mint(t3, "alice", OTHER, "alice-phone", NOW + 300, "tok-0003");
  snprintf(edited, sizeof edited, "alice|%s|mallory-pc|%ld|tok-0001.%s", KID, NOW + 300, strrchr(good, '.') + 1); /* the same signature on changed claims */
  ask(two, "temporary", KID, OTHER);
  char other_only[256]; ask(other_only, "temporary", OTHER, NULL);
  ask(wrong, "forever", KID, NULL);
  sprintf(hexkid, "{\"kids\":[\"%s\"],\"type\":\"temporary\"}", KID);
  struct { const char *label, *token, *text; long now; } cases[] = {
    {"no ticket", "", request, NOW},
    {"edited ticket", edited, request, NOW},
    {"expired ticket", good, request, NOW + 300},
    {"ticket for another film", t2, request, NOW},
    {"two keys on one ticket", good, two, NOW},
    {"ticket for an unknown key", t3, other_only, NOW},
    {"bad json", good, "{", NOW},
    {"wrong session type", good, wrong, NOW},
    {"key ID in hex", good, hexkid, NOW},
    {"no key IDs", good, "{\"kids\":[],\"type\":\"temporary\"}", NOW},
  };
  for (int i = 0; i < 10; i++) {
    status = serve(cases[i].token, cases[i].text, cases[i].now, body);
    printf("refused %s: %d %s\n", cases[i].label, status, body);
  }
  return 0;
}
// @end
