// Email codes and the rest of the checks: a six-digit code with a tries limit, a keyed hash, a send limit and a safe "next" address. The Go standard library only.
// The "random" bytes of the demo are fixed, so every run prints the same text.
package main

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"fmt"
	"strings"
)

const ttl = 600     // a code works for 10 minutes
const tries = 5     // wrong guesses before the code is locked
const sendLimit = 3 // mails per address in one window
const sendWindow = 3600
const alice = "alice@example.com"

var serverKey = []byte("magic-demo-key") // lives in server config, never in the table

// @step code
func makeCode(four []byte) string {
	return fmt.Sprintf("%06d", binary.BigEndian.Uint32(four)%1000000) // @note Four random bytes make a number up to about 4.3 billion. Taking it modulo a million leaves a code of six digits. The leftover bias is under 0.0003 percent.
}

func macCode(user, code string) string {
	m := hmac.New(sha256.New, serverKey)
	m.Write([]byte(user + "|" + code))
	return hex.EncodeToString(m.Sum(nil)) // @note A keyed hash (HMAC). A plain hash of a six-digit code would be cracked in under a second from a stolen table. This one needs a key that is not in the table.
}

// @end

var row struct {
	user, mac     string
	expires, used int
	tries         int
}

func issue(user string, four []byte, now int) string {
	code := makeCode(four)
	row.user, row.mac, row.expires, row.tries, row.used = user, macCode(user, code), now+ttl, 0, 0
	return code
}

// @step check
func check(user, guess string, now int) string {
	if row.user != user {
		return "unknown"
	}
	if row.used == 1 {
		return "already used"
	}
	if now >= row.expires {
		return "expired"
	}
	if row.tries >= tries {
		return "locked" // @note After five wrong guesses even the right code is refused. Only a new code, with a new count, starts over.
	}
	if hmac.Equal([]byte(row.mac), []byte(macCode(user, guess))) {
		row.used = 1 // @note Single use, as with a link.
		return "signed in as " + user
	}
	row.tries++ // @note Every wrong guess is counted before the answer is given.
	if row.tries >= tries {
		return "wrong, locked"
	}
	return fmt.Sprintf("wrong, %d left", tries-row.tries)
}

// @end

var sent []int

// @step limits
func allowSend(now int) bool {
	var recent []int
	for _, t := range sent {
		if now-t < sendWindow { // @note Only sends from the last hour count.
			recent = append(recent, t)
		}
	}
	sent = recent
	if len(sent) >= sendLimit {
		return false
	}
	sent = append(sent, now)
	return true
}

func safeNext(next string) string {
	if len(next) == 0 || len(next) > 200 {
		return "/"
	}
	if next[0] != '/' || (len(next) > 1 && (next[1] == '/' || next[1] == '\\')) {
		return "/" // @note Only a path on this site: one slash, then not a second slash or a backslash. Browsers read //evil.example and /\evil.example as another site.
	}
	for i := 0; i < len(next); i++ {
		if next[i] < 0x20 || next[i] == 0x7f {
			return "/" // @note Browsers delete tabs and line breaks inside an address, so /(tab)/evil.example becomes //evil.example. Control characters are refused.
		}
	}
	return next
}

// @end

func line(label string, value any) { fmt.Printf("%-27s: %v\n", label, value) }

func sha(s string) string {
	h := sha256.Sum256([]byte(s))
	return hex.EncodeToString(h[:])
}

func main() {
	fresh := make([]byte, 4)
	rand.Read(fresh)
	line("real code", fmt.Sprintf("%d digits, 1000000 possible", len(makeCode(fresh))))
	four := []byte{0x1a, 0x2b, 0x3c, 0x4d}
	code := issue(alice, four, 0)
	line("code", code)
	line("stored (hmac, first 16)", row.mac[:16])
	for _, g := range []string{"000000", "000001", "000002", "000003", "000004"} {
		line("guess "+g, check(alice, g, 10))
	}
	line("right code, now", check(alice, code, 11))
	line("chance in 5 tries", fmt.Sprintf("%d in %d", tries, 1000000))
	issue(alice, four, 20)
	line("new code, right", check(alice, code, 21))
	line("same code again", check(alice, code, 22))
	issue(alice, four, 30)
	line("code, 10 minutes late", check(alice, code, 630))
	var outs []string
	for _, t := range []int{0, 10, 20, 30} {
		if allowSend(t) {
			outs = append(outs, "sent")
		} else {
			outs = append(outs, "refused")
		}
	}
	line("sends at 0, 10, 20, 30", strings.Join(outs, ", "))
	again := "refused"
	if allowSend(3601) {
		again = "sent"
	}
	line("send again at 3601", again)
	cases := [][2]string{{"a path", "/settings"}, {"a path with a query", "/a?b=1"}, {"another site", "https://evil.example/"}, {"two slashes", "//evil.example"}, {"slash then backslash", "/\\evil.example"}, {"slash, tab, slash", "/\t/evil.example"}, {"a line break inside", "/ok\r\nSet-Cookie: x=1"}, {"empty", ""}}
	for _, c := range cases {
		line("next, "+c[0], safeNext(c[1]))
	}
	plain := sha(alice + "|" + code)
	n := 0
	for sha(fmt.Sprintf("%s|%06d", alice, n)) != plain {
		n++
	}
	line("stolen table, plain hash", fmt.Sprintf("code %06d found after %d guesses", n, n+1))
	keyed := 0
	for i := 0; i < 1000000; i++ {
		if sha(fmt.Sprintf("%s|%06d", alice, i)) == row.mac {
			keyed++
		}
	}
	line("stolen table, keyed hash", fmt.Sprintf("%d matches in 1000000 guesses, no key", keyed))
}
