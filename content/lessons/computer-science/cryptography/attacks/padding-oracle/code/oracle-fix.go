// A receiver that checks the tag before it decrypts or looks at padding, and has one error. Standard library only.
package main

import (
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"crypto/hmac"
	"crypto/sha256"
	"errors"
	"fmt"
)

// @step keys
var encKey = []byte{0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15} // @note The encryption key. In real code it comes from a key store, and it is random.
var macKey = []byte("mac-key-4f9a2c")                                      // @note A second, separate key for the tag.
var iv = []byte{16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31} // @note Fixed here so the output can be checked. In real code the IV is fresh and random for every message.
// @end

var errInvalid = errors.New("invalid message")

// @step tag
func tagFor(iv, ct []byte) []byte {
	m := hmac.New(sha256.New, macKey)
	m.Write(iv)
	m.Write(ct) // @note The tag covers the IV and the ciphertext, which are exactly the bytes the receiver is about to act on.
	return m.Sum(nil)
}

// @end

// @step seal
func sealRaw(ready []byte) []byte {
	block, _ := aes.NewCipher(encKey)
	ct := make([]byte, len(ready))
	cipher.NewCBCEncrypter(block, iv).CryptBlocks(ct, ready) // @note Encrypt first. The input is already a whole number of blocks.
	return append(append(append([]byte{}, iv...), ct...), tagFor(iv, ct)...) // @note Then tag what is sent. The wire is the IV, the ciphertext, then the 32-byte tag.
}

func seal(message []byte) []byte {
	n := 16 - len(message)%16 // @note PKCS#7: add N bytes that each have the value N, so the length is a whole number of 16-byte blocks.
	return sealRaw(append(append([]byte{}, message...), bytes.Repeat([]byte{byte(n)}, n)...))
}

// @end

// @step open
func openSealed(wire []byte) ([]byte, error) {
	if len(wire) < 64 || (len(wire)-48)%16 != 0 { // @note The shortest valid wire is IV 16 + one block 16 + tag 32. Anything else is refused before any cipher runs.
		return nil, errInvalid
	}
	ivIn, ct, tag := wire[:16], wire[16:len(wire)-32], wire[len(wire)-32:]
	if !hmac.Equal(tagFor(ivIn, ct), tag) { // @note The tag is checked first, with a comparison that takes the same time wherever the two differ.
		return nil, errInvalid
	}
	block, _ := aes.NewCipher(encKey)
	plain := make([]byte, len(ct))
	cipher.NewCBCDecrypter(block, ivIn).CryptBlocks(plain, ct) // @note Only a message that passed the tag reaches the cipher and the padding check.
	n := int(plain[len(plain)-1])
	if n == 0 || n > 16 {
		return nil, errInvalid // @note Even bad padding gives the same words. The reason belongs in a private server log, never in the reply.
	}
	bad := 0
	for _, b := range plain[len(plain)-n:] {
		bad |= int(b) ^ n
	}
	if bad != 0 {
		return nil, errInvalid
	}
	return plain[:len(plain)-n], nil
}

// @end

func main() {
	wire := seal([]byte("PAY 100 TO BOB"))
	fmt.Printf("ciphertext : %x\n", wire[16:len(wire)-32])
	fmt.Printf("tag        : %x\n", wire[len(wire)-32:])
	plain, _ := openSealed(wire)
	fmt.Printf("opened     : %s\n", plain)

	// @step cases
	flip := func(b []byte, i int) []byte { c := append([]byte{}, b...); c[i] ^= 1; return c }
	cases := []struct {
		label string
		w     []byte
	}{
		{"bit flipped in the ciphertext", flip(wire, 16)}, // @note Damage the ciphertext.
		{"bit flipped in the iv        ", flip(wire, 15)}, // @note Damage the IV. This is the byte that would turn the padding invalid if the tag did not cover it.
		{"tag cut short                ", wire[:len(wire)-1]},
		{"empty input                  ", nil},
		{"not whole blocks             ", append(append(append([]byte{}, wire[:len(wire)-32]...), 'x'), wire[len(wire)-32:]...)},
		{"zero blocks, valid tag       ", append(append([]byte{}, iv...), tagFor(iv, nil)...)}, // @note Nothing to decrypt. The length rule refuses it, and a valid tag does not change that.
		{"bad padding, valid tag       ", sealRaw(append([]byte("PAY 100 TO BOB"), 0, 0))}, // @note A sender who tags a message with broken padding. It still gets the one error.
	}
	for _, c := range cases {
		if _, err := openSealed(c.w); err != nil {
			fmt.Println(c.label, ":", err)
		} else {
			fmt.Println(c.label, ": opened")
		}
	}
	// @end
}
