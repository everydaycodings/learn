// Signing and verifying a webhook with Go's standard library.
package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
)

const secret = "key-4f9a2c" // In production this comes from a secrets manager, never from source code.
const tolerance = 300        // seconds a request may be old or early

// @step sign
func sign(secret string, timestamp int, body string) string {
	mac := hmac.New(sha256.New, []byte(secret)) // @note The library does the HMAC. Never write your own in production.
	fmt.Fprintf(mac, "%d.%s", timestamp, body)  // @note The timestamp is part of what is signed, so an attacker cannot change it without breaking the signature.
	return hex.EncodeToString(mac.Sum(nil))
}

// @end

func verify(secret, body string, timestamp int, signature string, now int) string {
	// @step check
	expected, _ := hex.DecodeString(sign(secret, timestamp, body)) // @note Make the signature again from exactly the bytes that arrived.
	given, err := hex.DecodeString(signature)
	if err != nil || !hmac.Equal(expected, given) { // @note hmac.Equal takes the same time wherever the two differ. A plain == could leak how many leading bytes were right.
		return "rejected: bad signature"
	}
	// @end
	// @step age
	age := now - timestamp
	if age < -tolerance || age > tolerance { // @note A genuine, correctly signed request can still be a copy sent again later. Reject anything too old.
		return "rejected: too old"
	}
	return "accepted"
	// @end
}

func main() {
	// @step demo
	body := "pay=100&to=alice"
	t := 1700000000
	sig := sign(secret, t, body)
	fmt.Println("signature :", sig)
	fmt.Println("fresh     :", verify(secret, body, t, sig, t+60))
	fmt.Println("tampered  :", verify(secret, "pay=900&to=alice", t, sig, t+60)) // @note The body changed, so the signature no longer fits.
	fmt.Println("replayed  :", verify(secret, body, t, sig, t+3600))             // @note The same genuine request an hour later. The signature is fine, the age is not.
	// @end
}
