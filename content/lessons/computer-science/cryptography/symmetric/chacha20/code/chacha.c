// ChaCha20 written out in full, following RFC 8439. Standard library only.
#include <stdint.h>
#include <stdio.h>
#include <string.h>

// @step rotate
static uint32_t rotl(uint32_t x, int n) {
    return (x << n) | (x >> (32 - n)); // @note Shift left n places, then bring the bits that fell off the left end back in on the right.
}
// @end

// @step quarter
static void quarter_round(uint32_t s[16], int a, int b, int c, int d) { // @note Mixes four of the sixteen state words, in place. a, b, c and d are positions in the array.
    s[a] += s[b]; // @note Add. An unsigned 32-bit number wraps at 32 bits by itself.
    s[d] = rotl(s[d] ^ s[a], 16); // @note XOR the sum into d, then rotate d left by 16.
    s[c] += s[d];
    s[b] = rotl(s[b] ^ s[c], 12);
    s[a] += s[b];
    s[d] = rotl(s[d] ^ s[a], 8);
    s[c] += s[d];
    s[b] = rotl(s[b] ^ s[c], 7); // @note Four lines, three operations each: twelve in all. The rotations are 16, 12, 8 and 7.
}
// @end

// @step state
static uint32_t le32(const uint8_t *b) { // @note Little-endian: the first byte is the lowest part of the word, the fourth is the highest.
    return (uint32_t)b[0] | (uint32_t)b[1] << 8 | (uint32_t)b[2] << 16 | (uint32_t)b[3] << 24;
}

static void make_state(uint32_t s[16], const uint8_t key[32], uint32_t counter, const uint8_t nonce[12]) {
    static const uint32_t constants[4] = {0x61707865, 0x3320646e, 0x79622d32, 0x6b206574}; // @note Row 0: four fixed constants. They spell "expand 32-byte k" in ASCII.
    memcpy(s, constants, sizeof constants);
    for (int i = 0; i < 8; i++) s[4 + i] = le32(key + 4 * i); // @note Rows 1 and 2: the 32-byte key as eight words.
    s[12] = counter; // @note Word 12: the block counter, which goes up by one for each 64 bytes of message.
    for (int i = 0; i < 3; i++) s[13 + i] = le32(nonce + 4 * i); // @note Words 13 to 15: the 12-byte nonce as three words.
}
// @end

static const int COLUMNS[4][4] = {{0, 4, 8, 12}, {1, 5, 9, 13}, {2, 6, 10, 14}, {3, 7, 11, 15}};
static const int DIAGONALS[4][4] = {{0, 5, 10, 15}, {1, 6, 11, 12}, {2, 7, 8, 13}, {3, 4, 9, 14}};

static void block(const uint8_t key[32], uint32_t counter, const uint8_t nonce[12], uint8_t out[64]) {
    uint32_t start[16], x[16];
    make_state(start, key, counter, nonce);
    memcpy(x, start, sizeof x);
    // @step rounds
    for (int i = 0; i < 10; i++) { // @note Ten double rounds are twenty rounds.
        for (int q = 0; q < 4; q++) quarter_round(x, COLUMNS[q][0], COLUMNS[q][1], COLUMNS[q][2], COLUMNS[q][3]); // @note A column round: one quarter-round down each of the four columns.
        for (int q = 0; q < 4; q++) quarter_round(x, DIAGONALS[q][0], DIAGONALS[q][1], DIAGONALS[q][2], DIAGONALS[q][3]); // @note A diagonal round: the same quarter-round along four diagonals, so columns get mixed with each other.
    }
    // @end
    // @step add
    for (int i = 0; i < 16; i++) x[i] += start[i]; // @note Add the starting state back in, word by word. Without this the rounds could be run backwards from the output.
    // @end
    // @step serialize
    for (int i = 0; i < 16; i++)
        for (int j = 0; j < 4; j++) out[4 * i + j] = (uint8_t)(x[i] >> (8 * j)); // @note Each word becomes four bytes, lowest byte first. 64 bytes of keystream in all.
    // @end
}

// @step encrypt
static void chacha20(const uint8_t key[32], uint32_t counter, const uint8_t nonce[12], const uint8_t *in, uint8_t *out, size_t len) {
    uint8_t stream[64];
    for (size_t i = 0; i < len; i += 64) { // @note The message is cut into pieces of 64 bytes.
        block(key, counter + (uint32_t)(i / 64), nonce, stream); // @note A new counter value for each piece gives a new block of keystream.
        for (size_t j = i; j < len && j < i + 64; j++) out[j] = in[j] ^ stream[j - i]; // @note XOR hides the message. XOR with the same keystream again gives it back.
    }
}
// @end

static void print_hex(const char *label, const uint8_t *b, size_t n) {
    printf("%s ", label);
    for (size_t i = 0; i < n; i++) printf("%02x", b[i]);
    printf("\n");
}

int main(void) {
    // @step run
    uint8_t key[32];
    for (int i = 0; i < 32; i++) key[i] = (uint8_t)i;
    uint32_t q[16] = {0x11111111, 0x01020304, 0x9b8d6f43, 0x01234567};
    quarter_round(q, 0, 1, 2, 3);
    printf("quarter-round: %08x %08x %08x %08x\n", q[0], q[1], q[2], q[3]);
    const uint8_t nonce[12] = {0, 0, 0, 0, 0, 0, 0, 0x4a, 0, 0, 0, 0};
    uint8_t first[64];
    block(key, 1, nonce, first);
    print_hex("block 1:", first, 64);
    const char *message = "Ladies and Gentlemen of the class of '99: If I could offer you only one tip for the future, sunscreen would be it.";
    size_t len = strlen(message);
    uint8_t sealed[128], opened[128];
    chacha20(key, 1, nonce, (const uint8_t *)message, sealed, len);
    print_hex("ciphertext:", sealed, len);
    chacha20(key, 1, nonce, sealed, opened, len);
    printf("decrypted: %.*s\n", (int)len, (const char *)opened);
    // @end
    return 0;
}
