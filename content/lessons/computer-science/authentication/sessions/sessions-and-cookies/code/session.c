// A session store with idle and absolute timeouts, a new id at login and rotation, and the Set-Cookie header. OpenSSL for the secure generator.
// Time is a number of seconds passed in, so the output is the same on every run.
#include <openssl/rand.h>
#include <stdio.h>
#include <string.h>

#define IDLE 1800     /* 30 minutes without use */
#define ABSOLUTE 28800 /* 8 hours since login */
#define MAX_ROWS 32

// @step id
static void real_id(char out[33]) {
    unsigned char b[16];
    RAND_bytes(b, 16); /* @note 16 bytes from OpenSSL's secure generator: 128 bits, written as 32 hex characters. Never rand(). */
    for (int i = 0; i < 16; i++) sprintf(out + 2 * i, "%02x", b[i]);
}

static void pretend_id(int n, char out[33]) {
    for (int j = 0; j < 16; j++) sprintf(out + 2 * j, "%02x", (n * 37 + j * 11 + 5) % 256); /* @note Only for this demo: a counter turned into 32 hex characters, so every run prints the same ids. */
}

static int well_formed(const char *id) {
    if (strlen(id) != 32) return 0; /* @note Anything that is not exactly 32 lowercase hex characters is refused before the store is even asked: empty, short, long, or a name like constructor. */
    for (int i = 0; i < 32; i++)
        if (!((id[i] >= '0' && id[i] <= '9') || (id[i] >= 'a' && id[i] <= 'f'))) return 0;
    return 1;
}
// @end

typedef struct { int used; char id[33]; char user[16]; long created, seen; } Row; /* user "" means nobody has logged in yet */
static Row rows[MAX_ROWS];
static int counter = 0;

static void new_id(char out[33]) { pretend_id(++counter, out); }

// @step create
static Row *create(const char *user, long now) {
    for (int i = 0; i < MAX_ROWS; i++) {
        if (rows[i].used) continue;
        rows[i].used = 1;
        new_id(rows[i].id);
        snprintf(rows[i].user, sizeof rows[i].user, "%s", user); /* @note The server keeps the facts. The browser only holds the id. */
        rows[i].created = rows[i].seen = now;
        return &rows[i];
    }
    return NULL;
}
// @end

// @step lookup
/* Returns the row of a live session, or NULL. */
static Row *lookup(const char *id, long now) {
    if (!well_formed(id)) return NULL; /* @note A bad shape never reaches the table. */
    for (int i = 0; i < MAX_ROWS; i++) {
        if (!rows[i].used || strcmp(rows[i].id, id) != 0) continue;
        if (now - rows[i].seen >= IDLE || now - rows[i].created >= ABSOLUTE) { /* @note Two clocks. Idle restarts at every use. Absolute never restarts. Reaching either limit ends the session. */
            rows[i].used = 0; /* @note Remove the row, so an expired id cannot come back. */
            return NULL;
        }
        rows[i].seen = now; /* @note A use restarts the idle clock, and only that one. */
        return &rows[i];
    }
    return NULL; /* @note Unknown id: nobody. Includes ids that were destroyed. */
}
// @end

// @step rotate
static Row *rotate(const char *id, long now) {
    Row *r = lookup(id, now);
    if (!r) return NULL; /* @note Only a live session can be rotated. */
    new_id(r->id); /* @note The old id stops working at once, because the row now answers to the new one. */
    r->seen = now; /* @note created is left alone, not reset. Otherwise rotating every few minutes would make the absolute limit never arrive. */
    return r;
}
// @end

// @step destroy
static void destroy(const char *id) {
    for (int i = 0; i < MAX_ROWS; i++)
        if (rows[i].used && strcmp(rows[i].id, id) == 0) rows[i].used = 0; /* @note Logout removes the row on the server. Clearing the cookie in the browser alone would leave the id working for anyone who copied it. */
}

static int destroy_all(const char *user) { /* @note Log out everywhere: remove every row of one user, for example after a password change. */
    int n = 0;
    for (int i = 0; i < MAX_ROWS; i++)
        if (rows[i].used && strcmp(rows[i].user, user) == 0) { rows[i].used = 0; n++; }
    return n;
}
// @end

// @step login
static Row *login(const char *old_id, const char *user, long now) {
    destroy(old_id); /* @note Whatever id the browser sent is thrown away, even if it looks fine. This is what stops session fixation. */
    return create(user, now); /* @note A brand new id and a fresh absolute clock: logging in is a new start. */
}
// @end

static int all_of(const char *s, const char *extra) {
    for (; *s; s++) {
        int ok = (*s >= '0' && *s <= '9') || (*s >= 'a' && *s <= 'z') || (*s >= 'A' && *s <= 'Z') || strchr(extra, *s);
        if (!ok) return 0;
    }
    return 1;
}

// @step cookie
/* Writes the header into out and returns NULL, or returns the reason it refused. */
static const char *set_cookie(char *out, size_t size, const char *name, const char *value, int max_age, const char *path, const char *domain, int secure, int http_only, const char *same_site) {
    if (!*name || !all_of(name, "_-")) return "bad cookie name";
    if (!all_of(value, "._~+/=-")) return "bad cookie value"; /* @note No semicolon, space, quote or line break in a value: that is how a header gets cut in two. */
    if (strncmp(name, "__Host-", 7) == 0 && !(secure && strcmp(path, "/") == 0 && !*domain)) return "__Host- needs Secure, Path=/ and no Domain"; /* @note The three rules browsers check for this prefix. The server keeps to them, so a mistake shows up in testing and not as a cookie that silently vanishes. */
    if (strcmp(same_site, "None") == 0 && !secure) return "SameSite=None needs Secure"; /* @note Browsers ignore a SameSite=None cookie that is not Secure. */
    size_t n = snprintf(out, size, "%s=%s; Max-Age=%d", name, value, max_age);
    if (*domain) n += snprintf(out + n, size - n, "; Domain=%s", domain);
    if (*path) n += snprintf(out + n, size - n, "; Path=%s", path);
    if (secure) n += snprintf(out + n, size - n, "; Secure");
    if (http_only) n += snprintf(out + n, size - n, "; HttpOnly"); /* @note Scripts cannot read this cookie. */
    if (*same_site) snprintf(out + n, size - n, "; SameSite=%s", same_site);
    return NULL;
}
// @end

static const char *show(const Row *r) { return !r ? "none" : r->user[0] ? r->user : "anonymous"; }

int main(void) {
    char buf[200], real[33];
    real_id(real);
    printf("real id from the secure generator: %d hex characters\n", (int)strlen(real));
    Row *r = create("alice", 0);
    char id[33];
    strcpy(id, r->id);
    printf("alice logs in at t=0, id %s\n", id);
    set_cookie(buf, sizeof buf, "__Host-sid", id, ABSOLUTE, "/", "", 1, 1, "Lax");
    printf("Set-Cookie: %s\n", buf);
    long ts[] = {600, 2000, 3800, 3900};
    for (int i = 0; i < 4; i++) printf("lookup t=%-5ld : %s\n", ts[i], show(lookup(id, ts[i])));
    char anon[33], logged[33], rot[33];
    strcpy(anon, create("", 5000)->id);
    printf("before login      : %s\n", show(lookup(anon, 5001)));
    strcpy(logged, login(anon, "alice", 5100)->id);
    const char *a = show(lookup(anon, 5101)), *b = show(lookup(logged, 5101));
    printf("after login       : new id %s, old id %s, new id %s\n", strcmp(logged, anon) ? "true" : "false", a, b);
    strcpy(rot, rotate(logged, 5200)->id);
    a = show(lookup(logged, 5201)); b = show(lookup(rot, 5201));
    printf("after rotate      : old id %s, new id %s\n", a, b);
    char busy[33];
    strcpy(busy, create("alice", 6000)->id);
    for (long t = 7200; t <= 6000 + 27600; t += 1200) lookup(busy, t);
    printf("used every 1200 s : at t=34900 %s\n", show(lookup(busy, 34900)));
    printf("attacks on lookup\n");
    char zeros[33], shortid[9];
    memset(zeros, '0', 32); zeros[32] = 0;
    memcpy(shortid, rot, 8); shortid[8] = 0;
    const char *names[] = {"empty id", "unknown id", "constructor", "short id"};
    const char *bads[] = {"", zeros, "constructor", shortid};
    for (int i = 0; i < 4; i++) printf("  %-12s: %s\n", names[i], show(lookup(bads[i], 5300)));
    destroy(rot);
    printf("after logout      : %s\n", show(lookup(rot, 5400)));
    set_cookie(buf, sizeof buf, "__Host-sid", "", 0, "/", "", 1, 1, "Lax");
    printf("Set-Cookie: %s\n", buf);
    create("alice", 0); create("bob", 0); create("alice", 0);
    int removed = destroy_all("alice"), left = 0;
    for (int i = 0; i < MAX_ROWS; i++) left += rows[i].used;
    printf("log out everywhere: %d removed, %d left\n", removed, left);
    printf("cookie checks\n");
    const char *err;
    err = set_cookie(buf, sizeof buf, "__Host-sid", id, 60, "/", "example.com", 1, 1, "Lax");
    printf("  %-19s: %s%s%s\n", "Domain on __Host-", err ? "refused (" : "accepted", err ? err : "", err ? ")" : "");
    err = set_cookie(buf, sizeof buf, "sid", id, 60, "/", "", 0, 1, "None");
    printf("  %-19s: %s%s%s\n", "None without Secure", err ? "refused (" : "accepted", err ? err : "", err ? ")" : "");
    err = set_cookie(buf, sizeof buf, "sid", "a;b", 60, "/", "", 1, 1, "Lax");
    printf("  %-19s: %s%s%s\n", "semicolon in value", err ? "refused (" : "accepted", err ? err : "", err ? ")" : "");
    return 0;
}
