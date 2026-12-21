// A Lamport one-time signature with SHA-256, from scratch. This key signs 8 bits so it fits on a page; a real one signs all 256.
package main

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"strings"
)

func sha(b []byte) []byte { h := sha256.Sum256(b); return h[:] } // @note SHA-256 of a list of bytes, as a list of 32 bytes.
func hx(b []byte) string  { return hex.EncodeToString(b) }

var seed = []byte("learn-hash-signatures") // @note Every secret comes from this seed, so every language prints the same key. Real keys use fresh random bytes.

const N = 8 // @note The number of digest bits this key can sign.

// @step keygen
func secret(i, b int) []byte {
	return sha(append(append([]byte{}, seed...), 0, byte(i), byte(b))) // @note The secret for position i and bit value b: a hash of the seed and where it belongs.
}

var sk, pk [N][2][]byte // @note 8 pairs of secrets: 16 in all.

func init() {
	for i := 0; i < N; i++ {
		for b := 0; b < 2; b++ {
			sk[i][b] = secret(i, b)
			pk[i][b] = sha(sk[i][b]) // @note The public key is the hash of every secret. Nobody can run a hash backwards to find a secret.
		}
	}
}

// @end

func digestBits(message string) []int {
	d := sha([]byte(message))
	bits := make([]int, N)
	for i := range bits {
		bits[i] = int(d[i>>3]>>(7-uint(i&7))) & 1 // @note The first 8 bits of the message's SHA-256, first bit first.
	}
	return bits
}

// @step sign
func sign(bits []int) [][]byte {
	sig := make([][]byte, len(bits))
	for i, b := range bits {
		sig[i] = sk[i][b] // @note For each bit, reveal the secret that belongs to its value. The other secret of the pair stays hidden.
	}
	return sig
}

// @end

// @step verify
func verify(bits []int, sig [][]byte) bool {
	if len(bits) != N || len(sig) != N {
		return false // @note A signature of the wrong length is refused before anything else.
	}
	for i, b := range bits {
		if len(sig[i]) != 32 || hx(sha(sig[i])) != hx(pk[i][b]) { // @note Hash each revealed secret and compare it with the public hash for that bit.
			return false
		}
	}
	return true
}

// @end

func word(ok bool) string {
	if ok {
		return "accepted"
	}
	return "rejected"
}

func bitString(bits []int) string {
	var s strings.Builder
	for _, b := range bits {
		s.WriteString(fmt.Sprint(b))
	}
	return s.String()
}

func grind(wish string, known [N][2]bool) string {
	for c := 1; ; c++ { // @note Try "wish #1", "wish #2", ... until a message's digest uses only secrets the attacker holds.
		m := fmt.Sprintf("%s #%d", wish, c)
		ok := true
		for i, v := range digestBits(m) {
			ok = ok && known[i][v]
		}
		if ok {
			return m
		}
	}
}

func main() {
	message := "PAY BOB 5"
	bits := digestBits(message)
	sig := sign(bits)
	fmt.Println("message    :", message)
	fmt.Println("digest     :", bitString(bits))
	fmt.Println("key        : pair 0 hashes", hx(pk[0][0])[:6], hx(pk[0][1])[:6])
	fmt.Printf("signature  : %d secrets of 32 bytes = %d bytes\n", len(sig), len(sig)*32)
	fmt.Println("verify     :", word(verify(bits, sig)))
	fmt.Println("other text :", word(verify(digestBits("PAY BOB 6"), sig)), "(PAY BOB 6)")
	fmt.Println("empty sig  :", word(verify(bits, nil)))
	fmt.Println("full size  : 256 pairs, signature", 256*32, "bytes, public key", 2*256*32, "bytes")

	// @step leak
	second := "PAY EVE 500"
	bits2 := digestBits(second)
	sig2 := sign(bits2) // @note A careless signer uses the same key for a second message.
	var has [N][2]bool
	secrets := map[[2]int][]byte{}
	for k, b := range [][]int{bits, bits2} {
		s := [][][]byte{sig, sig2}[k]
		for i, v := range b {
			has[i][v] = true // @note Everything revealed is now known to anyone who saw the signatures.
			secrets[[2]int{i, v}] = s[i]
		}
	}
	held, signable := 0, 1
	for _, p := range has {
		for _, x := range p {
			if x {
				held++
			}
		}
		if p[0] && p[1] {
			signable *= 2 // @note A position with both secrets known can sign either bit, so it doubles the digests the attacker can sign.
		}
	}
	fmt.Println("second     :", second, "digest", bitString(bits2))
	fmt.Printf("known      : %d of %d secrets\n", held, 2*N)
	fmt.Printf("signable   : %d of %d digests\n", signable, 1<<N)
	forgedText := grind("PAY MALLORY 500", has)
	forged := make([][]byte, N)
	for i, v := range digestBits(forgedText) {
		forged[i] = secrets[[2]int{i, v}] // @note The forged signature is built only from secrets that were already revealed.
	}
	fmt.Println("forged     :", forgedText, word(verify(digestBits(forgedText), forged)))
	var one [N][2]bool
	for i, b := range bits {
		one[i][b] = true
	}
	fmt.Println("one signature only :", grind("PAY MALLORY 500", one))
	// @end
}
