// A short key stretched into a long keystream, with a tag that catches changes: AES-256-GCM from OpenSSL's EVP interface.
#include <openssl/evp.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

// @step setup
static unsigned char key[32]; // @note 32 bytes. This one short key covers a message of any length. A one-time pad would need a key as long as the message.

// Seals n bytes: writes n bytes of ciphertext and then the 16-byte tag, so out needs n + 16 bytes.
static void gcm_seal(const unsigned char nonce[12], const unsigned char *msg, int n, unsigned char *out) {
    EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
    int len;
    EVP_EncryptInit_ex(c, EVP_aes_256_gcm(), NULL, key, nonce);
    EVP_EncryptUpdate(c, out, &len, msg, n);
    EVP_EncryptFinal_ex(c, out + len, &len);
    EVP_CIPHER_CTX_ctrl(c, EVP_CTRL_GCM_GET_TAG, 16, out + n);
    EVP_CIPHER_CTX_free(c);
}

// Returns 0 and fills out if the tag matches, otherwise -1 and nothing should be used.
static int gcm_open(const unsigned char nonce[12], const unsigned char *sealed, int total, unsigned char *out) {
    int n = total - 16, len, ok;
    EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
    EVP_DecryptInit_ex(c, EVP_aes_256_gcm(), NULL, key, nonce);
    EVP_DecryptUpdate(c, out, &len, sealed, n);
    EVP_CIPHER_CTX_ctrl(c, EVP_CTRL_GCM_SET_TAG, 16, (void *)(sealed + n));
    ok = EVP_DecryptFinal_ex(c, out + len, &len); // @note Returns 0 if the tag does not match.
    EVP_CIPHER_CTX_free(c);
    return ok > 0 ? 0 : -1;
}

typedef struct {
    uint32_t prefix; // @note Four bytes that name this sender, so two senders sharing a key never build the same nonce.
    uint64_t counter;
} Sender;

static void sender_nonce(Sender *s, unsigned char n[12]) {
    for (int i = 0; i < 4; i++) n[i] = (unsigned char)(s->prefix >> (24 - 8 * i)); // @note 12 bytes: sender, then a counter that only goes up.
    for (int i = 0; i < 8; i++) n[4 + i] = (unsigned char)(s->counter >> (56 - 8 * i));
    s->counter++; // @note Moves on before anything is sent. This counter lives in memory, so a restart would begin again at 0: real code saves the new value to disk before using the nonce.
}
// @end

static void print_hex(const char *label, const unsigned char *b, size_t n) {
    printf("%s", label);
    for (size_t i = 0; i < n; i++) printf("%02x", b[i]);
    printf("\n");
}

int main(void) {
    // The example key: 32 fixed bytes so every run prints the same numbers. A real key comes from the operating system's random source.
    for (int i = 0; i < 32; i++) key[i] = (unsigned char)i;
    Sender sender = {1, 0};

    // @step long
    static unsigned char long_message[1000], sealed[1016], opened[1000];
    for (int i = 0; i < 1000; i++) long_message[i] = (unsigned char)"ATTACK AT DAWN. "[i % 16];
    unsigned char nonce1[12], nonce2[12];
    sender_nonce(&sender, nonce1);
    gcm_seal(nonce1, long_message, 1000, sealed);
    printf("key bytes      : %zu\n", sizeof key);
    printf("message bytes  : %zu\n", sizeof long_message);
    printf("ciphertext+tag : %zu\n", sizeof sealed); // @note The ciphertext is as long as the message, plus a 16-byte tag.
    int ok = gcm_open(nonce1, sealed, 1016, opened) == 0 && memcmp(opened, long_message, 1000) == 0;
    printf("opened intact  : %s\n", ok ? "true" : "false");
    // @end

    // @step tamper
    unsigned char forged[1016];
    memcpy(forged, sealed, sizeof forged);
    forged[0] ^= 1; // @note Flip one bit. With a bare one-time pad this would quietly change the message.
    if (gcm_open(nonce1, forged, 1016, opened) != 0) printf("tampered       : rejected\n"); // @note The tag no longer matches, so nothing is returned.
    // @end

    // @step nonce
    sender_nonce(&sender, nonce2);
    print_hex("nonce 1        : ", nonce1, 12);
    print_hex("nonce 2        : ", nonce2, 12); // @note Never twice under one key: the counter moves on every message.
    // @end

    // @step reuse
    // The mistake. Two messages sealed under the same key and the same nonce, like a pad used twice.
    const unsigned char m1[32] = "ATTACK THE NORTH BRIDGE AT DAWN", m2[32] = "HOLD THE RIVER ROAD UNTIL NOON!";
    unsigned char bad[12], fresh[12], c1[47], c2[47], c3[47], x[31], y[31], read[32] = {0};
    sender_nonce(&sender, bad);
    sender_nonce(&sender, fresh);
    gcm_seal(bad, m1, 31, c1);
    gcm_seal(bad, m2, 31, c2);
    gcm_seal(fresh, m2, 31, c3);
    int same = 1, guessed = 1;
    for (int i = 0; i < 31; i++) {
        x[i] = c1[i] ^ c2[i]; // @note Same key and nonce, same keystream: it cancels, as the pad did.
        y[i] = c1[i] ^ c3[i]; // @note A fresh nonce gives a fresh keystream.
        read[i] = x[i] ^ m1[i];
        same &= x[i] == (m1[i] ^ m2[i]);
        guessed &= (y[i] ^ m1[i]) == m2[i];
    }
    printf("same nonce, c1 xor c2 = m1 xor m2 : %s\n", same ? "true" : "false");
    printf("attacker knows m1, reads m2       : %s\n", read);
    printf("fresh nonce, attacker reads m2    : %s\n", guessed ? "true" : "false");
    // @end
    return 0;
}
