// Storing a password with a random salt, a pepper and PBKDF2. OpenSSL's libcrypto.
// PBKDF2 (RFC 8018) is the one password hash all five languages have built in. Prefer Argon2id where you can: see the next lesson.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <openssl/crypto.h>
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <openssl/rand.h>

#define ITERATIONS 600000 // @note OWASP's current figure for PBKDF2-HMAC-SHA256. Each guess an attacker makes costs this many hash calls.
static const char *PEPPER = "demo-pepper-from-a-secrets-manager"; // @note A secret shared by every record, kept OUT of the database. In production it comes from a vault or an HSM.

static void to_hex(const unsigned char *b, int n, char *out) {
    for (int i = 0; i < n; i++) sprintf(out + 2 * i, "%02x", b[i]);
}
static int from_hex(const char *h, unsigned char *out) {
    int n = (int)strlen(h) / 2;
    for (int i = 0; i < n; i++) sscanf(h + 2 * i, "%2hhx", &out[i]);
    return n;
}

static void peppered(const char *password, const unsigned char *salt, int salt_len, int iterations, const char *pepper, char out[65]) {
    unsigned char dk[32], tag[32];
    PKCS5_PBKDF2_HMAC(password, (int)strlen(password), salt, salt_len, iterations, EVP_sha256(), 32, dk); // @note The slow, salted part. The salt is an input of the function itself, so no careless joining.
    HMAC(EVP_sha256(), pepper, (int)strlen(pepper), dk, 32, tag, NULL); // @note The pepper: one more step with a key the database does not hold. Without it a stolen table cannot even be checked.
    to_hex(tag, 32, out);
}

// @step store
static void store(const char *password, const char *pepper, char *record) {
    unsigned char salt[16];
    char salt_hex[33], tag[65];
    RAND_bytes(salt, 16); // @note A fresh 16-byte random salt for every password, every time the password changes.
    peppered(password, salt, 16, ITERATIONS, pepper, tag);
    to_hex(salt, 16, salt_hex);
    sprintf(record, "$pbkdf2-sha256$i=%d$%s$%s", ITERATIONS, salt_hex, tag); // @note A record in the style of the PHC string format: the algorithm, its cost, the salt, the result.
}
// @end

// @step verify
static int verify(const char *record, const char *password, const char *pepper) {
    char copy[256], *part[4];
    strcpy(copy, record);
    char *p = copy + 1; // @note The record starts with $, so we skip it. Everything needed except the pepper is in the record itself.
    for (int i = 0; i < 3; i++) { part[i] = p; p = strchr(p, '$'); *p++ = 0; }
    part[3] = p;
    int iterations = atoi(part[1] + 2); // @note Read the cost from the record, so you can raise it for new users without breaking old ones.
    unsigned char salt[16];
    char got[65];
    peppered(password, salt, from_hex(part[2], salt), iterations, pepper, got);
    return strcmp(part[0], "pbkdf2-sha256") == 0 && CRYPTO_memcmp(got, part[3], 64) == 0; // @note Compare in constant time.
}
// @end

// @step migrate
static void wrap_legacy(const char *old_hash_hex, const char *pepper, char *record) {
    char inner[256];
    store(old_hash_hex, pepper, inner);
    sprintf(record, "$wrapped-%.200s", inner + 1); // @note The database only ever held sha256(password). Treat that old hash as the password and store it properly. No user has to log in. The name wrapped- marks it, so the normal verify refuses it.
}

static int verify_legacy(const char *record, const char *password, const char *pepper) {
    if (strncmp(record, "$wrapped-", 9) != 0) return 0; // @note Only accept a wrapped record here. Without the mark, a thief could type a stolen old hash as the password and get in.
    unsigned char digest[32];
    char old[65], inner[256];
    sprintf(inner, "$%.200s", record + 9);
    EVP_Digest(password, strlen(password), digest, NULL, EVP_sha256(), NULL); // @note At login, compute the old hash first, then check the wrapper.
    to_hex(digest, 32, old);
    return verify(inner, old, pepper);
}
// @end

static const char *yes(int b) { return b ? "True" : "False"; }

int main(void) {
    char a[256], b[256], wrapped[256], old[65];
    unsigned char digest[32];
    store("hunter2", PEPPER, a);
    store("hunter2", PEPPER, b);
    char *s1 = strchr(a + 1, '$'), *s2 = strchr(s1 + 1, '$'), *s3 = strchr(s2 + 1, '$'); // the $ after the name, before the salt, after the salt
    printf("record format: %.*s$<salt>$<hash>\n", (int)(s2 - a), a);
    printf("salt bytes in the record: %d\n", (int)(s3 - s2 - 1) / 2);
    printf("same password, two records equal: %s\n", yes(strcmp(a, b) == 0));
    printf("verify right password: %s\n", yes(verify(a, "hunter2", PEPPER)));
    printf("verify wrong password: %s\n", yes(verify(a, "hunter3", PEPPER)));
    printf("verify with the wrong pepper: %s\n", yes(verify(a, "hunter2", "another-pepper")));
    EVP_Digest("hunter2", 7, digest, NULL, EVP_sha256(), NULL);
    to_hex(digest, 32, old);
    wrap_legacy(old, PEPPER, wrapped);
    printf("migrated old hash verifies: %s\n", yes(verify_legacy(wrapped, "hunter2", PEPPER)));
    printf("migrated, wrong password: %s\n", yes(verify_legacy(wrapped, "hunter3", PEPPER)));
    printf("stolen old hash typed as the password: %s\n", yes(verify(wrapped, old, PEPPER)));
    return 0;
}
