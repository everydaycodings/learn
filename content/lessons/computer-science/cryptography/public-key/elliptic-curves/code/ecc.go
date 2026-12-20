// Elliptic-curve points from scratch on the tiny curve y^2 = x^3 + 2x + 2 (mod 17).
package main

import (
	"fmt"
	"strconv"
)

type Point struct { // @note A point is {x, y}, and inf marks the point at infinity.
	x, y int
	inf  bool
}

const P, A = 17, 2 // @note The clock has 17 hours (the prime p), and A is the "2x" in the curve's equation. The curve's constant b = 2 is never needed to add points.

var G = Point{x: 5, y: 1} // @note The starting point. Everyone knows it.

func md(a int) int { return ((a % P) + P) % P } // @note Go keeps the minus sign on a negative remainder, so add P and take it again to land on the clock.

// @step inverse
func inverse(a int) int {
	for x := 1; x < P; x++ {
		if md(a*x) == 1 { // @note Try every number on the clock until one multiplies with a to give 1. Fine for 17, hopeless for a 256-bit prime.
			return x
		}
	}
	panic("no inverse")
}

// @end

// @step add
func add(p, q Point) Point {
	if p.inf { // @note Infinity is the zero of this arithmetic: adding it changes nothing.
		return q
	}
	if q.inf {
		return p
	}
	if p.x == q.x && md(p.y+q.y) == 0 { // @note A vertical line meets the curve nowhere else, so P + (-P) is the point at infinity.
		return Point{inf: true}
	}
	var slope int
	if p == q {
		slope = md((3*p.x*p.x + A) * inverse(md(2*p.y))) // @note Adding a point to itself uses the tangent line. Its slope comes from the curve's equation.
	} else {
		slope = md((q.y - p.y) * inverse(md(q.x-p.x))) // @note The slope of the line through two points: rise over run, with the division done as a modular inverse.
	}
	x3 := md(slope*slope - p.x - q.x) // @note The line crosses the curve a third time at this x.
	y3 := md(slope*(p.x-x3) - p.y)    // @note This is the reflection of the third crossing in the x-axis, folded into one formula.
	return Point{x: x3, y: y3}
}

// @end

// @step multiply
func multiply(k int, p Point) Point {
	result := Point{inf: true} // @note Start at the zero of the group.
	for _, bit := range strconv.FormatInt(int64(k), 2) { // @note Walk the bits of k from the top. Each step doubles what we have, which is shifting the number left.
		result = add(result, result)
		if bit == '1' {
			result = add(result, p) // @note A 1 bit also adds the point once. About 2 additions per bit, so a 256-bit k needs under 512 of them, not 2^256.
		}
	}
	return result
}

// @end

func show(p Point) string {
	if p.inf {
		return "infinity"
	}
	return fmt.Sprintf("(%d, %d)", p.x, p.y)
}

func main() {
	// @step demo
	fmt.Println("2G =", show(multiply(2, G)))
	fmt.Println("13G =", show(multiply(13, G)))
	fmt.Println("19G =", show(multiply(19, G))) // @note 19 hops bring us back to infinity: the group has 19 points.
	alice, bob := 5, 3                           // @note The private keys. Tiny on purpose, so a computer can find them from the public points.
	alicePub, bobPub := multiply(alice, G), multiply(bob, G) // @note A public key is the generator hopped private-key times.
	fmt.Println("Alice 5G =", show(alicePub))
	fmt.Println("Bob 3G =", show(bobPub))
	fmt.Println("shared =", show(multiply(alice, bobPub))) // @note Alice hops Bob's public point 5 times. Bob would hop Alice's 3 times and land on the same point, 15G.
	same := multiply(alice, bobPub) == multiply(bob, alicePub)
	fmt.Print("same   = ")
	if same {
		fmt.Println("True")
	} else {
		fmt.Println("False")
	}
	// @end
}
