// A certificate chain checked from scratch, with the toy signature of the last lesson. It is a toy: with 19 points anyone can find a private key.
// Build: gcc chain.c -lcrypto   (SHA-256 comes from OpenSSL)
#include <openssl/sha.h>
#include <stdio.h>
#include <string.h>

typedef struct { int x, y, inf; } Point; // @note A point is x and y, and inf is 1 for the point at infinity, the zero of this arithmetic.

#define P 17 // @note The clock of 17 hours.
#define A 2  // @note The 2 in the curve's equation.
#define N 19 // @note The order: 19 hops from G bring you back to zero.

static const Point G = {5, 1, 0};
static const Point INF = {0, 0, 1};

static int md(int a, int m) { return ((a % m) + m) % m; } // @note C keeps the minus sign on a negative remainder, so add m and take it again.
static int same(Point p, Point q) { return p.inf == q.inf && (p.inf || (p.x == q.x && p.y == q.y)); }

// @step curve
static int inverse(int a, int m) {
    for (int x = 1; x < m; x++)
        if (md(a * x, m) == 1) return x; // @note Try every number until one multiplies with a to give 1 on the clock. Fine for 17 and 19, hopeless for 256 bits.
    return 0;
}

static Point add(Point p, Point q) {
    if (p.inf) return q;
    if (q.inf) return p;
    if (p.x == q.x && md(p.y + q.y, P) == 0) return INF;
    int slope = same(p, q) ? md((3 * p.x * p.x + A) * inverse(md(2 * p.y, P), P), P)
                           : md((q.y - p.y) * inverse(md(q.x - p.x, P), P), P);
    int x3 = md(slope * slope - p.x - q.x, P);
    Point r = {x3, md(slope * (p.x - x3) - p.y, P), 0};
    return r;
}

static Point multiply(int k, Point p) {
    Point result = INF;
    for (int bit = 31; bit >= 0; bit--) { // @note Double and add, from the top bit of k down.
        result = add(result, result);
        if ((k >> bit) & 1) result = add(result, p);
    }
    return result;
}
// @end

// @step certs
// A certificate is its fields plus a signature (R, s) made by its issuer.
typedef struct {
    const char *subject;
    const char *names[3]; // @note At most two names here, and NULL after the last one.
    Point key;
    const char *issuer, *start, *end;
    int ca, path_len; // @note path_len is -1 for "no limit".
    Point R;
    int s;
} Cert;

static const Cert root = {"Example Root CA", {NULL}, {13, 10, 0}, "Example Root CA", "2025-01-01", "2045-01-01", 1, -1, {16, 13, 0}, 6};
static const Cert issuing = {"Example Issuing CA", {NULL}, {0, 6, 0}, "Example Root CA", "2025-06-01", "2035-06-01", 1, 0, {3, 1, 0}, 15};
static const Cert bank = {"bank.example", {"bank.example", "www.bank.example", NULL}, {16, 4, 0}, "Example Issuing CA", "2026-12-10", "2027-03-10", 0, -1, {13, 10, 0}, 18};
static const Cert mallory = {"Mallory Root CA", {NULL}, {3, 1, 0}, "Mallory Root CA", "2025-01-01", "2045-01-01", 1, -1, {9, 16, 0}, 18};
static const Cert forged = {"shop.example", {"shop.example", NULL}, {3, 1, 0}, "bank.example", "2026-12-10", "2027-03-10", 0, -1, {9, 1, 0}, 3};

// "To be signed": every field as one text, in a fixed order. Whatever is not in this text is not protected.
static void tbs(const Cert *c, char *out, size_t size) {
    char names[128] = "";
    for (int i = 0; c->names[i]; i++) {
        if (i) strcat(names, ",");
        strcat(names, c->names[i]);
    }
    char path[16] = "none";
    if (c->path_len >= 0) snprintf(path, sizeof path, "%d", c->path_len);
    snprintf(out, size, "subject=%s\nnames=%s\nkey=%d,%d\nissuer=%s\nfrom=%s\nto=%s\nca=%s\npathLen=%s",
             c->subject, names, c->key.x, c->key.y, c->issuer, c->start, c->end, c->ca ? "true" : "false", path);
}
// @end

// @step signature
static int fold(const unsigned char *digest, int len, int m) {
    int acc = 0;
    for (int i = 0; i < len; i++) acc = (acc * 256 + digest[i]) % m; // @note Reads the 32 hash bytes as one big number and keeps it on a clock of m.
    return acc;
}

static int signed_by(const Cert *c, const Cert *issuer) {
    Point Q = issuer->key; // @note The check uses the issuer's public key, taken from the issuer's own certificate.
    unsigned char data[4 + 512], digest[32];
    data[0] = c->R.x; data[1] = c->R.y; data[2] = Q.x; data[3] = Q.y;
    tbs(c, (char *)data + 4, 512);
    SHA256(data, 4 + strlen((char *)data + 4), digest);
    int e = fold(digest, 32, N); // @note The same challenge as the last lesson, but the message is the certificate's text.
    return c->s >= 0 && c->s < N && same(multiply(c->s, G), add(c->R, multiply(e, Q))); // @note s times G equals R plus e times Q, or the signature is refused.
}
// @end

// @step names
static int host_matches(const char *pattern, const char *host) {
    char p[128], h[128];
    snprintf(p, sizeof p, "%s", pattern);
    snprintf(h, sizeof h, "%s", host);
    for (char *s = p; *s; s++) if (*s >= 'A' && *s <= 'Z') *s += 32;
    for (char *s = h; *s; s++) if (*s >= 'A' && *s <= 'Z') *s += 32;
    char *ps, *hs;
    char *pl = strtok_r(p, ".", &ps), *hl = strtok_r(h, ".", &hs);
    // strtok skips empty labels, so refuse a leading, trailing or doubled dot first.
    if (!*pattern || !*host || pattern[0] == '.' || host[0] == '.' || strstr(pattern, "..") || strstr(host, "..")) return 0;
    if (pattern[strlen(pattern) - 1] == '.' || host[strlen(host) - 1] == '.') return 0;
    for (int i = 0; pl || hl; i++) {
        if (!pl || !hl) return 0; // @note A wildcard stands for exactly one label, so the number of labels must agree.
        if (strcmp(pl, hl) != 0 && !(i == 0 && strcmp(pl, "*") == 0)) return 0; // @note Only the whole leftmost label can be a star.
        pl = strtok_r(NULL, ".", &ps);
        hl = strtok_r(NULL, ".", &hs);
    }
    return 1;
}
// @end

// @step chain
// chain[0] is the leaf, then the intermediates the server sent. Returns "ok" or the name of the first check that failed.
static const char *check(const Cert **chain, int n, const char *host, const char *today, const Cert **store, int stored) {
    int named = 0;
    for (int i = 0; chain[0]->names[i]; i++) named |= host_matches(chain[0]->names[i], host);
    if (!named) return "name";
    const Cert *path[8];
    int len = n;
    for (int i = 0; i < n; i++) path[i] = chain[i];
    const Cert *anchor = NULL;
    for (int i = 0; i < stored && !anchor; i++)
        if (strcmp(store[i]->subject, chain[n - 1]->issuer) == 0) anchor = store[i]; // @note The root is not sent. Look it up in the store by the name the last certificate gives as its issuer.
    if (anchor) path[len++] = anchor;
    for (int i = 0; i < len; i++) {
        const Cert *c = path[i];
        if (!(strcmp(c->start, today) <= 0 && strcmp(today, c->end) <= 0)) return "dates"; // @note Dates in YYYY-MM-DD order compare correctly as text. Both ends are inclusive.
        if (i + 1 == len) break;
        const Cert *up = path[i + 1];
        if (strcmp(c->issuer, up->subject) != 0) return "issuer";
        if (!signed_by(c, up)) return "signature";
        if (!up->ca) return "ca"; // @note Without this line, anyone with a certificate could issue certificates.
        if (up->path_len >= 0 && i > up->path_len) return "pathLen"; // @note i is how many CA certificates sit between the issuer and the leaf.
    }
    return anchor ? "ok" : "trust";
}
// @end

static void show(const char *label, const char *verdict) {
    if (strcmp(verdict, "ok") == 0) printf("%-32s: accepted\n", label);
    else printf("%-32s: rejected: %s\n", label, verdict);
}

int main(void) {
    // @step demo
    const char *today = "2026-12-21";
    Cert edited = bank;
    edited.end = "2040-01-01"; // @note One field changed after signing. The signature covers it, so the check fails.
    const Cert *sent[] = {&bank, &issuing};
    const Cert *tampered[] = {&edited, &issuing};
    const Cert *forged_chain[] = {&forged, &bank, &issuing};
    const Cert *trust_root[] = {&root}, *trust_mallory[] = {&mallory};
    show("bank.example on 2026-12-21", check(sent, 2, "bank.example", today, trust_root, 1));
    show("wrong name (evil.example)", check(sent, 2, "evil.example", today, trust_root, 1));
    show("expired (2027-03-11)", check(sent, 2, "bank.example", "2027-03-11", trust_root, 1));
    show("unknown root (Mallory Root CA)", check(sent, 2, "bank.example", today, trust_mallory, 1));
    show("edited end date", check(tampered, 2, "bank.example", today, trust_root, 1));
    show("leaf used as CA (shop.example)", check(forged_chain, 3, "shop.example", today, trust_root, 1)); // @note shop.example's certificate was signed by the bank's leaf key. The signature is genuine, and the CA flag still stops it.
    // @end
    return 0;
}
