// RSA-OAEP with the Go standard library. No third-party packages.
package main

import (
	"bytes"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"fmt"
)

func main() {
	// @step keys
	priv, _ := rsa.GenerateKey(rand.Reader, 3072) // @note 3072-bit modulus. The public exponent is fixed at 65537, the value nearly everyone uses.
	pub := &priv.PublicKey                        // @note The half you can hand to anyone.
	hash := sha256.New()                          // @note OAEP uses this hash for both its checksum and its mask function.
	// @end

	message := []byte("attack at dawn") // @note RSA locks only a short message: at most 3072/8 - 2*32 - 2 = 318 bytes here. Real systems lock a random key, not a document.

	// @step encrypt
	ciphertext, _ := rsa.EncryptOAEP(hash, rand.Reader, pub, message, nil) // @note Needs only the public key. OAEP adds fresh random bytes first, so every run gives a different result. The last argument is an optional label.
	fmt.Println("ciphertext bytes:", len(ciphertext))                      // @note Always as long as the modulus: 384 bytes for 3072 bits.
	// @end

	// @step decrypt
	plain, _ := rsa.DecryptOAEP(hash, nil, priv, ciphertext, nil) // @note Needs the private key. Unlocking undoes the power, then OAEP checks its own structure.
	fmt.Println("decrypted:", string(plain))
	// @end

	// @step fresh
	again, _ := rsa.EncryptOAEP(hash, rand.Reader, pub, message, nil)                                                    // @note The same message under the same key...
	fmt.Println("same ciphertext twice:", map[bool]string{true: "True", false: "False"}[bytes.Equal(ciphertext, again)]) // @note ...gives a different ciphertext. Textbook RSA would give an identical one.
	// @end

	// @step tamper
	forged := append([]byte{}, ciphertext...)
	forged[10] ^= 1                                                          // @note Flip one bit of the ciphertext.
	if _, err := rsa.DecryptOAEP(hash, nil, priv, forged, nil); err != nil { // @note The library returns one error for every kind of failure, so the caller cannot tell which check failed.
		fmt.Println("tampered: rejected") // @note Never tell the sender why. Different messages for different failures are what padding oracle attacks feed on.
	}
	// @end
}
