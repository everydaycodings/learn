// The account side of passkeys: the options we send at registration, the checks on the response, what we store, and what keeps Alice from locking herself out.
// OpenSSL 3 for SHA-256 (gcc passkey-app.c -lcrypto). The registration response below is built the way a browser builds it (attestation "none");
// a real server gets it from navigator.credentials.create(). C has no JSON parser in the standard library, so field() reads this one fixed shape.
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <openssl/evp.h>

#define RP_ID "example.com"
#define RP_NAME "Example"
#define LIFE 120
#define ISSUED_AT 1000
static const char *ORIGINS[] = {"https://login.example.com"};
/* 64 random bytes in real code (RAND_bytes); no name, no email */
static const char HANDLE[] = "c33365947ebc596bd3176c740ce8b1d9b79597663fae9158be49fa5ec44825091034fb42c9a95f4ea0bf357dd99d32234c751e9e778534a4113dd517456d8650";
static const char CHAL1[] = "RAQG0CbLDiYMoqnaohGi9nsIXpAHp-bXpHP16KTu7mo";
/* issued for the registration page, with the session each belongs to */
static const char *CHALLENGES[2][2] = {{"RAQG0CbLDiYMoqnaohGi9nsIXpAHp-bXpHP16KTu7mo", "r1"}, {"DUeK1pCi041n6yJsy1TTnrvNLMeiUwX_8e65VpYY7wI", "r2"}};
static const char CLIENT[] = "{\"type\":\"webauthn.create\",\"challenge\":\"RAQG0CbLDiYMoqnaohGi9nsIXpAHp-bXpHP16KTu7mo\",\"origin\":\"https://login.example.com\",\"crossOrigin\":false}";
static const char CLIENT_2[] = "{\"type\":\"webauthn.create\",\"challenge\":\"DUeK1pCi041n6yJsy1TTnrvNLMeiUwX_8e65VpYY7wI\",\"origin\":\"https://login.example.com\",\"crossOrigin\":false}";
/* rpIdHash (32) | flags 45 (UP, UV, AT) | counter (4) | AAGUID (16) | id length (2) | id (16) | public key in COSE form (77) */
static const char AUTH[] = "a379a6f6eeafb9a55e378c118034e2751e682fab9f2d30ab13d2125586ce1947450000000000000000000000000000000000000000001098ae178307cf96da4d8b9b83d8a0d77ba501020326200121582060fed4ba255a9d31c961eb74c6356d68c049b8923b61fa6ce669622e60f29fb62258207903fe1008b8bc99a41ae9e95628bc64f2f1b20c2d7e9f5177a3c294d4462299";
static const char *RECOVERY_HASHES[] = {"2a0f1f4a5cb998c54c4d890b4a7bd22697b48d9cf31c9272c43cd66fd93cc33f", "ce0f2615fa62d1d23a736e72ff7fabfffd2380ab10655d2c82927fed903ed291"};

typedef struct { int used[2]; char known[8][40]; int n_known; } Server;
typedef struct { char name[16]; int ok; char detail[160]; } Line;
typedef struct { Line l[12]; int n; char rec[6][2][160]; int has_record; } Result;

static size_t unhex(const char *s, unsigned char *out) {
    size_t n = strlen(s) / 2;
    for (size_t i = 0; i < n; i++) { unsigned v; sscanf(s + 2 * i, "%2x", &v); out[i] = (unsigned char)v; }
    return n;
}
static void tohex(const unsigned char *b, size_t n, char *out) {
    for (size_t i = 0; i < n; i++) sprintf(out + 2 * i, "%02x", b[i]);
}
static void sha256(const unsigned char *d, size_t n, unsigned char out[32]) {
    unsigned len = 32;
    EVP_Digest(d, n, out, &len, EVP_sha256(), NULL);
}
/* base64url without padding: three bytes become four characters */
static void b64url(const unsigned char *d, size_t n, char *out) {
    static const char A[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    size_t o = 0;
    for (size_t i = 0; i < n; i += 3) {
        unsigned v = d[i] << 16 | (i + 1 < n ? d[i + 1] << 8 : 0) | (i + 2 < n ? d[i + 2] : 0);
        out[o++] = A[v >> 18 & 63]; out[o++] = A[v >> 12 & 63];
        if (i + 1 < n) out[o++] = A[v >> 6 & 63];
        if (i + 2 < n) out[o++] = A[v & 63];
    }
    out[o] = 0;
}
/* Copy the value of "key" into out. Strings lose their quotes. Returns 0 when it is missing or has an escape. */
static int field(const char *json, const char *key, char *out, size_t cap) {
    char needle[32];
    snprintf(needle, sizeof needle, "\"%s\":", key);
    const char *p = strstr(json, needle);
    if (!p) return 0;
    p += strlen(needle);
    int quoted = *p == '"';
    if (quoted) p++;
    size_t n = 0;
    while (*p && *p != (quoted ? '"' : ',') && *p != (quoted ? '"' : '}')) {
        if (*p == '\\' || n + 1 >= cap) return 0;
        out[n++] = *p++;
    }
    out[n] = 0;
    return quoted ? *p == '"' : n > 0;
}
static int step(Result *R, const char *name, int ok, const char *fmt, ...) {
    Line *l = &R->l[R->n++];
    snprintf(l->name, sizeof l->name, "%s", name);
    l->ok = ok;
    va_list ap;
    va_start(ap, fmt);
    vsnprintf(l->detail, sizeof l->detail, fmt, ap);
    va_end(ap);
    return ok;
}

// @step options
static void print_options(void) {
    unsigned char handle[64];
    char user_id[100];
    b64url(handle, unhex(HANDLE, handle), user_id); /* @note The id is the user handle: random, at most 64 bytes, never an email or a name. The name is only shown on screen. */
    printf("challenge              : %s (%d characters)\n", CHAL1, (int)strlen(CHAL1)); /* @note 32 random bytes from the operating system, remembered with the session that asked. Here a fixed one, so the output repeats. */
    printf("rp                     : %s (%s)\n", RP_ID, RP_NAME);
    printf("user.id                : %d characters, from %d random bytes\n", (int)strlen(user_id), (int)sizeof handle);
    printf("user.name              : alice@example.com\n");
    printf("pubKeyCredParams       : -7, -257\n"); /* @note Algorithms we can verify, best first: -7 is ES256 (ECDSA on P-256), -257 is RS256. */
    printf("excludeCredentials     : %d passkeys already registered\n", 0); /* @note Passkeys Alice already has here. The browser will not make a second one on the same device. */
    printf("authenticatorSelection : residentKey=required userVerification=required\n"); /* @note A discoverable credential, so sign-in can start with no username, and a fingerprint, face or PIN every time. */
    printf("attestation            : none\n"); /* @note We do not ask which device model made the key. */
}
// @end

// @step cose
/* Returns 1 and fills alg and pub (65 bytes) when b is the one ES256 layout. */
static int parse_cose(const unsigned char *b, size_t len, int *alg, unsigned char pub[65]) {
    /* a5 = map of five; 1:2 = key type EC2; 3:alg; -1:1 = curve P-256; -2 = x (32 bytes); -3 = y (32 bytes) */
    static const int at[] = {0, 1, 2, 3, 5, 6, 7, 8, 9, 42, 43, 44};
    static const unsigned char val[] = {0xa5, 1, 2, 3, 0x20, 1, 0x21, 0x58, 0x20, 0x22, 0x58, 0x20};
    if (len != 77 || b[4] < 0x20 || b[4] > 0x37) return 0; /* @note This reads exactly one layout and refuses everything else. A real server uses a CBOR library. */
    for (size_t i = 0; i < sizeof at / sizeof *at; i++) if (b[at[i]] != val[i]) return 0;
    *alg = -1 - (b[4] - 0x20);
    pub[0] = 4;
    memcpy(pub + 1, b + 10, 32);
    memcpy(pub + 33, b + 45, 32);
    return 1;
}
// @end

static Result verify_registration(Server *srv, const char *session, int now, const char *client, const unsigned char *auth, size_t auth_len) {
    Result R = {.n = 0, .has_record = 0};
    char v[96];
    // @step response
    size_t cl = strlen(client), n = auth_len >= 55 ? (size_t)auth[53] << 8 | auth[54] : 0;
    if (cl < 2 || client[0] != '{' || client[cl - 1] != '}' || auth_len < 55 + n + 77 || !(auth[32] & 0x40)) { /* @note Attested credential data is only there when the AT flag (bit 6) is set. Check every length before slicing. */
        step(&R, "format", 0, "client data is not JSON or no attested credential data");
        return R;
    }
    unsigned flags = auth[32];
    const unsigned char *cred_id = auth + 55, *cose = auth + 55 + n;
    step(&R, "format", 1, "%d bytes of authenticator data", (int)auth_len);
    int has = field(client, "type", v, sizeof v);
    if (!step(&R, "type", has && !strcmp(v, "webauthn.create"), "\"%s\"", has ? v : "null")) return R; /* @note A registration response must say webauthn.create. A sign-in answer (webauthn.get) must not register a key. */
    char chal[64] = "";
    field(client, "challenge", chal, sizeof chal);
    int slot = -1, ok = 0;
    for (int i = 0; i < 2; i++) if (!strcmp(chal, CHALLENGES[i][0])) slot = i;
    int was_used = slot >= 0 && srv->used[slot];
    if (slot >= 0 && !strcmp(CHALLENGES[slot][1], session)) srv->used[slot] = 1;
    const char *why = "issued by us, first use";
    if (slot < 0) why = "not one we issued";
    else if (strcmp(CHALLENGES[slot][1], session)) why = "issued to another session";
    else if (was_used) why = "already used";
    else if (now - ISSUED_AT >= LIFE) why = "expired";
    else ok = 1;
    if (!step(&R, "challenge", ok, "%s", why)) return R;
    has = field(client, "origin", v, sizeof v);
    int allowed = 0;
    if (has) for (size_t i = 0; i < sizeof ORIGINS / sizeof *ORIGINS; i++) allowed |= strcmp(v, ORIGINS[i]) == 0;
    if (!step(&R, "origin", allowed, allowed ? "%s" : "%s is not on our list", has ? v : "null")) return R;
    unsigned char h[32];
    sha256((const unsigned char *)RP_ID, strlen(RP_ID), h);
    int right = !memcmp(auth, h, 32);
    if (!step(&R, "rpIdHash", right, right ? "SHA-256 of " RP_ID : "hash of another site")) return R;
    // @end

    // @step store
    int upuv = (flags & 1) && (flags & 4);
    if (!step(&R, "user", upuv, !(flags & 1) ? "user not present (UP=0)" : !(flags & 4) ? "user not verified (UV=0)" : "UP=1 UV=1")) return R; /* @note We asked for user verification, so UV must be set. UP must always be set. */
    unsigned be = flags >> 3 & 1, bs = flags >> 4 & 1;
    if (!step(&R, "backup", !(bs && !be), bs && !be ? "BS=1 but BE=0: impossible" : "BE=%u BS=%u", be, bs)) return R; /* @note BE (can be backed up) is fixed for the life of the passkey. BS (is backed up now) can change. BS without BE cannot be true. */
    int alg = 0, parsed;
    unsigned char pub[65];
    parsed = parse_cose(cose, 77, &alg, pub);
    if (!step(&R, "key", parsed && alg == -7, !parsed ? "not an ES256 key layout" : alg == -7 ? "ES256, P-256 point of 65 bytes" : "alg %d is not one we asked for", alg)) return R; /* @note The key must use an algorithm from the list we sent in the options. */
    char id[40];
    tohex(cred_id, n, id);
    int dup = 0;
    for (int i = 0; i < srv->n_known; i++) dup |= !strcmp(srv->known[i], id);
    int fresh = !dup && n <= 1023;
    if (!step(&R, "credential id", fresh, fresh ? "%d bytes, new" : dup ? "already registered" : "longer than 1023 bytes", (int)n)) return R; /* @note Two accounts must never share a credential id. Refusing a duplicate stops someone from registering a copy of a victim's passkey as their own. */
    snprintf(srv->known[srv->n_known++], 40, "%s", id);
    R.has_record = 1; /* @note The credential record: everything sign-in will need later. The counter starts at what the passkey reported, and the backup flags are stored for later comparison. */
    const char *keys[] = {"id", "public key", "sign count", "backup", "user verified", "transports"};
    char pubhex[140];
    tohex(pub, 65, pubhex);
    snprintf(R.rec[0][1], 160, "%s", id);
    snprintf(R.rec[1][1], 160, "%s", pubhex);
    snprintf(R.rec[2][1], 160, "%u", (unsigned)auth[33] << 24 | auth[34] << 16 | auth[35] << 8 | auth[36]);
    snprintf(R.rec[3][1], 160, "%s", be ? (bs ? "synced" : "can sync, not yet") : "device-bound");
    snprintf(R.rec[4][1], 160, "%s", flags & 4 ? "yes" : "no");
    snprintf(R.rec[5][1], 160, "internal");
    for (int i = 0; i < 6; i++) snprintf(R.rec[i][0], 160, "%s", keys[i]);
    return R;
    // @end
}

// @step recovery
static const char *remove_check(int passkeys, int has_recovery) {
    if (passkeys - 1 >= 1) return "ok";
    return has_recovery ? "ok, but only a recovery code is left" : "refused: add another passkey first"; /* @note Never let the last way in disappear. If one passkey is all there is, ask for a second one first. */
}

static const char *redeem_recovery(const char **hashes, int *count, const char *code) {
    char norm[64], hx[65];
    unsigned char d[32];
    while (*code == ' ') code++;
    size_t n = 0;
    for (; code[n] && code[n] != ' ' && n < 63; n++) norm[n] = (code[n] >= 'A' && code[n] <= 'Z') ? code[n] + 32 : code[n]; /* @note Codes are 80 random bits, so a fast hash is enough: there is nothing to guess. Normalise what the user typed before hashing. */
    norm[n] = 0;
    sha256((const unsigned char *)norm, n, d);
    tohex(d, 32, hx);
    for (int i = 0; i < *count; i++)
        if (!strcmp(hashes[i], hx)) {
            hashes[i] = hashes[--*count]; /* @note Each code works once. */
            return "accepted, code used up";
        }
    return "refused";
}
// @end

int main(void) {
    // @step demo
    Server srv = {{0, 0}, {{0}}, 0};
    puts("== registration options");
    print_options();
    puts("== genuine registration");
    unsigned char auth[160], edited[160];
    size_t len = unhex(AUTH, auth);
    Result r = verify_registration(&srv, "r1", 1012, CLIENT, auth, len);
    for (int i = 0; i < r.n; i++) printf("  %-13s %s %s\n", r.l[i].name, r.l[i].ok ? "ok  " : "FAIL", r.l[i].detail);
    puts("== stored record");
    for (int i = 0; i < 6; i++) printf("  %-13s: %s\n", r.rec[i][0], r.rec[i][1]);
    char lookalike[300], sign_in[300];
    snprintf(lookalike, sizeof lookalike, "{\"type\":\"webauthn.create\",\"challenge\":\"RAQG0CbLDiYMoqnaohGi9nsIXpAHp-bXpHP16KTu7mo\",\"origin\":\"https://login.example.com.evil.test\",\"crossOrigin\":false}");
    snprintf(sign_in, sizeof sign_in, "{\"type\":\"webauthn.get\",\"challenge\":\"RAQG0CbLDiYMoqnaohGi9nsIXpAHp-bXpHP16KTu7mo\",\"origin\":\"https://login.example.com\",\"crossOrigin\":false}");
    /* each case: name, use the server above (1) or a new one (0), session, client data, byte to change (-1 for none), its new value, length */
    struct { const char *name; int shared; const char *session; const char *client; int at; unsigned char to; size_t len; } cases[] = {
        {"same answer again", 1, "r1", CLIENT, -1, 0, len},
        {"same passkey, new challenge", 1, "r2", CLIENT_2, -1, 0, len},
        {"sign-in answer, not a registration", 0, "r1", sign_in, -1, 0, len},
        {"lookalike origin", 0, "r1", lookalike, -1, 0, len},
        {"other site's hash", 0, "r1", CLIENT, 0, auth[0] ^ 1, len},
        {"user not verified", 0, "r1", CLIENT, 32, 0x41, len},
        {"backed up but not eligible", 0, "r1", CLIENT, 32, 0x55, len},
        {"key for another algorithm", 0, "r1", CLIENT, 75, 0x27, len},
        {"no credential data (AT=0)", 0, "r1", CLIENT, 32, 0x05, len},
        {"cut short", 0, "r1", CLIENT, -1, 0, 100},
        {"empty client data", 0, "r1", "", -1, 0, len},
    };
    for (size_t i = 0; i < sizeof cases / sizeof *cases; i++) {
        memcpy(edited, auth, len);
        if (cases[i].at >= 0) edited[cases[i].at] = cases[i].to;
        Server fresh = {{0, 0}, {{0}}, 0};
        Result x = verify_registration(cases[i].shared ? &srv : &fresh, cases[i].session, 1012, cases[i].client, edited, cases[i].len);
        printf("%-35s: ", cases[i].name);
        if (x.has_record) puts("stored"); else printf("rejected: %s\n", x.l[x.n - 1].detail);
    }
    puts("== removing passkeys");
    printf("%-35s: %s\n", "only passkey, no recovery codes", remove_check(1, 0));
    printf("%-35s: %s\n", "one of two passkeys", remove_check(2, 0));
    printf("%-35s: %s\n", "only passkey, recovery codes left", remove_check(1, 1));
    puts("== recovery codes");
    const char *hashes[] = {RECOVERY_HASHES[0], RECOVERY_HASHES[1]};
    int count = 2;
    printf("%-35s: %s\n", "right code", redeem_recovery(hashes, &count, "4fa9-27cc-b8e1-0d35-96ab"));
    printf("%-35s: %s\n", "same code again", redeem_recovery(hashes, &count, "4fa9-27cc-b8e1-0d35-96ab"));
    printf("%-35s: %s\n", "capitals and spaces", redeem_recovery(hashes, &count, " E03D-5B71-AA42-C8F6-1790 "));
    printf("%-35s: %s\n", "wrong code", redeem_recovery(hashes, &count, "0000-0000-0000-0000-0000"));
    printf("%-35s: %d\n", "codes left", count);
    // @end
    return 0;
}
