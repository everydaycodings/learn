// Challenge-response login with HMAC-SHA-256: alice proves she knows a secret without sending it, and a copy of her answer is refused.
package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"slices"
)

const site = "example.com"
const secret = "lantern-5e7b" // shared by alice and the server; in real life it comes from a secrets store

// @step respond
func respond(key, user, nonce string) string {
	text := site + "|" + user + "|" + nonce // @note The answer covers the site, the user and the nonce, so it cannot be reused for another site, user or login.
	mac := hmac.New(sha256.New, []byte(key))
	mac.Write([]byte(text))
	return hex.EncodeToString(mac.Sum(nil)) // @note A keyed fingerprint of that text. Only someone with the secret can make it, and the secret itself is never sent.
}
// @end

var issued = []string{"n-7f3a9c", "n-2d81e4"} // nonces the server handed out
var used []string

// @step verify
func verify(user, nonce, response string) string {
	if !slices.Contains(issued, nonce) {
		return "unknown challenge" // @note A nonce the server never issued: nothing to check against.
	}
	if slices.Contains(used, nonce) {
		return "already used" // @note Each challenge works once. A copied answer arrives with a nonce that is already spent.
	}
	used = append(used, nonce) // @note Spend it before comparing, so a wrong answer also uses up the challenge.
	expected := respond(secret, user, nonce) // @note The server makes the answer itself from the secret it holds.
	if !hmac.Equal([]byte(expected), []byte(response)) { // @note A comparison that takes the same time wherever the two differ, so timing leaks nothing.
		return "bad response"
	}
	return "accepted"
}
// @end

func main() {
	// @step demo
	fmt.Println("challenge text     :", site+"|alice|n-7f3a9c")
	answer := respond(secret, "alice", "n-7f3a9c")
	fmt.Println("response           :", answer)
	fmt.Println("first login        :", verify("alice", "n-7f3a9c", answer))
	fmt.Println("same answer again  :", verify("alice", "n-7f3a9c", answer)) // @note An attacker who copied the answer from the network gets refused.
	fmt.Println("answer 1 on nonce 2:", verify("alice", "n-2d81e4", answer)) // @note The answer fits only the nonce it was made for.
	fmt.Println("never issued       :", verify("alice", "n-c05b17", respond(secret, "alice", "n-c05b17")))
	// @end
}
