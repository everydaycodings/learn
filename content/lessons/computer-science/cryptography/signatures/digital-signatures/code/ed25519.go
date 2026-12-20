// Ed25519 with Go's standard library.
// The seed is the private key of RFC 8032 section 7.1, test 1, so the public key can be checked against the RFC. Real keys come from a random generator.
package main

import (
	"bytes"
	"crypto/ed25519"
	"encoding/hex"
	"fmt"
)

func py(b bool) string {
	if b {
		return "True"
	}
	return "False"
}

func main() {
	seed, _ := hex.DecodeString("9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60")
	message := []byte("pay Bob 5")

	// @step key
	private := ed25519.NewKeyFromSeed(seed) // @note The seed is 32 bytes. Ed25519 hashes it into the secret scalar and a second secret used to make nonces.
	public := private.Public().(ed25519.PublicKey) // @note The public key is 32 bytes too: one curve point, packed.
	fmt.Println("public key       :", hex.EncodeToString(public))
	// @end

	// @step sign
	signature := ed25519.Sign(private, message) // @note No hash to choose and no nonce to supply. Ed25519 hashes the message itself and derives the nonce from the key and the message.
	fmt.Println("signature        :", hex.EncodeToString(signature)) // @note 64 bytes: the point R (32 bytes) and the number s (32 bytes).
	fmt.Println("signed twice, same bytes:", py(bytes.Equal(ed25519.Sign(private, message), signature))) // @note The nonce is not random, so the signature is the same every time. That removes the risk of a bad random generator.
	// @end

	// @step verify
	fmt.Println("genuine message  :", py(ed25519.Verify(public, message, signature))) // @note Verify returns true or false. Always test it: ignoring it accepts every forgery.
	// @end

	// @step tamper
	fmt.Println("changed message  :", py(ed25519.Verify(public, []byte("pay Bob 50"), signature))) // @note One more character and the check fails.
	flipped := append([]byte{}, signature...)
	flipped[63] ^= 1
	fmt.Println("changed signature:", py(ed25519.Verify(public, message, flipped))) // @note One flipped bit in s fails it too.
	// @end
}
