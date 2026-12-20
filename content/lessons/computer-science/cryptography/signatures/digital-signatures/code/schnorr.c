// A Schnorr signature from scratch on the tiny curve y^2 = x^3 + 2x + 2 (mod 17), whose generator G = (5, 1) has order 19.
// Build: gcc schnorr.c -lcrypto   (SHA-256 comes from OpenSSL)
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
    for (int bit = 31; bit >= 0; bit--) { // @note Double and add, from the top bit of k down. This is the multiplication of the elliptic-curves lesson.
        result = add(result, result);
        if ((k >> bit) & 1) result = add(result, p);
    }
    return result;
}
// @end

// @step challenge
static int fold(const unsigned char *digest, int len, int m) {
    int acc = 0;
    for (int i = 0; i < len; i++) acc = (acc * 256 + digest[i]) % m; // @note Reads the 32 hash bytes as one big number and keeps it on a clock of m. Every language can do this loop.
    return acc;
}

static int challenge(Point R, Point Q, const char *message) {
    unsigned char data[4 + 64], digest[32];
    data[0] = R.x; data[1] = R.y; data[2] = Q.x; data[3] = Q.y; // @note The hash covers three things: the commitment R, the public key Q and the message.
    size_t len = strlen(message);
    memcpy(data + 4, message, len);
    SHA256(data, 4 + len, digest);
    return fold(digest, 32, N); // @note The result is a number from 0 to 18: the challenge e.
}
// @end

// @step sign
static void sign(int d, const char *message, int *k, Point *R, int *e, int *s) {
    unsigned char data[1 + 64], digest[32];
    data[0] = d;
    size_t len = strlen(message);
    memcpy(data + 1, message, len);
    SHA256(data, 1 + len, digest);
    *k = fold(digest, 32, N - 1) + 1; // @note The nonce k, from 1 to 18. It comes from the key and the message, so the same message always gets the same k. It must never repeat for different messages.
    *R = multiply(*k, G); // @note Commit: R = k times G. R can be shown to everyone, because nobody can count the hops back to k.
    *e = challenge(*R, multiply(d, G), message); // @note Challenge: a hash nobody can steer, because it needs R, and R is fixed already.
    *s = (*k + *e * d) % N; // @note Respond: k plus e times the private key, on a clock of 19. Without d, nobody can make this.
}
// @end

// @step verify
static int verify(Point Q, const char *message, Point R, int s) {
    if (R.inf || s < 0 || s >= N) return 0; // @note Refuse a signature that is out of range before computing anything.
    int e = challenge(R, Q, message); // @note The verifier recomputes the challenge from what it received. It uses no secret.
    return same(multiply(s, G), add(R, multiply(e, Q))); // @note s times G is (k + e*d) times G, which is R + e times Q. Both sides are points anyone can compute.
}
// @end

static void show(const char *label, Point p) {
    if (p.inf) printf("%s infinity", label);
    else printf("%s (%d, %d)", label, p.x, p.y);
}
static const char *py(int b) { return b ? "True" : "False"; }

int main(void) {
    // @step demo
    int d = 9; // @note The private key. Tiny on purpose: the whole group has 19 points.
    Point Q = multiply(d, G);
    const char *message = "pay Bob 5";
    int k, e, s;
    Point R;
    sign(d, message, &k, &R, &e, &s);
    show("public key  Q = 9G =", Q); printf("\n");
    printf("nonce       k = %d\n", k);
    show("commit      R = kG =", R); printf("\n");
    printf("challenge   e = %d\n", e);
    printf("response    s = %d\n", s);
    show("check       sG =", multiply(s, G)); show("  R + eQ =", add(R, multiply(e, Q))); printf("\n");
    printf("genuine message : %s\n", py(verify(Q, message, R, s)));
    printf("changed message : %s\n", py(verify(Q, "pay Bob 50", R, s))); // @note One more character gives another challenge, and the equation no longer holds.
    printf("changed s       : %s\n", py(verify(Q, message, R, s + 1)));
    printf("wrong key       : %s\n", py(verify(multiply(4, G), message, R, s)));
    // @end
    return 0;
}
