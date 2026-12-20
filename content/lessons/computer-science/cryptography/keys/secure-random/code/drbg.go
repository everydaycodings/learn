// HMAC-DRBG with SHA-256, as in NIST SP 800-90A section 10.1.2. For learning only: never use it as your random source.
package main

import (
	"bytes"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
)

func mac(key, data []byte) []byte {
	m := hmac.New(sha256.New, key)
	m.Write(data)
	return m.Sum(nil)
}

type HmacDrbg struct{ k, v []byte }

// @step update
func (d *HmacDrbg) update(data []byte) {
	d.k = mac(d.k, bytes.Join([][]byte{d.v, {0x00}, data}, nil)) // @note Mix the data into the key. With no data, this still replaces the key.
	d.v = mac(d.k, d.v)                                          // @note The value V is the part that gets turned into output.
	if len(data) > 0 {                                           // @note With data, the standard runs the same two lines again with a 01 byte.
		d.k = mac(d.k, bytes.Join([][]byte{d.v, {0x01}, data}, nil))
		d.v = mac(d.k, d.v)
	}
}

// @end

// @step instantiate
func newDrbg(entropy, nonce, personal []byte) *HmacDrbg {
	d := &HmacDrbg{k: make([]byte, 32), v: bytes.Repeat([]byte{1}, 32)} // @note K starts as 32 zero bytes and V as 32 bytes of 01.
	d.update(bytes.Join([][]byte{entropy, nonce, personal}, nil))       // @note The secret seed is mixed in. From now on, the state depends on it.
	return d
}

// @end

// @step generate
func (d *HmacDrbg) generate(n int) []byte {
	var out []byte
	for len(out) < n { // @note Each block of output is one HMAC of the last block.
		d.v = mac(d.k, d.v)
		out = append(out, d.v...)
	}
	d.update(nil) // @note Replace K and V before returning, so the state that made this output is gone.
	return out[:n]
}

// @end

// @step reseed
func (d *HmacDrbg) reseed(entropy []byte) {
	d.update(entropy) // @note Fresh entropy goes through the same update, so a state that leaked is repaired.
}

// @end

func must(b []byte, err error) []byte {
	if err != nil {
		panic(err)
	}
	return b
}

func main() {
	// @step demo
	entropy := must(hex.DecodeString("ca851911349384bffe89de1cbdc46e6831e44d34a4fb935ee285dd14b71a7488")) // @note The first test vector of NIST's HMAC_DRBG file for SHA-256, with no reseed.
	nonce := must(hex.DecodeString("659ba96c601dc69fc902940805ec0ca8"))
	expected := must(hex.DecodeString("e528e9abf2dece54d47c7e75e5fe302149f817ea9fb4bee6f4199697d04d5b89d54fbb978a15b5c443c9ec21036d2460b6f73ebad0dc2aba6e624abf07745bc107694bb7547bb0995f70de25d6b29e2d3011bb19d27676c07162c8b5ccde0668961df86803482cb37ed6d5c0bb8d50cf1f50d476aa0458bdaba806f48be9dcb8"))
	d := newDrbg(entropy, nonce, nil)
	d.generate(128) // @note The test lists only the output of the second call.
	keyBefore := d.k
	second := d.generate(128)
	verdict := map[bool]string{true: "ok", false: "WRONG"}
	fmt.Println("cavp count 0 :", verdict[bytes.Equal(second, expected)])
	fmt.Println("second output:", hex.EncodeToString(second[:8]), "...")
	fmt.Println("key replaced :", map[bool]string{true: "yes", false: "no"}[!bytes.Equal(d.k, keyBefore)])
	a := newDrbg(entropy, nonce, nil).generate(32)
	b := newDrbg(entropy, nonce, nil).generate(32)
	flipped := append([]byte{entropy[0] ^ 1}, entropy[1:]...) // @note The same seed with one bit flipped.
	c := newDrbg(flipped, nonce, nil).generate(32)
	same := map[bool]string{true: "same output", false: "different output"}
	fmt.Println("same seed    :", same[bytes.Equal(a, b)])
	fmt.Println("one bit off  :", same[bytes.Equal(a, c)])
	// @end
}
