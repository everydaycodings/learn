// Elliptic-curve points from scratch on the tiny curve y^2 = x^3 + 2x + 2 (mod 17).
#include <stdio.h>

typedef struct { int x, y, inf; } Point; // @note A point is x and y, and inf is 1 for the point at infinity.

#define P 17 // @note The clock has 17 hours (the prime p).
#define A 2 // @note The "2x" in the curve's equation. The curve's constant b = 2 is never needed to add points.

static const Point G = {5, 1, 0}; // @note The starting point. Everyone knows it.
static const Point INF = {0, 0, 1};

static int md(int a) { return ((a % P) + P) % P; } // @note C keeps the minus sign on a negative remainder, so add P and take it again to land on the clock.

// @step inverse
static int inverse(int a) {
    for (int x = 1; x < P; x++)
        if (md(a * x) == 1) return x; // @note Try every number on the clock until one multiplies with a to give 1. Fine for 17, hopeless for a 256-bit prime.
    return 0;
}
// @end

// @step add
static Point add(Point p, Point q) {
    if (p.inf) return q; // @note Infinity is the zero of this arithmetic: adding it changes nothing.
    if (q.inf) return p;
    if (p.x == q.x && md(p.y + q.y) == 0) return INF; // @note A vertical line meets the curve nowhere else, so P + (-P) is the point at infinity.
    int slope;
    if (p.x == q.x && p.y == q.y)
        slope = md((3 * p.x * p.x + A) * inverse(md(2 * p.y))); // @note Adding a point to itself uses the tangent line. Its slope comes from the curve's equation.
    else
        slope = md((q.y - p.y) * inverse(md(q.x - p.x))); // @note The slope of the line through two points: rise over run, with the division done as a modular inverse.
    int x3 = md(slope * slope - p.x - q.x); // @note The line crosses the curve a third time at this x.
    int y3 = md(slope * (p.x - x3) - p.y); // @note This is the reflection of the third crossing in the x-axis, folded into one formula.
    Point r = {x3, y3, 0};
    return r;
}
// @end

// @step multiply
static Point multiply(int k, Point p) {
    Point result = INF; // @note Start at the zero of the group.
    for (int i = 30; i >= 0; i--) { // @note Walk the bits of k from the top. Each step doubles what we have, which is shifting the number left.
        result = add(result, result);
        if ((k >> i) & 1) result = add(result, p); // @note A 1 bit also adds the point once. About 2 additions per bit, so a 256-bit k needs under 512 of them, not 2^256.
    }
    return result;
}
// @end

static void show(const char *label, Point p) {
    if (p.inf) printf("%s infinity\n", label);
    else printf("%s (%d, %d)\n", label, p.x, p.y);
}

int main(void) {
    // @step demo
    show("2G =", multiply(2, G));
    show("13G =", multiply(13, G));
    show("19G =", multiply(19, G)); // @note 19 hops bring us back to infinity: the group has 19 points.
    int alice = 5, bob = 3; // @note The private keys. Tiny on purpose, so a computer can find them from the public points.
    Point alice_pub = multiply(alice, G), bob_pub = multiply(bob, G); // @note A public key is the generator hopped private-key times.
    show("Alice 5G =", alice_pub);
    show("Bob 3G =", bob_pub);
    Point a = multiply(alice, bob_pub), b = multiply(bob, alice_pub); // @note Alice hops Bob's public point 5 times. Bob hops Alice's 3 times and lands on the same point, 15G.
    show("shared =", a);
    printf("same   = %s\n", (a.x == b.x && a.y == b.y && a.inf == b.inf) ? "True" : "False");
    // @end
    return 0;
}
