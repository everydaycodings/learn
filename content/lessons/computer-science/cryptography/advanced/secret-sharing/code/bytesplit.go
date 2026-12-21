// Shamir's secret sharing byte by byte over GF(256), splitting a 32-byte key, with checks that catch a wrong share.
// Standard library only. Real splits use crypto/rand (the operating system). testRandom is labelled test numbers, so the output is fixed.
package main

import (
	"bytes"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
)

type Share struct {
	K, X int
	Y    []byte
}
type Random func(n int) []byte

// @step field
func gfMul(a, b byte) byte {
	var r byte
	for i := 0; i < 8; i++ {
		if b&1 == 1 {
			r ^= a // @note Adding in this field is XOR, so adding a shifted copy of a is an XOR.
		}
		top := a & 0x80
		a <<= 1
		if top != 0 {
			a ^= 0x1b // @note The top bit fell off: reduce by x^8 + x^4 + x^3 + x + 1, the same field as AES.
		}
		b >>= 1
	}
	return r
}

func gfInv(a byte) (byte, error) {
	if a == 0 {
		return 0, errors.New("zero has no inverse")
	}
	r, b := byte(1), a
	for _, e := range []int{0, 1, 1, 1, 1, 1, 1, 1} { // @note 254 is 11111110 in binary, read from the right: square and multiply gives a^254, and a^255 = 1 for every nonzero a.
		if e == 1 {
			r = gfMul(r, b)
		}
		b = gfMul(b, b)
	}
	return r, nil
}

func evaluate(coefs []byte, x byte) byte {
	var y byte
	for i := len(coefs) - 1; i >= 0; i-- {
		y = gfMul(y, x) ^ coefs[i]
	}
	return y
}

// @end

// @step split
func split(secret []byte, k, n int, random Random) ([]Share, error) {
	if len(secret) == 0 {
		return nil, errors.New("empty secret")
	}
	if k < 2 {
		return nil, errors.New("threshold below 2")
	}
	if k > n {
		return nil, errors.New("threshold above shares")
	}
	if n > 255 {
		return nil, errors.New("more than 255 shares")
	}
	coefs := make([][]byte, k-1)
	for j := range coefs {
		coefs[j] = random(len(secret)) // @note One fresh random byte per secret byte for each power of x. Zero is allowed: forcing a nonzero top coefficient would rule out one possible secret.
	}
	out := make([]Share, n)
	for i := range out {
		y := make([]byte, len(secret)) // @note Every byte of the key gets its own polynomial. Share x holds each polynomial's value at x.
		for b, s := range secret {
			poly := []byte{s}
			for _, c := range coefs {
				poly = append(poly, c[b])
			}
			y[b] = evaluate(poly, byte(i+1))
		}
		out[i] = Share{k, i + 1, y}
	}
	return out, nil
}

// @end

// @step combine
func combine(shares []Share) ([]byte, error) {
	if len(shares) == 0 {
		return nil, errors.New("no shares")
	}
	k, size := shares[0].K, len(shares[0].Y)
	if len(shares) < k {
		return nil, errors.New("too few shares")
	}
	for _, s := range shares {
		if s.K != k {
			return nil, errors.New("shares disagree about the threshold")
		}
		if size == 0 || len(s.Y) != size {
			return nil, errors.New("shares differ in length")
		}
	}
	seen := map[int]bool{}
	for _, s := range shares {
		if s.X == 0 {
			return nil, errors.New("x is zero")
		}
	}
	for _, s := range shares {
		if seen[s.X] {
			return nil, errors.New("duplicate x")
		}
		seen[s.X] = true
	}
	weights := make([]byte, len(shares))
	for i, si := range shares {
		num, den := byte(1), byte(1)
		for j, sj := range shares {
			if i != j {
				num = gfMul(num, byte(sj.X))
				den = gfMul(den, byte(sj.X^si.X)) // @note Subtracting is XOR in this field, so x_j - x_i is x_j ^ x_i.
			}
		}
		inv, err := gfInv(den)
		if err != nil {
			return nil, err
		}
		weights[i] = gfMul(num, inv) // @note The same weights as the prime version, now with GF(256) arithmetic.
	}
	out := make([]byte, size)
	for i, s := range shares {
		for b := range out {
			out[b] ^= gfMul(s.Y[b], weights[i])
		}
	}
	return out, nil
}

// @end

// @step check
func commit(s Share) string {
	sum := sha256.Sum256(append(append([]byte("share"), byte(s.K), byte(s.X)), s.Y...)) // @note A public hash of one share. It names the threshold and the position, so a share cannot be moved.
	return hex.EncodeToString(sum[:])
}

func keyCheck(key []byte) string {
	sum := sha256.Sum256(append([]byte("key"), key...)) // @note A hash of the rebuilt key. Safe to publish only because the key is 32 random bytes: nobody can search for it.
	return hex.EncodeToString(sum[:])
}

func firstBad(shares []Share, commits map[int]string) int {
	for _, s := range shares {
		if commits[s.X] != commit(s) { // @note Compare each share with the commitment published for its position.
			return s.X
		}
	}
	return 0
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

func testRandom() Random { // TEST ONLY and not random: 29, 102, 175 ... so every language prints the same shares
	used := 0
	return func(n int) []byte {
		out := make([]byte, n)
		for i := range out {
			out[i] = byte(used*73 + 29)
			used++
		}
		return out
	}
}

func osRandom(n int) []byte {
	b := make([]byte, n)
	rand.Read(b)
	return b
}

func sameShares(a, b []Share) string {
	for i := range a {
		if a[i].X != b[i].X || !bytes.Equal(a[i].Y, b[i].Y) {
			return "no"
		}
	}
	return "yes"
}

// @step demo
func main() {
	key := make([]byte, 32) // a labelled test key, not a real one
	for i := range key {
		key[i] = byte(i*37 + 11)
	}
	shares := must(split(key, 3, 5, testRandom()))
	commits := map[int]string{}
	for _, s := range shares {
		commits[s.X] = commit(s)
	}
	fmt.Println("key (test only)  :", hex.EncodeToString(key))
	for _, s := range shares {
		fmt.Printf("share %d          : %s\n", s.X, hex.EncodeToString(append([]byte{byte(s.K), byte(s.X)}, s.Y...)))
	}
	for _, s := range shares {
		fmt.Printf("commitment %d     : %s...\n", s.X, commits[s.X][:16])
	}
	fmt.Println("key check        :", keyCheck(key)[:16]+"...")
	for _, pick := range [][]int{{0, 2, 4}, {1, 3, 4}} {
		got := must(combine([]Share{shares[pick[0]], shares[pick[1]], shares[pick[2]]}))
		verdict := "FAILED"
		if keyCheck(got) == keyCheck(key) {
			verdict = "ok"
		}
		fmt.Printf("shares %d %d %d     : rebuilt, key check %s\n", pick[0]+1, pick[1]+1, pick[2]+1, verdict)
	}
	good := 0
	for _, g := range groupsOf(shares, 3) {
		if bytes.Equal(must(combine(g)), key) {
			good++
		}
	}
	fmt.Printf("all 10 groups    : %d of 10 rebuild the key\n", good)
	fmt.Println("two shares       :", attempt(combine(shares[:2])))
	bent := append([]Share{}, shares...)
	bentY := append([]byte{}, shares[3].Y...)
	bentY[7] ^= 1
	bent[3] = Share{3, 4, bentY}
	fmt.Printf("share 4 changed  : share %d does not match its commitment\n", firstBad(bent, commits))
	rebuilt := must(combine([]Share{bent[3], shares[0], shares[1]}))
	verdict := "key check passes"
	if keyCheck(rebuilt) != keyCheck(key) {
		verdict = "key check fails"
	}
	fmt.Println("  no commitments :", verdict)
	fmt.Println("empty key        :", attempt(split([]byte{}, 3, 5, testRandom())))
	fmt.Println("threshold 6 of 5 :", attempt(split(key, 6, 5, testRandom())))
	fmt.Println("threshold 1      :", attempt(split(key, 1, 5, testRandom())))
	fmt.Println("duplicate x      :", attempt(combine([]Share{shares[0], shares[1], shares[1]})))
	fmt.Println("x = 0            :", attempt(combine([]Share{shares[0], shares[1], {3, 0, key}})))
	fmt.Println("two lengths      :", attempt(combine([]Share{shares[0], shares[1], {3, 3, key[:5]}})))
	fresh := must(split(key, 3, 5, osRandom))
	again := must(split(key, 3, 5, osRandom))
	ok := "no"
	if bytes.Equal(must(combine(fresh[1:4])), key) {
		ok = "yes"
	}
	fmt.Println("random split     : rebuilt", ok, "| same shares as above:", sameShares(fresh, shares), "| two splits equal:", sameShares(fresh, again))
}

// @end
