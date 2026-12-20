// X25519 key agreement with crypto/ecdh, then a session key made with HKDF-SHA-256 (crypto/hkdf).
package main

import (
	"bytes"
	"crypto/ecdh"
	"crypto/hkdf"
	"crypto/rand"
	"crypto/sha256"
	"fmt"
)

func main() {
	// @step generate
	curve := ecdh.X25519()
	alice, _ := curve.GenerateKey(rand.Reader) // @note A fresh secret from the operating system's random generator. A new one for every connection.
	bob, _ := curve.GenerateKey(rand.Reader)   // @note Bob does the same on his side.
	alicePublic := alice.PublicKey().Bytes()   // @note 32 bytes. This is the only thing Alice sends.
	bobPublic := bob.PublicKey().Bytes()       // @note 32 bytes from Bob.
	// @end

	// @step exchange
	bobKey, _ := curve.NewPublicKey(bobPublic)
	aliceKey, _ := curve.NewPublicKey(alicePublic)
	aliceSecret, _ := alice.ECDH(bobKey) // @note Alice's secret times Bob's public value. Go returns an error if the result is all zeros.
	bobSecret, _ := bob.ECDH(aliceKey)   // @note Bob's secret times Alice's public value gives the same 32 bytes.
	fmt.Println("agreed:", bytes.Equal(aliceSecret, bobSecret))
	// @end

	// @step derive
	info := "dh lesson v1" + string(alicePublic) + string(bobPublic) // @note A label, plus both public values, so the key is tied to this exact exchange.
	key, _ := hkdf.Key(sha256.New, aliceSecret, nil, info, 32)       // @note HKDF with SHA-256, 32 bytes out: the size of an AES-256 or ChaCha20 key. Never use the raw shared secret as a key.
	again, _ := hkdf.Key(sha256.New, bobSecret, nil, info, 32)
	fmt.Println("same key:", bytes.Equal(key, again), "length:", len(key))
	// @end

	// @step reject
	zero, _ := curve.NewPublicKey(make([]byte, 32)) // @note A hostile "public value" of 32 zero bytes. It has tiny order, so the result would be all zeros whatever Alice's secret is.
	_, err := alice.ECDH(zero)
	fmt.Println("rejected:", err != nil) // @note The library refuses. If yours does not, check the result yourself and abort when every byte is zero.
	// @end
}
