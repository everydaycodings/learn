// A Schnorr signature from scratch on the tiny curve y^2 = x^3 + 2x + 2 (mod 17), whose generator G = (5, 1) has order 19.
package main

import (
	"crypto/sha256"
	"fmt"
	"strconv"
)

type Point struct { // @note A point is {x, y}, and inf marks the point at infinity, the zero of this arithmetic.
	x, y int
	inf  bool
}

const P, A, N = 17, 2, 19 // @note The clock of 17 hours, the 2 in the curve's equation, and the order: 19 hops from G bring you back to zero.

var G = Point{x: 5, y: 1}

func md(a, m int) int { return ((a % m) + m) % m } // @note Go keeps the minus sign on a negative remainder, so add m and take it again.

// @step curve
func inverse(a, m int) int {
	for x := 1; x < m; x++ {
		if md(a*x, m) == 1 { // @note Try every number until one multiplies with a to give 1 on the clock. Fine for 17 and 19, hopeless for 256 bits.
			return x
		}
	}
	panic("no inverse")
}

func add(p, q Point) Point {
	if p.inf {
		return q
	}
	if q.inf {
		return p
	}
	if p.x == q.x && md(p.y+q.y, P) == 0 {
		return Point{inf: true}
	}
	var slope int
	if p == q {
		slope = md((3*p.x*p.x+A)*inverse(md(2*p.y, P), P), P)
	} else {
		slope = md((q.y-p.y)*inverse(md(q.x-p.x, P), P), P)
	}
	x3 := md(slope*slope-p.x-q.x, P)
	return Point{x: x3, y: md(slope*(p.x-x3)-p.y, P)}
}

func multiply(k int, p Point) Point {
	result := Point{inf: true}
	for _, bit := range strconv.FormatInt(int64(k), 2) { // @note Double and add, from the top bit of k. This is the multiplication of the elliptic-curves lesson.
		result = add(result, result)
		if bit == '1' {
			result = add(result, p)
		}
	}
	return result
}

// @end

// @step challenge
func fold(digest []byte, m int) int {
	acc := 0
	for _, b := range digest {
		acc = (acc*256 + int(b)) % m // @note Reads the 32 hash bytes as one big number and keeps it on a clock of m. Every language can do this loop.
	}
	return acc
}

func challenge(R, Q Point, message string) int {
	data := []byte{byte(R.x), byte(R.y), byte(Q.x), byte(Q.y)} // @note The hash covers three things: the commitment R, the public key Q and the message.
	data = append(data, message...)
	sum := sha256.Sum256(data)
	return fold(sum[:], N) // @note The result is a number from 0 to 18: the challenge e.
}

// @end

// @step sign
func sign(d int, message string) (k int, R Point, e int, s int) {
	sum := sha256.Sum256(append([]byte{byte(d)}, message...))
	k = fold(sum[:], N-1) + 1 // @note The nonce k, from 1 to 18. It comes from the key and the message, so the same message always gets the same k. It must never repeat for different messages.
	R = multiply(k, G)        // @note Commit: R = k times G. R can be shown to everyone, because nobody can count the hops back to k.
	e = challenge(R, multiply(d, G), message) // @note Challenge: a hash nobody can steer, because it needs R, and R is fixed already.
	s = (k + e*d) % N                         // @note Respond: k plus e times the private key, on a clock of 19. Without d, nobody can make this.
	return
}

// @end

// @step verify
func verify(Q Point, message string, R Point, s int) bool {
	if R.inf || s < 0 || s >= N { // @note Refuse a signature that is out of range before computing anything.
		return false
	}
	e := challenge(R, Q, message) // @note The verifier recomputes the challenge from what it received. It uses no secret.
	return multiply(s, G) == add(R, multiply(e, Q)) // @note s times G is (k + e*d) times G, which is R + e times Q. Both sides are points anyone can compute.
}

// @end

func show(p Point) string {
	if p.inf {
		return "infinity"
	}
	return fmt.Sprintf("(%d, %d)", p.x, p.y)
}

func py(b bool) string {
	if b {
		return "True"
	}
	return "False"
}

// @step demo
func main() {
	d := 9 // @note The private key. Tiny on purpose: the whole group has 19 points.
	Q := multiply(d, G)
	message := "pay Bob 5"
	k, R, e, s := sign(d, message)
	fmt.Println("public key  Q = 9G =", show(Q))
	fmt.Println("nonce       k =", k)
	fmt.Println("commit      R = kG =", show(R))
	fmt.Println("challenge   e =", e)
	fmt.Println("response    s =", s)
	fmt.Println("check       sG =", show(multiply(s, G)), " R + eQ =", show(add(R, multiply(e, Q))))
	fmt.Println("genuine message :", py(verify(Q, message, R, s)))
	fmt.Println("changed message :", py(verify(Q, "pay Bob 50", R, s))) // @note One more character gives another challenge, and the equation no longer holds.
	fmt.Println("changed s       :", py(verify(Q, message, R, s+1)))
	fmt.Println("wrong key       :", py(verify(multiply(4, G), message, R, s)))
}

// @end
