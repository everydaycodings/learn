// Textbook RSA with tiny primes. For learning only: never use it to protect anything.
package main

import (
	"fmt"
	"strings"
)

// @step gcd
func gcd(a, b int) int {
	for b != 0 { // @note Euclid's idea: gcd(a, b) is the same as gcd(b, a mod b), until nothing is left over.
		a, b = b, a%b
	}
	return a // @note The last non-zero number is the greatest common divisor.
}

// @end

// @step inverse
func modInverse(a, m int) int {
	oldR, r := a, m // @note Remainders of Euclid's algorithm, starting from a and m.
	oldX, x := 1, 0 // @note Tracks how many a's each remainder is made of, so we end with a·x ≡ 1 (mod m).
	for r != 0 {
		q := oldR / r // @note How many times r fits into oldR.
		oldR, r = r, oldR-q*r
		oldX, x = x, oldX-q*x
	}
	if oldR != 1 {
		return -1 // @note Only when gcd(a, m) is 1 does an inverse exist.
	}
	return (oldX%m + m) % m // @note The extra + m keeps a negative result between 0 and m - 1.
}

// @end

// @step power
func modPow(base, exp, n int) int {
	result := 1
	base %= n // @note Work with the remainder from the start so numbers stay small.
	for exp > 0 {
		if exp&1 == 1 { // @note If this binary digit of the exponent is 1, multiply the answer by the current square.
			result = result * base % n
		}
		base = base * base % n // @note Square the base: base, base², base⁴, base⁸ and so on, each time mod n.
		exp >>= 1              // @note Move to the next binary digit of the exponent.
	}
	return result
}

// @end

func main() {
	// @step keys
	p, q := 5, 11            // @note Two secret primes. Real ones have over 300 digits each.
	n := p * q               // @note The modulus, 55. It is public.
	phi := (p - 1) * (q - 1) // @note 40. How many numbers below n share no factor with n. Only someone who knows p and q can work this out.
	e := 3                   // @note The public exponent: the smallest odd number that shares no factor with phi.
	for gcd(e, phi) != 1 {
		e += 2
	}
	d := modInverse(e, phi) // @note The private exponent: e·d leaves remainder 1 when divided by phi.
	fmt.Printf("n=%d phi=%d e=%d d=%d\n", n, phi, e, d)
	// @end

	// @step encrypt
	word := "HELLO"
	cipher := []int{}
	for _, c := range word {
		m := int(c) - 64                         // @note A=1 up to Z=26. Every number must be smaller than n.
		cipher = append(cipher, modPow(m, e, n)) // @note The whole lock: raise each number to e, mod n. Only the public key is used.
	}
	fmt.Print("cipher:")
	for _, c := range cipher {
		fmt.Print(" ", c)
	}
	fmt.Println()
	// @end

	// @step decrypt
	var plain strings.Builder
	for _, c := range cipher {
		plain.WriteByte(byte(modPow(c, d, n) + 64)) // @note The same move with d. Only the owner of d can do it.
	}
	fmt.Println("plain:", plain.String())
	// @end
}
