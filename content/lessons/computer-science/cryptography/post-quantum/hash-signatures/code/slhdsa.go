// A Merkle tree of Lamport keys: one public key, four signatures. The shape of XMSS and LMS, at lesson size.
// Real systems use a vetted SLH-DSA (FIPS 205) or LMS/XMSS (RFC 8554, RFC 8391, SP 800-208) library, never this.
package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
)

func sha(b []byte) []byte { h := sha256.Sum256(b); return h[:] }

var seed = []byte("learn-hash-signatures")

const (
	N      = 8 // @note Digest bits per one-time key, as in the Lamport listing.
	HEIGHT = 2 // @note The tree has 2 levels above the leaves, so 2 x 2 = 4 one-time keys.
	LEAVES = 1 << HEIGHT
)

// @step keygen
func secret(leaf, i, b int) []byte {
	return sha(append(append([]byte{}, seed...), byte(leaf), byte(i), byte(b))) // @note The same derivation as before, with the leaf number added so every leaf has its own secrets.
}

type OneTime [N][2][]byte

var sk, pk [LEAVES]OneTime // @note One Lamport key pair per leaf.

func leafOf(p OneTime) []byte { // @note A leaf is the hash of a whole one-time public key, with a 0 in front.
	buf := []byte{0}
	for i := 0; i < N; i++ {
		buf = append(buf, p[i][0]...)
		buf = append(buf, p[i][1]...)
	}
	return sha(buf)
}
func pairOf(l, r []byte) []byte { return sha(append(append([]byte{1}, l...), r...)) } // @note A parent is the hash of its two children, with a 1 in front, as in the Merkle tree lesson.

var levels [][][]byte
var root []byte

func init() {
	leaves := [][]byte{}
	for leaf := 0; leaf < LEAVES; leaf++ {
		for i := 0; i < N; i++ {
			for b := 0; b < 2; b++ {
				sk[leaf][i][b] = secret(leaf, i, b)
				pk[leaf][i][b] = sha(sk[leaf][i][b])
			}
		}
		leaves = append(leaves, leafOf(pk[leaf]))
	}
	levels = [][][]byte{leaves}
	for len(levels[len(levels)-1]) > 1 {
		cur := levels[len(levels)-1]
		next := [][]byte{}
		for i := 0; i < len(cur); i += 2 {
			next = append(next, pairOf(cur[i], cur[i+1])) // @note Hash neighbours in pairs until one hash is left.
		}
		levels = append(levels, next)
	}
	root = levels[len(levels)-1][0] // @note The root is the whole public key: 32 bytes, however many one-time keys sit under it.
}

// @end

func digestBits(message string) []int {
	d := sha([]byte(message))
	bits := make([]int, N)
	for i := range bits {
		bits[i] = int(d[i>>3]>>(7-uint(i&7))) & 1
	}
	return bits
}

type Sig struct {
	index int
	sig   [][]byte
	pk    OneTime
	path  [][]byte
}

// @step sign
var counter = 0 // @note The signer's state: the next unused leaf. It must never go backwards.

func sign(message string) *Sig {
	if counter >= LEAVES {
		return nil // @note Every one-time key is used. A stateful scheme stops here.
	}
	index := counter
	counter++ // @note Move the counter before the signature leaves the signer.
	return signAt(index, message)
}

func signAt(index int, message string) *Sig {
	s := &Sig{index: index, pk: pk[index]}
	for i, b := range digestBits(message) {
		s.sig = append(s.sig, sk[index][i][b]) // @note The one-time signature, as in the Lamport listing.
	}
	for h := 0; h < HEIGHT; h++ {
		s.path = append(s.path, levels[h][(index>>h)^1]) // @note The sibling hash at each level: what the verifier needs to climb to the root.
	}
	return s
}

// @end

// @step verify
func verify(message string, s Sig) bool {
	if s.index < 0 || s.index >= LEAVES {
		return false // @note The index must be one of the real leaves. -1 and 4 are refused.
	}
	if len(s.path) != HEIGHT || len(s.sig) != N {
		return false // @note A path or signature of the wrong length is refused.
	}
	for i, b := range digestBits(message) {
		if len(s.sig[i]) != 32 || !bytes.Equal(sha(s.sig[i]), s.pk[i][b]) { // @note First the Lamport check against the public key that came with the signature.
			return false
		}
	}
	cur := leafOf(s.pk) // @note Then climb: is that public key one of the leaves under the root?
	for h, sib := range s.path {
		if (s.index>>h)&1 == 0 { // @note The index, not the sender, says whether the sibling is on the left or the right.
			cur = pairOf(cur, sib)
		} else {
			cur = pairOf(sib, cur)
		}
	}
	return bytes.Equal(cur, root)
}

// @end

func word(ok bool) string {
	if ok {
		return "accepted"
	}
	return "rejected"
}

func main() {
	fmt.Println("root       :", hex.EncodeToString(root))
	fmt.Println("signature  :", N*32+2*N*32+HEIGHT*32, "bytes = 8 secrets + 16 hashes + 2 path hashes, 32 bytes each")
	messages := []string{"PAY BOB 5", "PAY BOB 6", "PAY BOB 7", "PAY BOB 8"}
	var signed []*Sig
	for _, m := range messages {
		signed = append(signed, sign(m))
	}
	for i, s := range signed {
		fmt.Printf("sign %d     : index %d %s %s\n", i, s.index, messages[i], word(verify(messages[i], *s)))
	}
	if sign("PAY BOB 9") == nil {
		fmt.Println("fifth      : refused, all 4 keys used")
	} else {
		fmt.Println("fifth      : signed")
	}
	s1 := *signed[1]
	with := func(f func(s *Sig)) bool { c := s1; f(&c); return verify(messages[1], c) }
	fmt.Println("wrong text :", word(verify("PAY BOB 5", s1)))
	fmt.Println("index -1   :", word(with(func(s *Sig) { s.index = -1 })))
	fmt.Println("index 4    :", word(with(func(s *Sig) { s.index = 4 })))
	fmt.Println("index moved:", word(with(func(s *Sig) { s.index = 0 })))
	fmt.Println("empty path :", word(with(func(s *Sig) { s.path = nil })))
	fmt.Println("short path :", word(with(func(s *Sig) { s.path = s.path[1:] })))
	fmt.Println("bad path   :", word(with(func(s *Sig) {
		first := append([]byte{}, s.path[0]...)
		first[0] ^= 1
		s.path = [][]byte{first, s.path[1]}
	})))

	// @step reuse
	counter = 0                  // @note A backup of the counter is restored. The signer forgets that leaf 0 was used.
	again := sign("PAY EVE 500") // @note Leaf 0 signs a second, different message.
	fmt.Println("restored   : index", again.index, "signs a second message,", word(verify("PAY EVE 500", *again)))
	var has [N][2]bool
	secrets := map[[2]int][]byte{}
	for k, m := range []string{"PAY BOB 5", "PAY EVE 500"} {
		s := []*Sig{signed[0], again}[k]
		for i, v := range digestBits(m) {
			has[i][v] = true // @note Anyone who saw both signatures holds these secrets.
			secrets[[2]int{i, v}] = s.sig[i]
		}
	}
	for c := 1; ; c++ {
		m := fmt.Sprintf("PAY MALLORY 500 #%d", c) // @note The attacker looks for a message whose digest needs only secrets they hold.
		bits := digestBits(m)
		ok := true
		for i, v := range bits {
			ok = ok && has[i][v]
		}
		if !ok {
			continue
		}
		forged := *again
		forged.sig = nil
		for i, v := range bits {
			forged.sig = append(forged.sig, secrets[[2]int{i, v}]) // @note Same leaf, same path, same public key. Only the revealed secrets change.
		}
		fmt.Println("forged     :", m, word(verify(m, forged)), "(never signed by the owner)")
		break
	}
	// @end
}
