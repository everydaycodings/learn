// A key, a reset token and a fair die from getrandom(2), the Linux system call for the operating system's secure generator.
// Build: gcc token.c -lcrypto
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/random.h>

// @step key
static void fill(unsigned char *buf, size_t n) {
    while (n > 0) {
        ssize_t got = getrandom(buf, n, 0); // @note Flags 0 means: wait if the generator is not ready yet, never hand out weak bytes.
        if (got < 0) { perror("getrandom"); exit(1); } // @note It can fail. Stop instead of carrying on with an empty buffer.
        buf += got;
        n -= (size_t)got; // @note A big request can come back short, so keep asking for the rest.
    }
}
// @end

// @step reset
static void token_text(char out[37]) {
    unsigned char t[16];
    fill(t, 16); // @note 16 random bytes are 128 bits.
    strcpy(out, "rst_"); // @note The rst_ prefix is only a label.
    for (int i = 0; i < 16; i++) sprintf(out + 4 + 2 * i, "%02x", t[i]); // @note Hex writes each byte as two characters.
}
// @end

// @step die
static int roll(void) {
    unsigned char b;
    do fill(&b, 1); while (b >= 252); // @note 252 is 6 times 42. Bytes 252 to 255 would favour low faces, so throw them away and draw again.
    return b % 6 + 1;
}
// @end

int main(void) {
    unsigned char key[32];
    fill(key, sizeof key);
    char token[37], other[37];
    token_text(token);
    token_text(other);
    int lowest = 6, highest = 1;
    for (int i = 0; i < 600; i++) {
        int r = roll();
        if (r < lowest) lowest = r;
        if (r > highest) highest = r;
    }
    // @step demo
    printf("key          : %zu bytes\n", sizeof key);
    printf("reset token  : %zu characters, prefix %.4s\n", strlen(token), token);
    printf("two tokens   : %s\n", strcmp(token, other) ? "differ" : "SAME"); // @note Two equal tokens would mean the generator is broken, so we print the fact.
    printf("die rolls    : 600 rolls, lowest %d highest %d\n", lowest, highest);
    // @end
    return 0;
}
