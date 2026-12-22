// A signed cookie with no store: the value carries the user and an expiry, and an HMAC tag from a server key proves nobody changed them.
// Go standard library only. The key is a demo value: a real one is 32 random bytes kept out of the code.
package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"regexp"
	"strconv"
	"strings"
)

var key = []byte("example.com demo key, not a secret")

func tagOf(body string) []byte {
	m := hmac.New(sha256.New, key)
	m.Write([]byte(body))
	return m.Sum(nil)
}

// @step sign
func sign(user string, expires int) string {
	body := fmt.Sprintf("%s.%d", user, expires)         // @note What the cookie says: who, and until when (seconds on the server's clock).
	return body + "." + hex.EncodeToString(tagOf(body)) // @note HMAC-SHA-256 of the body with the server's key. Only someone with the key can make a tag that fits.
}

// @end

var digits = regexp.MustCompile(`^[0-9]+$`)
var hex64 = regexp.MustCompile(`^[0-9a-f]{64}$`)

// @step verify
func verify(value string, now int) string {
	b := strings.LastIndex(value, ".") // @note Split from the right: the tag is the last piece and the expiry the one before, so a dot inside a name cannot confuse it.
	if b < 1 {
		return "none (malformed)"
	}
	a := strings.LastIndex(value[:b], ".")
	if a < 1 {
		return "none (malformed)"
	}
	user, expires, tag := value[:a], value[a+1:b], value[b+1:]
	if !digits.MatchString(expires) || !hex64.MatchString(tag) {
		return "none (malformed)"
	}
	got, _ := hex.DecodeString(tag)
	if !hmac.Equal(tagOf(value[:b]), got) {
		return "none (tampered)" // @note Compare in constant time, and before looking at anything else in the cookie.
	}
	if exp, _ := strconv.Atoi(expires); now >= exp {
		return "none (expired)" // @note A valid tag does not make an old cookie good. The expiry is inside the signed part, so it cannot be moved.
	}
	return user
}

// @end

func main() {
	cookie := sign("alice", 28800)
	fmt.Println("cookie              : " + cookie)
	fmt.Println("t=100               : " + verify(cookie, 100))
	fmt.Println("t=28799             : " + verify(cookie, 28799))
	fmt.Println("t=28800             : " + verify(cookie, 28800))
	fmt.Println("alice changed to bob: " + verify(strings.Replace(cookie, "alice", "bob", 1), 100))
	fmt.Println("expiry moved on     : " + verify(strings.Replace(cookie, ".28800.", ".99999.", 1), 100))
	fmt.Println("tag cut short       : " + verify(cookie[:len(cookie)-2], 100))
	fmt.Println("no tag at all       : " + verify("alice.28800", 100))
	fmt.Println("after logout, t=200 : " + verify(cookie, 200) + " (nothing on the server can say no before the expiry)")
}
