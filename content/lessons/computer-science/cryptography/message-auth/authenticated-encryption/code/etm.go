// Encrypt-then-MAC from two parts: AES-128-CTR for secrecy, HMAC-SHA-256 for the seal. Standard library only.
package main

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/binary"
	"errors"
	"fmt"
)

// @step key
var encKey = []byte{0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15} // @note The encryption key. In real code it comes from a key store, and it is random.
var macKey = []byte("mac-key-4f9a2c")                                      // @note A second, separate key for the seal. Never use one key for both jobs.
// @end

func ctr(data, nonce []byte) []byte {
	block, _ := aes.NewCipher(encKey)
	iv := append(append([]byte{}, nonce...), 0, 0, 0, 1) // @note CTR starts from the 12-byte nonce followed by a 4-byte counter that starts at 1.
	out := make([]byte, len(data))
	cipher.NewCTR(block, iv).XORKeyStream(out, data) // @note XOR with the keystream. Encrypting and decrypting are the same call.
	return out
}

// @step cover
func tagFor(header, nonce, ct []byte) []byte {
	m := hmac.New(sha256.New, macKey)
	m.Write(header)
	m.Write(nonce)
	m.Write(ct) // @note Everything the receiver will act on: the header, the nonce, the ciphertext and both lengths.
	binary.Write(m, binary.BigEndian, uint64(len(header)))
	binary.Write(m, binary.BigEndian, uint64(len(ct)))
	return m.Sum(nil)
}

// @end

// @step seal
func seal(header, nonce, plaintext []byte) (ct, tag []byte) {
	ct = ctr(plaintext, nonce)        // @note Encrypt first.
	return ct, tagFor(header, nonce, ct) // @note Then seal what was sent, not what was meant. The tag is over the ciphertext.
}

// @end

// @step open
func open(header, nonce, ct, tag []byte) ([]byte, error) {
	if !hmac.Equal(tagFor(header, nonce, ct), tag) { // @note Check the seal first, with a comparison that takes the same time wherever the two differ.
		return nil, errors.New("rejected")
	}
	return ctr(ct, nonce), nil // @note Only now is it safe to decrypt. A forged message never reaches the cipher.
}

// @end

func main() {
	header := []byte("v1|row=17")
	nonce := []byte{0x20, 0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27, 0x28, 0x29, 0x2a, 0x2b} // @note Fixed here so the output can be checked. In real code it is fresh for every message.
	ct, tag := seal(header, nonce, []byte("PAY 100 TO ALICE"))
	fmt.Printf("header     : %s\n", header)
	fmt.Printf("nonce      : %x\n", nonce)
	fmt.Printf("ciphertext : %x\n", ct)
	fmt.Printf("tag        : %x\n", tag)
	plain, _ := open(header, nonce, ct, tag)
	fmt.Printf("opened     : %s\n", plain)

	// @step tamper
	edited := append([]byte{}, ct...)
	edited[0] ^= 1 // @note Flip one bit of the ciphertext.
	if _, err := open(header, nonce, edited, tag); err != nil { // @note A flipped bit, and a different header over the same ciphertext. Both are covered by the tag.
		fmt.Println("edited ciphertext : rejected")
	}
	if _, err := open([]byte("v1|row=42"), nonce, ct, tag); err != nil {
		fmt.Println("edited header     : rejected")
	}
	// @end
}
