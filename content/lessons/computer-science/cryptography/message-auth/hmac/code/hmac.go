// HMAC-SHA-256 from scratch, on top of Go's own SHA-256.
package main

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
)

const block = 64 // SHA-256 reads its input 64 bytes at a time

// @step key
func keyBlock(key []byte) []byte {
	if len(key) > block {
		h := sha256.Sum256(key) // @note A key longer than one block is hashed down to 32 bytes first.
		key = h[:]
	}
	out := make([]byte, block) // @note A new slice is filled with zero bytes.
	copy(out, key)             // @note The key goes at the front, and the zeros after it fill the block to exactly 64 bytes.
	return out
}

// @end

// @step pads
const ipad, opad = 0x36, 0x5c // @note Two fixed bytes from the standard. They make the inner and outer keys differ.

func xorWith(b []byte, pad byte) []byte {
	out := make([]byte, len(b))
	for i := range b {
		out[i] = b[i] ^ pad // @note XOR every byte of the 64-byte key block with one pad byte.
	}
	return out
}

// @end

func hmacSha256(key, msg []byte) []byte {
	k := keyBlock(key)
	// @step inner
	inner := sha256.Sum256(append(xorWith(k, ipad), msg...)) // @note First pass: hash (key XOR ipad) followed by the message.
	// @end
	// @step outer
	tag := sha256.Sum256(append(xorWith(k, opad), inner[:]...)) // @note Second pass: hash (key XOR opad) followed by the first result. This is the tag.
	return tag[:]
	// @end
}

// @step verify
func verify(key, msg, tag []byte) bool {
	expected := hmacSha256(key, msg) // @note The receiver makes the tag again from the message it received.
	diff := len(expected) ^ len(tag)
	for i := 0; i < len(expected) && i < len(tag); i++ {
		diff |= int(expected[i] ^ tag[i]) // @note Collect every difference instead of stopping at the first, so the time does not reveal where they differ.
	}
	return diff == 0
}

// @end

func verdict(ok bool) string {
	if ok {
		return "accepted"
	}
	return "rejected"
}

func main() {
	// @step demo
	key := []byte("key-4f9a2c")
	msg := []byte("pay=100&to=alice")
	tag := hmacSha256(key, msg)
	fmt.Println("tag      :", hex.EncodeToString(tag))
	rfc := hex.EncodeToString(hmacSha256([]byte("Jefe"), []byte("what do ya want for nothing?"))) // @note RFC 4231 test case 2.
	if rfc == "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843" {
		fmt.Println("rfc 4231 : ok")
	} else {
		fmt.Println("rfc 4231 : WRONG")
	}
	fmt.Println("genuine  :", verdict(verify(key, msg, tag)))
	fmt.Println("changed  :", verdict(verify(key, []byte("pay=900&to=alice"), tag))) // @note One character differs, so the tag no longer fits.
	// @end
}
