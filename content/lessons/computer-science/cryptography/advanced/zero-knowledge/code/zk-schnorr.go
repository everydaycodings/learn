// Schnorr's proof of knowing a secret, in a group of 11 elements, with every round checked by running it. Standard library only.
// The three messages and the check follow RFC 8235 section 2.2 (written there with r = v - a*c; here s = r + c*x). Real sizes come in level 4.
package main

import (
	"fmt"
	"strconv"
	"strings"
)

const P, Q, G = 23, 11, 4 // p = 23 is prime, q = 11 divides p - 1, and g = 4 has order 11: 4^11 mod 23 = 1
const X = 7               // the secret, which only the prover knows

// @step modpow
func modpow(base, exp, m int) int {
	result := 1
	base %= m
	for exp > 0 {
		if exp&1 == 1 {
			result = result * base % m // @note A 1 bit in the exponent means this power of the base goes into the answer.
		}
		base = base * base % m // @note Square the base for the next bit: g, g^2, g^4, g^8 ...
		exp >>= 1
	}
	return result
}

// @end

// @step prove
func commit(r int) int {
	return modpow(G, r, P) // @note Message 1: t = g^r. It hides r, because working r out from t is the hard problem.
}

func respond(r, c, x int) int {
	return (r + c*x) % Q // @note Message 3: s = r + c*x on a clock with q hours. r hides x, as a one-time pad hides a message.
}

// @end

// @step verify
func verify(y, t, c, s int) bool {
	if !(c >= 0 && c < Q && s >= 0 && s < Q) {
		return false // @note Without this range check, s + q would pass too: a second proof nobody made.
	}
	if !(t >= 1 && t < P && modpow(t, Q, P) == 1 && y != 1) {
		return false // @note The numbers must be members of the group of 11. A stray 0 or 5 is turned away before any maths.
	}
	return modpow(G, s, P) == t*modpow(y, c, P)%P // @note g^s = g^(r + c*x) = g^r * (g^x)^c = t * y^c. This is the whole check.
}

// @end

// @step simulate
func simulate(y, c, s int) int {
	return modpow(G, s, P) * modpow(y, (Q-c)%Q, P) % P // @note No secret. Pick c and s first, then t = g^s * y^(-c), so that the check holds. y^(-c) is y^(q - c), since y^q = 1.
}

// @end

// @step extract
func extract(c1, s1, c2, s2 int) int {
	return (s1 - s2 + Q) % Q * modpow((c1-c2+Q)%Q, Q-2, Q) % Q // @note Same r, two challenges: s1 - s2 = (c1 - c2)*x. Divide by (c1 - c2), which on a prime clock means multiplying by its power q - 2.
}

// @end

// @step run
func yes(v bool) string {
	if v {
		return "true"
	}
	return "false"
}

func main() {
	y := modpow(G, X, P)
	fmt.Printf("group        : p=%d q=%d g=%d\n", P, Q, G)
	fmt.Printf("public key   : y = g^x = %d\n", y)
	r, c := 5, 3
	t := commit(r)
	s := respond(r, c, X)
	fmt.Printf("commit       : r=%d t=g^r=%d\n", r, t)
	fmt.Printf("challenge    : c=%d\n", c)
	fmt.Printf("response     : s=(r+c*x) mod q=%d\n", s)
	fmt.Printf("check        : g^s=%d t*y^c=%d accepted=%s\n", modpow(G, s, P), t*modpow(y, c, P)%P, yes(verify(y, t, c, s)))
	all := true
	for a := 0; a < Q; a++ {
		for b := 0; b < Q; b++ {
			all = all && verify(y, commit(a), b, respond(a, b, X))
		}
	}
	fmt.Printf("all 121 pairs: %s\n", yes(all))
	t0 := simulate(y, 3, 9)
	var alive []string
	for b := 0; b < Q; b++ {
		if verify(y, t0, b, 9) {
			alive = append(alive, strconv.Itoa(b))
		}
	}
	fmt.Printf("cheater      : committed t=%d and s=9 first, survives %d of %d challenges: c=%s\n", t0, len(alive), Q, strings.Join(alive, ","))
	var honest, faked [P][Q][Q]bool
	count, accepted, same := 0, true, true
	for a := 0; a < Q; a++ {
		for b := 0; b < Q; b++ {
			honest[commit(a)][b][respond(a, b, X)] = true
			t := simulate(y, b, a)
			faked[t][b][a] = true
			accepted = accepted && verify(y, t, b, a)
		}
	}
	for t := 0; t < P; t++ {
		for c := 0; c < Q; c++ {
			for s := 0; s < Q; s++ {
				if faked[t][c][s] {
					count++
				}
				same = same && faked[t][c][s] == honest[t][c][s]
			}
		}
	}
	fmt.Printf("simulator    : %d transcripts, all accepted=%s, same set as honest=%s\n", count, yes(accepted), yes(same))
	s2 := respond(r, 8, X)
	fmt.Printf("r reused     : c=3 gives s=%d, c=8 gives s=%d, recovered x=%d\n", s, s2, extract(3, s, 8, s2))
	fmt.Printf("s + q        : accepted=%s\n", yes(verify(y, t, c, s+Q)))
}

// @end
