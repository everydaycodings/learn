// Register, log in, and upgrade the cost at the next login, with scrypt from OpenSSL (EVP_PBE_scrypt).
#include <openssl/crypto.h>
#include <openssl/evp.h>
#include <openssl/rand.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define WANT 14 // @note The cost we want today: scrypt with N = 2^14, which needs 16 MiB for each hash. Raise it when your servers allow.

static char db_user[8][16]; // @note The "database": user name to one record string. Everything needed to check a password is inside it.
static char db_record[8][200];
static int db_count = 0;
static int hashes = 0; // @note Counts hash computations, so the output can show that an unknown user costs the same as a known one.

static void derive(const char *password, const unsigned char *salt, int ln, unsigned char out[32]) {
    hashes++;
    EVP_PBE_scrypt(password, strlen(password), salt, 16, (uint64_t)1 << ln, 8, 1, 64u << 20, out, 32); // @note The password hash. The salt is a separate input, and N, r and p are the cost settings. The last number is the memory it may use.
}

static void hex(const unsigned char *b, int n, char *out) {
    for (int i = 0; i < n; i++) sprintf(out + 2 * i, "%02x", b[i]);
}

// @step register
static void make_record(const char *password, int ln, char *record) {
    unsigned char salt[16], h[32];
    char salt_hex[33], hash_hex[65];
    RAND_bytes(salt, 16); // @note A fresh random 16-byte salt for every record, including every time the cost is raised.
    derive(password, salt, ln, h);
    hex(salt, 16, salt_hex);
    hex(h, 32, hash_hex);
    sprintf(record, "$scrypt$ln=%d,r=8,p=1$%s$%s", ln, salt_hex, hash_hex); // @note The cost and the salt travel inside the record, so old records keep working after you change WANT.
}

static void register_user(const char *user, const char *password, int ln) {
    strcpy(db_user[db_count], user);
    make_record(password, ln, db_record[db_count]);
    db_count++;
}
// @end

// @step verify
static int cost_of(const char *record) {
    return atoi(strstr(record, "ln=") + 3);
}

static int check(const char *record, const char *password) {
    char copy[200], *save;
    strcpy(copy, record);
    strtok_r(copy, "$", &save); // @note A record has four pieces after the empty first one: $scheme$cost$salt$hash. The scheme and the cost come first.
    strtok_r(NULL, "$", &save);
    char *salt_hex = strtok_r(NULL, "$", &save), *want = strtok_r(NULL, "$", &save);
    unsigned char salt[16], got[32];
    for (int i = 0; i < 16; i++) sscanf(salt_hex + 2 * i, "%2hhx", &salt[i]);
    derive(password, salt, cost_of(record), got); // @note Derive again with the cost and salt stored in the record, not with today's settings.
    char got_hex[65];
    hex(got, 32, got_hex);
    return CRYPTO_memcmp(got_hex, want, 64) == 0; // @note Compare in constant time, so the time taken does not tell how many characters matched.
}
// @end

// @step login
static char dummy[200]; // @note A real record for a password nobody has. Unknown names are checked against it, so they cost the same time as records at today's cost. Records still at an older, lower cost answer faster: wrap them, as the text explains.

static int login(const char *user, const char *password) {
    int at = -1;
    for (int i = 0; i < db_count; i++) if (strcmp(db_user[i], user) == 0) at = i;
    if (at < 0) {
        check(dummy, password); // @note Do the whole expensive step even though the answer is already no. A fast refusal would tell an attacker which names exist.
        return 0;
    }
    if (!check(db_record[at], password)) return 0;
    if (cost_of(db_record[at]) < WANT) { // @note Only now do we hold the real password for a moment: the one time we can re-hash it.
        make_record(password, WANT, db_record[at]); // @note Replace the record with one at today's cost and a new salt. The user notices nothing.
    }
    return 1;
}
// @end

static const char *word(int ok) { return ok ? "accepted" : "refused"; }

int main(void) {
    make_record("no such user", WANT, dummy);
    register_user("alice", "hunter2", 12);
    printf("alice registered at cost %d\n", cost_of(db_record[0]));
    int ok = login("alice", "hunter3");
    printf("wrong password : %s, cost stays %d\n", word(ok), cost_of(db_record[0]));
    ok = login("alice", "hunter2");
    printf("right password : %s, cost now %d\n", word(ok), cost_of(db_record[0]));
    ok = login("alice", "hunter2");
    printf("right again    : %s, cost stays %d\n", word(ok), cost_of(db_record[0]));
    int before = hashes;
    ok = login("mallory", "hunter2");
    printf("unknown user   : %s, hashes computed: %d\n", word(ok), hashes - before);
    char a[200], b[200];
    make_record("hunter2", WANT, a);
    make_record("hunter2", WANT, b);
    printf("same password, two records equal: %s\n", strcmp(a, b) == 0 ? "True" : "False");
    return 0;
}
