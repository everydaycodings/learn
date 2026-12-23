// Codes by text message, done carefully: an unbiased six-digit code, only a keyed hash stored, expiry, tries, single use and resend limits.
// Time and random bytes are passed in, so every run prints the same lines. Standard library only.
package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"fmt"
	"strings"
)

const (
	MOD      = 1000000
	TTL      = 300  // seconds a code lives
	TRIES    = 3    // wrong answers allowed per code
	GAP      = 30   // seconds between two sends
	PER_HOUR = 3    // sends allowed in any hour
	LIMIT32  = (1 << 32) / MOD * MOD // 4294000000
)

var KEY, _ = hex.DecodeString("9f2c61d0a47be83512c7e0f94a1d6b38e5027fc3b8a94d160e75c2a3f1b08d47") // the server's secret, never sent to a phone

// @step bias
func chances(values uint64, code uint64) uint64 {
	n := values / MOD // @note How many of `values` equally likely inputs end on `code` after % 1000000.
	if code < values%MOD {
		n++
	}
	return n
}

func unbiasedCode(data []byte) (string, bool) {
	for i := 0; i+4 <= len(data); i += 4 {
		v := uint64(binary.BigEndian.Uint32(data[i : i+4]))
		if v < LIMIT32 {
			return fmt.Sprintf("%06d", v%MOD), true // @note Below the limit, every code has exactly the same number of inputs.
		}
	}
	return "", false // @note Every block was thrown away. The caller must supply more random bytes.
}

// @end

// @step issue
type Rec struct {
	hash    string
	expires int
	tries   int
	used    bool
}

type Acct struct {
	user  string
	sends []int
	rec   *Rec
}

func hashCode(user, code string) string {
	m := hmac.New(sha256.New, KEY) // @note Keyed, because a bare hash of six digits can be undone in a million tries.
	m.Write([]byte(user + ":" + code))
	return hex.EncodeToString(m.Sum(nil))
}

func issue(a *Acct, now int, data []byte) (string, string) {
	if len(a.sends) > 0 && now-a.sends[len(a.sends)-1] < GAP { // @note Resend limits protect the user's phone and your SMS bill.
		return "too-soon", ""
	}
	recent := 0
	for _, t := range a.sends {
		if now-t < 3600 {
			recent++
		}
	}
	if recent >= PER_HOUR {
		return "limit", ""
	}
	code, ok := unbiasedCode(data)
	if !ok {
		return "need-more-bytes", ""
	}
	a.sends = append(a.sends, now)
	a.rec = &Rec{hashCode(a.user, code), now + TTL, TRIES, false} // @note Only the hash, the expiry and the counters are stored. The code itself goes to the SMS provider and is forgotten.
	return "sent", code
}

// @end

// @step check
func check(a *Acct, typed string, now int) string {
	r := a.rec
	typed = strings.TrimSpace(typed)
	if typed == "" {
		return "empty" // @note An empty answer is refused without spending a try.
	}
	if r == nil {
		return "no-code"
	}
	if r.used {
		return "used" // @note Single use: a code that worked once never works again.
	}
	if now >= r.expires {
		return "expired" // @note The code is dead at its expiry second, not one second later.
	}
	if r.tries <= 0 {
		return "too-many-tries" // @note Checked before the comparison, so a locked code cannot confirm a guess.
	}
	if hmac.Equal([]byte(hashCode(a.user, typed)), []byte(r.hash)) {
		r.used = true
		return "accepted"
	}
	r.tries-- // @note A wrong answer costs one try.
	return "wrong"
}

// @end

// @step demo
func show(label, value string) { fmt.Printf("%-24s : %s\n", label, value) }

func acct() *Acct { return &Acct{user: "alice"} }

func main() {
	ff := []byte{255, 255, 255, 255}
	b1 := append(append([]byte{}, ff...), 42, 92, 145, 7) // the first block is thrown away, the second makes the code
	b2 := []byte{17, 200, 3, 99}
	b3 := []byte{5, 5, 5, 5}

	show("24-bit naive, code 000000", fmt.Sprintf("%d chances", chances(1<<24, 0)))
	show("24-bit naive, code 999999", fmt.Sprintf("%d chances", chances(1<<24, 999999)))
	show("32-bit naive, code 000000", fmt.Sprintf("%d chances", chances(1<<32, 0)))
	show("32-bit naive, code 999999", fmt.Sprintf("%d chances", chances(1<<32, 999999)))
	c, ok := unbiasedCode(ff)
	if !ok {
		c = "none, ask for more bytes"
	}
	show("block ffffffff", c)
	c, _ = unbiasedCode(b1)
	show("blocks ffffffff 2a5c9107", c)

	a := acct()
	res, first := issue(a, 1000, b1)
	show("send at 1000", fmt.Sprintf("%s, code %s", res, first))
	show("stored hash", a.rec.hash[:16]+"...")
	show("stored expiry and tries", fmt.Sprintf("%d and %d", a.rec.expires, a.rec.tries))
	res, _ = issue(a, 1010, b2)
	show("resend at 1010", res)
	res, second := issue(a, 1040, b2)
	show("resend at 1040", fmt.Sprintf("%s, code %s", res, second))
	res, third := issue(a, 1100, b3)
	show("resend at 1100", fmt.Sprintf("%s, code %s", res, third))
	res, _ = issue(a, 1200, b3)
	show("resend at 1200", res)
	show("first code at 1110", check(a, first, 1110)) // @note Each send replaces the stored record, so earlier codes stop working.
	show("empty answer", check(a, "  ", 1110))
	show("tries left", fmt.Sprint(a.rec.tries))
	show("newest code", check(a, third, 1111))
	show("same code again", check(a, third, 1112))

	b := acct()
	_, sentB := issue(b, 2000, b2)
	var out []string
	for n := 1; n <= 3; n++ {
		out = append(out, check(b, fmt.Sprintf("00000%d", n), 2010))
	}
	show("three wrong answers", strings.Join(out, ", "))
	show("right code after them", check(b, sentB, 2020))

	cc := acct()
	_, sentC := issue(cc, 3000, b2)
	show("one second before expiry", check(cc, sentC, 3299))
	d := acct()
	issue(d, 3000, b2)
	show("at the expiry second", check(d, sentC, 3300))
}

// @end
