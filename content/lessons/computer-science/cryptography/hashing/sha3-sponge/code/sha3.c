// SHA3-256 from scratch, following FIPS 202. Build: gcc -o sha3 sha3.c
#include <stdint.h>
#include <stdio.h>
#include <string.h>

// @step constants
static const int RHO[25] = { // @note How far rho turns each lane, in bits. Lane (x, y) is at index x + 5y.
     0,  1, 62, 28, 27,
    36, 44,  6, 55, 20,
     3, 10, 43, 25, 39,
    41, 45, 15, 21,  8,
    18,  2, 61, 56, 14,
};
static const uint64_t RC[24] = { // @note One round constant per round. Iota XORs it into lane 0, so no two rounds are the same.
    0x0000000000000001ULL, 0x0000000000008082ULL, 0x800000000000808AULL, 0x8000000080008000ULL,
    0x000000000000808BULL, 0x0000000080000001ULL, 0x8000000080008081ULL, 0x8000000000008009ULL,
    0x000000000000008AULL, 0x0000000000000088ULL, 0x0000000080008009ULL, 0x000000008000000AULL,
    0x000000008000808BULL, 0x800000000000008BULL, 0x8000000000008089ULL, 0x8000000000008003ULL,
    0x8000000000008002ULL, 0x8000000000000080ULL, 0x000000000000800AULL, 0x800000008000000AULL,
    0x8000000080008081ULL, 0x8000000000008080ULL, 0x0000000080000001ULL, 0x8000000080008008ULL,
};
// @end

// @step rotl
static uint64_t rotl(uint64_t x, int n) {
    return n ? (x << n) | (x >> (64 - n)) : x; // @note Turn a 64-bit lane left by n places. Bits that fall off the left come back on the right. (Shifting by 64 is undefined in C, so 0 is handled apart.)
}
// @end

// @step theta
static void theta(uint64_t a[25]) {
    uint64_t c[5], d[5];
    for (int x = 0; x < 5; x++) c[x] = a[x] ^ a[x + 5] ^ a[x + 10] ^ a[x + 15] ^ a[x + 20]; // @note The parity of each column: five lanes XORed together.
    for (int x = 0; x < 5; x++) d[x] = c[(x + 4) % 5] ^ rotl(c[(x + 1) % 5], 1); // @note Each column gets the parity of its left neighbour and its right neighbour turned by one bit.
    for (int i = 0; i < 25; i++) a[i] ^= d[i % 5]; // @note XOR that into every lane of the column. This is the main spreading step.
}
// @end

// @step rho_pi
static void rho_pi(uint64_t a[25]) {
    uint64_t b[25];
    for (int x = 0; x < 5; x++)
        for (int y = 0; y < 5; y++)
            b[y + 5 * ((2 * x + 3 * y) % 5)] = rotl(a[x + 5 * y], RHO[x + 5 * y]); // @note Rho turns the lane, pi moves it to a new place: (x, y) goes to (y, 2x + 3y).
    memcpy(a, b, sizeof b);
}
// @end

// @step chi
static void chi(uint64_t a[25]) {
    uint64_t b[25];
    memcpy(b, a, sizeof b);
    for (int y = 0; y < 5; y++)
        for (int x = 0; x < 5; x++)
            a[x + 5 * y] = b[x + 5 * y] ^ (~b[(x + 1) % 5 + 5 * y] & b[(x + 2) % 5 + 5 * y]); // @note The only step that is not a plain XOR: a lane is changed by an AND of its two right neighbours in the row.
}
// @end

// @step iota
static void iota(uint64_t a[25], int rnd) {
    a[0] ^= RC[rnd]; // @note A fixed constant into one lane, different every round.
}
// @end

// @step permute
static void keccak_f(uint64_t a[25]) {
    for (int rnd = 0; rnd < 24; rnd++) { // @note Twenty-four rounds of the same five steps.
        theta(a);
        rho_pi(a);
        chi(a);
        iota(a, rnd);
    }
}
// @end

// @step sponge
static void sponge(const uint8_t *msg, size_t len, size_t rate, uint8_t suffix, uint8_t *out, size_t out_len) {
    uint64_t a[25] = {0}; // @note 1600 bits, all zero. Only the first `rate` bytes ever meet the message.
    size_t q = rate - len % rate; // @note Bytes left in the last block, at least 1.
    size_t total = len + q;
    uint8_t p[400] = {0}; // @note Room for messages up to 263 bytes, enough here. A library streams instead.
    memcpy(p, msg, len);
    if (q == 1) p[len] = suffix | 0x80; // @note One byte left: the domain bits and the final 1 bit share it (0x86 for SHA3-256).
    else { p[len] = suffix; p[total - 1] = 0x80; } // @note The domain bits, zeros, then a last 1 bit.
    for (size_t off = 0; off < total; off += rate) {
        for (size_t i = 0; i < rate; i++) a[i / 8] ^= (uint64_t)p[off + i] << (8 * (i % 8)); // @note Soak: XOR the block into the first `rate` bytes of the state, lane by lane, least significant byte first.
        keccak_f(a); // @note Stir the whole state, including the part the message never touched.
    }
    for (size_t i = 0; i < out_len; i++) out[i] = (uint8_t)(a[i / 8] >> (8 * (i % 8))); // @note Squeeze: read bytes from the same first `rate` bytes. The rest stays hidden. 32 bytes is less than one block, so one squeeze is enough.
}
// @end

static void show(const char *label, const uint8_t *msg, size_t len, uint8_t suffix) {
    uint8_t d[32];
    sponge(msg, len, 136, suffix, d, 32); // @note Rate 136 bytes = 1088 bits, so the capacity is 512 bits. The domain byte 0x06 marks SHA-3.
    printf("%s: ", label);
    for (int i = 0; i < 32; i++) printf("%02x", d[i]);
    printf("\n");
}

int main(void) {
    uint8_t a200[200];
    memset(a200, 'a', sizeof a200);
    show("abc         ", (const uint8_t *)"abc", 3, 0x06);
    show("empty       ", (const uint8_t *)"", 0, 0x06);
    show("200 letters ", a200, 200, 0x06);
    show("keccak-256  ", (const uint8_t *)"abc", 3, 0x01);
    return 0;
}
