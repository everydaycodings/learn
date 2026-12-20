// A stored record: version byte, key id, nonce, ciphertext and tag, sealed with AES-256-GCM from the standard library.
package main

import (
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"errors"
	"fmt"
)

const version = 1 // @note The first byte of every record. When the format changes, old and new records can be told apart.

// @step key
// In production the keys come from a KMS or secret manager, never from source code.
var keys = map[byte]cipher.AEAD{7: newAEAD()} // @note A key ring: key id to key. A new key gets a new id, so old records still open while new ones use the new key.

func newAEAD() cipher.AEAD {
	key := make([]byte, 32)
	rand.Read(key)
	block, _ := aes.NewCipher(key)
	aead, _ := cipher.NewGCM(block)
	return aead
}

// @end

// @step seal
func seal(keyID byte, context string, plaintext []byte) []byte {
	header := []byte{version, keyID} // @note The header is stored in the open. It tells the reader how to open the record.
	nonce := make([]byte, 12)
	rand.Read(nonce) // @note A fresh random nonce for every record. Safe for up to 2^32 records per key.
	aad := append(append([]byte{}, header...), context...) // @note The header and the context (which row this belongs to) are sealed too, though neither is encrypted.
	return keys[keyID].Seal(append(header, nonce...), nonce, plaintext, aad) // @note Stored as header, nonce, ciphertext, tag.
}

// @end

// @step open
func openRecord(context string, blob []byte) ([]byte, error) {
	if len(blob) < 2+12+16 || blob[0] != version || keys[blob[1]] == nil { // @note Cheap checks first: long enough to hold a tag, a version we know, a key we have.
		return nil, errors.New("rejected")
	}
	aad := append(append([]byte{}, blob[:2]...), context...)
	return keys[blob[1]].Open(nil, blob[2:14], blob[14:], aad) // @note The tag is checked before any plaintext is returned. The header and context must be exactly what was sealed.
}

// @end

func main() {
	blob := seal(7, "row=17", []byte("PAY 100 TO ALICE"))
	plain, _ := openRecord("row=17", blob)
	fmt.Println("blob length       :", len(blob))
	fmt.Println("opened            :", string(plain))

	// @step tamper
	tampered := func(label, context string, data []byte) {
		if _, err := openRecord(context, data); err != nil {
			fmt.Printf("%-18s: rejected\n", label)
		} else {
			fmt.Printf("%-18s: accepted\n", label) // @note A failed attack would print rejected. This line is how you find out an attack worked.
		}
	}
	flipped := append([]byte{}, blob...)
	flipped[20] ^= 1 // @note One flipped bit inside the ciphertext.
	tampered("edited ciphertext", "row=17", flipped)
	tampered("moved to row=42", "row=42", blob) // @note A valid record read as if it belonged to another row.
	tampered("version set to 2", "row=17", append([]byte{2}, blob[1:]...)) // @note An unknown version is refused before any decryption.
	tampered("key id set to 8", "row=17", append([]byte{blob[0], 8}, blob[2:]...)) // @note A key id we do not hold.
	tampered("replayed", "row=17", blob) // @note The same genuine record again. GCM cannot see that it is a copy: stopping replay is the job of your own data (a counter, a date).
	// @end
	fmt.Println("two seals equal   :", bytes.Equal(seal(7, "row=17", []byte("PAY 100 TO ALICE")), blob))
}
