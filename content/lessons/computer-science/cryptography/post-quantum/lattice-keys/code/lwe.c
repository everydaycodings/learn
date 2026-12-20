// Toy learning with errors (LWE), from scratch. Not secure: it shows the shape of ML-KEM and nothing more.
#include <stdio.h>

// @step params
#define Q 97 // @note The clock has 97 positions.
#define N 4  // @note The secret has 4 numbers.
#define M 8  // @note The public key has 8 equations.

static const int secret[N] = {3, 1, 4, 2};  // @note The one thing Alice keeps to herself.
static const int base_error[M] = {1, -1, 0, 1, -1, 1, 0, -1};  // @note A fixed pattern of small errors, so every language prints the same numbers. Real code draws them at random.

static int mod(int a) { return ((a % Q) + Q) % Q; }  // @note C keeps the minus sign on negatives, so fold them back onto the clock.

static int dot(const int *a) {
  int t = 0;
  for (int j = 0; j < N; j++) t += a[j] * secret[j];
  return mod(t);
}

static unsigned state = 1;
static int rnd(void) {  // @note A tiny fixed generator, only to get the same "random" numbers everywhere. Never use one like it for secrets.
  state = (state * 75 + 74) % 65537;
  return (int)state;
}

static int A[M][N];  // @note The public matrix: 8 rows, 4 numbers each, anyone may see it.
static int masks[8];  // @note Eight "which rows to add" choices, used later to hide eight bits.
// @end

// @step keygen
static void make_b(int noise, int *b) {
  for (int i = 0; i < M; i++) b[i] = mod(dot(A[i]) + base_error[i] * noise);  // @note b = A·s + e. One small error per row is what turns easy equations into a hard puzzle.
}
// @end

// @step encrypt
static int encrypt(const int *b, int bit, int mask, int *u) {
  int v = 0;
  for (int j = 0; j < N; j++) u[j] = 0;
  for (int i = 0; i < M; i++) {
    if (!((mask >> i) & 1)) continue;  // @note Bit i of the mask says whether row i is used.
    for (int j = 0; j < N; j++) u[j] += A[i][j];  // @note Add the chosen rows of A: this is the public part of the ciphertext.
    v += b[i];  // @note Add the same rows of b.
  }
  for (int j = 0; j < N; j++) u[j] = mod(u[j]);
  return mod(v + bit * (Q / 2));  // @note Turn half a clock (48) for a 1. A 0 adds nothing.
}
// @end

// @step decrypt
static int decrypt(const int *u, int v, int *d_out, int *dist_out) {
  int d = mod(v - dot(u));  // @note Taking away u·s cancels the equations and leaves the bit plus the added-up errors.
  int dist = d < Q - d ? d : Q - d;  // @note How far d is from 0, going the short way round the clock.
  *d_out = d;
  *dist_out = dist;
  return dist > Q / 4;  // @note Near 0 is a 0. More than a quarter turn away is a 1.
}
// @end

static int as_byte(const int *bits) {
  int t = 0;
  for (int k = 0; k < 8; k++) t = t * 2 + bits[k];
  return t;
}

int main(void) {
  for (int i = 0; i < M; i++)
    for (int j = 0; j < N; j++) A[i][j] = rnd() % Q;
  for (int k = 0; k < 8; k++) masks[k] = rnd() % 256;

  int b[M], u[N], d, dist;
  make_b(1, b);
  printf("secret   : %d %d %d %d\n", secret[0], secret[1], secret[2], secret[3]);
  printf("public b : %d %d %d %d %d %d %d %d\n", b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7]);
  int v = encrypt(b, 1, 0x2d, u);
  int bit = decrypt(u, v, &d, &dist);
  printf("bit 1    : u = %d %d %d %d, v = %d\n", u[0], u[1], u[2], u[3], v);
  printf("decrypted: %d (v - u.s = %d, distance from 0 is %d)\n", bit, d, dist);

  // @step share
  int key_bits[8] = {1, 0, 1, 1, 0, 0, 1, 0};  // @note Bob picks 8 secret bits. They become a one-byte key.
  int got[8];
  for (int k = 0; k < 8; k++) {
    int cv = encrypt(b, key_bits[k], masks[k], u);  // @note Each bit is hidden with its own subset of rows. These 8 pairs travel to Alice.
    got[k] = decrypt(u, cv, &d, &dist);  // @note Alice reads the bit back with her secret.
  }
  printf("key sent : %02x\n", as_byte(key_bits));
  printf("key got  : %02x\n", as_byte(got));
  // @end

  // @step noise
  int noises[2] = {1, 9};
  for (int n = 0; n < 2; n++) {
    int bn[M], wrong = 0;
    make_b(noises[n], bn);  // @note Same secret, same matrix, bigger errors.
    for (int mask = 0; mask < 256; mask++)
      for (int bt = 0; bt < 2; bt++) {
        int cv = encrypt(bn, bt, mask, u);  // @note Try every subset of rows and both bits, count wrong answers.
        if (decrypt(u, cv, &d, &dist) != bt) wrong++;
      }
    printf("noise %d  : %d of 512 read wrong\n", noises[n], wrong);  // @note Once the added-up error can pass a quarter turn (24), some subsets break.
  }
  // @end
  return 0;
}
