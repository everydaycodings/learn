// P-256 key agreement with Go's standard library.
// The private keys are the ones in RFC 5903 section 8.1, so the answer can be checked against the RFC. Real keys come from a random generator.
package main

import (
	"bytes"
	"crypto/ecdh"
	"encoding/hex"
	"fmt"
)

const alicePriv = "C88F01F510D9AC3F70A292DAA2316DE544E9AAB8AFE84049C62A9C57862D1433"
const bobPriv = "C6EF9C5D78AE012A011164ACB397CE2088685D8F06BF9BE0B283AB46476BEE53"

func key(h string) *ecdh.PrivateKey {
	b, _ := hex.DecodeString(h)
	k, err := ecdh.P256().NewPrivateKey(b) // @note The private key is just a number. The library hops the generator that many times to get the public point.
	if err != nil {
		panic(err)
	}
	return k
}

func main() {
	// @step keys
	alice, bob := key(alicePriv), key(bobPriv) // @note P-256, the curve NIST standardised. ecdh.P256() picks all its numbers.
	alicePub, bobPub := alice.PublicKey(), bob.PublicKey()
	fmt.Println("alice public x:", hex.EncodeToString(alicePub.Bytes()[1:33])) // @note The standard way to send a point: 04, then x and y as 32 bytes each, 65 bytes in all.
	fmt.Println("bob public x  :", hex.EncodeToString(bobPub.Bytes()[1:33]))
	// @end

	// @step agree
	secretA, _ := alice.ECDH(bobPub) // @note Alice hops Bob's point her private-key times. Only the x coordinate comes back, 32 bytes.
	secretB, _ := bob.ECDH(alicePub) // @note Bob does the same with Alice's point and lands on the same place.
	fmt.Println("alice secret  :", hex.EncodeToString(secretA))
	fmt.Println("bob secret    :", hex.EncodeToString(secretB))
	if bytes.Equal(secretA, secretB) {
		fmt.Println("match         : True")
	} else {
		fmt.Println("match         : False")
	}
	// @end

	// @step validate
	bad := bobPub.Bytes()
	bad[64] ^= 1 // @note Change the last bit of y. The point no longer lies on the curve.
	if _, err := ecdh.P256().NewPublicKey(bad); err != nil { // @note Loading a public key checks that the point is on the curve. A good library refuses it. Code that skips this is open to the invalid-curve attack.
		fmt.Println("off-curve     : rejected")
	}
	// @end
}
