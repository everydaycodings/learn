// Shamir's secret sharing over a prime field: secret 1234, any 3 of 5, prime 2087. Standard library only.
// The lesson's fixed polynomial is labelled below. Real splits take their numbers from crypto/rand, which asks the operating system.
package main

import (
	"crypto/rand"
	"encoding/binary"
	"errors"
	"fmt"
	"strings"
)

const P = 2087

type Share struct{ X, Y int }

// @step field
func inverse(a, p int) (int, error) {
	if a%p == 0 {
		return 0, errors.New("zero has no inverse")
	}
	r, b := 1, a%p
	for e := p - 2; e > 0; e /= 2 { // @note Square and multiply: a to the power p - 2 is the number that multiplies with a to give 1.
		if e%2 == 1 {
			r = r * b % p
		}
		b = b * b % p
	}
	return r, nil
}

func evaluate(coefs []int, x, p int) int {
	y := 0
	for i := len(coefs) - 1; i >= 0; i-- { // @note Horner's rule: start from the highest power and fold one coefficient in at a time.
		y = (y*x + coefs[i]) % p
	}
	return y
}

// @end

// @step split
func randomCoefs(k, p int) []int {
	limit := 65536 / p * p // @note Throw away draws above this line, so no value is likelier than another.
	out := []int{}
	for len(out) < k-1 {
		var b [2]byte
		rand.Read(b[:]) // @note Operating system randomness. Never math/rand.
		if v := int(binary.BigEndian.Uint16(b[:])); v < limit {
			out = append(out, v%p)
		}
	}
	return out
}

func split(secret, k, n, p int, coefs []int) ([]Share, error) {
	if secret < 0 || secret >= p {
		return nil, errors.New("secret out of range")
	}
	if k < 2 {
		return nil, errors.New("threshold below 2")
	}
	if k > n {
		return nil, errors.New("threshold above shares")
	}
	if n >= p || len(coefs) != k-1 {
		return nil, errors.New("bad numbers")
	}
	for _, c := range coefs {
		if c < 0 || c >= p {
			return nil, errors.New("bad numbers")
		}
	}
	poly := append([]int{secret}, coefs...) // @note The secret is the constant term, so it is the height at x = 0.
	out := make([]Share, n)
	for i := range out {
		out[i] = Share{i + 1, evaluate(poly, i+1, p)} // @note Shares start at x = 1. Never hand out x = 0: that is the secret itself.
	}
	return out, nil
}

// @end

// @step combine
func combine(shares []Share, k, p int) (int, error) {
	if len(shares) == 0 {
		return 0, errors.New("no shares")
	}
	if len(shares) < k {
		return 0, errors.New("too few shares")
	}
	seen := map[int]bool{}
	for _, s := range shares {
		if s.X == 0 {
			return 0, errors.New("x is zero")
		}
	}
	for _, s := range shares {
		if seen[s.X] {
			return 0, errors.New("duplicate x")
		}
		seen[s.X] = true
	}
	for _, s := range shares {
		if s.X < 0 || s.X >= p || s.Y < 0 || s.Y >= p {
			return 0, errors.New("number out of range")
		}
	}
	total := 0
	for i, si := range shares {
		num, den := 1, 1
		for j, sj := range shares {
			if i != j {
				num = num * sj.X % p                // @note The top of the weight: every other x, multiplied together.
				den = den * ((sj.X-si.X)%p + p) % p // @note The bottom: how far each other x is from this one.
			}
		}
		inv, err := inverse(den, p)
		if err != nil {
			return 0, err
		}
		total = (total + si.Y*num%p*inv) % p // @note Weight times height, summed. This is the value of the curve at x = 0.
	}
	return total, nil
}

// @end

func attempt[T any](v T, err error) string {
	if err != nil {
		return "refused (" + err.Error() + ")"
	}
	return fmt.Sprint(v)
}

func must[T any](v T, err error) T {
	if err != nil {
		panic(err)
	}
	return v
}

func groupsOf(items []Share, k int) [][]Share {
	if k == 0 {
		return [][]Share{{}}
	}
	out := [][]Share{}
	for i, it := range items {
		for _, rest := range groupsOf(items[i+1:], k-1) {
			out = append(out, append([]Share{it}, rest...))
		}
	}
	return out
}

// @step demo
// the one curve s + a1 x + a2 x^2 through the shares at x = 1 and x = 2
func fit(held []Share, s, p int) []int {
	y1, y2 := held[0].Y, held[1].Y
	inv2, _ := inverse(2, p)
	a2 := ((y2-2*y1+s)%p + p) % p * inv2 % p
	return []int{s, ((y1-s-a2)%p + p) % p, a2}
}

func main() {
	lesson := []int{1234, 90, 55} // the lesson's fixed polynomial: 1234 + 90x + 55x^2. Labelled test numbers, not random.
	shares := must(split(1234, 3, 5, P, lesson[1:]))
	parts := []string{}
	for _, s := range shares {
		parts = append(parts, fmt.Sprintf("(%d,%d)", s.X, s.Y))
	}
	fmt.Println("prime 2087, secret 1234, any 3 of 5")
	fmt.Println("polynomial       : 1234 + 90x + 55x^2")
	fmt.Println("shares           :", strings.Join(parts, " "))
	fmt.Println("shares 1 2 3     :", must(combine(shares[0:3], 3, P)))
	fmt.Println("shares 2 4 5     :", must(combine([]Share{shares[1], shares[3], shares[4]}, 3, P)))
	groups := groupsOf(shares, 3)
	good := 0
	for _, g := range groups {
		if must(combine(g, 3, P)) == 1234 {
			good++
		}
	}
	fmt.Printf("all %d groups    : %d of %d give 1234\n", len(groups), good, len(groups))
	fmt.Println("two shares       :", attempt(combine(shares[:2], 3, P)))
	fmt.Println("two, pretend k=2 :", must(combine(shares[:2], 2, P)), "(not 1234)")
	held := shares[:2]
	fits := 0
	for s := 0; s < P; s++ {
		c := fit(held, s, P)
		if evaluate(c, held[0].X, P) == held[0].Y && evaluate(c, held[1].X, P) == held[1].Y {
			fits++
		}
	}
	fmt.Printf("secrets that fit shares 1 and 2 : %d of %d\n", fits, P)
	c1234 := fit(held, 1234, P)
	isLesson := "no"
	if c1234[0] == lesson[0] && c1234[1] == lesson[1] && c1234[2] == lesson[2] {
		isLesson = "yes"
	}
	fmt.Println("curve for secret 1234 :", isLesson)
	c500 := fit(held, 500, P)
	fmt.Printf("curve for secret 500  : [%d, %d, %d]\n", c500[0], c500[1], c500[2])
	bad := append([]Share{}, shares...)
	bad[2] = Share{3, bad[2].Y + 1}
	fmt.Println("share 3 changed  :", must(combine(bad[0:3], 3, P)), "(wrong, and nothing says so)")
	fmt.Println("empty list       :", attempt(combine(nil, 3, P)))
	fmt.Println("threshold 6 of 5 :", attempt(split(1234, 6, 5, P, []int{1, 1, 1, 1, 1})))
	fmt.Println("threshold 1      :", attempt(split(1234, 1, 5, P, []int{})))
	fmt.Println("secret 2087      :", attempt(split(2087, 3, 5, P, []int{1, 2})))
	fmt.Println("secret 0         :", must(combine(must(split(0, 3, 5, P, []int{7, 9}))[:3], 3, P)))
	fmt.Println("duplicate x      :", attempt(combine([]Share{shares[0], shares[1], shares[1]}, 3, P)))
	fmt.Println("x = 0            :", attempt(combine([]Share{{0, 1234}, shares[0], shares[1]}, 3, P)))
	fresh := must(split(1234, 3, 5, P, randomCoefs(3, P)))
	same := "yes"
	for i := range fresh {
		if fresh[i] != shares[i] {
			same = "no"
		}
	}
	fmt.Println("random split     : rebuilt", must(combine(fresh[1:4], 3, P)), "| same shares as above:", same)
}

// @end
