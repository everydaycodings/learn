// Diffie–Hellman on a tiny clock. For learning only: a prime this small is cracked in an instant.
#include <stdio.h>

// @step power
static unsigned long mod_pow(unsigned long base, unsigned long exp, unsigned long p) {
    unsigned long result = 1;
    base %= p; // @note Work with the remainder from the start so numbers stay small.
    while (exp) {
        if (exp & 1) result = result * base % p; // @note If this binary digit of the exponent is 1, multiply the answer by the current square.
        base = base * base % p; // @note Square the base: base, base², base⁴, base⁸ and so on, each time on the clock.
        exp >>= 1; // @note Move to the next binary digit of the exponent.
    }
    return result;
}
// @end

// @step eve
static long discrete_log(unsigned long g, unsigned long target, unsigned long p) {
    unsigned long x = 1;
    for (unsigned long tries = 1; tries < p; tries++) { // @note Eve knows only p, g and A. She tries every power of g in turn.
        x = x * g % p;
        if (x == target) return (long)tries; // @note The first power that lands on A reveals the secret.
    }
    return -1;
}
// @end

int main(void) {
    // @step publics
    unsigned long p = 23, g = 5; // @note Public and agreed in advance: the size of the clock and the base. Anyone may know them.
    unsigned long a = 6; // @note Alice's secret number. It never leaves her machine.
    unsigned long b = 15; // @note Bob's secret number. It never leaves his.
    unsigned long A = mod_pow(g, a, p); // @note Alice sends 5⁶ on the clock of 23, which is 8.
    unsigned long B = mod_pow(g, b, p); // @note Bob sends 5¹⁵ on the clock of 23, which is 19.
    printf("A=%lu B=%lu\n", A, B);
    // @end

    // @step shared
    unsigned long alice = mod_pow(B, a, p); // @note Alice raises Bob's public value to her own secret.
    unsigned long bob = mod_pow(A, b, p); // @note Bob raises Alice's public value to his own secret. (g^b)^a and (g^a)^b are both g^(a·b).
    printf("alice=%lu bob=%lu\n", alice, bob);
    // @end

    printf("eve found a = %ld\n", discrete_log(g, A, p));
    return 0;
}
