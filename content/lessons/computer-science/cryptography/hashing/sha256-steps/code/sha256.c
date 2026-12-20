// SHA-256 from scratch, following FIPS 180-4. Build: gcc -o sha256 sha256.c
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

// @step constants
static const uint32_t H0[8] = { // @note The eight start values: the first 32 bits of the square roots of the first 8 primes.
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
};
static const uint32_t K[64] = { // @note The 64 round constants: the first 32 bits of the cube roots of the first 64 primes. Nothing hidden up the sleeve.
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
};
// @end

static uint32_t rotr(uint32_t x, int n) { return (x >> n) | (x << (32 - n)); } // @note Rotate right inside 32 bits: the bits that fall off the right come back on the left.

// @step pad
static size_t pad(const uint8_t *msg, size_t len, uint8_t **out) {
    size_t total = (len + 9 + 63) / 64 * 64; // @note Message + 0x80 + 8 length bytes, rounded up to a multiple of 64. The gap is the zeros.
    uint8_t *p = calloc(total, 1); // @note calloc starts with all zeros.
    memcpy(p, msg, len);
    p[len] = 0x80; // @note A single 1 bit (0x80), then zeros, then the length.
    uint64_t bits = (uint64_t)len * 8; // @note The length in BITS.
    for (int i = 0; i < 8; i++) p[total - 1 - i] = (uint8_t)(bits >> (8 * i)); // @note As 8 bytes, biggest first.
    *out = p;
    return total;
}
// @end

// @step schedule
static void schedule(const uint8_t *block, uint32_t w[64]) {
    for (int i = 0; i < 16; i++)
        w[i] = (uint32_t)block[4 * i] << 24 | (uint32_t)block[4 * i + 1] << 16 | (uint32_t)block[4 * i + 2] << 8 | block[4 * i + 3]; // @note The 64 bytes become 16 words of 32 bits, biggest byte first.
    for (int t = 16; t < 64; t++) {
        uint32_t s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >> 3); // @note Small sigma 0: two rotations and one shift, XORed.
        uint32_t s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >> 10); // @note Small sigma 1, on the word two places back.
        w[t] = w[t - 16] + s0 + w[t - 7] + s1; // @note Each new word mixes four earlier ones. uint32_t addition wraps by itself.
    }
}
// @end

// @step rounds
static void compress(uint32_t h[8], const uint8_t *block) {
    uint32_t w[64];
    schedule(block, w);
    uint32_t a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7]; // @note The eight working variables start as the running value.
    for (int t = 0; t < 64; t++) {
        uint32_t s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25); // @note Big sigma 1: three rotations of e, XORed.
        uint32_t ch = (e & f) ^ (~e & g); // @note Choose: wherever a bit of e is 1 take f, wherever it is 0 take g.
        uint32_t t1 = hh + s1 + ch + K[t] + w[t]; // @note T1 adds h, the sigma, the choice, the round constant and the schedule word.
        uint32_t s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22); // @note Big sigma 0: three rotations of a.
        uint32_t maj = (a & b) ^ (a & c) ^ (b & c); // @note Majority: each bit is whatever at least two of a, b, c agree on.
        uint32_t t2 = s0 + maj;
        hh = g; g = f; f = e; e = d + t1; d = c; c = b; b = a; a = t1 + t2; // @note Everything slides one place right. Only a and e get new values.
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh; // @note Add the result back onto the running value. This is what makes it one-way.
}
// @end

// @step digest
static void sha256(const uint8_t *msg, size_t len, char out[65]) {
    uint32_t h[8];
    memcpy(h, H0, sizeof h); // @note The running value starts at the fixed start values.
    uint8_t *padded;
    size_t total = pad(msg, len, &padded);
    for (size_t i = 0; i < total; i += 64) compress(h, padded + i); // @note One block at a time. The result of one block is the start of the next.
    free(padded);
    for (int i = 0; i < 8; i++) sprintf(out + 8 * i, "%08x", h[i]); // @note Eight words become 32 bytes, shown as 64 hex digits.
}
// @end

int main(void) {
    char hex[65];
    const char *abc = "abc", *two = "abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq";
    sha256((const uint8_t *)abc, strlen(abc), hex);
    printf("abc : %s\n", hex);
    sha256((const uint8_t *)two, strlen(two), hex);
    printf("448 : %s\n", hex);
    return 0;
}
