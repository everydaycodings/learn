// The same message encoded, hashed and encrypted with the Go standard library.
package main

import (
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"fmt"
)

func gcm(key []byte) cipher.AEAD {
	block, _ := aes.NewCipher(key)
	aead, _ := cipher.NewGCM(block)
	return aead
}

// @step encrypt
// Only the demo below calls this with a nonce it chose itself. Real code calls seal.
func sealWithNonce(key, nonce, plain []byte) []byte {
	return gcm(key).Seal(append([]byte{}, nonce...), nonce, plain, nil) // @note Seal appends ciphertext and a 16-byte tag after the nonce. AES-GCM checks the tag when it decrypts.
}

// @end

// @step nonce
func seal(key, plain []byte) []byte {
	nonce := make([]byte, 12) // @note A fresh random 12-byte nonce for every message. This is the function real code uses.
	rand.Read(nonce)          // @note Since Go 1.24 this fills the slice and never fails.
	return sealWithNonce(key, nonce, plain)
}

// @end

// @step open
func unseal(key, blob []byte) []byte {
	plain, err := gcm(key).Open(nil, blob[:12], blob[12:], nil) // @note Needs the right key, and the tag must match, or it returns an error and no data.
	if err != nil {
		return nil
	}
	return plain
}

// @end

func main() {
	message := []byte("Hi Bob")

	// @step encode
	encoded := base64.StdEncoding.EncodeToString(message)         // @note Encoding: a different spelling of the same bytes. There is no key anywhere.
	decoded, _ := base64.StdEncoding.Strict().DecodeString(encoded) // @note Anyone can undo it. Strict() also refuses leftover non-zero bits.
	// @end

	// @step hash
	sum := sha256.Sum256(message) // @note Hashing: 32 bytes written as 64 hex characters. There is no function that goes back.
	// @end

	// @step show
	key := make([]byte, 16)
	for i := range key {
		key[i] = byte(i) // @note A demo key, printed on this page, so it protects nothing. Real keys come from a secure random generator.
	}
	fixedNonce := make([]byte, 12)
	fixedNonce[11] = 1 // @note Fixed ONLY so the output below is the same every run. Never choose nonces like this in real code.
	fmt.Println("message    :", string(message))
	fmt.Println("encoded    :", encoded)
	fmt.Println("decoded    :", string(decoded), "(no key needed)")
	fmt.Printf("hashed     : %x\n", sum)
	again := sha256.Sum256(message)
	fmt.Println("hash again :", map[bool]string{true: "same", false: "different"}[again == sum])
	blob := sealWithNonce(key, fixedNonce, message)
	fmt.Printf("encrypted  : %x\n", blob)
	fmt.Println("right key  :", string(unseal(key, blob)))
	fmt.Println("wrong key  :", map[bool]string{true: "rejected", false: "opened"}[unseal(make([]byte, 16), blob) == nil])
	fmt.Println("two real seals differ :", map[bool]string{true: "no", false: "yes"}[bytes.Equal(seal(key, message), seal(key, message))])
	// @end
}
