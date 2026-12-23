// Per-session CSRF tokens: a stored token checked in constant time, and a signed double-submit token bound to the session with HMAC-SHA-256.
// Go standard library only. The key and the counter are demo values: a real key is 32 random bytes kept out of the code.
package main

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"fmt"
	"regexp"
	"strings"
)

var key = []byte("example.com csrf demo key, not a secret")

const alice = "2a35404b56616c77828d98a3aeb9c4cf"
const bob = "4f5a65707b86919ca7b2bdc8d3dee9f4"

// a counter that looks random, so that every run prints the same text
func demoToken(n int) string {
	var b strings.Builder
	for j := 0; j < 16; j++ {
		fmt.Fprintf(&b, "%02x", (n*53+j*7+3)%256)
	}
	return b.String()
}

func same(a, b string) bool {
	return subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1
}

var tokens = map[string]string{}
var counter = 0

// @step issue
func issue(sid string) string {
	if _, ok := tokens[sid]; !ok {
		counter++
		tokens[sid] = demoToken(counter) // @note A real server fills 16 bytes from crypto/rand and writes them as hex: 128 bits. One token per session, so every form and script on the page can use it.
	}
	return tokens[sid]
}

// @end

// @step check
func check(sid string, submitted *string) string {
	want, ok := tokens[sid]
	if !ok {
		return "refused (no token for this session)"
	}
	if submitted == nil || *submitted == "" {
		return "refused (token missing)" // @note Missing and empty are refused before comparing. Two empty strings are equal, and that must never count as a pass.
	}
	if same(want, *submitted) { // @note Constant time: the comparison does not stop at the first wrong character, so the response time says nothing about how much of a guess was right.
		return "accepted"
	}
	return "refused (wrong token)"
}

// @end

func field(s string) string { return fmt.Sprintf("%d:%s", len(s), s) }

// @step sign
func tagOf(sid, r string) string {
	m := hmac.New(sha256.New, key)
	m.Write([]byte(field(sid) + field(r))) // @note HMAC-SHA-256 over the session id and the random value. Each field has its length in front, so moving a character from one to the other changes the bytes.
	return hex.EncodeToString(m.Sum(nil))
}

func signToken(sid, r string) string {
	return r + "." + tagOf(sid, r) // @note The token is the random value, a dot and the tag. It goes in a cookie and in the form, and nothing is stored on the server.
}

// @end

var shape = regexp.MustCompile(`^([0-9a-f]{32})\.([0-9a-f]{64})$`)

// @step verify-signed
func checkSigned(sid, cookie, submitted string) string {
	if sid == "" {
		return "refused (no session)"
	}
	if cookie == "" || submitted == "" {
		return "refused (token missing)"
	}
	if !same(cookie, submitted) {
		return "refused (cookie and field differ)" // @note The cookie and the field must agree, as in the plain double-submit. This alone is not enough.
	}
	m := shape.FindStringSubmatch(submitted)
	if m == nil {
		return "refused (malformed token)"
	}
	if !same(tagOf(sid, m[1]), m[2]) { // @note The server computes the tag for this session itself. A planted value, or a token made for another session, has no tag that fits.
		return "refused (tag does not fit this session)"
	}
	return "accepted"
}

// @end

func checkNaive(cookie, submitted string) string {
	if cookie != "" && same(cookie, submitted) {
		return "accepted (the cookie and the field agree, so anyone who can set a cookie passes)"
	}
	return "refused"
}

func row(label, value string) { fmt.Printf("%-22s: %s\n", label, value) }

func main() {
	a := issue(alice)
	row("issue alice", a)
	again := "different token"
	if issue(alice) == a {
		again = "same token"
	}
	row("issue alice again", again)
	row("issue bob", issue(bob))
	buf := make([]byte, 16)
	rand.Read(buf)
	row("real generator", fmt.Sprintf("%d hex characters", len(hex.EncodeToString(buf))))
	ptr := func(s string) *string { return &s }
	bobTok := tokens[bob]
	row("right token", check(alice, &a))
	row("no token", check(alice, nil))
	row("empty string", check(alice, ptr("")))
	row("wrong token", check(alice, ptr(demoToken(9))))
	row("bob's token", check(alice, &bobTok))
	row("one character changed", check(alice, ptr("g"+a[1:])))
	row("no session", check(strings.Repeat("f", 32), &a))
	signed := signToken(alice, demoToken(7))
	row("signed token", signed)
	row("signed, right", checkSigned(alice, signed, signed))
	row("signed, bob's session", checkSigned(bob, signed, signed))
	row("signed, planted cookie", checkSigned(alice, "planted", "planted"))
	row("signed, field changed", checkSigned(alice, signed, signed[:len(signed)-1]+"0"))
	row("signed, nothing sent", checkSigned(alice, signed, ""))
	row("naive, planted cookie", checkNaive("planted", "planted"))
}
