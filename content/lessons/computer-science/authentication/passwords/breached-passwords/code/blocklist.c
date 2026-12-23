#include <ctype.h>
#include <openssl/sha.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* The sample replies: made up for this lesson, except the hashes of the passwords. No network is used. */
static const char *R_D8EEF[] = {"147C2AB7E84CAE79E55F640EBF03967CAEF:267", "14D78FED1F8A4DF7EF51ABBB23FBE05F71D:157", "6A1CF7FC98B6A3ACD88752500E445782DEE:101", "DAAFBF599660D547AAF18A1E63878F3F310:153", "FFED2FDCB289F5C47C23897FC4F3A2DAA88:305"};
static const char *R_ABF7A[] = {"197791584EB54F129780E14BF11DC8FA498:190", "217671F6659229FB758736BB5BBD5B1CBB9:353", "AD6438836DBE526AA231ABDE2D0EEF74D42:4200", "BC73F31CD3A6872C4E515E3C89182E17579:219", "F5D2A055E67779D759EB56610B5BE612E69:289"};
static const char *R_E7D32[] = {"062C6801B10BE28214812E8C6711D613C91:331", "206A4F29115ADAB6F9F26A934A9AD67DF85:267", "71C78C6F2795062AF5427EC61B2E0C53C75:310", "B5D5E17AE90FDC2D206259F87278A918251:249", "C262D183CCA230C4D2EA05F34D21923A792:133"};
static const char *LOCAL[] = {"password", "123456", "qwerty", "letmein", "iloveyou", "admin", "welcome"};
#define MIN_LEN 15
#define MAX_LEN 128

/* A fetch fills out and returns 1, or returns 0 when the service did not answer. */
typedef int (*Fetch)(const char *prefix, char *out, size_t cap);

static int service_up(const char *prefix, char *out, size_t cap) {
    const char **lines = NULL;
    int n = 0;
    if (!strcmp(prefix, "D8EEF")) { lines = R_D8EEF; n = 5; }
    if (!strcmp(prefix, "ABF7A")) { lines = R_ABF7A; n = 5; }
    if (!strcmp(prefix, "E7D32")) { lines = R_E7D32; n = 5; }
    out[0] = 0;
    for (int i = 0; i < n; i++) {
        if (i) strncat(out, "\r\n", cap - strlen(out) - 1);
        strncat(out, lines[i], cap - strlen(out) - 1);
    }
    return 1;
}
static int service_down(const char *prefix, char *out, size_t cap) { (void)prefix; (void)out; (void)cap; return 0; } /* a timeout, a 503, a dropped connection */
static int service_empty(const char *prefix, char *out, size_t cap) { (void)prefix; (void)cap; out[0] = 0; return 1; }

static void sha1_hex(const char *password, char out[41]) {
    unsigned char d[20];
    SHA1((const unsigned char *)password, strlen(password), d);
    for (int i = 0; i < 20; i++) sprintf(out + 2 * i, "%02X", d[i]);
}

/* The count for this suffix, or 0. Lines are split on CR and LF. */
static long count_in(const char *body, const char *suffix) {
    long found = 0;
    char *copy = strdup(body), *save = NULL;
    for (char *line = strtok_r(copy, "\r\n", &save); line; line = strtok_r(NULL, "\r\n", &save)) {
        char *colon = strchr(line, ':');
        if (!colon || colon - line != 35 || !colon[1]) continue;
        int ok = 1;
        for (char *p = colon + 1; *p; p++) ok &= isdigit((unsigned char)*p) != 0;
        char up[36];
        for (int i = 0; i < 35; i++) up[i] = (char)toupper((unsigned char)line[i]);
        up[35] = 0;
        if (ok && !strcmp(up, suffix)) { found = atol(colon + 1); break; }
    }
    free(copy);
    return found;
}

static int usable(int answered, const char *body) {
    if (!answered) return 0;
    for (const char *p = body; *p; ) {
        const char *end = p + strcspn(p, "\r\n");
        const char *colon = memchr(p, ':', (size_t)(end - p));
        if (colon && colon - p == 35) return 1;
        p = end + strspn(end, "\r\n");
    }
    return 0;
}

// @step normalise
/* low gets the lower-cased password; stripped the same without trailing digits and symbols. */
static void local_keys(const char *password, char *low, char *stripped) {
    size_t n = strlen(password);
    for (size_t i = 0; i <= n; i++) low[i] = (char)tolower((unsigned char)password[i]); /* @note Real code normalises to Unicode NFC first. The listing uses ASCII, so only the case is folded. */
    strcpy(stripped, low);
    while (n > 0 && !(stripped[n - 1] >= 'a' && stripped[n - 1] <= 'z')) stripped[--n] = 0; /* @note Password123! meets "password": the digits and symbols at the end are dropped for this list only. */
}
// @end

static int in_list(const char *key, const char **list, int n) {
    for (int i = 0; i < n; i++) if (!strcmp(list[i], key)) return 1;
    return 0;
}

// @step local
static const char *local_hit(const char *password, const char **context, int nctx, char *why) {
    char low[256], stripped[256];
    local_keys(password, low, stripped);
    const char *keys[2] = {low, stripped};
    for (int i = 0; i < 2; i++) {
        if (keys[i][0] && (in_list(keys[i], LOCAL, 7) || in_list(keys[i], context, nctx))) {
            sprintf(why, "local list: %s", keys[i]);
            return why;
        }
    }
    return NULL;
}
// @end

// @step remote
/* Returns 1 and sets *count when the answer is known, 0 when it is not. */
static int breach_count(const char *password, Fetch fetch, long *count) {
    char h[41], body[2048];
    sha1_hex(password, h);
    char prefix[6];
    memcpy(prefix, h, 5);
    prefix[5] = 0;
    int answered = fetch(prefix, body, sizeof body);
    if (!usable(answered, body)) return 0; /* @note A timeout, an error, or a 200 with nothing in it is "unknown", never "not breached". */
    *count = count_in(body, h + 5);
    return 1;
}
// @end

// @step decide
static const char *decide(const char *event, int known, long count, int privileged) {
    int signup = !strcmp(event, "signup");
    if (!known) {
        if (!signup) return "sign in";
        return privileged ? "refuse for now: check unavailable" : "accept, check again later";
    }
    if (count > 0) return signup ? "refuse: choose another" : "sign in, then ask for a new password";
    return signup ? "accept" : "sign in";
}

static const char *screen(const char *password, const char **context, int nctx, Fetch fetch, int privileged, char *why) {
    size_t n = strlen(password);
    if (n < MIN_LEN) { sprintf(why, "too short: %zu of at least %d", n, MIN_LEN); return "refuse"; }
    if (n > MAX_LEN) { sprintf(why, "too long: %zu of at most %d", n, MAX_LEN); return "refuse"; }
    if (local_hit(password, context, nctx, why)) return "refuse";
    long count = 0;
    int known = breach_count(password, fetch, &count);
    if (!known) strcpy(why, "range check unavailable");
    else if (count > 0) sprintf(why, "seen %ld times in breaches", count);
    else strcpy(why, "not in the reply");
    return decide("signup", known, count, privileged);
}
// @end

static const char *CTX[] = {"alice", "example", "alice@example"};

static void show(const char *label, const char *password, Fetch fetch, int privileged) {
    char why[256];
    const char *verdict = screen(password, CTX, 3, fetch, privileged, why);
    printf("  %-30s%s (%s)\n", label, verdict, why);
}

int main(void) {
    printf("sign-up, service up\n");
    show("violet-teapot-marsh-47", "violet-teapot-marsh-47", service_up, 0);
    show("correct horse battery staple", "correct horse battery staple", service_up, 0);
    show("Password1234567", "Password1234567", service_up, 0);
    show("Alice20242024202", "Alice20242024202", service_up, 0);
    show("short", "short", service_up, 0);
    printf("sign-up, service down\n");
    show("violet-teapot-marsh-47", "violet-teapot-marsh-47", service_down, 0);
    show("same, admin account", "violet-teapot-marsh-47", service_down, 1);
    show("Password1234567", "Password1234567", service_down, 0);
    printf("login, password checked again\n");
    long c1 = 0, c2 = 0;
    int k1 = breach_count("sunshine1234567", service_up, &c1);
    int k2 = breach_count("violet-teapot-marsh-47", service_up, &c2);
    printf("  %-30s%s\n", "sunshine1234567, seen", decide("login", k1, c1, 0));
    printf("  %-30s%s\n", "violet-teapot-marsh-47", decide("login", k2, c2, 0));
    printf("  %-30s%s\n", "service down", decide("login", 0, 0, 0));
    long c3 = 0;
    printf("empty 200 reply counted as: %s\n", breach_count("violet-teapot-marsh-47", service_empty, &c3) ? "clean" : "unknown");
    printf("bucket at 800,000,000 passwords: %.1f hashes share a 5-character prefix\n", 800000000.0 / 1048576.0);
    return 0;
}
