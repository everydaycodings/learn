// HMAC-SHA-256 from scratch, on top of OpenSSL's SHA256(). Build: gcc hmac.c -lcrypto
#include <openssl/sha.h>
#include <stdio.h>
#include <string.h>

#define BLOCK 64 // SHA-256 reads its input 64 bytes at a time
#define MAXMSG 256

// @step key
static void key_block(const unsigned char *key, size_t len, unsigned char out[BLOCK]) {
    memset(out, 0, BLOCK); // @note Start from 64 zero bytes.
    if (len > BLOCK) SHA256(key, len, out); // @note A key longer than one block is hashed down to 32 bytes first.
    else memcpy(out, key, len); // @note A short key goes at the front, and the zeros after it fill the block to exactly 64 bytes.
}
// @end

// @step pads
#define IPAD 0x36 // @note Two fixed bytes from the standard. They make the inner and outer keys differ.
#define OPAD 0x5c
static void xor_with(const unsigned char *block, unsigned char pad, unsigned char *out) {
    for (int i = 0; i < BLOCK; i++) out[i] = block[i] ^ pad; // @note XOR every byte of the 64-byte key block with one pad byte.
}
// @end

static void hmac_sha256(const unsigned char *key, size_t klen, const unsigned char *msg, size_t mlen, unsigned char tag[32]) {
    unsigned char block[BLOCK], buf[BLOCK + MAXMSG], inner[32]; // @note A message longer than MAXMSG would not fit this buffer. Real code streams it.
    key_block(key, klen, block);
    // @step inner
    xor_with(block, IPAD, buf);
    memcpy(buf + BLOCK, msg, mlen); // @note First pass: hash (key XOR ipad) followed by the message.
    SHA256(buf, BLOCK + mlen, inner);
    // @end
    // @step outer
    xor_with(block, OPAD, buf);
    memcpy(buf + BLOCK, inner, 32); // @note Second pass: hash (key XOR opad) followed by the first result.
    SHA256(buf, BLOCK + 32, tag); // @note This is the tag.
    // @end
}

// @step verify
static int verify(const unsigned char *key, size_t klen, const unsigned char *msg, size_t mlen, const unsigned char tag[32]) {
    unsigned char expected[32]; // @note The receiver makes the tag again from the message it received.
    hmac_sha256(key, klen, msg, mlen, expected);
    unsigned char diff = 0;
    for (int i = 0; i < 32; i++) diff |= expected[i] ^ tag[i]; // @note Collect every difference instead of stopping at the first, so the time does not reveal where they differ.
    return diff == 0;
}
// @end

static void to_hex(const unsigned char *b, int n, char *out) {
    for (int i = 0; i < n; i++) sprintf(out + 2 * i, "%02x", b[i]);
}

int main(void) {
    // @step demo
    const unsigned char *key = (const unsigned char *)"key-4f9a2c";
    const unsigned char *msg = (const unsigned char *)"pay=100&to=alice";
    unsigned char tag[32], rfc[32];
    char text[65];
    hmac_sha256(key, 10, msg, 16, tag);
    to_hex(tag, 32, text);
    printf("tag      : %s\n", text);
    hmac_sha256((const unsigned char *)"Jefe", 4, (const unsigned char *)"what do ya want for nothing?", 28, rfc); // @note RFC 4231 test case 2.
    to_hex(rfc, 32, text);
    printf("rfc 4231 : %s\n", strcmp(text, "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843") == 0 ? "ok" : "WRONG");
    printf("genuine  : %s\n", verify(key, 10, msg, 16, tag) ? "accepted" : "rejected");
    printf("changed  : %s\n", verify(key, 10, (const unsigned char *)"pay=900&to=alice", 16, tag) ? "accepted" : "rejected"); // @note One character differs, so the tag no longer fits.
    // @end
    return 0;
}
