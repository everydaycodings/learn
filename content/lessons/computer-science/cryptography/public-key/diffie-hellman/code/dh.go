// Diffie–Hellman on a tiny clock. For learning only: a prime this small is cracked in an instant.
package main

import "fmt"

// @step power
func modPow(base, exp, p int) int {
	result := 1
	base %= p // @note Work with the remainder from the start so numbers stay small.
	for exp > 0 {
		if exp&1 == 1 { // @note If this binary digit of the exponent is 1, multiply the answer by the current square.
			result = result * base % p
		}
		base = base * base % p // @note Square the base: base, base², base⁴, base⁸ and so on, each time on the clock.
		exp >>= 1              // @note Move to the next binary digit of the exponent.
	}
	return result
}

// @end

// @step eve
func discreteLog(g, target, p int) int {
	x := 1
	for tries := 1; tries < p; tries++ { // @note Eve knows only p, g and A. She tries every power of g in turn.
		x = x * g % p
		if x == target { // @note The first power that lands on A reveals the secret.
			return tries
		}
	}
	return -1
}

// @end

func main() {
	// @step publics
	p, g := 23, 5 // @note Public and agreed in advance: the size of the clock and the base. Anyone may know them.
	a := 6        // @note Alice's secret number. It never leaves her machine.
	b := 15       // @note Bob's secret number. It never leaves his.
	A := modPow(g, a, p) // @note Alice sends 5⁶ on the clock of 23, which is 8.
	B := modPow(g, b, p) // @note Bob sends 5¹⁵ on the clock of 23, which is 19.
	fmt.Printf("A=%d B=%d\n", A, B)
	// @end

	// @step shared
	alice := modPow(B, a, p) // @note Alice raises Bob's public value to her own secret.
	bob := modPow(A, b, p)   // @note Bob raises Alice's public value to his own secret. (g^b)^a and (g^a)^b are both g^(a·b).
	fmt.Printf("alice=%d bob=%d\n", alice, bob)
	// @end

	fmt.Println("eve found a =", discreteLog(g, A, p))
}
