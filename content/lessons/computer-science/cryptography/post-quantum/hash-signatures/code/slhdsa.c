// A Merkle tree of Lamport keys: one public key, four signatures. The shape of XMSS and LMS, at lesson size.
// Real systems use a vetted SLH-DSA (FIPS 205) or LMS/XMSS (RFC 8554, RFC 8391, SP 800-208) library, never this.
#include <openssl/sha.h>
#include <stdio.h>
#include <string.h>

typedef unsigned char u8;
#define N 8 // @note Digest bits per one-time key, as in the Lamport listing.
#define HEIGHT 2 // @note The tree has 2 levels above the leaves, so 2 x 2 = 4 one-time keys.
#define LEAVES (1 << HEIGHT)

static void sha(const u8 *in, size_t len, u8 out[32]) { SHA256(in, len, out); }
static const char *SEED = "learn-hash-signatures";

// @step keygen
typedef struct { u8 h[N][2][32]; } OneTime;
static OneTime sk[LEAVES], pk[LEAVES]; // @note One Lamport key pair per leaf.
static u8 level0[LEAVES][32], level1[LEAVES / 2][32], root[32];

static void secret(int leaf, int i, int b, u8 out[32]) {
  u8 buf[64];
  size_t n = strlen(SEED);
  memcpy(buf, SEED, n);
  buf[n] = (u8)leaf; // @note The same derivation as before, with the leaf number added so every leaf has its own secrets.
  buf[n + 1] = (u8)i;
  buf[n + 2] = (u8)b;
  sha(buf, n + 3, out);
}
static void leaf_of(const OneTime *p, u8 out[32]) { // @note A leaf is the hash of a whole one-time public key, with a 0 in front.
  u8 buf[1 + N * 2 * 32];
  buf[0] = 0;
  memcpy(buf + 1, p->h, N * 2 * 32);
  sha(buf, sizeof buf, out);
}
static void pair_of(const u8 l[32], const u8 r[32], u8 out[32]) { // @note A parent is the hash of its two children, with a 1 in front, as in the Merkle tree lesson.
  u8 buf[65];
  buf[0] = 1;
  memcpy(buf + 1, l, 32);
  memcpy(buf + 33, r, 32);
  sha(buf, 65, out);
}
static void keygen(void) {
  for (int leaf = 0; leaf < LEAVES; leaf++) {
    for (int i = 0; i < N; i++)
      for (int b = 0; b < 2; b++) {
        secret(leaf, i, b, sk[leaf].h[i][b]);
        sha(sk[leaf].h[i][b], 32, pk[leaf].h[i][b]);
      }
    leaf_of(&pk[leaf], level0[leaf]);
  }
  for (int i = 0; i < LEAVES / 2; i++) pair_of(level0[2 * i], level0[2 * i + 1], level1[i]); // @note Hash neighbours in pairs until one hash is left.
  pair_of(level1[0], level1[1], root); // @note The root is the whole public key: 32 bytes, however many one-time keys sit under it.
}
// @end

static void digest_bits(const char *message, int bits[N]) {
  u8 d[32];
  sha((const u8 *)message, strlen(message), d);
  for (int i = 0; i < N; i++) bits[i] = (d[i >> 3] >> (7 - (i & 7))) & 1;
}

typedef struct {
  int index, sig_len, path_len;
  u8 sig[N][32];
  OneTime pk;
  u8 path[HEIGHT][32];
} Sig;

// @step sign
static int counter = 0; // @note The signer's state: the next unused leaf. It must never go backwards.

static void sign_at(int index, const char *message, Sig *s) {
  int bits[N];
  digest_bits(message, bits);
  s->index = index;
  s->sig_len = N;
  s->path_len = HEIGHT;
  s->pk = pk[index];
  for (int i = 0; i < N; i++) memcpy(s->sig[i], sk[index].h[i][bits[i]], 32); // @note The one-time signature, as in the Lamport listing.
  memcpy(s->path[0], level0[index ^ 1], 32); // @note The sibling hash at each level: what the verifier needs to climb to the root.
  memcpy(s->path[1], level1[(index >> 1) ^ 1], 32);
}
static int sign(const char *message, Sig *s) {
  if (counter >= LEAVES) return 0; // @note Every one-time key is used. A stateful scheme stops here.
  int index = counter++; // @note Move the counter before the signature leaves the signer.
  sign_at(index, message, s);
  return 1;
}
// @end

// @step verify
static int verify(const char *message, const Sig *s) {
  if (s->index < 0 || s->index >= LEAVES) return 0; // @note The index must be one of the real leaves. -1 and 4 are refused.
  if (s->path_len != HEIGHT || s->sig_len != N) return 0; // @note A path or signature of the wrong length is refused.
  int bits[N];
  digest_bits(message, bits);
  for (int i = 0; i < N; i++) {
    u8 h[32];
    sha(s->sig[i], 32, h);
    if (memcmp(h, s->pk.h[i][bits[i]], 32) != 0) return 0; // @note First the Lamport check against the public key that came with the signature.
  }
  u8 cur[32], next[32];
  leaf_of(&s->pk, cur); // @note Then climb: is that public key one of the leaves under the root?
  for (int h = 0; h < HEIGHT; h++) {
    if (((s->index >> h) & 1) == 0) pair_of(cur, s->path[h], next); // @note The index, not the sender, says whether the sibling is on the left or the right.
    else pair_of(s->path[h], cur, next);
    memcpy(cur, next, 32);
  }
  return memcmp(cur, root, 32) == 0;
}
// @end

static const char *word(int ok) { return ok ? "accepted" : "rejected"; }

int main(void) {
  keygen();
  printf("root       : ");
  for (int i = 0; i < 32; i++) printf("%02x", root[i]);
  printf("\nsignature  : %d bytes = 8 secrets + 16 hashes + 2 path hashes, 32 bytes each\n", N * 32 + 2 * N * 32 + HEIGHT * 32);
  const char *messages[4] = {"PAY BOB 5", "PAY BOB 6", "PAY BOB 7", "PAY BOB 8"};
  Sig signed_[4], extra;
  for (int i = 0; i < 4; i++) sign(messages[i], &signed_[i]);
  for (int i = 0; i < 4; i++) printf("sign %d     : index %d %s %s\n", i, signed_[i].index, messages[i], word(verify(messages[i], &signed_[i])));
  printf("fifth      : %s\n", sign("PAY BOB 9", &extra) ? "signed" : "refused, all 4 keys used");
  Sig t = signed_[1];
  printf("wrong text : %s\n", word(verify("PAY BOB 5", &t)));
  t.index = -1;
  printf("index -1   : %s\n", word(verify(messages[1], &t)));
  t.index = 4;
  printf("index 4    : %s\n", word(verify(messages[1], &t)));
  t.index = 0;
  printf("index moved: %s\n", word(verify(messages[1], &t)));
  t = signed_[1];
  t.path_len = 0;
  printf("empty path : %s\n", word(verify(messages[1], &t)));
  t.path_len = 1;
  printf("short path : %s\n", word(verify(messages[1], &t)));
  t = signed_[1];
  t.path[0][0] ^= 1;
  printf("bad path   : %s\n", word(verify(messages[1], &t)));

  // @step reuse
  counter = 0; // @note A backup of the counter is restored. The signer forgets that leaf 0 was used.
  Sig again;
  sign("PAY EVE 500", &again); // @note Leaf 0 signs a second, different message.
  printf("restored   : index %d signs a second message, %s\n", again.index, word(verify("PAY EVE 500", &again)));
  int has[N][2] = {{0}};
  u8 secrets[N][2][32];
  const char *seen[2] = {"PAY BOB 5", "PAY EVE 500"};
  const Sig *from[2] = {&signed_[0], &again};
  for (int k = 0; k < 2; k++) {
    int bits[N];
    digest_bits(seen[k], bits);
    for (int i = 0; i < N; i++) {
      has[i][bits[i]] = 1; // @note Anyone who saw both signatures holds these secrets.
      memcpy(secrets[i][bits[i]], from[k]->sig[i], 32);
    }
  }
  for (int c = 1;; c++) {
    char m[64];
    int bits[N], ok = 1;
    snprintf(m, sizeof m, "PAY MALLORY 500 #%d", c); // @note The attacker looks for a message whose digest needs only secrets they hold.
    digest_bits(m, bits);
    for (int i = 0; i < N; i++) ok = ok && has[i][bits[i]];
    if (!ok) continue;
    Sig forged = again;
    for (int i = 0; i < N; i++) memcpy(forged.sig[i], secrets[i][bits[i]], 32); // @note Same leaf, same path, same public key. Only the revealed secrets change.
    printf("forged     : %s %s (never signed by the owner)\n", m, word(verify(m, &forged)));
    break;
  }
  // @end
  return 0;
}
