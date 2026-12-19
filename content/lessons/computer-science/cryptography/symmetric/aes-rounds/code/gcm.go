// AES-256-GCM with the Go standard library. No third-party packages.
package main

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"fmt"
)

func main() {
	// @step key
	// In production the key comes from a KMS or secret manager, never from source code.
	key := make([]byte, 32) // @note 32 bytes means AES-256.
	rand.Read(key)          // @note Fills the key from the operating system's CSPRNG. Since Go 1.24 this never returns an error.
	block, _ := aes.NewCipher(key) // @note Builds the raw AES block cipher from the key.
	aead, _ := cipher.NewGCM(block) // @note Wraps it in GCM mode with a 12-byte nonce and 16-byte tag.
	// @end

	message := []byte("transfer $100 to alice") // @note GCM works on bytes. Go strings are already UTF-8.
	aad := []byte("user:42")                    // @note Associated data is authenticated but NOT encrypted. Binds the message to its context.

	// @step nonce
	nonce := make([]byte, aead.NonceSize()) // @note NonceSize() is 12 for standard GCM.
	rand.Read(nonce)                        // @note A fresh random nonce for every message. Reusing one with the same key breaks GCM completely.
	// @end

	// @step encrypt
	sealed := aead.Seal(nonce, nonce, message, aad) // @note Seal appends ciphertext plus tag to its first argument, so passing the nonce there gives nonce || ciphertext || tag.
	fmt.Printf("sealed   : %x\n", sealed)           // @note This is the whole package you store or send. The nonce is not secret, only unique.
	// @end

	// @step decrypt
	n := aead.NonceSize()                                 // @note We need the nonce length to split the package.
	plain, _ := aead.Open(nil, sealed[:n], sealed[n:], aad) // @note Open verifies the tag first and only then returns the plaintext.
	fmt.Println("decrypted:", string(plain))              // @note Same text we started with, and we know nobody altered it.
	// @end

	// @step tamper
	forged := append([]byte(nil), sealed...) // @note A copy, so we can play the attacker.
	forged[n+3] ^= 1                         // @note Flip a single bit inside the ciphertext.
	if _, err := aead.Open(nil, forged[:n], forged[n:], aad); err != nil { // @note The tag no longer matches, so Open returns an error and no data.
		fmt.Println("tampered : authentication failed") // @note Never use the data after a failure. Reject the message and move on.
	}
	// @end
}
