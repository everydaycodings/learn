// A refresh token store with three behaviours: no rotation, rotation only, and rotation with reuse detection.
// Build: gcc refresh.c -lcrypto
#include <openssl/sha.h>
#include <stdio.h>
#include <string.h>

enum { NONE, ROTATE, DETECT };
typedef struct { char hash[65]; int family, used; long expires; } Rec;
typedef struct { int mode, count, families, n; Rec rec[16]; int revoked[16]; } Store;

#define DAY 86400L
static const long LIFETIME = 30 * DAY; // a refresh token works for thirty days from the moment it is made

static void sha(const char *text, char hex[65]) {
    unsigned char d[32];
    SHA256((const unsigned char *)text, strlen(text), d);
    for (int i = 0; i < 32; i++) sprintf(hex + 2 * i, "%02x", d[i]);
}

static void mint(int n, char token[40]) {
    char text[40], hex[65];
    sprintf(text, "demo-refresh-%d", n); // @note Demo only: a counter makes the output repeatable. A real server draws 32 bytes from its secure random generator.
    sha(text, hex);
    sprintf(token, "rt_%.32s", hex);
}

// @step store
static void add(Store *s, int family, long now, char token[40]) {
    mint(++s->count, token);
    Rec *r = &s->rec[s->n++];
    sha(token, r->hash); // @note Only the hash is stored. A stolen database does not hand out working tokens.
    r->family = family;
    r->used = 0;
    r->expires = now + LIFETIME;
}

static void login(Store *s, long now, char token[40]) {
    add(s, ++s->families, now, token); // @note Each sign-in starts a new family. Every token made by rotating it belongs to the same family.
}
// @end

// @step rotate
static const char *decide(const Rec *r, int revoked, long now) {
    if (!r) return "unknown";
    if (revoked) return "revoked";
    if (now >= r->expires) return "expired";
    return r->used ? "reuse" : "ok"; // @note A token already traded in should never come back. If it does, two parties hold a copy.
}

static const char *refresh(Store *s, const char *token, long now, char next[40]) {
    char hex[65];
    sha(token, hex);
    Rec *r = NULL;
    for (int i = 0; i < s->n; i++) if (!strcmp(s->rec[i].hash, hex)) r = &s->rec[i];
    const char *d = decide(r, r && s->revoked[r->family], now);
    next[0] = 0;
    if (!strcmp(d, "unknown")) return "unknown token";
    if (!strcmp(d, "revoked")) return "family revoked";
    if (!strcmp(d, "expired")) return "expired";
    if (!strcmp(d, "reuse")) {
        if (s->mode != DETECT) return "refused: used before";
        s->revoked[r->family] = 1; // @note The server cannot tell who is who. It kills the whole family, so the thief's newest token dies too. Alice signs in again.
        return "reuse: family revoked";
    }
    if (s->mode == NONE) { strcpy(next, token); return "ok"; } // @note Without rotation the same token works again and again until it expires.
    r->used = 1; // @note Rotation: the old token is retired the moment it is traded in...
    add(s, r->family, now, next); // @note ...and the answer carries a new one in the same family.
    return "ok";
}
// @end

// @step demo
static void story(const char *title, int mode) {
    printf("%s\n", title);
    Store s = {0};
    s.mode = mode;
    char alice[40], attacker[40], next[40];
    login(&s, 0, alice); // @note Alice signs in at second 0 and gets the first refresh token.
    strcpy(attacker, alice); // @note A copy leaks at second 100: from here two parties hold the same token.
    struct { char *who; const char *label; long at; } plan[] = {
        {attacker, "attacker, minute 3", 200}, {alice, "alice, hour 1", 3600}, {attacker, "attacker, day 10", 10 * DAY},
        {attacker, "attacker, day 29", 29 * DAY}, {attacker, "attacker, day 45", 45 * DAY}, {attacker, "attacker, day 70", 70 * DAY},
    };
    for (int i = 0; i < 6; i++) {
        const char *status = refresh(&s, plan[i].who, plan[i].at, next);
        if (next[0]) strcpy(plan[i].who, next);
        printf("%-20s: %s\n", plan[i].label, status);
    }
}

int main(void) {
    char token[40], hex[65];
    mint(1, token);
    sha(token, hex);
    printf("stored for token 1  : %.16s...\n", hex);
    story("no rotation", NONE);
    story("rotation only", ROTATE);
    story("rotation and reuse detection", DETECT);
    return 0;
}
// @end
