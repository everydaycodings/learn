// Password reset: a random single-use token, stored only as a hash, with a short life, and the same reply whether or not the email exists.
// Standard library only. The token is 32 random bytes, so a fast hash is enough to store it: there is nothing to guess offline.
package main

import (
	"crypto/rand"
	"crypto/sha256"
	"fmt"
	"strings"
	"unicode/utf8"
)

const ttl = 900 // @note Fifteen minutes, our choice. OWASP says "an appropriate period" and gives no number.
const sameReply = "if that address has an account, we sent a link"

func sha256Hex(text string) string { return fmt.Sprintf("%x", sha256.Sum256([]byte(text))) }

type user struct {
	password string
	sessions map[string]bool
}
type reset struct {
	email   string
	expires int
	used    bool
}

var users = map[string]*user{"alice@example.com": {"old-record", map[string]bool{"s1": true}}} // @note The sign-in lesson's record, and one open session.
var resets = map[string]*reset{}                                                               // token hash -> reset
var outbox [][2]string

// @step request
func requestReset(email string, now int) string {
	if _, ok := users[email]; ok {
		b := make([]byte, 32) // @note 32 bytes from the operating system's secure random source: 256 bits, impossible to guess.
		rand.Read(b)
		token := fmt.Sprintf("%x", b)
		resets[sha256Hex(token)] = &reset{email, now + ttl, false} // @note The database keeps only the hash. A leaked table gives nobody a working link.
		outbox = append(outbox, [2]string{email, token})           // @note The token leaves the server once, inside the email. In production this goes to a queue, so an unknown address takes the same time.
	}
	return sameReply // @note The same words for a real and an invented address.
}

// @end

// @step redeem
func redeemReset(token, newPassword string, now int) string {
	r, ok := resets[sha256Hex(token)] // @note Look the token up by its hash. The lookup key is a hash, so how long it takes teaches an attacker nothing.
	if !ok {
		return "wrong token" // @note An unknown token and a guessed one look the same.
	}
	if r.used {
		return "used" // @note One use. A second try with the same link fails.
	}
	if now > r.expires {
		return "expired"
	}
	if utf8.RuneCountInString(newPassword) < 15 {
		return "too short, token kept" // @note The usual sign-up rules apply. A refusal does not spend the token.
	}
	r.used = true
	u := users[r.email]
	u.password = "new-record" // @note The new password is hashed as at sign-up. Here it is a stand-in.
	cleared := len(u.sessions)
	clear(u.sessions) // @note Anyone who was signed in, including a thief, is signed out.
	return fmt.Sprintf("ok, sessions cleared: %d", cleared)
}

// @end

func main() {
	fmt.Println("request alice@example.com:", requestReset("alice@example.com", 0))
	fmt.Println("request nobody@example.com:", requestReset("nobody@example.com", 0))
	token := outbox[0][1]
	fmt.Println("emails sent:", len(outbox))
	var stored string
	for k := range resets {
		stored = k
	}
	_, equal := resets[token]
	fmt.Printf("token: %d hex characters, database stores a hash: %d hex characters, equal: %s\n", len(token), len(stored), map[bool]string{true: "True", false: "False"}[equal])
	fmt.Println("wrong token:", redeemReset(strings.Repeat("0", 64), "violet-teapot-marsh-47", 60))
	fmt.Println("weak new password:", redeemReset(token, "short", 120))
	fmt.Println("good password after 5 minutes:", redeemReset(token, "violet-teapot-marsh-47", 300))
	fmt.Println("the same link again:", redeemReset(token, "violet-teapot-marsh-47", 301))
	requestReset("alice@example.com", 1000)
	fmt.Println("a new link after 16 minutes:", redeemReset(outbox[1][1], "violet-teapot-marsh-47", 1000+960))
}
