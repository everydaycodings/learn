package main

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"errors"
	"fmt"
	"math/big"
)

var channelKey = []byte("key shared by the owner and the server")
var one = big.NewInt(1)

func gcd(a, b *big.Int) *big.Int { return new(big.Int).GCD(nil, nil, a, b) }

// @step keygen
func keygen() (n, lam, mu *big.Int) {
	for {
		p, _ := rand.Prime(rand.Reader, 1024) // @note The standard library finds a random 1024-bit prime and checks it. Writing your own prime search is a mistake.
		q, _ := rand.Prime(rand.Reader, 1024)
		n = new(big.Int).Mul(p, q)
		if p.Cmp(q) == 0 || n.BitLen() != 2048 { // @note 2048 bits: about 112 bits of security, the smallest size current guidance accepts.
			continue
		}
		p1, q1 := new(big.Int).Sub(p, one), new(big.Int).Sub(q, one)
		phi := new(big.Int).Mul(p1, q1)
		if gcd(n, phi).Cmp(one) != 0 {
			continue
		}
		lam = new(big.Int).Div(phi, gcd(p1, q1))
		return n, lam, new(big.Int).ModInverse(lam, n)
	}
}

// @end

// @step encrypt
func encrypt(n, m *big.Int) (*big.Int, error) {
	if m.Sign() < 0 || m.Cmp(n) >= 0 {
		return nil, errors.New("message must be below n") // @note A number of n or more would wrap round and decrypt as something else.
	}
	var r *big.Int
	for {
		r, _ = rand.Int(rand.Reader, n) // @note A fresh random r each time, from the operating system's secure source.
		if r.Sign() > 0 && gcd(r, n).Cmp(one) == 0 {
			break
		}
	}
	n2 := new(big.Int).Mul(n, n)
	c := new(big.Int).Mul(m, n)
	c.Add(c, one)
	c.Mul(c, new(big.Int).Exp(r, n, n2))
	return c.Mod(c, n2), nil
}

// @end

// @step add
func add(n, c1, c2 *big.Int) *big.Int {
	c := new(big.Int).Mul(c1, c2)
	return c.Mod(c, new(big.Int).Mul(n, n))
}

// @end

// @step decrypt
func decrypt(n, lam, mu, c *big.Int) (*big.Int, error) {
	n2 := new(big.Int).Mul(n, n)
	if c.Sign() <= 0 || c.Cmp(n2) >= 0 || gcd(c, n).Cmp(one) != 0 {
		return nil, errors.New("not a ciphertext") // @note Zero, or a multiple of p or q, is not a valid ciphertext. Refuse it before doing sums with it.
	}
	x := new(big.Int).Exp(c, lam, n2)
	x.Sub(x, one).Div(x, n).Mul(x, mu)
	return x.Mod(x, n), nil
}

// @end

// @step tag
func tag(c *big.Int) []byte {
	h := hmac.New(sha256.New, channelKey) // @note A MAC over the exact ciphertext. It stops changes in transit; it cannot prove the server added honestly.
	h.Write([]byte(c.String()))
	return h.Sum(nil)
}

func accept(c *big.Int, t []byte) bool { return hmac.Equal(tag(c), t) } // @note Constant-time comparison of the two tags.

// @end

func yesno(err error) string {
	if err != nil {
		return "yes"
	}
	return "no"
}

func main() {
	n, lam, mu := keygen()
	n2 := new(big.Int).Mul(n, n)
	fmt.Printf("modulus n: %d bits, ciphertext: at most %d bytes\n", n.BitLen(), (n2.BitLen()+7)/8)
	a, _ := encrypt(n, big.NewInt(123456))
	b, _ := encrypt(n, big.NewInt(654321))
	s := add(n, a, b)
	t := tag(s)
	sum, _ := decrypt(n, lam, mu, s)
	fmt.Printf("sum decrypts to %s\n", sum)
	x, _ := encrypt(n, big.NewInt(5))
	y, _ := encrypt(n, big.NewInt(5))
	fmt.Printf("same message twice, same ciphertext: %s\n", map[bool]string{true: "true", false: "false"}[x.Cmp(y) == 0])
	k, _ := encrypt(n, big.NewInt(1000))
	mauled := add(n, s, k)
	md, _ := decrypt(n, lam, mu, mauled)
	fmt.Printf("mauled result without a tag decrypts to %s\n", md)
	fmt.Printf("mauled result with a tag: %s\n", map[bool]string{true: "accepted", false: "refused"}[accept(mauled, t)])
	fmt.Printf("untouched result with a tag: %s\n", map[bool]string{true: "accepted", false: "refused"}[accept(s, t)])
	_, e1 := encrypt(n, new(big.Int).Add(n, big.NewInt(5)))
	fmt.Printf("message n + 5 refused: %s\n", yesno(e1))
	_, e2 := decrypt(n, lam, mu, big.NewInt(0))
	fmt.Printf("ciphertext 0 refused: %s\n", yesno(e2))
}
