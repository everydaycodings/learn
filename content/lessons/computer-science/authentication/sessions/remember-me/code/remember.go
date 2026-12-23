// A remember-me cookie that is split into a selector and a validator: issue it, redeem it with rotation, refuse bad ones, and catch a copy.
// Go standard library only. The "random" values are fixed so the output is the same every run; a real server uses crypto/rand.
package main

import (
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"fmt"
	"regexp"
	"strings"
)

const (
	day   = 86400
	life  = 30 * day
	grace = 10
)

var pool = []string{
	"b40fa6ad1c2d7ad2dce0e9418b48d40860b75181c377f8c65fdbfc84fbea5362",
	"a342e5d8eadd1f845348569f3f47fbd5a02e817879fcf18f897a8e2a580f7b41",
	"95b4f9fd20940abbb109b14c8c9b7648761eda4cab44648543d695ae2b76b87c",
	"d8b0ee12fd3eaeb77d3a7061852ed50401abab0d7b28be97c34dab4c09540e72",
	"e4d430c21d053694dcad7ee624c864d86255860af5e18a6db9928443ccd1e1d4",
	"64ff44a4612d352c3d2261a413b49c285bc86ad45cee4d94a617ed4edc453339",
	"193942c35ecefb34cb86c6d7cd4c1e858e0acd1e4ae96b84ad9066532ea41cbf",
}

type row struct {
	user, hash, prev string
	rotated, expires int
}

var rows = map[string]*row{} // selector -> the row the database keeps
var shape = regexp.MustCompile(`^[0-9a-f]{12}:[0-9a-f]{64}$`)

func rnd(n int) string { // n pretend-random bytes as 2n hex characters
	v := pool[0][:2*n]
	pool = pool[1:]
	return v
}

func sha(text string) string {
	h := sha256.Sum256([]byte(text))
	return hex.EncodeToString(h[:])
}

func same(a, b string) bool { return subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1 }

// @step issue
func issue(user string, now int) string {
	selector, validator := rnd(6), rnd(32)                                                     // @note The selector (12 hex characters) finds the row. The validator (64 hex characters, 256 bits) is the secret.
	rows[selector] = &row{user: user, hash: sha(validator), rotated: now, expires: now + life} // @note Only the hash of the validator is stored. A copy of this table is not a copy of any cookie.
	return selector + ":" + validator
}

// @end

// @step redeem
func redeem(value string, now int) (why, user, cookie string) {
	if !shape.MatchString(value) {
		return "malformed", "", "" // @note Wrong shape: refuse before touching the table.
	}
	parts := strings.Split(value, ":")
	selector, offered := parts[0], parts[1]
	r, ok := rows[selector]
	if !ok {
		return "unknown", "", "" // @note Never issued, or already revoked.
	}
	h := sha(offered)
	if same(h, r.hash) { // @note Constant-time compare of two hashes: the time taken says nothing about where they differ.
		if now >= r.expires {
			delete(rows, selector)
			return "expired", "", "" // @note The expiry is fixed when the cookie is issued. Rotating does not extend it.
		}
		validator := rnd(32)
		r.prev, r.hash, r.rotated = r.hash, sha(validator), now // @note Rotation: a new validator at every use. The old hash is kept for a few seconds only.
		return "ok", r.user, selector + ":" + validator
	}
	if r.prev != "" && same(h, r.prev) && now-r.rotated <= grace && now < r.expires {
		return "race", r.user, "" // @note The validator replaced a moment ago: two tabs sent the same cookie. Let this one in, give no new cookie.
	}
	delete(rows, selector) // @note A known selector with an old or invented validator. Assume the cookie was copied and end this device's token.
	return "theft", "", ""
}

// @end

func show(why, user, cookie string) string {
	switch why {
	case "ok":
		return "ok, " + user + ", new cookie " + cookie
	case "race":
		return "race, " + user + ", no new cookie"
	}
	return why
}

func main() {
	c0 := issue("alice", 0)
	fmt.Println("issue                    : cookie " + c0)
	fmt.Println("stored                   : hash " + rows[c0[:12]].hash)
	w, u, c1 := redeem(c0, day)
	fmt.Println("day 1                    : " + show(w, u, c1))
	fmt.Println("day 1 + 3 s, old cookie  : " + show(redeem(c0, day+3)))
	fmt.Println("day 2, old cookie        : " + show(redeem(c0, 2*day)) + fmt.Sprintf(", rows left %d", len(rows)))
	fmt.Println("day 2, newest cookie     : " + show(redeem(c1, 2*day)))
	fmt.Println("empty cookie             : " + show(redeem("", 0)))
	fmt.Println("not a cookie             : " + show(redeem("hello", 0)))
	fmt.Println("unknown selector         : " + show(redeem("ffffffffffff:"+strings.Repeat("0", 64), 0)))
	e := issue("alice", 0)
	fmt.Println("exactly 30 days later    : " + show(redeem(e, life)))
	f := issue("alice", 0)
	fmt.Println("wrong validator          : " + show(redeem(f[:13]+strings.Repeat("0", 64), 60)) + fmt.Sprintf(", rows left %d", len(rows)))
}
