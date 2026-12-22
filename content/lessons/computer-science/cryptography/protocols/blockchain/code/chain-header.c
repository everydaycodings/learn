// Recompute the hash of the first Bitcoin block (block 0, the "genesis block") from its 80-byte header. OpenSSL's libcrypto.
// Layout: https://developer.bitcoin.org/reference/block_chain.html#block-headers (hashes in internal byte order, other numbers little-endian).
// Values: https://blockstream.info/api/block/000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f
#include <stdio.h>
#include <stdint.h>
#include <string.h>
#include <openssl/evp.h>

#define VERSION 1u
#define PREV "0000000000000000000000000000000000000000000000000000000000000000"
#define MERKLE_ROOT "4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b"
#define TIME 1231006505u /* seconds since 1 January 1970, UTC */
#define BITS 0x1D00FFFFu /* the target, in Bitcoin's short notation */
#define NONCE 2083236893u
#define PUBLISHED "000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f"

// @step header
static void le32(uint32_t n, unsigned char *out) {
    for (int i = 0; i < 4; i++) out[i] = (n >> (8 * i)) & 255; // @note Four bytes, the least significant first.
}

static void hex_reversed(const char *h, unsigned char *out) {
    for (int i = 0; i < 32; i++) sscanf(h + 2 * i, "%2hhx", &out[31 - i]); // @note The two hashes are stored with their bytes in reverse order compared with how people write them.
}

static void header_bytes(uint32_t version, const char *prev, const char *root, uint32_t time, uint32_t bits, uint32_t nonce, int reverse_root, unsigned char *out) {
    le32(version, out);
    hex_reversed(prev, out + 4);
    if (reverse_root) hex_reversed(root, out + 36);
    else for (int i = 0; i < 32; i++) sscanf(root + 2 * i, "%2hhx", &out[36 + i]);
    le32(time, out + 68);
    le32(bits, out + 72);
    le32(nonce, out + 76);
}
// @end

// @step hash
static void sha(const unsigned char *in, int len, unsigned char *out) {
    EVP_Digest(in, len, out, NULL, EVP_sha256(), NULL);
}

static void double_sha(const unsigned char *header, unsigned char *out) {
    unsigned char once[32];
    sha(header, 80, once);
    sha(once, 32, out); // @note SHA-256 applied to the SHA-256 of the header.
}

static void block_id(const unsigned char *header, char *out) {
    unsigned char d[32];
    double_sha(header, d);
    for (int i = 0; i < 32; i++) sprintf(out + 2 * i, "%02x", d[31 - i]); // @note The digest is shown with its bytes reversed. That is why a valid hash starts with zeros when written out.
}
// @end

// @step target
static void target_hex(uint32_t bits, char *out) {
    int zeros = 2 * ((bits >> 24) - 3);
    char mantissa[7];
    sprintf(mantissa, "%06x", bits & 0xffffff); // @note The mantissa, then exponent - 3 zero bytes: 0x1d00ffff means ffff followed by 26 zero bytes.
    memset(out, '0', 64);
    out[64] = 0;
    memcpy(out + 64 - zeros - 6, mantissa, 6);
}

static int zero_bits(const char *h) {
    int n = 0;
    for (; *h; h++) {
        int v = *h <= '9' ? *h - '0' : *h - 'a' + 10;
        if (v == 0) { n += 4; continue; }
        int len = 0;
        for (int t = v; t; t >>= 1) len++;
        return n + 4 - len;
    }
    return n;
}
// @end

// @step run
static const char *yes(int b) { return b ? "yes" : "no"; }

int main(void) {
    unsigned char header[80], raw[32];
    char ours[65], target[65], other[65], wrong[65];
    header_bytes(VERSION, PREV, MERKLE_ROOT, TIME, BITS, NONCE, 1, header);
    block_id(header, ours);
    target_hex(BITS, target);
    double_sha(header, raw);
    printf("header bytes        : %d\n", (int)sizeof header);
    printf("header (hex)        : ");
    for (int i = 0; i < 80; i++) printf("%02x", header[i]);
    printf("\nSHA-256 twice, raw  : ");
    for (int i = 0; i < 32; i++) printf("%02x", raw[i]);
    printf("\nreversed (as shown) : %s\n", ours);
    printf("published hash      : %s\n", PUBLISHED);
    printf("matches published   : %s\n", yes(strcmp(ours, PUBLISHED) == 0));
    printf("target from bits    : %s\n", target);
    printf("hash at most target : %s\n", yes(strcmp(ours, target) <= 0));
    printf("leading zero bits   : %d\n", zero_bits(ours));
    header_bytes(VERSION, PREV, MERKLE_ROOT, TIME, BITS, NONCE + 1, 1, header);
    block_id(header, other);
    printf("nonce plus one      : %.12s matches: %s meets target: %s\n", other, yes(strcmp(other, PUBLISHED) == 0), yes(strcmp(other, target) <= 0));
    header_bytes(VERSION, PREV, MERKLE_ROOT, TIME, BITS, NONCE, 0, header);
    block_id(header, wrong);
    printf("root not reversed   : %.12s matches: %s\n", wrong, yes(strcmp(wrong, PUBLISHED) == 0));
    return 0;
}
// @end
