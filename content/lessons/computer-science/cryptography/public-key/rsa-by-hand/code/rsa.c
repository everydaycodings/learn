// Textbook RSA with tiny primes. For learning only: never use it to protect anything.   Build: gcc rsa.c
#include <stdio.h>
#include <string.h>

// @step gcd
static long gcd(long a, long b) {
  while (b) {  // @note Euclid's idea: gcd(a, b) is the same as gcd(b, a mod b), until nothing is left over.
    long t = a % b;
    a = b;
    b = t;
  }
  return a;  // @note The last non-zero number is the greatest common divisor.
}
// @end

// @step inverse
static long mod_inverse(long a, long m) {
  long old_r = a, r = m;  // @note Remainders of Euclid's algorithm, starting from a and m.
  long old_x = 1, x = 0;  // @note Tracks how many a's each remainder is made of, so we end with a·x ≡ 1 (mod m).
  while (r) {
    long q = old_r / r;  // @note How many times r fits into old_r.
    long t = old_r - q * r; old_r = r; r = t;
    t = old_x - q * x; old_x = x; x = t;
  }
  if (old_r != 1) return -1;  // @note Only when gcd(a, m) is 1 does an inverse exist.
  return (old_x % m + m) % m;  // @note The extra + m keeps a negative result between 0 and m - 1.
}
// @end

// @step power
static long mod_pow(long base, long exp, long n) {
  long result = 1;
  base %= n;  // @note Work with the remainder from the start so numbers stay small.
  while (exp) {
    if (exp & 1) result = result * base % n;  // @note If this binary digit of the exponent is 1, multiply the answer by the current square.
    base = base * base % n;  // @note Square the base: base, base², base⁴, base⁸ and so on, each time mod n.
    exp >>= 1;  // @note Move to the next binary digit of the exponent.
  }
  return result;
}
// @end

int main(void) {
  // @step keys
  long p = 5, q = 11;  // @note Two secret primes. Real ones have over 300 digits each.
  long n = p * q;  // @note The modulus, 55. It is public.
  long phi = (p - 1) * (q - 1);  // @note 40. How many numbers below n share no factor with n. Only someone who knows p and q can work this out.
  long e = 3;  // @note The public exponent: the smallest odd number that shares no factor with phi.
  while (gcd(e, phi) != 1) e += 2;
  long d = mod_inverse(e, phi);  // @note The private exponent: e·d leaves remainder 1 when divided by phi.
  printf("n=%ld phi=%ld e=%ld d=%ld\n", n, phi, e, d);
  // @end

  // @step encrypt
  const char *word = "HELLO";
  long cipher[16];
  size_t len = strlen(word);
  printf("cipher:");
  for (size_t i = 0; i < len; i++) {
    long m = word[i] - 64;  // @note A=1 up to Z=26. Every number must be smaller than n.
    cipher[i] = mod_pow(m, e, n);  // @note The whole lock: raise each number to e, mod n. Only the public key is used.
    printf(" %ld", cipher[i]);
  }
  printf("\n");
  // @end

  // @step decrypt
  char plain[16] = {0};
  for (size_t i = 0; i < len; i++) plain[i] = (char)(mod_pow(cipher[i], d, n) + 64);  // @note The same move with d. Only the owner of d can do it.
  printf("plain: %s\n", plain);
  // @end
  return 0;
}
