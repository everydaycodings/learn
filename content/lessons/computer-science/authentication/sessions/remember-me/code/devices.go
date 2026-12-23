// The devices page and the break-it lab: list remembered devices, revoke one or all, change the password, see what a leaked table gives, and compare rotation on and off.
// Go standard library only. The "random" values are fixed so the output is the same every run; a real server uses crypto/rand.
package main

import (
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"fmt"
	"regexp"
	"sort"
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
	"77b494255f694ee6d7f073180bab9ac1e5b3f006109e6a8a1fc26b81a7e3fff1",
	"2010d060bdfed948dc572c1ace52581fad3e51986148e843be01054140d619b2",
	"8f19286009685b8bf72997480909f7145ab3c62de1354f8e6b312db3a9971693",
	"f288cffd0603821f0ecf4c4a20ec976d58fff4d4c5c76f7d9ff98ac5ea920906",
	"47ffdde7fe4c7c7777b042cdbad5406987f258a197f8920963fb98cd057f7a68",
	"7e7a3c52bb7249cc0fada06748dfa5bdba704ab7973fb211bd1c469b0346bbf3",
	"277ee9e56cb227988278277f432cb56925d45af709ec248de26cdcac5c37eb7f",
	"829da741aa7a2f50df89a0180d1169aac1f03cbfcc02b382ef0a2aee5b4c0376",
	"ee08eb502006828b34e2b2d4b0cb6c11bc054ff0cef708511e7023ee0d4da74d",
}

type row struct {
	user, device, hash, prev string
	rotated, used, expires   int
}

var rows = map[string]*row{} // selector -> the row the database keeps
var shape = regexp.MustCompile(`^[0-9a-f]{12}:[0-9a-f]{64}$`)
var rotate = true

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

func issue(user, device string, now int) string {
	selector, validator := rnd(6), rnd(32)
	rows[selector] = &row{user: user, device: device, hash: sha(validator), rotated: now, used: now, expires: now + life}
	return selector + ":" + validator
}

func redeem(value string, now int) (why, user, cookie string) {
	if !shape.MatchString(value) {
		return "malformed", "", ""
	}
	parts := strings.Split(value, ":")
	selector, offered := parts[0], parts[1]
	r, ok := rows[selector]
	if !ok {
		return "unknown", "", ""
	}
	h := sha(offered)
	if same(h, r.hash) {
		if now >= r.expires {
			delete(rows, selector)
			return "expired", "", ""
		}
		r.used = now
		if !rotate {
			return "ok", r.user, ""
		}
		validator := rnd(32)
		r.prev, r.hash, r.rotated = r.hash, sha(validator), now
		return "ok", r.user, selector + ":" + validator
	}
	if r.prev != "" && same(h, r.prev) && now-r.rotated <= grace && now < r.expires {
		return "race", r.user, ""
	}
	delete(rows, selector)
	return "theft", "", ""
}

// @step devices
func devices(user string) []string {
	var mine []string
	for s, r := range rows {
		if r.user == user {
			mine = append(mine, s)
		}
	}
	sort.Slice(mine, func(i, j int) bool { // @note Most recently used first.
		a, b := rows[mine[i]], rows[mine[j]]
		return a.used > b.used || (a.used == b.used && mine[i] < mine[j])
	})
	var out []string
	for _, s := range mine {
		r := rows[s]
		out = append(out, fmt.Sprintf("  %-7s %s  last used day %d, expires day %d", r.device, s, r.used/day, r.expires/day)) // @note Name, selector and times. The hash and the validator are never listed.
	}
	return out
}

// @end

// @step revoke
func revoke(user, selector string) bool {
	r, ok := rows[selector]
	if !ok || r.user != user { // @note A user may only revoke a row that is theirs. Without this check, anyone could end anyone's login by guessing a selector.
		return false
	}
	delete(rows, selector)
	return true
}

// @end

// @step revoke-all
func revokeAll(user, keep string) int {
	n := 0
	for s, r := range rows {
		if r.user == user && s != keep { // @note Used for "log out everywhere" (keep the device that asked) and for a password change (keep nothing).
			delete(rows, s)
			n++
		}
	}
	return n
}

// @end

func say(label, text string) { fmt.Println(fmt.Sprintf("%-32s", label) + ": " + text) }
func why(value string, now int) string {
	w, _, _ := redeem(value, now)
	return w
}
func yn(b bool) string {
	if b {
		return "yes"
	}
	return "no"
}
func word(b bool, yes, no string) string {
	if b {
		return yes
	}
	return no
}

func main() {
	laptop := issue("alice", "laptop", 0)
	phone := issue("alice", "phone", 0)
	issue("alice", "tablet", 0)
	_, _, phone = redeem(phone, 2*day)
	_, _, laptop = redeem(laptop, 5*day)
	fmt.Println("devices on day 6 (most recent first)")
	for _, line := range devices("alice") {
		fmt.Println(line)
	}
	say("mallory revokes the phone", word(revoke("mallory", phone[:12]), "removed", "refused"))
	say("alice revokes the phone", word(revoke("alice", phone[:12]), "removed", "refused")+fmt.Sprintf(", %d left", len(rows)))
	say("phone cookie on day 7", why(phone, 7*day))
	say("log out everywhere, keep laptop", fmt.Sprintf("%d removed, %d left", revokeAll("alice", laptop[:12]), len(rows)))
	say("password changed", fmt.Sprintf("%d removed, %d left", revokeAll("alice", ""), len(rows)))

	// A copy of the whole table. Is anything in it a cookie?
	cookie := issue("alice", "laptop", 8*day)
	selector, validator := cookie[:12], cookie[13:]
	plain := map[string]string{selector: validator} // the design that stores the validator as it is
	say("leak, plain validators stored", "the table holds alice's cookie: "+yn(selector+":"+plain[selector] == cookie))
	say("leak, hashes stored", "table value as a cookie: "+why(selector+":"+rows[selector].hash, 9*day)+fmt.Sprintf(", rows left %d", len(rows)))

	// The same stolen copy, with rotation off and on.
	for _, rotate = range []bool{false, true} {
		label := word(rotate, "rotation on", "rotation off")
		mine := issue("alice", "laptop", 0)
		cp := mine
		w, _, c := redeem(mine, 3*day)
		if c != "" {
			mine = c
		}
		say(label+", alice day 3", w)
		say(label+", thief day 10", why(cp, 10*day))
		if rotate {
			say(label+", alice day 11", why(mine, 11*day)+" (the row is gone, she types her password)")
		} else {
			say(label+", thief day 29", why(cp, 29*day))
			say(label+", alice day 30", why(mine, 30*day))
		}
	}
}
