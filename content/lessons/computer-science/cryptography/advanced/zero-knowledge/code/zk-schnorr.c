// Schnorr's proof of knowing a secret, in a group of 11 elements, with every round checked by running it. Standard C only.
// The three messages and the check follow RFC 8235 section 2.2 (written there with r = v - a*c; here s = r + c*x). Real sizes come in level 4.
#include <stdio.h>
#include <string.h>

#define P 23 /* p = 23 is prime, q = 11 divides p - 1, and g = 4 has order 11: 4^11 mod 23 = 1 */
#define Q 11
#define G 4
#define X 7 /* the secret, which only the prover knows */

// @step modpow
static int modpow(int base, int exp, int m) {
    int result = 1;
    base %= m;
    while (exp > 0) {
        if (exp & 1) result = result * base % m; // @note A 1 bit in the exponent means this power of the base goes into the answer.
        base = base * base % m; // @note Square the base for the next bit: g, g^2, g^4, g^8 ...
        exp >>= 1;
    }
    return result;
}
// @end

// @step prove
static int commit(int r) { return modpow(G, r, P); } // @note Message 1: t = g^r. It hides r, because working r out from t is the hard problem.
static int respond(int r, int c, int x) { return (r + c * x) % Q; } // @note Message 3: s = r + c*x on a clock with q hours. r hides x, as a one-time pad hides a message.
// @end

// @step verify
static int verify(int y, int t, int c, int s) {
    if (!(c >= 0 && c < Q && s >= 0 && s < Q)) return 0; // @note Without this range check, s + q would pass too: a second proof nobody made.
    if (!(t >= 1 && t < P && modpow(t, Q, P) == 1 && y != 1)) return 0; // @note The numbers must be members of the group of 11. A stray 0 or 5 is turned away before any maths.
    return modpow(G, s, P) == t * modpow(y, c, P) % P; // @note g^s = g^(r + c*x) = g^r * (g^x)^c = t * y^c. This is the whole check.
}
// @end

// @step simulate
static int simulate(int y, int c, int s) {
    return modpow(G, s, P) * modpow(y, (Q - c) % Q, P) % P; // @note No secret. Pick c and s first, then t = g^s * y^(-c), so that the check holds. y^(-c) is y^(q - c), since y^q = 1.
}
// @end

// @step extract
static int extract(int c1, int s1, int c2, int s2) {
    return (s1 - s2 + Q) % Q * modpow((c1 - c2 + Q) % Q, Q - 2, Q) % Q; // @note Same r, two challenges: s1 - s2 = (c1 - c2)*x. Divide by (c1 - c2), which on a prime clock means multiplying by its power q - 2.
}
// @end

// @step run
static const char *yes(int v) { return v ? "true" : "false"; }

int main(void) {
    int y = modpow(G, X, P);
    printf("group        : p=%d q=%d g=%d\n", P, Q, G);
    printf("public key   : y = g^x = %d\n", y);
    int r = 5, c = 3;
    int t = commit(r);
    int s = respond(r, c, X);
    printf("commit       : r=%d t=g^r=%d\n", r, t);
    printf("challenge    : c=%d\n", c);
    printf("response     : s=(r+c*x) mod q=%d\n", s);
    printf("check        : g^s=%d t*y^c=%d accepted=%s\n", modpow(G, s, P), t * modpow(y, c, P) % P, yes(verify(y, t, c, s)));
    int all = 1;
    for (int a = 0; a < Q; a++)
        for (int b = 0; b < Q; b++) all = all && verify(y, commit(a), b, respond(a, b, X));
    printf("all 121 pairs: %s\n", yes(all));
    int t0 = simulate(y, 3, 9);
    char alive[64] = "";
    int n = 0;
    for (int b = 0; b < Q; b++) {
        if (verify(y, t0, b, 9)) {
            char one[8];
            snprintf(one, sizeof one, n ? ",%d" : "%d", b);
            strcat(alive, one);
            n++;
        }
    }
    printf("cheater      : committed t=%d and s=9 first, survives %d of %d challenges: c=%s\n", t0, n, Q, alive);
    static char honest[P][Q][Q], faked[P][Q][Q];
    int count = 0, accepted = 1, same = 1;
    for (int a = 0; a < Q; a++) {
        for (int b = 0; b < Q; b++) {
            honest[commit(a)][b][respond(a, b, X)] = 1;
            int tt = simulate(y, b, a);
            faked[tt][b][a] = 1;
            accepted = accepted && verify(y, tt, b, a);
        }
    }
    for (int i = 0; i < P; i++)
        for (int j = 0; j < Q; j++)
            for (int k = 0; k < Q; k++) {
                count += faked[i][j][k];
                same = same && faked[i][j][k] == honest[i][j][k];
            }
    printf("simulator    : %d transcripts, all accepted=%s, same set as honest=%s\n", count, yes(accepted), yes(same));
    int s2 = respond(r, 8, X);
    printf("r reused     : c=3 gives s=%d, c=8 gives s=%d, recovered x=%d\n", s, s2, extract(3, s, 8, s2));
    printf("s + q        : accepted=%s\n", yes(verify(y, t, c, s + Q)));
    return 0;
}
// @end
