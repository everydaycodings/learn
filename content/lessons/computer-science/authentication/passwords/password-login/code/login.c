// A password login: sign-up rules, a stored record, a sign-in that tells nothing, an upgrade at the next login, a throttle. OpenSSL (-lcrypto).
// OWASP prefers Argon2id. PBKDF2 is used here because all five languages can do it with the standard tools, and it is the FIPS-approved choice.
#include <openssl/crypto.h>
#include <openssl/evp.h>
#include <openssl/rand.h>
#include <stdio.h>
#include <string.h>
#include <strings.h>

#define ITER 600000      // @note OWASP's current figure for PBKDF2-HMAC-SHA256. Raise it over time; every record says which cost it was made with.
#define OLD_ITER 100000  // @note What an account made years ago may still use.
#define FREE_TRIES 5     // @note Failures allowed before the account refuses to answer for a while.

static const char *BLOCKLIST[] = {"correct horse battery staple", "password1234567"}; // @note A real one is a list of millions of breached and common passwords.
static const char *GUESSES[] = {"123456", "password", "qwerty", "letmein", "dragon", "monkey", "sunshine", "iloveyou", "admin", "welcome", "football", "shadow"};

typedef struct { char name[16]; char rec[200]; } User;
typedef struct { User u[2]; int n; } Db;
typedef struct { char name[16]; int n; } Fail;
typedef struct { int ok; const char *msg; int work; } Reply;

static void pbkdf2(const char *pw, const unsigned char *salt, int iterations, unsigned char out[32]) {
    PKCS5_PBKDF2_HMAC(pw, (int)strlen(pw), salt, 16, iterations, EVP_sha256(), 32, out);
}
static void hex(const unsigned char *b, int n, char *out) { for (int i = 0; i < n; i++) sprintf(out + 2 * i, "%02x", b[i]); }
static void unhex(const char *s, unsigned char *out, int n) { for (int i = 0; i < n; i++) sscanf(s + 2 * i, "%2hhx", &out[i]); }

// @step register
static const char *check_new(const char *pw) {
    size_t n = strlen(pw); // @note Count characters, not bytes. This listing uses plain ASCII; real input is normalised to Unicode NFC first.
    if (n < 15) return "too short"; // @note NIST SP 800-63B-4: at least 15 characters when the password is the only factor.
    if (n > 128) return "too long"; // @note Allow at least 64. A cap stops someone sending a megabyte to be hashed.
    for (int i = 0; i < 2; i++) if (strcasecmp(pw, BLOCKLIST[i]) == 0) return "blocklist"; // @note Refuse known passwords. There are no rules about capitals, digits or symbols.
    return "ok";
}

static void make_record(const char *pw, int iterations, char *rec) {
    unsigned char salt[16], dk[32];
    char s[33], h[65];
    RAND_bytes(salt, 16); // @note A new random salt for every password, every time it is set.
    pbkdf2(pw, salt, iterations, dk);
    hex(salt, 16, s); hex(dk, 32, h);
    sprintf(rec, "$pbkdf2-sha256$i=%d$%s$%s", iterations, s, h); // @note One record holds the algorithm, the cost, the salt and the hash.
}

static const char *reg(Db *db, const char *name, const char *pw) {
    const char *why = check_new(pw);
    if (strcmp(why, "ok") == 0) { strcpy(db->u[db->n].name, name); make_record(pw, ITER, db->u[db->n++].rec); }
    return why;
}
// @end

static char DUMMY[200]; // @note Made once at start-up, at today's cost. It is only ever used to burn time.

static User *find(Db *db, const char *name) {
    for (int i = 0; i < db->n; i++) if (strcmp(db->u[i].name, name) == 0) return &db->u[i];
    return NULL;
}

// @step check
static Reply check(Db *db, const char *name, const char *pw, int pad) {
    User *u = find(db, name);
    int iterations;
    char s[33], want_hex[65];
    sscanf(u ? u->rec : DUMMY, "$pbkdf2-sha256$i=%d$%32[0-9a-f]$%64[0-9a-f]", &iterations, s, want_hex); // @note An unknown name borrows the dummy record, so it takes the same path as a known one. The record says which cost it was made with.
    unsigned char salt[16], want[32], got[32], burn[32];
    unhex(s, salt, 16); unhex(want_hex, want, 32);
    pbkdf2(pw, salt, iterations, got);
    int work = iterations;
    if (pad && iterations < ITER) {
        pbkdf2(pw, salt, ITER - iterations, burn); // @note An old, cheaper record would answer faster and give itself away. Top it up to today's cost.
        work = ITER;
    }
    if (!u || CRYPTO_memcmp(got, want, 32) != 0) // @note Compare in constant time, and refuse an unknown name here, after the work was done.
        return (Reply){0, "wrong user or password", work}; // @note One answer for every failure.
    if (iterations < ITER) make_record(pw, ITER, u->rec); // @note The right password is in hand, so store it again at today's cost. Never re-hash the stored hash.
    return (Reply){1, "welcome", work};
}
// @end

static int *fails_for(Fail *f, const char *name) {
    for (int i = 0; i < 4; i++) {
        if (f[i].name[0] == 0) strcpy(f[i].name, name);
        if (strcmp(f[i].name, name) == 0) return &f[i].n;
    }
    return NULL;
}

// @step throttle
static Reply login(Db *db, Fail *f, const char *name, const char *pw) {
    int *fails = fails_for(f, name); // @note Counted for every name typed, real or not, so the refusal does not show who exists.
    if (*fails >= FREE_TRIES) return (Reply){0, "try again later", 0};
    Reply r = check(db, name, pw, 1);
    *fails = r.ok ? 0 : *fails + 1;
    return r;
}
// @end

static Reply naive(Db *db, const char *name, const char *pw) { // the login to attack: quick exit, two messages, no limit
    User *u = find(db, name);
    if (!u) return (Reply){0, "no such user", 0};
    int iterations;
    char s[33], want_hex[65], got_hex[65];
    unsigned char salt[16], got[32];
    sscanf(u->rec, "$pbkdf2-sha256$i=%d$%32[0-9a-f]$%64[0-9a-f]", &iterations, s, want_hex);
    unhex(s, salt, 16);
    pbkdf2(pw, salt, iterations, got);
    hex(got, 32, got_hex);
    int ok = strcmp(got_hex, want_hex) == 0;
    return (Reply){ok, ok ? "welcome" : "wrong password", iterations};
}

static void fresh(Db *db) {
    db->n = 0;
    reg(db, "alice", "violet-teapot-marsh-47");
    strcpy(db->u[1].name, "bob");
    make_record("sunshine", OLD_ITER, db->u[1].rec);
    db->n = 2;
}
static const char *yes(int b) { return b ? "True" : "False"; }

int main(void) {
    make_record("a password nobody types", ITER, DUMMY);
    char big[130];
    memset(big, 'x', 129); big[129] = 0;
    const char *labels[] = {"\"Tr0ub4dor&3\"", "\"correct horse battery staple\"", "129 characters", "\"violet-teapot-marsh-47\""};
    const char *pws[] = {"Tr0ub4dor&3", "correct horse battery staple", big, "violet-teapot-marsh-47"};
    for (int i = 0; i < 4; i++) printf("policy %s: %s\n", labels[i], check_new(pws[i]));
    Db db;
    fresh(&db);
    char algo[20], iter_field[20], s[33], h[65];
    sscanf(db.u[0].rec, "$%19[^$]$%19[^$]$%32[0-9a-f]$%64[0-9a-f]", algo, iter_field, s, h);
    printf("record parts: algo=%s %s salt=%d bytes hash=%d bytes\n", algo, iter_field, (int)strlen(s) / 2, (int)strlen(h) / 2);
    const char *l2[] = {"right password", "wrong password", "unknown user"};
    const char *n2[] = {"alice", "alice", "nobody"};
    const char *p2[] = {"violet-teapot-marsh-47", "violet-teapot-marsh-48", "violet-teapot-marsh-47"};
    for (int i = 0; i < 3; i++) { Reply r = check(&db, n2[i], p2[i], 1); printf("%s: %s %s, work %d\n", l2[i], yes(r.ok), r.msg, r.work); }
    printf("old account, wrong password, dummy only: work %d\n", check(&db, "bob", "nope", 0).work);
    printf("old account, wrong password, padded: work %d\n", check(&db, "bob", "nope", 1).work);
    Reply r = check(&db, "bob", "sunshine", 1);
    int now;
    sscanf(db.u[1].rec, "$pbkdf2-sha256$i=%d", &now);
    printf("old account, right password: %s %s, now stored at i=%d\n", yes(r.ok), r.msg, now);
    printf("stored hash typed as the password: %s\n", yes(check(&db, "alice", h, 1).ok));
    fresh(&db);
    printf("attack 1, naive: alice -> %s, nobody -> %s\n", naive(&db, "alice", "x").msg, naive(&db, "nobody", "x").msg);
    printf("attack 1, fixed: alice -> %s, nobody -> %s\n", check(&db, "alice", "x", 1).msg, check(&db, "nobody", "x", 1).msg);
    printf("attack 2, naive work: alice %d, nobody %d\n", naive(&db, "alice", "x").work, naive(&db, "nobody", "x").work);
    printf("attack 2, fixed work: alice %d, nobody %d\n", check(&db, "alice", "x", 1).work, check(&db, "nobody", "x", 1).work);
    int found = 0;
    for (int i = 0; i < 12 && !found; i++) if (naive(&db, "bob", GUESSES[i]).ok) found = i + 1;
    printf("attack 3, naive: found \"%s\" at guess %d\n", GUESSES[found - 1], found);
    Fail fails[4] = {0};
    int refused = 0, hit = 0;
    for (int i = 0; i < 12; i++) {
        Reply t = login(&db, fails, "bob", GUESSES[i]);
        if (strcmp(t.msg, "try again later") == 0) refused++;
        hit |= t.ok;
    }
    printf("attack 3, throttled: 12 guesses, %d refused, %s\n", refused, hit ? "found" : "nothing found");
    return 0;
}
