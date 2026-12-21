// The symmetric-key ratchet from scratch: a chain key, and one HMAC-SHA-256 for each thing it makes.
// One HMAC with the constant 1 gives a message key, one with the constant 2 gives the next chain key (Signal Double Ratchet, section 5.2).
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <stdio.h>
#include <string.h>

typedef unsigned char u8;

static void print_hex(const u8 *b, int n) {
    for (int i = 0; i < n; i++) printf("%02x", b[i]);
}

// @step hmac
static void mac(const u8 *key, int klen, const u8 *data, int dlen, u8 out[32]) {
    unsigned int len = 32;
    HMAC(EVP_sha256(), key, klen, data, (size_t)dlen, out, &len); // @note HMAC-SHA-256 from OpenSSL. The check in main runs it on a published test case.
}
// @end

// @step chain
static void step(const u8 ck[32], u8 mk[32], u8 next[32]) {
    const u8 one = 1, two = 2;
    mac(ck, 32, &one, 1, mk); // @note Two different constants give two unrelated-looking outputs from one chain key. With the same constant for both, the message key would also be the next chain key.
    mac(ck, 32, &two, 1, next);
}

// Fills mks[n] with the message key of step n and cks[n] with the chain key before it. The old chain key is overwritten by the next one in the loop's variable.
static void keys_from(const u8 start[32], int count, u8 mks[][32], u8 cks[][32]) {
    u8 ck[32], next[32];
    memcpy(ck, start, 32);
    for (int n = 0; n < count; n++) {
        memcpy(cks[n], ck, 32);
        step(ck, mks[n], next);
        memcpy(ck, next, 32); // @note The old chain key is dropped as soon as the next one exists. That is the whole of forward secrecy for the chain.
    }
}
// @end

// @step thief
int main(void) {
    u8 want[32] = {0x5b, 0xdc, 0xc1, 0x46, 0xbf, 0x60, 0x75, 0x4e, 0x6a, 0x04, 0x24, 0x26, 0x08, 0x95, 0x75, 0xc7, 0x5a, 0x00, 0x3f, 0x08, 0x9d, 0x27, 0x39, 0x83, 0x9d, 0xec, 0x58, 0xb9, 0x64, 0xec, 0x38, 0x43};
    u8 got[32];
    mac((const u8 *)"Jefe", 4, (const u8 *)"what do ya want for nothing?", 28, got);
    printf("rfc 4231 case 2 : %s\n", memcmp(got, want, 32) == 0 ? "ok" : "WRONG");

    u8 start[32];
    EVP_Digest("ratchet test shared secret", 26, start, NULL, EVP_sha256(), NULL); // stands for the secret the two phones agreed
    u8 real_mk[13][32], real_ck[13][32];
    keys_from(start, 13, real_mk, real_ck);
    printf("chain key 0     : "); print_hex(start, 32); printf("\n");
    for (int n = 0; n < 3; n++) { printf("message key %d   : ", n); print_hex(real_mk[n], 32); printf("\n"); }
    u8 stolen[32];
    memcpy(stolen, real_ck[3], 32); // @note The thief copies the chain key as it stands after three messages.
    printf("chain key 3     : "); print_hex(stolen, 32); printf("\n");
    u8 their_mk[10][32], their_ck[10][32];
    keys_from(stolen, 10, their_mk, their_ck); // @note From the stolen chain key the thief can run the same steps forward.
    int later = 1, earlier = 0;
    for (int i = 0; i < 10; i++) {
        later = later && memcmp(their_mk[i], real_mk[3 + i], 32) == 0;
        for (int j = 0; j < 3; j++) earlier = earlier || memcmp(their_mk[i], real_mk[j], 32) == 0;
    }
    printf("thief, keys 3 to 12 equal the real ones : %s\n", later ? "yes" : "no");
    printf("thief, any of them equals key 0, 1 or 2 : %s\n", earlier ? "yes" : "no"); // @note Going back would mean running HMAC backwards, which nobody knows how to do.
    return 0;
}
// @end
