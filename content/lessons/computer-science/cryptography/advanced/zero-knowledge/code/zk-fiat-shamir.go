// A non-interactive Schnorr proof of knowing a secret, in the 2048-bit group of RFC 3526 (group 14). Standard library only.
// The challenge is made as RFC 8235 section 2.3 says: SHA-256 over g, t, y and the message, each with its length in front as 4 bytes.
package main

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/binary"
	"fmt"
	"math/big"
	"strings"
)

// @step group
var P, _ = new(big.Int).SetString(strings.Join(strings.Fields(`
	FFFFFFFF FFFFFFFF C90FDAA2 2168C234 C4C6628B 80DC1CD1
	29024E08 8A67CC74 020BBEA6 3B139B22 514A0879 8E3404DD
	EF9519B3 CD3A431B 302B0A6D F25F1437 4FE1356D 6D51C245
	E485B576 625E7EC6 F44C42E9 A637ED6B 0BFF5CB6 F406B7ED
	EE386BFB 5A899FA5 AE9F2411 7C4B1FE6 49286651 ECE45B3D
	C2007CB8 A163BF05 98DA4836 1C55D39A 69163FA8 FD24CF5F
	83655D23 DCA3AD96 1C62F356 208552BB 9ED52907 7096966D
	670C354E 4ABC9804 F1746C08 CA18217C 32905E46 2E36CE3B
	E39E772C 180E8603 9B2783A2 EC07A28F B5C55DF0 6F4C52C9
	DE2BCBF6 95581718 3995497C EA956AE5 15D22618 98FA0510
	15728E5A 8AACAA68 FFFFFFFF FFFFFFFF
`), ""), 16) // @note RFC 3526 section 3. A safe prime: p = 2q + 1 with q prime as well.
var Q = new(big.Int).Rsh(new(big.Int).Sub(P, big.NewInt(1)), 1) // @note The prime order of the group we work in. Exponents live on a clock with q hours.
var G = big.NewInt(2)                                           // @note 2 is a square modulo p, because p is 7 modulo 8, so it generates the group of q elements and not a bigger one.

const SIZE = 256 // bytes in a 2048-bit number

func exp(base, e, m *big.Int) *big.Int { return new(big.Int).Exp(base, e, m) }

// @end

// @step random
func randomScalar() *big.Int {
	n, err := rand.Int(rand.Reader, new(big.Int).Sub(Q, big.NewInt(1))) // @note The operating system's secure random numbers, never math/rand. Uniform from 0 to q - 2.
	if err != nil {
		panic(err)
	}
	return n.Add(n, big.NewInt(1)) // @note Shifted to 1 to q - 1, so a zero exponent cannot happen.
}

// @end

// @step challenge
func challenge(y, t *big.Int, message []byte) *big.Int {
	h := sha256.New()
	for _, item := range [][]byte{G.FillBytes(make([]byte, SIZE)), t.FillBytes(make([]byte, SIZE)), y.FillBytes(make([]byte, SIZE)), message} {
		var length [4]byte
		binary.BigEndian.PutUint32(length[:], uint32(len(item))) // @note The length goes first, so ab+c and a+bc cannot hash alike.
		h.Write(length[:])
		h.Write(item) // @note g, t, y and the message are all inside the hash. Leave out t or y and anyone can forge a proof.
	}
	return new(big.Int).Mod(new(big.Int).SetBytes(h.Sum(nil)), Q) // @note 256 bits, far below q, so no reduction happens. A cheater has 1 chance in 2^256.
}

// @end

// @step prove
func prove(x *big.Int, message []byte, r *big.Int) (*big.Int, *big.Int) {
	y := exp(G, x, P)
	t := exp(G, r, P)             // @note Message 1, made by the prover alone: t = g^r.
	c := challenge(y, t, message) // @note Message 2 is a hash, so no verifier has to be online.
	s := new(big.Int).Add(r, new(big.Int).Mul(c, x))
	return t, s.Mod(s, Q) // @note Message 3: s = r + c*x mod q.
}

// @end

// @step verify
func verify(y, t, s *big.Int, message []byte) bool {
	one := big.NewInt(1)
	for _, element := range []*big.Int{y, t} {
		if element.Cmp(one) <= 0 || element.Cmp(P) >= 0 || exp(element, Q, P).Cmp(one) != 0 {
			return false // @note Both must be members of the group of q elements, and not 0, 1 or a number outside it.
		}
	}
	if s.Sign() < 0 || s.Cmp(Q) >= 0 {
		return false // @note s + q would otherwise give a second proof for the same statement.
	}
	c := challenge(y, t, message)
	right := new(big.Int).Mul(t, exp(y, c, P))
	return exp(G, s, P).Cmp(right.Mod(right, P)) == 0 // @note Same check as the toy: g^s = t * y^c.
}

// @end

// @step extract
func extract(c1, s1, c2, s2 *big.Int) *big.Int {
	dc := new(big.Int).Mod(new(big.Int).Sub(c1, c2), Q)
	ds := new(big.Int).Sub(s1, s2)
	ds.Mul(ds, new(big.Int).ModInverse(dc, Q)) // @note One r used twice: s1 - s2 = (c1 - c2)*x, so the secret comes out by one division.
	return ds.Mod(ds, Q)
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
	x := randomScalar()
	y := exp(G, x, P)
	msg, out := []byte("log me in"), []byte("log me out")
	r := randomScalar()
	t, s := prove(x, msg, r)
	plus := func(a, b *big.Int) *big.Int { return new(big.Int).Add(a, b) }
	fmt.Printf("group          : RFC 3526 group 14, p has %d bits, q has %d bits\n", P.BitLen(), Q.BitLen())
	fmt.Printf("order of g     : g^q mod p = 1 is %s\n", yes(exp(G, Q, P).Cmp(big.NewInt(1)) == 0))
	fmt.Printf("proof          : t and s are %d bytes each\n", SIZE)
	fmt.Printf("verify         : accepted=%s\n", yes(verify(y, t, s, msg)))
	fmt.Printf("other message  : accepted=%s\n", yes(verify(y, t, s, out)))
	fmt.Printf("other key      : accepted=%s\n", yes(verify(exp(G, plus(x, big.NewInt(1)), P), t, s, msg)))
	fmt.Printf("tampered s     : accepted=%s\n", yes(verify(y, t, plus(s, big.NewInt(1)), msg)))
	fmt.Printf("s + q          : accepted=%s\n", yes(verify(y, t, plus(s, Q), msg)))
	fmt.Printf("t = 0          : accepted=%s\n", yes(verify(y, big.NewInt(0), s, msg)))
	fmt.Printf("y = 1          : accepted=%s\n", yes(verify(big.NewInt(1), big.NewInt(1), big.NewInt(0), msg)))
	t2, s2 := prove(x, out, r)
	c1, c2 := challenge(y, t, msg), challenge(y, t2, out)
	fmt.Printf("one r twice    : secret recovered=%s\n", yes(extract(c1, s, c2, s2).Cmp(x) == 0))
	t3, s3 := prove(x, out, randomScalar())
	c3 := challenge(y, t3, out)
	fmt.Printf("fresh r each   : secret recovered=%s\n", yes(extract(c1, s, c3, s3).Cmp(x) == 0))
}

// @end
