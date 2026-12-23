// Magic links: make a random token, keep only its hash, and confirm it once, in time, in the browser that asked. The Go standard library only.
// The "random" bytes of the demo are a counter that looks random, so every run prints the same text.
package main

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"fmt"
)

const ttl = 600     // a link works for 10 minutes
const maxActive = 3 // live links one account may hold
const generic = "If that address has an account, we sent a link."

var users = []string{"alice@example.com", "bob@example.com"}

func pretend(n int) []byte {
	b := make([]byte, 32)
	for j := range b {
		b[j] = byte((n*53 + j*29 + 11) % 256)
	}
	return b
}

func same(a, b string) bool { return subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1 }

// @step make
func makeToken(raw []byte) string {
	return hex.EncodeToString(raw) // @note 32 bytes from a secure random generator, written as 64 hex characters. That is 256 bits: nobody can guess it, so the token itself is the whole secret.
}

func hashToken(token string) string {
	h := sha256.Sum256([]byte(token))
	return hex.EncodeToString(h[:]) // @note The table keeps only this fingerprint. A fast hash is right here: the token is random and 256 bits long, so there is nothing to guess and a slow hash would only cost time.
}

// @end

type row struct {
	user, hash, device string
	expires            int
	used               bool
}

var rows []*row // what the server keeps
var mails []string

// @step request
func requestLink(email, device, token string, now int) string {
	known := false
	for _, u := range users {
		known = known || u == email
	}
	if !known {
		return generic // @note The same answer for an address with no account, so the form cannot be used to find out who has one. No mail is sent.
	}
	var live []*row
	for _, r := range rows {
		if r.user == email && !r.used && now < r.expires {
			live = append(live, r)
		}
	}
	if len(live) >= maxActive {
		for i, r := range rows {
			if r == live[0] { // @note A fourth link retires the oldest live one, so one account never holds many working links.
				rows = append(rows[:i], rows[i+1:]...)
				break
			}
		}
	}
	rows = append(rows, &row{email, hashToken(token), device, now + ttl, false}) // @note The device is the id from a cookie set in the browser that asked. The token itself is not stored, only its hash.
	mails = append(mails, token)
	return generic
}

// @end

func preview(token string) string { return "confirm page" } // a GET shows a page with a button and changes nothing

// @step confirm
func confirm(token, device string, now int) string {
	h := hashToken(token)
	var found *row
	for _, r := range rows {
		if same(r.hash, h) { // @note Hash what arrived and look for that hash. The compare does not stop at the first difference.
			found = r
			break
		}
	}
	if found == nil {
		return "unknown"
	}
	if found.used {
		return "already used"
	}
	if now >= found.expires {
		return "expired" // @note The link is dead from the very second its time is up.
	}
	if !same(found.device, device) {
		return "wrong device" // @note Another browser holds the link. It is refused and the link is not used up, so the real owner can still finish.
	}
	found.used = true // @note Single use. A real table does this as one UPDATE ... WHERE used = false, so two clicks at once cannot both win.
	return "signed in as " + found.user
}

// @end

func line(label string, value any) { fmt.Printf("%-27s: %v\n", label, value) }

func main() {
	fresh := make([]byte, 32)
	rand.Read(fresh)
	line("real token", fmt.Sprintf("%d hex characters, 256 bits", len(makeToken(fresh))))
	t1 := makeToken(pretend(1))
	line("token, first 16", t1[:16])
	line("stored hash, first 16", hashToken(t1)[:16])
	line("request, alice", requestLink("alice@example.com", "d-4f2a", t1, 0))
	line("request, nobody", requestLink("nobody@example.com", "d-1", makeToken(pretend(8)), 0))
	line("mails sent", len(mails))
	state := "still unused"
	if rows[0].used {
		state = "used"
	}
	line("scanner GET", preview(t1)+", link "+state)
	line("alice POST", confirm(t1, "d-4f2a", 30))
	line("alice POST again", confirm(t1, "d-4f2a", 31))
	rows = nil
	t2 := makeToken(pretend(2))
	requestLink("alice@example.com", "d-4f2a", t2, 100)
	line("other browser", confirm(t2, "d-9b11", 110))
	line("right browser after", confirm(t2, "d-4f2a", 111))
	rows = nil
	t3 := makeToken(pretend(3))
	requestLink("alice@example.com", "d-4f2a", t3, 200)
	line("ten minutes late", confirm(t3, "d-4f2a", 800))
	line("never issued", confirm(makeToken(pretend(9)), "d-4f2a", 5))
	rows = nil
	var tokens []string
	for i, n := range []int{4, 5, 6, 7} {
		t := makeToken(pretend(n))
		tokens = append(tokens, t)
		requestLink("alice@example.com", "d-4f2a", t, i)
	}
	line("live after 4 requests", len(rows))
	line("oldest of the four", confirm(tokens[0], "d-4f2a", 5))
}
