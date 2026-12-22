// HTTP Basic authentication (RFC 7617) for real: build the header, check it, then show what a captured copy gives away. Standard library only.
package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"fmt"
	"strings"
)

const user, password, realm = "alice", "lantern-5e7b", "example.com"

func same(a, b string) bool { return subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1 }

// @step header
func basicHeader(u, p string) string {
	return "Basic " + base64.StdEncoding.EncodeToString([]byte(u+":"+p)) // @note user, a colon, the password, written as base64. Base64 only turns bytes into text. It hides nothing.
}
// @end

// @step server
func parseBasic(header string) (string, string, bool) {
	if !strings.HasPrefix(header, "Basic ") {
		return "", "", false // @note No header, or another scheme: the server cannot read it.
	}
	raw, err := base64.StdEncoding.DecodeString(header[6:])
	if err != nil {
		return "", "", false // @note Bad base64.
	}
	u, p, ok := strings.Cut(string(raw), ":") // @note Split at the first colon. A user-id has no colon, so a colon in the password stays in the password.
	return u, p, ok
}

func server(header string) string {
	u, p, ok := parseBasic(header)
	if !ok {
		return `401 WWW-Authenticate: Basic realm="` + realm + `", charset="UTF-8"` // @note 401 plus a challenge: the server says which scheme to use. RFC 9110 requires this header on a 401.
	}
	if same(u, user) && same(p, password) { // @note Both parts compared in constant time.
		return "200 OK"
	}
	return "401 wrong user or password" // @note The same message for a wrong user and a wrong password, so the reply does not say which exists.
}
// @end

// @step sniff
func sniff(captured string) string {
	raw, _ := base64.StdEncoding.DecodeString(captured[6:]) // @note The attacker needs no key. Anyone who copies the header reads user:password.
	return string(raw)
}
// @end

func answer(nonce string) string {
	mac := hmac.New(sha256.New, []byte(password))
	mac.Write([]byte(realm + "|" + user + "|" + nonce))
	return hex.EncodeToString(mac.Sum(nil))
}

var spent = map[string]bool{}

// @step once
func challengeLogin(nonce, response string) string {
	if spent[nonce] {
		return "already used" // @note The same copy, sent again, meets a nonce that is already spent.
	}
	spent[nonce] = true
	if same(answer(nonce), response) {
		return "accepted"
	}
	return "bad response"
}
// @end

func main() {
	// @step demo
	sent := basicHeader(user, password)
	fmt.Println("header sent          :", sent)
	fmt.Println("no header            :", server(""))
	fmt.Println("right password       :", server(sent))
	fmt.Println("wrong password       :", server(basicHeader(user, "guess")))
	fmt.Println("read from the wire   :", sniff(sent)) // @note A captured Basic header over plain HTTP is the password.
	fmt.Println("captured, sent again :", server(sent)) // @note Replay works: the header is the same every time.
	u, p, _ := parseBasic(basicHeader(user, "a:b:c"))
	fmt.Println("password with colons :", u+"|"+p)
	cp := answer("n-7f3a9c")
	fmt.Println("challenge, first try :", challengeLogin("n-7f3a9c", cp))
	fmt.Println("challenge, copy sent :", challengeLogin("n-7f3a9c", cp)) // @note The copy gives away no password and cannot be sent again.
	// @end
}
