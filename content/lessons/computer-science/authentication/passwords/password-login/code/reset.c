// Password reset: a random single-use token, stored only as a hash, with a short life, and the same reply whether or not the email exists.
// OpenSSL (-lcrypto). The token is 32 random bytes, so a fast hash is enough to store it: there is nothing to guess offline.
#include <openssl/rand.h>
#include <openssl/sha.h>
#include <stdio.h>
#include <string.h>

#define TTL 900 // @note Fifteen minutes, our choice. OWASP says "an appropriate period" and gives no number.
#define SAME_REPLY "if that address has an account, we sent a link"

typedef struct { char hash[65]; int expires, used, live; } Reset; // token hash -> reset (one user, so no email column)
static Reset resets[4];
static char outbox[4][65];
static int sent = 0, sessions = 1; // alice has one open session. @note The sign-in lesson's record, and one open session.
static char password[16] = "old-record";

static void sha256_hex(const char *text, char out[65]) {
    unsigned char d[32];
    SHA256((const unsigned char *)text, strlen(text), d);
    for (int i = 0; i < 32; i++) sprintf(out + 2 * i, "%02x", d[i]);
}

static Reset *lookup(const char *token) {
    char key[65];
    sha256_hex(token, key); // @note Look the token up by its hash. The lookup key is a hash, so how long it takes teaches an attacker nothing.
    for (int i = 0; i < 4; i++) if (resets[i].live && strcmp(resets[i].hash, key) == 0) return &resets[i];
    return NULL;
}

// @step request
static const char *request_reset(const char *email, int now) {
    if (strcmp(email, "alice@example.com") == 0) {
        unsigned char b[32];
        RAND_bytes(b, 32); // @note 32 bytes from the operating system's secure random source: 256 bits, impossible to guess.
        for (int i = 0; i < 32; i++) sprintf(outbox[sent] + 2 * i, "%02x", b[i]);
        Reset *r = &resets[sent];
        sha256_hex(outbox[sent], r->hash); // @note The database keeps only the hash. A leaked table gives nobody a working link.
        r->expires = now + TTL; r->used = 0; r->live = 1;
        sent++; // @note The token leaves the server once, inside the email. In production this goes to a queue, so an unknown address takes the same time.
    }
    return SAME_REPLY; // @note The same words for a real and an invented address.
}
// @end

// @step redeem
static void redeem_reset(const char *token, const char *new_password, int now, char *out) {
    Reset *r = lookup(token);
    if (!r) { strcpy(out, "wrong token"); return; } // @note An unknown token and a guessed one look the same.
    if (r->used) { strcpy(out, "used"); return; } // @note One use. A second try with the same link fails.
    if (now > r->expires) { strcpy(out, "expired"); return; }
    if (strlen(new_password) < 15) { strcpy(out, "too short, token kept"); return; } // @note The usual sign-up rules apply. A refusal does not spend the token.
    r->used = 1;
    strcpy(password, "new-record"); // @note The new password is hashed as at sign-up. Here it is a stand-in.
    sprintf(out, "ok, sessions cleared: %d", sessions);
    sessions = 0; // @note Anyone who was signed in, including a thief, is signed out.
}
// @end

int main(void) {
    char out[64], zeros[65];
    printf("request alice@example.com: %s\n", request_reset("alice@example.com", 0));
    printf("request nobody@example.com: %s\n", request_reset("nobody@example.com", 0));
    char token[65];
    strcpy(token, outbox[0]);
    printf("emails sent: %d\n", sent);
    printf("token: %d hex characters, database stores a hash: %d hex characters, equal: %s\n", (int)strlen(token), (int)strlen(resets[0].hash), strcmp(token, resets[0].hash) == 0 ? "True" : "False");
    memset(zeros, '0', 64); zeros[64] = 0;
    redeem_reset(zeros, "violet-teapot-marsh-47", 60, out); printf("wrong token: %s\n", out);
    redeem_reset(token, "short", 120, out); printf("weak new password: %s\n", out);
    redeem_reset(token, "violet-teapot-marsh-47", 300, out); printf("good password after 5 minutes: %s\n", out);
    redeem_reset(token, "violet-teapot-marsh-47", 301, out); printf("the same link again: %s\n", out);
    request_reset("alice@example.com", 1000);
    redeem_reset(outbox[1], "violet-teapot-marsh-47", 1000 + 960, out); printf("a new link after 16 minutes: %s\n", out);
    return 0;
}
