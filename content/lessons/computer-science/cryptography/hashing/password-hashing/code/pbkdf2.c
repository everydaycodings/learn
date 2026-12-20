// PBKDF2-HMAC-SHA-256 from scratch (RFC 8018 section 5.2), on top of the language's own HMAC.
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <stdio.h>
#include <string.h>

// @step prf
static void prf(const unsigned char *password, int plen, const unsigned char *data, int dlen, unsigned char out[32]) {
    unsigned int n = 32;
    HMAC(EVP_sha256(), password, plen, data, dlen, out, &n); // @note The "pseudo-random function": HMAC-SHA-256 keyed with the password. 32 bytes out. It is the only hash call in the whole algorithm.
}
// @end

// @step block
static void block(const unsigned char *password, int plen, const unsigned char *salt, int slen, int iterations, unsigned index, unsigned char t[32]) {
    unsigned char first[64], u[32];
    memcpy(first, salt, slen);
    first[slen] = index >> 24; first[slen + 1] = index >> 16; first[slen + 2] = index >> 8; first[slen + 3] = index;
    prf(password, plen, first, slen + 4, u); // @note U1: the salt followed by the block number as 4 bytes. Different blocks start from different inputs.
    memcpy(t, u, 32); // @note T starts as U1 and collects every later U by XOR.
    for (int i = 1; i < iterations; i++) { // @note U1 was the first iteration, so iterations minus one more remain.
        unsigned char next[32];
        prf(password, plen, u, 32, next); // @note Each U is the HMAC of the one before. This chain cannot be run in parallel: you need U2 to get U3.
        memcpy(u, next, 32);
        for (int k = 0; k < 32; k++) t[k] ^= u[k]; // @note XOR mixes every U into the answer, so the result depends on every step of the chain.
    }
}
// @end

// @step derive
static void derive(const unsigned char *password, int plen, const unsigned char *salt, int slen, int iterations, unsigned char *out, int length) {
    for (unsigned index = 1; (index - 1) * 32 < (unsigned)length; index++) { // @note Block numbers start at 1, not 0. One block is 32 bytes, so 64 bytes costs twice the work.
        unsigned char t[32];
        block(password, plen, salt, slen, iterations, index, t);
        int take = length - (int)(index - 1) * 32;
        memcpy(out + (index - 1) * 32, t, take < 32 ? take : 32); // @note Cut the last block to the length asked for.
    }
}
// @end

static void hex(const unsigned char *b, int n, char *out) {
    for (int i = 0; i < n; i++) sprintf(out + 2 * i, "%02x", b[i]);
}

int main(void) {
    // @step check
    const char *rfc7914 = "55ac046e56e3089fec1691c22544b605f94185216dde0465e68b9d57c20dacbc49ca9cccf179b645991664b39d77ef317c71b845b1e30bd509112041d3a19783";
    unsigned char alice_salt[16] = {0x5b, 0x1e, 0x0c, 0x7a, 0x9d, 0x3f, 0x42, 0xe8, 0xa6, 0xc1, 0xb0, 0x7d, 0x94, 0xe2, 0xf3, 0x58}; // @note Alice's salt from the salting lesson, so the numbers match.
    unsigned char mine[32], lib[32], big[64];
    char text[129];
    derive((const unsigned char *)"hunter2", 7, alice_salt, 16, 1000, mine, 32);
    derive((const unsigned char *)"passwd", 6, (const unsigned char *)"salt", 4, 1, big, 64);
    hex(big, 64, text);
    printf("rfc 7914 c=1  : %s\n", strcmp(text, rfc7914) == 0 ? "ok" : "WRONG"); // @note The published test vector from RFC 7914 section 11.
    hex(mine, 32, text);
    printf("alice, 1000   : %s\n", text);
    PKCS5_PBKDF2_HMAC("hunter2", 7, alice_salt, 16, 1000, EVP_sha256(), 32, lib); // @note Always check your own version against a library. Never ship your own.
    printf("library agrees: %s\n", memcmp(mine, lib, 32) == 0 ? "True" : "False");
    // @end
    return 0;
}
