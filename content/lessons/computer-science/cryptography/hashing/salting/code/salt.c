// A salted hash, a record that carries its salt, and the attack a salt stops. OpenSSL's libcrypto.
// SHA-256 stands in for "a hash" so every step stays visible. It is NOT a password hash: see saltstore.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <openssl/crypto.h>
#include <openssl/evp.h>
#include <openssl/rand.h>

typedef struct { const char *name, *password, *salt; } User;
static const User USERS[4] = { // four invented users; the salts are fixed so every run prints the same lines
    {"alice", "hunter2", "5b1e0c7a9d3f42e8a6c1b07d94e2f358"},
    {"bob", "hunter2", "c04a7e19b2d85f63e1a9047bd3c6285f"},
    {"carol", "2580", "7d93f1a5c80e264b9a1d5e7f30c2b846"},
    {"dave", "dragon", "e8216bd0a47c93f5128e6a0db95c7f31"},
};
static const char *DICTIONARY[24] = {"123456", "password", "qwerty", "letmein", "dragon", "monkey", "sunshine", "iloveyou", "admin", "welcome", "football", "shadow",
    "master", "login", "princess", "abc123", "hunter2", "trustno1", "superman", "batman", "michael", "freedom", "whatever", "starwars"};

static void to_hex(const unsigned char *b, int n, char *out) {
    for (int i = 0; i < n; i++) sprintf(out + 2 * i, "%02x", b[i]);
}
static int from_hex(const char *h, unsigned char *out) {
    int n = (int)strlen(h) / 2;
    for (int i = 0; i < n; i++) sscanf(h + 2 * i, "%2hhx", &out[i]);
    return n;
}

// @step hash
static void salted_hash(const unsigned char *salt, int salt_len, const char *password, char out[65]) {
    unsigned char buf[128], digest[32];
    memcpy(buf, salt, salt_len); // @note The salt goes in front, then the password. An empty salt gives the plain, unsalted hash.
    memcpy(buf + salt_len, password, strlen(password));
    EVP_Digest(buf, salt_len + strlen(password), digest, NULL, EVP_sha256(), NULL);
    to_hex(digest, 32, out);
}

static void new_salt(unsigned char salt[16]) {
    RAND_bytes(salt, 16); // @note A real site draws 16 fresh random bytes for every user. The demo users above use fixed salts so the output repeats.
}
// @end

// @step record
static void make_record(const unsigned char *salt, const char *password, char *out) {
    char salt_hex[33], hash[65];
    to_hex(salt, 16, salt_hex);
    salted_hash(salt, 16, password, hash);
    sprintf(out, "$s256$%s$%s", salt_hex, hash); // @note The salt is stored right beside the hash. It is not a secret.
}
// @end

// @step verify
static int verify(const char *record, const char *password) {
    char copy[200], *part[3];
    strcpy(copy, record);
    char *p = copy + 1; // @note The record starts with $, so we skip it. Then come the name, the salt and the hash.
    for (int i = 0; i < 2; i++) { part[i] = p; p = strchr(p, '$'); *p++ = 0; }
    part[2] = p;
    unsigned char salt[16];
    char got[65];
    salted_hash(salt, from_hex(part[1], salt), password, got); // @note Use the salt from the record, never a global one.
    return strcmp(part[0], "s256") == 0 && CRYPTO_memcmp(got, part[2], 64) == 0; // @note CRYPTO_memcmp takes the same time wherever the bytes differ.
}
// @end

static const char *yes(int b) { return b ? "True" : "False"; }
static const char *hash_of(const char *record) { return strrchr(record, '$') + 1; }

int main(void) {
    char records[4][200], plain[4][65];
    unsigned char salt[16];
    (void)new_salt;
    for (int i = 0; i < 4; i++) {
        from_hex(USERS[i].salt, salt);
        make_record(salt, USERS[i].password, records[i]);
        salted_hash(NULL, 0, USERS[i].password, plain[i]); // what a table would hold with no salt at all
    }
    printf("alice %s\n", records[0]);
    printf("bob   %s\n", records[1]);
    printf("unsalted: alice and bob have equal hashes: %s\n", yes(strcmp(plain[0], plain[1]) == 0));
    printf("salted: alice and bob have equal hashes: %s\n", yes(strcmp(hash_of(records[0]), hash_of(records[1])) == 0));
    printf("verify alice hunter2: %s\n", yes(verify(records[0], "hunter2")));
    printf("verify alice hunter3: %s\n", yes(verify(records[0], "hunter3")));

    // @step attack
    enum { N = 24 + 10000 }; // @note 24 common passwords, then every four-digit PIN: 10024 guesses.
    static char guess[N][12], table[N][65];
    for (int i = 0; i < N; i++) {
        if (i < 24) strcpy(guess[i], DICTIONARY[i]);
        else sprintf(guess[i], "%04d", i - 24);
        salted_hash(NULL, 0, guess[i], table[i]); // @note Done once, before any theft: every guess hashed, kept beside its password.
    }
    int hit = 0;
    for (int u = 0; u < 4; u++)
        for (int i = 0; i < N; i++)
            if (strcmp(table[i], plain[u]) == 0) { hit++; break; } // @note One lookup per stolen hash. No hashing at all.
    printf("unsalted: table of %d hashes cracks %d of 4\n", N, hit);
    hit = 0;
    for (int u = 0; u < 4; u++)
        for (int i = 0; i < N; i++)
            if (strcmp(table[i], hash_of(records[u])) == 0) { hit++; break; } // @note A salted hash is in nobody's table.
    printf("salted: same table cracks %d of 4\n", hit);

    int hashes = 0, cracked = 0;
    for (int u = 0; u < 4; u++) { // @note The attacker must start over for each user, because each has a different salt.
        from_hex(USERS[u].salt, salt);
        for (int i = 0; i < N; i++) {
            char h[65];
            hashes++;
            salted_hash(salt, 16, guess[i], h);
            if (strcmp(h, hash_of(records[u])) == 0) cracked++; // @note We keep going after a hit so the count is a full pass over the guess list, the worst case.
        }
    }
    printf("salted: one table per user, %d hashes in all, cracks %d of 4\n", hashes, cracked);
    // @end
    return 0;
}
