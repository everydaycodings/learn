// A classical simulation of BB84 on an ordinary computer. There is no quantum hardware here: a "photon" is two numbers (bit, basis)
// and the quantum rule is a coin. Same seed, same output. Standard C library only.
#include <stdint.h>
#include <stdio.h>

#define SEED 20261240u
#define PHOTONS 2000
#define SAMPLE 200 /* kept bits Alice and Bob read out loud to each other, and then throw away */
#define LIMIT 110  /* abort above 110 per thousand (11%) */

// @step rng
static uint32_t state;
static int coin(void) {
    state ^= state << 13; // @note Marsaglia's xorshift32: three shift-and-XOR moves on a 32-bit number. Fine for a simulation, never for keys.
    state ^= state >> 17;
    state ^= state << 5;
    return (int)(state >> 31); // @note Keep the top bit: one fair coin per call.
}
// @end

// @step measure
static int measure(int bit, int prep_basis, int meas_basis, int flip) {
    return prep_basis == meas_basis ? bit : flip; // @note Right basis: the bit comes out. Wrong basis: the photon gives a coin flip and the old bit is gone.
}
// @end

// @step run
static int run(int eve, int *alice, int *bob) {
    state = SEED;
    int kept = 0;
    for (int i = 0; i < PHOTONS; i++) {
        int a_bit = coin(), a_basis = coin(), e_basis = coin(), b_basis = coin(), e_flip = coin(), b_flip = coin(); // @note Six draws every time, so Eve on or off sees the very same photons.
        int bit = a_bit, basis = a_basis;
        if (eve) {
            bit = measure(bit, basis, e_basis, e_flip); // @note Eve measures, in a basis she guesses.
            basis = e_basis; // @note She resends a new photon in the basis she used.
        }
        int got = measure(bit, basis, b_basis, b_flip);
        if (a_basis == b_basis) { alice[kept] = a_bit; bob[kept] = got; kept++; } // @note Sifting: Alice and Bob announce bases (never bits) and keep the positions where they match.
    }
    return kept;
}
// @end

// @step check
static void decide(const int *alice, const int *bob) {
    int errors = 0;
    for (int i = 0; i < SAMPLE; i++) if (alice[i] != bob[i]) errors++; // @note Compare the first SAMPLE kept bits out loud. These bits are now public and are dropped.
    int pm = errors * 1000 / SAMPLE;
    printf("              sample errors %d of %d (%d.%d%%): %s\n", errors, SAMPLE, pm / 10, pm % 10, pm <= LIMIT ? "keep" : "abort"); // @note Above the limit, assume someone listened and throw everything away.
}
// @end

int main(void) {
    static int alice[PHOTONS], bob[PHOTONS];
    for (int eve = 0; eve < 2; eve++) {
        int kept = run(eve, alice, bob);
        int errors = 0;
        for (int i = 0; i < kept; i++) if (alice[i] != bob[i]) errors++;
        int pm = errors * 1000 / kept;
        printf("%s: kept %d of %d, wrong %d (%d.%d%%)\n", eve ? "with Eve   " : "without Eve", kept, PHOTONS, errors, pm / 10, pm % 10);
        decide(alice, bob);
    }
    return 0;
}
