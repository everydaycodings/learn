package main

import (
	"errors"
	"fmt"
)

func gcd(a, b uint64) uint64 {
	for b != 0 {
		a, b = b, a%b
	}
	return a
}

func powmod(b, e, m uint64) uint64 {
	r := uint64(1)
	b %= m
	for e > 0 {
		if e&1 == 1 {
			r = r * b % m
		}
		b = b * b % m
		e >>= 1
	}
	return r
}

// @step keygen
func keygen(p, q uint64) (n, lam, mu uint64) {
	n = p * q
	lam = (p - 1) * (q - 1) / gcd(p-1, q-1) // @note The least common multiple of p-1 and q-1. This is the secret.
	mu = 1
	for lam*mu%n != 1 { // @note The inverse of lambda mod n, found by trying every number. Fine for n = 35 only.
		mu++
	}
	return
}

// @end

// @step encrypt
func encrypt(n, m, r uint64) (uint64, error) {
	if gcd(r, n) != 1 {
		return 0, errors.New("r shares a factor with n") // @note A random number with a factor of n would leak that factor.
	}
	n2 := n * n
	return (1 + m*n) * powmod(r, n, n2) % n2, nil // @note (1 + m n) hides m in the "n" part; r to the n hides it behind noise that only the key owner can remove.
}

// @end

// @step add
func add(n, c1, c2 uint64) uint64 {
	return c1 * c2 % (n * n) // @note Multiplying two ciphertexts adds the two numbers inside them. The server needs no key for this.
}

// @end

// @step scale
func scale(n, c, k uint64) uint64 {
	return powmod(c, k, n*n) // @note Adding a number to itself k times is multiplying by k, so a ciphertext to the power k holds k times the number.
}

// @end

// @step decrypt
func decrypt(n, lam, mu, c uint64) uint64 {
	x := powmod(c, lam, n*n) // @note Raising to lambda removes r^n and leaves 1 + (m * lambda) * n.
	return (x - 1) / n * mu % n // @note L(x) = (x - 1) / n gives m * lambda. Multiplying by mu gives m.
}

// @end

func main() {
	n, lam, mu := keygen(5, 7)
	fmt.Printf("n = %d, n squared = %d, lambda = %d, mu = %d\n", n, n*n, lam, mu)
	c1, _ := encrypt(n, 12, 4)
	c2, _ := encrypt(n, 9, 3)
	fmt.Printf("Enc(12, r=4) = %d\n", c1)
	fmt.Printf("Enc(9, r=3) = %d\n", c2)
	c3, _ := encrypt(n, 12, 6)
	fmt.Printf("Enc(12, r=6) = %d\n", c3)
	s := add(n, c1, c2)
	fmt.Printf("sum ciphertext = %d\n", s)
	fmt.Printf("decrypted sum = %d\n", decrypt(n, lam, mu, s))
	d := scale(n, c1, 2)
	fmt.Printf("twice Enc(12) = %d, decrypts to %d\n", d, decrypt(n, lam, mu, d))
	if _, err := encrypt(n, 12, 5); err != nil {
		fmt.Printf("r = 5 refused: %s\n", err)
	}
}
