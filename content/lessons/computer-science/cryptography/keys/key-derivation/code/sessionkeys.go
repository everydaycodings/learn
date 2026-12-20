// Session keys: two direction keys and a nonce base from one shared secret, with Go's crypto/hkdf (Go 1.24 and later).
package main

import (
	"bytes"
	"crypto/hkdf"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
)

var secret, _ = hex.DecodeString("9f2e7c41d0b86a35e1f4083c7a95d2b64c81e07fa3592d6bb0c4178e3a5f9d02") // the 32 bytes both sides agreed on
var salt = []byte("salt-8e31c2a7d4")                                                                  // public; in real use fresh and random, or the handshake's own values

// @step library
func derive(secret, salt []byte, label string, length int) []byte {
	key, _ := hkdf.Key(sha256.New, secret, salt, label, length) // @note The library does extract and expand. The label (info) says what the bytes are for.
	return key
}

func sessionKeys(secret []byte) [][]byte {
	return [][]byte{
		derive(secret, salt, "example v1 client to server key", 32), // @note One label per job: the client's sending key,
		derive(secret, salt, "example v1 server to client key", 32),  // @note the server's sending key,
		derive(secret, salt, "example v1 nonce base", 12),            // @note and 12 bytes to build nonces from.
	}
}

// @end

func tag(key []byte, msg string) []byte {
	m := hmac.New(sha256.New, key)
	m.Write([]byte(msg))
	return m.Sum(nil)
}

func accepts(key []byte, msg string, t []byte) bool { return hmac.Equal(tag(key, msg), t) }

func word(ok bool, yes, no string) string {
	if ok {
		return yes
	}
	return no
}

func main() {
	// @step derive
	keys := sessionKeys(secret)
	c2s, s2c, nonce := keys[0], keys[1], keys[2]
	fmt.Println("c2s                      :", hex.EncodeToString(c2s))
	fmt.Println("s2c                      :", hex.EncodeToString(s2c))
	fmt.Println("nonce base               :", hex.EncodeToString(nonce))
	// @end

	// @step agree
	other := sessionKeys(append([]byte{}, secret...)) // @note The other side has its own copy of the secret and runs the same code. Nothing else is sent.
	same := bytes.Equal(other[0], c2s) && bytes.Equal(other[1], s2c) && bytes.Equal(other[2], nonce)
	fmt.Println("other side agrees        :", word(same, "yes", "no"))
	fmt.Println("c2s equals s2c           :", word(bytes.Equal(c2s, s2c), "yes", "no")) // @note Different labels, so the two directions never share a key.
	// @end

	// @step reflect
	msg := "pay=100&to=alice"
	sent := tag(c2s, msg) // @note The client's message, sealed with the client's sending key. An attacker records it and sends it back to the client.
	fmt.Println("reflected, one key       :", word(accepts(c2s, msg, sent), "accepted", "rejected")) // @note If one key served both directions, the client would check it with that key and accept its own message.
	fmt.Println("reflected, two keys      :", word(accepts(s2c, msg, sent), "accepted", "rejected")) // @note The client checks incoming messages with the server's key, so its own seal fails.
	// @end

	// @step wrong
	flipped := append([]byte{}, secret...)
	flipped[0] ^= 1 // @note One bit of the secret changed.
	w := sessionKeys(flipped)
	allDiffer := !bytes.Equal(w[0], c2s) && !bytes.Equal(w[1], s2c) && !bytes.Equal(w[2], nonce)
	fmt.Println("one bit flipped, all differ:", word(allDiffer, "yes", "no"))
	// @end

	// @step files
	mainKey, _ := hex.DecodeString("c3a1f07d52e9b68410dc9a2f7be3145d8e60a9c7f2b4351d0e8a6c93b7f2d541")
	saltA, _ := hex.DecodeString("1d4be07a93c52f68a0e1b7d34c9f5028")
	saltB, _ := hex.DecodeString("e8f25a0c71b39d46c2a8e5f01b7d3694")
	keyA := derive(mainKey, saltA, "file key v1", 32) // @note A fresh key for each file: the main key, a random salt stored beside the file, and a fixed label.
	keyB := derive(mainKey, saltB, "file key v1", 32)
	fmt.Println("file key A               :", hex.EncodeToString(keyA))
	fmt.Println("file key B               :", hex.EncodeToString(keyB))
	fmt.Println("file A again             :", word(bytes.Equal(derive(mainKey, saltA, "file key v1", 32), keyA), "same key", "different")) // @note Opening the file later: read the salt, derive again.
	// @end
}
