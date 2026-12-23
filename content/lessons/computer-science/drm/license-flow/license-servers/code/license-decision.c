// A toy license decision service: check a signed entitlement token, look up the rental, count streams, and print the policy
// a license would carry. Wrapping the key for the device is the DRM vendor's job and is not here. A toy of our own.
#include <openssl/crypto.h>
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define SECRET "lighthouse-demo-secret" /* shared by the service's backend and its license server */
#define KEY_SD "7c745cac571cf7d74128e25c83c9a84e" /* Lighthouse, audio and standard definition */
#define KEY_HD "5b1d8e47a0c3f6928d4e1b7a6c0f3592" /* Lighthouse, high definition */
#define KEY_HARBOUR "c3a1f07e92b64d58a0e7314b9d26c8f5" /* another film */
#define T0 1798000000L /* 23 December 2026, 04:26:40 UTC */
#define START_WINDOW (30L * 86400) /* 30 days to press play */
#define PLAY_WINDOW (48L * 3600) /* 48 hours once started */
#define LICENSE_TTL (6L * 3600) /* a streaming license lasts at most 6 hours, then the player renews */
#define STREAM_LIMIT 4
#define SESSION_TIMEOUT 120L /* seconds without a heartbeat before a stream stops counting */

static const char *film(const char *k) {
    if (!strcmp(k, KEY_SD) || !strcmp(k, KEY_HD)) return "lighthouse";
    if (!strcmp(k, KEY_HARBOUR)) return "harbour";
    return NULL;
}
static const char *track(const char *k) { return strcmp(k, KEY_HD) ? "audio+sd" : "hd"; }
static const char *level(const char *d) { /* L1: keys and decoding in hardware. L3: software only. */
    static const char *l1[] = {"alice-phone", "alice-tv", "alice-tablet", "bob-tv", "dan-tablet", "carol-phone", "erin-phone"};
    static const char *l3[] = {"alice-laptop", "alice-pc", "mallory-pc"};
    for (int i = 0; i < 7; i++) if (!strcmp(d, l1[i])) return "L1";
    for (int i = 0; i < 3; i++) if (!strcmp(d, l3[i])) return "L3";
    return NULL;
}

// @step token
static void mac(const char *payload, char out[65]) {
    unsigned char md[32];
    unsigned int n = 0;
    HMAC(EVP_sha256(), SECRET, strlen(SECRET), (const unsigned char *)payload, strlen(payload), md, &n); /* @note HMAC-SHA-256 over the text of the claims. Only the backend and the license server know the secret. */
    for (int i = 0; i < 32; i++) sprintf(out + 2 * i, "%02x", md[i]);
}

static void mint(char *out, const char *user, const char *kid, const char *device, long exp, const char *jti) {
    char p[512], tag[65];
    snprintf(p, sizeof p, "%s|%s|%s|%ld|%s", user, kid, device, exp, jti); /* @note The claims: who, which film (by its key ID), which device, when it stops, and a unique token ID. */
    mac(p, tag);
    snprintf(out, 640, "%s.%s", p, tag);
}

/* Fills f[0..4] and returns NULL, or returns the reason. */
static const char *verify(const char *token, long now, char f[5][96]) {
    const char *dot = strrchr(token, '.');
    if (!dot) return "bad token";
    char body[512];
    size_t blen = (size_t)(dot - token);
    if (blen >= sizeof body) return "bad token";
    memcpy(body, token, blen);
    body[blen] = 0;
    const char *p = body;
    for (int i = 0; i < 5; i++) {
        const char *end = i < 4 ? strchr(p, '|') : p + strlen(p);
        if (!end || end - p >= 96) return "bad token";
        memcpy(f[i], p, (size_t)(end - p));
        f[i][end - p] = 0;
        p = end + 1;
    }
    if (strchr(f[4], '|') || !f[3][0]) return "bad token";
    for (const char *c = f[3]; *c; c++) if (*c < '0' || *c > '9') return "bad token";
    char want[65];
    mac(body, want);
    if (strlen(dot + 1) != 64 || CRYPTO_memcmp(want, dot + 1, 64) != 0) return "bad signature"; /* @note Constant-time comparison (OpenSSL's CRYPTO_memcmp), after a length check because it reads exactly that many bytes. */
    if (now >= atol(f[3])) return "token expired"; /* @note The token is valid for the seconds before exp. At exp it is already over. */
    return NULL;
}
// @end

struct rental { const char *key; long rented, first; }; /* first is 0 until the film starts */
static struct rental rentals[] = {
    {"alice|lighthouse", T0 - 2 * 86400, 0},
    {"carol|lighthouse", T0 - START_WINDOW, 0},
    {"erin|lighthouse", T0 - START_WINDOW + 1, 0},
    {"dan|lighthouse", T0 - 10 * 86400, 0},
};
struct session { char key[200]; long last; }; /* user|device and its last heartbeat */
static struct session sessions[16];
static int nsessions;
static const char *revoked[8]; /* token IDs of users who logged out */
static int nrevoked;

// @step rental
static int rental_open(const struct rental *r, long now) {
    if (r->first == 0) return now < r->rented + START_WINDOW; /* @note Not started yet: 30 days from renting. At the 30-day second it is over. */
    return now < r->first + PLAY_WINDOW; /* @note Started: 48 hours from the first play. The clock does not stop when the film is paused. */
}
// @end

// @step streams
static int streams_in_use(const char *user, const char *device, long now) {
    char me[200], prefix[200];
    snprintf(me, sizeof me, "%s|%s", user, device);
    snprintf(prefix, sizeof prefix, "%s|", user);
    int n = 0;
    for (int i = 0; i < nsessions; i++)
        if (!strncmp(sessions[i].key, prefix, strlen(prefix)) && strcmp(sessions[i].key, me) && now - sessions[i].last < SESSION_TIMEOUT) n++; /* @note Only streams with a recent heartbeat count, and the asking device never counts against itself, so a renewal is not a new stream. */
    return n;
}
// @end

static long min(long a, long b) { return a < b ? a : b; }

// @step decide
static void decide(char *out, const char *token, const char *device, const char *wanted[], int nwanted, long now, int offline) {
    char f[5][96];
    const char *why = verify(token, now, f);
    if (why) { snprintf(out, 200, "refused: %s", why); return; }
    const char *user = f[0], *jti = f[4];
    for (int i = 0; i < nrevoked; i++)
        if (!strcmp(revoked[i], jti)) { strcpy(out, "refused: token revoked"); return; } /* @note A blacklist of logged-out token IDs. Short expiry does most of the work; this covers the minutes left. */
    if (strcmp(f[2], device)) { strcpy(out, "refused: token is for another device"); return; } /* @note The token names a device, so a stolen token does not work on another one. */
    const char *fl = film(f[1]);
    int other = !fl || nwanted == 0;
    for (int i = 0; i < nwanted && fl; i++) { const char *w = film(wanted[i]); if (!w || strcmp(w, fl)) other = 1; }
    if (other) { strcpy(out, "refused: token is for another film"); return; }
    const char *lv = level(device);
    if (!lv) { strcpy(out, "refused: unknown device"); return; }
    char rkey[200];
    snprintf(rkey, sizeof rkey, "%s|%s", user, fl);
    struct rental *r = NULL;
    for (size_t i = 0; i < sizeof rentals / sizeof *rentals; i++) if (!strcmp(rentals[i].key, rkey)) r = &rentals[i];
    if (!r) { strcpy(out, "refused: not entitled"); return; } /* @note Entitlement comes from the service's own records, not from the token alone. */
    if (!rental_open(r, now)) { strcpy(out, "refused: rental window over"); return; }
    if (!offline && streams_in_use(user, device, now) >= STREAM_LIMIT) { strcpy(out, "refused: too many streams"); return; }
    char names[128] = "";
    for (int i = 0; i < nwanted; i++) {
        if (strcmp(wanted[i], KEY_HD) == 0 && strcmp(lv, "L1") != 0) continue; /* @note High definition only for hardware-backed devices. A software device still gets the other key. */
        if (names[0]) strcat(names, ",");
        strcat(names, track(wanted[i]));
    }
    // @end
    // @step policy
    long left = (r->first ? r->first : now) + PLAY_WINDOW - now; /* @note Seconds of rental left. If the film has not started, a streaming license starts the 48 hours now. */
    long license = min(LICENSE_TTL, left), playback = license;
    if (offline) { /* @note A download must outlast the trip, a stream renews every few hours. The last license is cut to the seconds left. */
        license = playback = left;
        if (!r->first) { license = r->rented + START_WINDOW - now; playback = PLAY_WINDOW; } /* @note An offline license that has not started gives the player 48 hours from its first play, counted on the device. */
    } else {
        char sid[200];
        snprintf(sid, sizeof sid, "%s|%s", user, device); /* @note Only a successful streaming request records a stream and starts the rental clock. */
        int i = 0;
        while (i < nsessions && strcmp(sessions[i].key, sid)) i++;
        if (i == nsessions) { strcpy(sessions[i].key, sid); nsessions++; }
        sessions[i].last = now;
        if (!r->first) r->first = now;
    }
    snprintf(out, 200, "ok: license=%ld playback=%ld persistent=%s keys=%s", license, playback, offline ? "yes" : "no", names);
}
// @end

static void show(const char *label, const char *text) { printf("%-36s: %s\n", label, text); }

static const char *both[] = {KEY_SD, KEY_HD};

static void ask(const char *label, const char *token, const char *device, long now, int offline) {
    char out[200];
    decide(out, token, device, both, 2, now, offline);
    show(label, out);
}
static const char *t(char *buf, const char *user, const char *device, long now, const char *jti, const char *kid) {
    mint(buf, user, kid, device, now + 300, jti);
    return buf;
}

int main(void) {
    unsigned char md[32];
    unsigned int n = 0;
    char hex[65], a[640], b[640];
    HMAC(EVP_sha256(), "Jefe", 4, (const unsigned char *)"what do ya want for nothing?", 28, md, &n);
    for (int i = 0; i < 32; i++) sprintf(hex + 2 * i, "%02x", md[i]);
    show("hmac test (RFC 4231 case 2)", hex);
    ask("alice, phone, first play", t(a, "alice", "alice-phone", T0, "a1", KEY_SD), "alice-phone", T0, 0);
    ask("alice, laptop (software only)", t(a, "alice", "alice-laptop", T0 + 10, "a2", KEY_SD), "alice-laptop", T0 + 10, 0);
    ask("alice, tv", t(a, "alice", "alice-tv", T0 + 20, "a3", KEY_SD), "alice-tv", T0 + 20, 0);
    ask("alice, tablet", t(a, "alice", "alice-tablet", T0 + 30, "a4", KEY_SD), "alice-tablet", T0 + 30, 0);
    ask("alice, pc: the fifth stream", t(a, "alice", "alice-pc", T0 + 40, "a5", KEY_SD), "alice-pc", T0 + 40, 0);
    ask("fifth stream, phone 119 s old", t(a, "alice", "alice-pc", T0 + 119, "a6", KEY_SD), "alice-pc", T0 + 119, 0);
    ask("fifth stream, phone 120 s old", t(a, "alice", "alice-pc", T0 + 120, "a7", KEY_SD), "alice-pc", T0 + 120, 0);
    ask("alice, laptop renews", t(a, "alice", "alice-laptop", T0 + 125, "a8", KEY_SD), "alice-laptop", T0 + 125, 0);
    ask("alice, tv, offline copy", t(a, "alice", "alice-tv", T0 + 130, "a9", KEY_SD), "alice-tv", T0 + 130, 1);
    ask("dan, tablet, offline, not started", t(a, "dan", "dan-tablet", T0, "d1", KEY_SD), "dan-tablet", T0, 1);
    ask("carol, rented exactly 30 days ago", t(a, "carol", "carol-phone", T0, "c1", KEY_SD), "carol-phone", T0, 0);
    ask("erin, rented 30 days less 1 s", t(a, "erin", "erin-phone", T0, "e1", KEY_SD), "erin-phone", T0, 0);
    mint(a, "alice", KEY_SD, "alice-tablet", T0 + 400, "a10");
    ask("tablet, token ends next second", a, "alice-tablet", T0 + 399, 0);
    mint(a, "alice", KEY_SD, "alice-tablet", T0 + 400, "a11");
    ask("tablet, token ends this second", a, "alice-tablet", T0 + 400, 0);
    ask("token for Harbour, Lighthouse keys", t(a, "alice", "alice-phone", T0 + 410, "a12", KEY_HARBOUR), "alice-phone", T0 + 410, 0);
    t(a, "alice", "alice-phone", T0 + 420, "a13", KEY_SD); /* a is the good token */
    snprintf(b, sizeof b, "mallory%s", strchr(a, '|')); /* swap the name before the first bar */
    ask("token edited to say mallory", b, "alice-phone", T0 + 420, 0);
    ask("alice's phone token on her pc", a, "alice-pc", T0 + 420, 0);
    t(a, "alice", "alice-phone", T0 + 430, "x9", KEY_SD);
    ask("phone, before logging out", a, "alice-phone", T0 + 430, 0);
    revoked[nrevoked++] = "x9"; /* alice logs out */
    ask("same token, after logging out", a, "alice-phone", T0 + 431, 0);
    ask("signed token, user has no rental", t(a, "mallory", "mallory-pc", T0 + 440, "m1", KEY_SD), "mallory-pc", T0 + 440, 0);
    ask("signed token, unknown device", t(a, "alice", "alice-fridge", T0 + 450, "a14", KEY_SD), "alice-fridge", T0 + 450, 0);
    ask("phone, 1 s before the 48 h mark", t(a, "alice", "alice-phone", T0 + PLAY_WINDOW - 1, "a15", KEY_SD), "alice-phone", T0 + PLAY_WINDOW - 1, 0);
    ask("phone, at the 48 h mark", t(a, "alice", "alice-phone", T0 + PLAY_WINDOW, "a16", KEY_SD), "alice-phone", T0 + PLAY_WINDOW, 0);
    return 0;
}
