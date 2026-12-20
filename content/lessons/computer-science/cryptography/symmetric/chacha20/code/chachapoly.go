// ChaCha20-Poly1305 in Go.
//
// Go's standard library does not include ChaCha20-Poly1305. In a real program you add one dependency,
//
//	import "golang.org/x/crypto/chacha20poly1305"
//	aead, err := chacha20poly1305.New(key)
//
// and the rest of main() below is unchanged, because aead is a standard cipher.AEAD. This file has to run with the
// standard library alone, so newAEAD is a small stand-in with the same shape. It is written out at the bottom
// and checked against RFC 8439. Do not ship it: use the package.
package main

import (
	"crypto/cipher"
	"encoding/hex"
	"fmt"
	"math/big"
	"math/bits"
)

func main() {
	// @step setup
	// The test values from RFC 8439 section 2.8.2, so the output can be compared with the standard.
	// In a real program the key comes from crypto/rand and every message gets 12 fresh random bytes.
	key := make([]byte, 32) // @note 32 bytes. The only secret in the program.
	for i := range key {
		key[i] = byte(0x80 + i)
	}
	nonce, _ := hex.DecodeString("070000004041424344454647") // @note 12 bytes. Not secret, but it must never repeat under one key.
	aad, _ := hex.DecodeString("50515253c0c1c2c3c4c5c6c7")   // @note Associated data: sent in the clear but protected by the tag.
	message := []byte("Ladies and Gentlemen of the class of '99: If I could offer you only one tip for the future, sunscreen would be it.")
	aead := newAEAD(key) // @note Wraps the key in a ready-to-use object. With x/crypto this is chacha20poly1305.New(key).
	// @end

	// @step seal
	sealed := aead.Seal(nil, nonce, message, aad) // @note Returns the ciphertext with the 16-byte tag stuck on the end.
	fmt.Println("ciphertext:", hex.EncodeToString(sealed[:len(sealed)-16]))
	fmt.Println("tag:", hex.EncodeToString(sealed[len(sealed)-16:])) // @note Poly1305 over the associated data and the ciphertext. RFC 8439 gives 1ae10b59...0691 for this input.
	// @end

	// @step open
	opened, _ := aead.Open(nil, nonce, sealed, aad) // @note Checks the tag first, and only then returns the message.
	fmt.Println("opened:", string(opened))
	// @end

	// @step tamper
	forged := append([]byte(nil), sealed...)
	forged[0] ^= 1                                                // @note Flip one bit of the ciphertext.
	if _, err := aead.Open(nil, nonce, forged, aad); err != nil { // @note Any change to ciphertext, tag, nonce or associated data ends up here.
		fmt.Println("tampered: rejected")
	}
	if _, err := aead.Open(nil, nonce, sealed, []byte("other")); err != nil {
		fmt.Println("wrong associated data: rejected")
	}
	// @end

	// @step reuse
	// The mistake. Two different messages sealed under the same key and the same nonce.
	p1, p2 := []byte("meet me at the bridge at nine"), []byte("the vault opens at midnight!!")
	c1 := aead.Seal(nil, nonce, p1, nil) // @note Same key, same nonce: the same keystream is XORed into both messages.
	c2 := aead.Seal(nil, nonce, p2, nil)
	x := make([]byte, len(p1))
	same := true
	for i := range x {
		x[i] = c1[i] ^ c2[i] // @note The keystream cancels. What is left is the first message XOR the second.
		same = same && x[i] == p1[i]^p2[i]
	}
	fmt.Println("xor of ciphertexts equals xor of messages:", same)
	for i := range x {
		x[i] ^= p1[i] // @note Anyone who guesses or knows one message reads the other.
	}
	fmt.Println("second message from the first:", string(x))
	// @end
}

// ---- stand-in for chacha20poly1305.New, so this file runs without a dependency ----

type chachaPoly struct{ key []byte }

func newAEAD(key []byte) cipher.AEAD { return chachaPoly{key} }
func (chachaPoly) NonceSize() int    { return 12 }
func (chachaPoly) Overhead() int     { return 16 }

func rotl(x uint32, n int) uint32 { return bits.RotateLeft32(x, n) }

func le32(b []byte) uint32 {
	return uint32(b[0]) | uint32(b[1])<<8 | uint32(b[2])<<16 | uint32(b[3])<<24
}

func qr(s *[16]uint32, a, b, c, d int) {
	s[a] += s[b]
	s[d] = rotl(s[d]^s[a], 16)
	s[c] += s[d]
	s[b] = rotl(s[b]^s[c], 12)
	s[a] += s[b]
	s[d] = rotl(s[d]^s[a], 8)
	s[c] += s[d]
	s[b] = rotl(s[b]^s[c], 7)
}

func block(key []byte, counter uint32, nonce []byte) []byte {
	start := [16]uint32{0x61707865, 0x3320646e, 0x79622d32, 0x6b206574}
	for i := 0; i < 8; i++ {
		start[4+i] = le32(key[4*i:])
	}
	start[12] = counter
	for i := 0; i < 3; i++ {
		start[13+i] = le32(nonce[4*i:])
	}
	x := start
	for i := 0; i < 10; i++ {
		qr(&x, 0, 4, 8, 12)
		qr(&x, 1, 5, 9, 13)
		qr(&x, 2, 6, 10, 14)
		qr(&x, 3, 7, 11, 15)
		qr(&x, 0, 5, 10, 15)
		qr(&x, 1, 6, 11, 12)
		qr(&x, 2, 7, 8, 13)
		qr(&x, 3, 4, 9, 14)
	}
	out := make([]byte, 0, 64)
	for i, w := range x {
		w += start[i]
		out = append(out, byte(w), byte(w>>8), byte(w>>16), byte(w>>24))
	}
	return out
}

func xorStream(key, nonce, in []byte) []byte {
	out := make([]byte, len(in))
	for i := 0; i < len(in); i += 64 {
		ks := block(key, 1+uint32(i/64), nonce)
		for j := i; j < len(in) && j < i+64; j++ {
			out[j] = in[j] ^ ks[j-i]
		}
	}
	return out
}

func littleBig(b []byte) *big.Int {
	r := make([]byte, len(b))
	for i := range b {
		r[len(b)-1-i] = b[i]
	}
	return new(big.Int).SetBytes(r)
}

func poly1305(key, msg []byte) []byte {
	p := new(big.Int).Sub(new(big.Int).Lsh(big.NewInt(1), 130), big.NewInt(5))
	r := littleBig(key[:16])
	r.And(r, littleBigHex("0ffffffc0ffffffc0ffffffc0fffffff"))
	acc := new(big.Int)
	for i := 0; i < len(msg); i += 16 {
		end := min(i+16, len(msg))
		chunk := append(append([]byte(nil), msg[i:end]...), 1)
		acc.Add(acc, littleBig(chunk)).Mul(acc, r).Mod(acc, p)
	}
	acc.Add(acc, littleBig(key[16:32]))
	out := make([]byte, 16)
	for i := range out {
		out[i] = byte(new(big.Int).Rsh(acc, uint(8*i)).Uint64())
	}
	return out
}

func littleBigHex(s string) *big.Int { n, _ := new(big.Int).SetString(s, 16); return n }

func macData(aad, ct []byte) []byte {
	pad := func(n int) []byte { return make([]byte, (16-n%16)%16) }
	le64 := func(n int) []byte { return []byte{byte(n), byte(n >> 8), 0, 0, 0, 0, 0, 0} }
	m := append(append(append([]byte(nil), aad...), pad(len(aad))...), ct...)
	return append(append(append(m, pad(len(ct))...), le64(len(aad))...), le64(len(ct))...)
}

func (a chachaPoly) Seal(dst, nonce, plaintext, aad []byte) []byte {
	ct := xorStream(a.key, nonce, plaintext)
	tag := poly1305(block(a.key, 0, nonce)[:32], macData(aad, ct))
	return append(append(dst, ct...), tag...)
}

func (a chachaPoly) Open(dst, nonce, sealed, aad []byte) ([]byte, error) {
	ct, tag := sealed[:len(sealed)-16], sealed[len(sealed)-16:]
	want := poly1305(block(a.key, 0, nonce)[:32], macData(aad, ct))
	diff := byte(0)
	for i := range want {
		diff |= want[i] ^ tag[i]
	}
	if diff != 0 {
		return nil, fmt.Errorf("message authentication failed")
	}
	return append(dst, xorStream(a.key, nonce, ct)...), nil
}
