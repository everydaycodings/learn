#include <stdio.h>
#include <stdint.h>

static uint64_t gcd(uint64_t a, uint64_t b) { while (b) { uint64_t t = a % b; a = b; b = t; } return a; }

static uint64_t powmod(uint64_t b, uint64_t e, uint64_t m) {
    uint64_t r = 1;
    b %= m;
    while (e) { if (e & 1) r = r * b % m; b = b * b % m; e >>= 1; }
    return r;
}

// @step keygen
static void keygen(uint64_t p, uint64_t q, uint64_t *n, uint64_t *lam, uint64_t *mu) {
    *n = p * q;
    *lam = (p - 1) * (q - 1) / gcd(p - 1, q - 1);  // @note The least common multiple of p-1 and q-1. This is the secret.
    *mu = 1;
    while (*lam * *mu % *n != 1) (*mu)++;  // @note The inverse of lambda mod n, found by trying every number. Fine for n = 35 only.
}
// @end

// @step encrypt
static int encrypt(uint64_t n, uint64_t m, uint64_t r, uint64_t *c) {
    if (gcd(r, n) != 1) return 0;  // @note A random number with a factor of n would leak that factor.
    uint64_t n2 = n * n;
    *c = (1 + m * n) * powmod(r, n, n2) % n2;  // @note (1 + m n) hides m in the "n" part; r to the n hides it behind noise that only the key owner can remove.
    return 1;
}
// @end

// @step add
static uint64_t add(uint64_t n, uint64_t c1, uint64_t c2) {
    return c1 * c2 % (n * n);  // @note Multiplying two ciphertexts adds the two numbers inside them. The server needs no key for this.
}
// @end

// @step scale
static uint64_t scale(uint64_t n, uint64_t c, uint64_t k) {
    return powmod(c, k, n * n);  // @note Adding a number to itself k times is multiplying by k, so a ciphertext to the power k holds k times the number.
}
// @end

// @step decrypt
static uint64_t decrypt(uint64_t n, uint64_t lam, uint64_t mu, uint64_t c) {
    uint64_t x = powmod(c, lam, n * n);  // @note Raising to lambda removes r^n and leaves 1 + (m * lambda) * n.
    return (x - 1) / n * mu % n;  // @note L(x) = (x - 1) / n gives m * lambda. Multiplying by mu gives m.
}
// @end

int main(void) {
    uint64_t n, lam, mu, c1, c2, c3;
    keygen(5, 7, &n, &lam, &mu);
    printf("n = %llu, n squared = %llu, lambda = %llu, mu = %llu\n", (unsigned long long)n, (unsigned long long)(n * n), (unsigned long long)lam, (unsigned long long)mu);
    encrypt(n, 12, 4, &c1);
    encrypt(n, 9, 3, &c2);
    printf("Enc(12, r=4) = %llu\n", (unsigned long long)c1);
    printf("Enc(9, r=3) = %llu\n", (unsigned long long)c2);
    encrypt(n, 12, 6, &c3);
    printf("Enc(12, r=6) = %llu\n", (unsigned long long)c3);
    uint64_t s = add(n, c1, c2);
    printf("sum ciphertext = %llu\n", (unsigned long long)s);
    printf("decrypted sum = %llu\n", (unsigned long long)decrypt(n, lam, mu, s));
    uint64_t d = scale(n, c1, 2);
    printf("twice Enc(12) = %llu, decrypts to %llu\n", (unsigned long long)d, (unsigned long long)decrypt(n, lam, mu, d));
    if (!encrypt(n, 12, 5, &c3)) printf("r = 5 refused: r shares a factor with n\n");
    return 0;
}
