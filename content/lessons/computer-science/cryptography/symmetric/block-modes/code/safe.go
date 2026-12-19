// Day-to-day use: seal and open a record with AES-256-GCM from the standard library.
package main

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"errors"
	"fmt"
)

// @step key
func newAEAD() cipher.AEAD {
	// In production the key comes from a KMS or secret manager, never from source code.
	key := make([]byte, 32) // @note 32 bytes means AES-256.
	rand.Read(key)          // @note Filled by the operating system. Since Go 1.24 this never returns an error.
	block, _ := aes.NewCipher(key)
	aead, _ := cipher.NewGCM(block) // @note Standard GCM: 12-byte nonce and a full 16-byte tag. Go has no way to shorten it here.
	return aead
}

// @end

// @step seal
func seal(aead cipher.AEAD, recordID string, plaintext []byte) []byte {
	nonce := make([]byte, aead.NonceSize())
	rand.Read(nonce)                                               // @note A fresh random nonce for every message. Reusing one with the same key breaks GCM.
	return aead.Seal(nonce, nonce, plaintext, []byte(recordID)) // @note The record id is authenticated, not encrypted. Output is nonce || ciphertext || tag.
}

// @end

// @step open
func open(aead cipher.AEAD, recordID string, blob []byte) ([]byte, error) {
	n := aead.NonceSize()
	if len(blob) < n+aead.Overhead() { // @note Reject truncated input first. A short blob cannot hold a full tag.
		return nil, errors.New("rejected")
	}
	return aead.Open(nil, blob[:n], blob[n:], []byte(recordID)) // @note The tag is checked first. On failure you get an error and no data.
}

// @end

func main() {
	aead := newAEAD()
	blob := seal(aead, "record:7", []byte("PAY 100 TO ALICE"))
	plain, _ := open(aead, "record:7", blob)
	fmt.Println("opened:", string(plain))

	// @step tamper
	forged := append([]byte(nil), blob...)
	forged[14] ^= 1 // @note Flip one bit of the ciphertext.
	for _, c := range []struct {
		id   string
		data []byte
	}{{"record:7", forged}, {"record:8", blob}} { // @note A flipped bit, and a valid blob moved to another record. Both fail.
		if _, err := open(aead, c.id, c.data); err != nil {
			fmt.Println("tampered: rejected") // @note One error for every failure, so callers cannot tell which check failed.
		}
	}
	// @end
}
