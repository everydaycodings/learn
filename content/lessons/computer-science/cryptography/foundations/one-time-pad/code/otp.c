// The one-time pad: XOR with a key as long as the message, and a pad book that never gives out a byte twice.
#include <stdio.h>
#include <string.h>

#define PAD_LEN 24

// @step xor
// out[i] = a[i] XOR b[i]. The caller makes sure all three have n bytes.
static void xor_bytes(unsigned char *out, const unsigned char *a, const unsigned char *b, size_t n) {
    for (size_t i = 0; i < n; i++) out[i] = a[i] ^ b[i]; // @note Each result byte is one message byte XOR one key byte.
}

// Returns 0 on success, -1 if the pad is shorter than the message.
static int encrypt(unsigned char *out, const unsigned char *message, size_t n, const unsigned char *pad, size_t pad_len) {
    if (pad_len < n) return -1; // @note A short key would have to repeat. That breaks the guarantee, so refuse.
    xor_bytes(out, message, pad, n);
    return 0;
}
// @end

// @step book
typedef struct {
    unsigned char pad[PAD_LEN];
    int used[PAD_LEN]; // @note One flag per pad byte. A byte is used at most once.
} PadBook;

static void book_init(PadBook *b, const unsigned char *pad) {
    memcpy(b->pad, pad, PAD_LEN);
    memset(b->used, 0, sizeof b->used);
}

static int book_left(const PadBook *b) {
    int n = 0;
    for (int i = 0; i < PAD_LEN; i++) n += !b->used[i];
    return n;
}

// Copies n pad bytes from offset into key and burns them. Returns -1 and burns nothing if any are used or missing.
static int book_take(PadBook *b, size_t offset, size_t n, unsigned char *key) {
    if (offset + n > PAD_LEN) return -1;
    for (size_t i = offset; i < offset + n; i++)
        if (b->used[i]) return -1; // @note Checked before anything changes, so a refusal burns nothing.
    memcpy(key, b->pad + offset, n);
    for (size_t i = offset; i < offset + n; i++) {
        b->used[i] = 1;
        b->pad[i] = 0; // @note Wipe the byte. A copy that stays around is a copy someone can steal.
    }
    return 0;
}

static int book_seal(PadBook *b, const unsigned char *message, size_t n, size_t *offset, unsigned char *out) {
    unsigned char key[PAD_LEN];
    size_t at = 0;
    while (at < PAD_LEN && b->used[at]) at++; // @note The first unused byte. The offset travels with the message, in the clear.
    if (book_take(b, at, n, key) != 0) return -1;
    *offset = at;
    xor_bytes(out, message, key, n);
    return 0;
}

static int book_open(PadBook *b, size_t offset, const unsigned char *cipher, size_t n, unsigned char *out) {
    unsigned char key[PAD_LEN];
    if (book_take(b, offset, n, key) != 0) return -1; // @note The receiver burns the same bytes on its own copy.
    xor_bytes(out, cipher, key, n);
    return 0;
}
// @end

static void print_hex(const char *label, const unsigned char *b, size_t n) {
    printf("%s", label);
    for (size_t i = 0; i < n; i++) printf("%02x", b[i]);
    printf("\n");
}

int main(void) {
    // The example pad: 24 fixed bytes so every run prints the same numbers. A real pad comes from a physical random source.
    const unsigned char pad[PAD_LEN] = {0x9c, 0x2e, 0xd1, 0x57, 0xb3, 0x68, 0x08, 0x66, 0xe3, 0x3c, 0x5f, 0x69,
                                        0x5d, 0x93, 0x09, 0xb3, 0x41, 0xf3, 0xf4, 0x3c, 0x65, 0x7c, 0xe5, 0x9c};
    const unsigned char message[6] = {'A', 'T', 'T', 'A', 'C', 'K'}, other[6] = {'D', 'E', 'F', 'E', 'N', 'D'};
    unsigned char c[6], out[7] = {0};

    // @step lock
    encrypt(c, message, 6, pad, PAD_LEN);
    print_hex("ciphertext     : ", c, 6);
    encrypt(out, c, 6, pad, PAD_LEN); // @note XOR with the same bytes undoes itself, so locking and unlocking are one function.
    printf("decrypted      : %s\n", out);
    // @end

    // @step fake
    unsigned char fake[6];
    xor_bytes(fake, c, other, 6); // @note The key that "proves" the ciphertext says DEFEND. Any message of the same length has one.
    print_hex("key for DEFEND : ", fake, 6);
    encrypt(out, c, 6, fake, 6);
    printf("opens as       : %s\n", out);
    // @end

    // @step short
    if (encrypt(out, message, 6, pad, 3) != 0) printf("short pad      : refused\n");
    // @end

    // @step send
    PadBook alice, bob; // @note Each side holds a copy of the same pad.
    book_init(&alice, pad);
    book_init(&bob, pad);
    const unsigned char *texts[2] = {message, other};
    for (int i = 0; i < 2; i++) {
        size_t offset;
        unsigned char sealed[6];
        book_seal(&alice, texts[i], 6, &offset, sealed);
        book_open(&bob, offset, sealed, 6, out);
        printf("sent at offset : %zu bob read %s\n", offset, out);
    }
    printf("bytes left     : %d\n", book_left(&alice));
    if (book_open(&bob, 0, c, 6, out) != 0) printf("used pad again : refused\n"); // @note Replaying the first message, or reusing its bytes, is refused by the receiver too.
    // @end

    // @step reuse
    // The mistake the book prevents: two messages locked with the same pad bytes.
    unsigned char c1[6], c2[6], x[6], m[6];
    encrypt(c1, message, 6, pad, PAD_LEN);
    encrypt(c2, other, 6, pad, PAD_LEN);
    xor_bytes(x, c1, c2, 6); // @note The pad cancels. What is left is the first message XOR the second.
    xor_bytes(m, message, other, 6);
    printf("c1 xor c2 = m1 xor m2 : %s\n", memcmp(x, m, 6) == 0 ? "true" : "false");
    xor_bytes(out, x, message, 6); // @note Anyone who knows or guesses one message reads the other, with no key.
    printf("read m2 from m1: %s\n", out);
    // @end
    return 0;
}
