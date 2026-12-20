// Base64 from scratch (RFC 4648). No library: only arrays of bytes and a 64-character alphabet.
#include <stdio.h>
#include <string.h>

// @step alphabet
static const char ALPHABET[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"; // @note Number 0 is A, 25 is Z, 26 is a, 51 is z, 52 is 0, 61 is 9, 62 is + and 63 is /. Six bits can hold 0 to 63, so this is one character per six bits.
// @end

// Writes the text into out (which must hold 4 * ceil(len / 3) + 1 characters).
static void encode(const unsigned char *data, size_t len, char *out) {
    for (size_t i = 0; i < len; i += 3) { // @note Three bytes at a time: 24 bits, which is exactly four groups of six.
        size_t have = len - i < 3 ? len - i : 3;
        // @step join
        unsigned long n = 0; // @note The last group may hold fewer than three bytes. Missing bytes count as zero for now.
        for (size_t k = 0; k < 3; k++) n = (n << 8) | (k < have ? data[i + k] : 0); // @note Shift each byte to its place and combine: one 24-bit number.
        // @end
        // @step split
        int sextets[4] = {(int)(n >> 18) & 63, (int)(n >> 12) & 63, (int)(n >> 6) & 63, (int)n & 63}; // @note Cut the 24 bits into four numbers from 0 to 63. & 63 keeps the lowest six bits.
        // @end
        // @step lookup
        char chars[4];
        for (int k = 0; k < 4; k++) chars[k] = ALPHABET[sextets[k]]; // @note Each number picks one character of the alphabet.
        // @end
        // @step pad
        size_t kept = have + 1; // @note 1 byte holds 8 bits, which fill 2 characters. 2 bytes fill 3 characters. 3 bytes fill 4.
        for (size_t k = 0; k < 4; k++) *out++ = k < kept ? chars[k] : '='; // @note The characters that only held filler zeros are replaced by =, so the length is always a multiple of 4.
        // @end
    }
    *out = 0;
}

// @step decode
// Returns the number of bytes written to out, or -1 when the text is not exactly what encode() could have written.
static int decode(const char *text, unsigned char *out) {
    size_t len = strlen(text);
    if (len % 4 != 0) return -1; // @note Encoder output is always a multiple of 4 characters.
    size_t pads = len >= 2 && text[len - 2] == '=' ? 2 : len >= 1 && text[len - 1] == '=' ? 1 : 0; // @note Only the last one or two characters may be =.
    size_t body = len - pads, written = 0;
    for (size_t i = 0; i < body; i += 4) {
        size_t chars = body - i < 4 ? body - i : 4;
        unsigned long n = 0;
        for (size_t k = 0; k < chars; k++) {
            const char *p = text[i + k] ? strchr(ALPHABET, text[i + k]) : NULL;
            if (!p) return -1; // @note A character outside the alphabet, or an = in the middle. Refuse, do not guess.
            n |= (unsigned long)(p - ALPHABET) << (18 - 6 * k); // @note Put the six-bit numbers side by side again.
        }
        size_t count = chars * 6 / 8; // @note 4 characters give 3 bytes, 3 give 2, 2 give 1.
        if (n & ((1ul << (24 - 8 * count)) - 1)) return -1; // @note The bits beyond the last whole byte must be zero. Otherwise two different texts would decode to the same bytes.
        for (size_t k = 0; k < count; k++) out[written++] = (n >> (16 - 8 * k)) & 255;
    }
    return (int)written;
}
// @end

int main(void) {
    // @step check
    char buf[64];
    unsigned char back[64];
    const char *words[] = {"Hi Bob", "Hi B", "Hi"};
    for (int i = 0; i < 3; i++) {
        encode((const unsigned char *)words[i], strlen(words[i]), buf);
        printf("%s -> %s\n", words[i], buf);
    }
    const char *rfc[][2] = {{"", ""}, {"f", "Zg=="}, {"fo", "Zm8="}, {"foo", "Zm9v"}, {"foob", "Zm9vYg=="}, {"fooba", "Zm9vYmE="}, {"foobar", "Zm9vYmFy"}}; // @note The test vectors from RFC 4648 section 10.
    int ok = 1;
    for (int i = 0; i < 7; i++) {
        encode((const unsigned char *)rfc[i][0], strlen(rfc[i][0]), buf);
        int n = decode(rfc[i][1], back);
        ok = ok && strcmp(buf, rfc[i][1]) == 0 && n == (int)strlen(rfc[i][0]) && memcmp(back, rfc[i][0], (size_t)n) == 0;
    }
    printf("rfc 4648 section 10 : %s\n", ok ? "ok" : "FAILED");
    int n = decode("SGkgQm9i", back);
    printf("decode SGkgQm9i : %.*s\n", n, back);
    const char *bad[] = {"SGk", "SG!g", "SGk=SGk=", "Zh=="};
    for (int i = 0; i < 4; i++) printf("refused %s : %s\n", bad[i], decode(bad[i], back) < 0 ? "yes" : "NO");
    // @end
    return 0;
}
