// A Lamport one-time signature with SHA-256, from scratch. This key signs 8 bits so it fits on a page; a real one signs all 256.
#include <openssl/sha.h>
#include <stdio.h>
#include <string.h>

typedef unsigned char u8;
#define N 8 // @note The number of digest bits this key can sign.

static void sha(const u8 *in, size_t len, u8 out[32]) { SHA256(in, len, out); } // @note SHA-256 of some bytes, written into 32 bytes.
static const char *SEED = "learn-hash-signatures"; // @note Every secret comes from this seed, so every language prints the same key. Real keys use fresh random bytes.

// @step keygen
static u8 sk[N][2][32], pk[N][2][32]; // @note 8 pairs of secrets: 16 in all, and the hash of each.

static void keygen(void) {
  u8 buf[64];
  size_t n = strlen(SEED);
  memcpy(buf, SEED, n);
  buf[n] = 0;
  for (int i = 0; i < N; i++)
    for (int b = 0; b < 2; b++) {
      buf[n + 1] = (u8)i;
      buf[n + 2] = (u8)b;
      sha(buf, n + 3, sk[i][b]); // @note The secret for position i and bit value b: a hash of the seed and where it belongs.
      sha(sk[i][b], 32, pk[i][b]); // @note The public key is the hash of every secret. Nobody can run a hash backwards to find a secret.
    }
}
// @end

static void digest_bits(const char *message, int bits[N]) {
  u8 d[32];
  sha((const u8 *)message, strlen(message), d);
  for (int i = 0; i < N; i++) bits[i] = (d[i >> 3] >> (7 - (i & 7))) & 1; // @note The first 8 bits of the message's SHA-256, first bit first.
}

// @step sign
static void sign(const int bits[N], u8 sig[N][32]) {
  for (int i = 0; i < N; i++) memcpy(sig[i], sk[i][bits[i]], 32); // @note For each bit, reveal the secret that belongs to its value. The other secret of the pair stays hidden.
}
// @end

// @step verify
static int verify(const int bits[N], const u8 sig[N][32], int count) {
  if (count != N) return 0; // @note A signature of the wrong length is refused before anything else.
  for (int i = 0; i < N; i++) {
    u8 h[32];
    sha(sig[i], 32, h);
    if (memcmp(h, pk[i][bits[i]], 32) != 0) return 0; // @note Hash each revealed secret and compare it with the public hash for that bit.
  }
  return 1;
}
// @end

static const char *word(int ok) { return ok ? "accepted" : "rejected"; }
static void show_bits(const int bits[N]) { for (int i = 0; i < N; i++) printf("%d", bits[i]); }

static void grind(const char *wish, int known[N][2], char *out) {
  for (int c = 1;; c++) { // @note Try "wish #1", "wish #2", ... until a message's digest uses only secrets the attacker holds.
    int bits[N], ok = 1;
    snprintf(out, 64, "%s #%d", wish, c);
    digest_bits(out, bits);
    for (int i = 0; i < N; i++) ok = ok && known[i][bits[i]];
    if (ok) return;
  }
}

int main(void) {
  keygen();
  const char *message = "PAY BOB 5";
  int bits[N];
  u8 sig[N][32];
  digest_bits(message, bits);
  sign(bits, sig);
  printf("message    : %s\ndigest     : ", message);
  show_bits(bits);
  printf("\nkey        : pair 0 hashes %02x%02x%02x %02x%02x%02x\n", pk[0][0][0], pk[0][0][1], pk[0][0][2], pk[0][1][0], pk[0][1][1], pk[0][1][2]);
  printf("signature  : %d secrets of 32 bytes = %d bytes\n", N, N * 32);
  printf("verify     : %s\n", word(verify(bits, sig, N)));
  int other[N];
  digest_bits("PAY BOB 6", other);
  printf("other text : %s (PAY BOB 6)\n", word(verify(other, sig, N)));
  printf("empty sig  : %s\n", word(verify(bits, sig, 0)));
  printf("full size  : 256 pairs, signature %d bytes, public key %d bytes\n", 256 * 32, 2 * 256 * 32);

  // @step leak
  const char *second = "PAY EVE 500";
  int bits2[N];
  u8 sig2[N][32];
  digest_bits(second, bits2);
  sign(bits2, sig2); // @note A careless signer uses the same key for a second message.
  int has[N][2] = {{0}}, held = 0, signable = 1;
  u8 secrets[N][2][32];
  for (int i = 0; i < N; i++) {
    has[i][bits[i]] = 1; // @note Everything revealed is now known to anyone who saw the signatures.
    memcpy(secrets[i][bits[i]], sig[i], 32);
    has[i][bits2[i]] = 1;
    memcpy(secrets[i][bits2[i]], sig2[i], 32);
    held += has[i][0] + has[i][1];
    if (has[i][0] && has[i][1]) signable *= 2; // @note A position with both secrets known can sign either bit, so it doubles the digests the attacker can sign.
  }
  printf("second     : %s digest ", second);
  show_bits(bits2);
  printf("\nknown      : %d of %d secrets\nsignable   : %d of %d digests\n", held, 2 * N, signable, 1 << N);
  char forged_text[64];
  int fbits[N];
  u8 forged[N][32];
  grind("PAY MALLORY 500", has, forged_text);
  digest_bits(forged_text, fbits);
  for (int i = 0; i < N; i++) memcpy(forged[i], secrets[i][fbits[i]], 32); // @note The forged signature is built only from secrets that were already revealed.
  printf("forged     : %s %s\n", forged_text, word(verify(fbits, forged, N)));
  int one[N][2] = {{0}};
  for (int i = 0; i < N; i++) one[i][bits[i]] = 1;
  grind("PAY MALLORY 500", one, forged_text);
  printf("one signature only : %s\n", forged_text);
  // @end
  return 0;
}
