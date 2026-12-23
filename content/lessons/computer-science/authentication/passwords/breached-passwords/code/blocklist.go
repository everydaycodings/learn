package main

import (
	"crypto/sha1"
	"fmt"
	"strconv"
	"strings"
)

// The sample replies: made up for this lesson, except the hashes of the passwords. No network is used.
var replies = map[string][]string{
	"D8EEF": {"147C2AB7E84CAE79E55F640EBF03967CAEF:267", "14D78FED1F8A4DF7EF51ABBB23FBE05F71D:157", "6A1CF7FC98B6A3ACD88752500E445782DEE:101", "DAAFBF599660D547AAF18A1E63878F3F310:153", "FFED2FDCB289F5C47C23897FC4F3A2DAA88:305"},
	"ABF7A": {"197791584EB54F129780E14BF11DC8FA498:190", "217671F6659229FB758736BB5BBD5B1CBB9:353", "AD6438836DBE526AA231ABDE2D0EEF74D42:4200", "BC73F31CD3A6872C4E515E3C89182E17579:219", "F5D2A055E67779D759EB56610B5BE612E69:289"},
	"E7D32": {"062C6801B10BE28214812E8C6711D613C91:331", "206A4F29115ADAB6F9F26A934A9AD67DF85:267", "71C78C6F2795062AF5427EC61B2E0C53C75:310", "B5D5E17AE90FDC2D206259F87278A918251:249", "C262D183CCA230C4D2EA05F34D21923A792:133"},
}
var local = []string{"password", "123456", "qwerty", "letmein", "iloveyou", "admin", "welcome"}

const minLen, maxLen = 15, 128

// A fetch returns the reply and whether the service answered at all.
type fetchFn func(prefix string) (string, bool)

func serviceUp(prefix string) (string, bool) { return strings.Join(replies[prefix], "\r\n"), true }
func serviceDown(string) (string, bool)      { return "", false } // a timeout, a 503, a dropped connection

func sha1Hex(password string) string {
	return strings.ToUpper(fmt.Sprintf("%x", sha1.Sum([]byte(password))))
}

func contains(list []string, s string) bool {
	for _, x := range list {
		if x == s {
			return true
		}
	}
	return false
}

func countIn(body, suffix string) int {
	for _, raw := range strings.Split(strings.ReplaceAll(body, "\r\n", "\n"), "\n") {
		s, c, _ := strings.Cut(strings.TrimSpace(raw), ":")
		if n, err := strconv.Atoi(c); err == nil && c != "" && c[0] >= '0' && c[0] <= '9' && strings.ToUpper(s) == suffix {
			return n
		}
	}
	return 0
}

func usable(body string, ok bool) bool {
	if !ok {
		return false
	}
	for _, l := range strings.Split(strings.ReplaceAll(body, "\r\n", "\n"), "\n") {
		s, _, _ := strings.Cut(l, ":")
		if len(strings.TrimSpace(s)) == 35 {
			return true
		}
	}
	return false
}

// @step normalise
func localKeys(password string) []string {
	low := strings.ToLower(password) // @note Real code normalises to Unicode NFC first. The listing uses ASCII, so only the case is folded.
	stripped := low
	for len(stripped) > 0 && !(stripped[len(stripped)-1] >= 'a' && stripped[len(stripped)-1] <= 'z') {
		stripped = stripped[:len(stripped)-1] // @note Password123! meets "password": the digits and symbols at the end are dropped for this list only.
	}
	return []string{low, stripped}
}

// @end

// @step local
func localHit(password string, context []string) string {
	for _, key := range localKeys(password) {
		if key != "" && (contains(local, key) || contains(context, key)) {
			return "local list: " + key
		}
	}
	return ""
}

// @end

// @step remote
// breachCount returns the count, and false when it cannot be known.
func breachCount(password string, fetch fetchFn) (int, bool) {
	h := sha1Hex(password)
	body, ok := fetch(h[:5])
	if !usable(body, ok) {
		return 0, false // @note A timeout, an error, or a 200 with nothing in it is "unknown", never "not breached".
	}
	return countIn(body, h[5:]), true
}

// @end

// @step decide
func decide(event string, count int, known bool, privileged bool) string {
	if !known {
		if event == "login" {
			return "sign in"
		}
		if privileged {
			return "refuse for now: check unavailable"
		}
		return "accept, check again later"
	}
	if count > 0 {
		if event == "signup" {
			return "refuse: choose another"
		}
		return "sign in, then ask for a new password"
	}
	if event == "signup" {
		return "accept"
	}
	return "sign in"
}

func screen(password string, context []string, fetch fetchFn, privileged bool) (string, string) {
	n := len(password)
	if n < minLen {
		return "refuse", fmt.Sprintf("too short: %d of at least %d", n, minLen)
	}
	if n > maxLen {
		return "refuse", fmt.Sprintf("too long: %d of at most %d", n, maxLen)
	}
	if hit := localHit(password, context); hit != "" {
		return "refuse", hit
	}
	count, known := breachCount(password, fetch)
	why := "range check unavailable"
	if known && count > 0 {
		why = fmt.Sprintf("seen %d times in breaches", count)
	} else if known {
		why = "not in the reply"
	}
	return decide("signup", count, known, privileged), why
}

// @end

var ctx = []string{"alice", "example", "alice@example"}

func show(label, password string, fetch fetchFn, privileged bool) {
	verdict, why := screen(password, ctx, fetch, privileged)
	fmt.Printf("  %-30s%s (%s)\n", label, verdict, why)
}

func main() {
	fmt.Println("sign-up, service up")
	show("violet-teapot-marsh-47", "violet-teapot-marsh-47", serviceUp, false)
	show("correct horse battery staple", "correct horse battery staple", serviceUp, false)
	show("Password1234567", "Password1234567", serviceUp, false)
	show("Alice20242024202", "Alice20242024202", serviceUp, false)
	show("short", "short", serviceUp, false)
	fmt.Println("sign-up, service down")
	show("violet-teapot-marsh-47", "violet-teapot-marsh-47", serviceDown, false)
	show("same, admin account", "violet-teapot-marsh-47", serviceDown, true)
	show("Password1234567", "Password1234567", serviceDown, false)
	fmt.Println("login, password checked again")
	c1, k1 := breachCount("sunshine1234567", serviceUp)
	c2, k2 := breachCount("violet-teapot-marsh-47", serviceUp)
	fmt.Printf("  %-30s%s\n", "sunshine1234567, seen", decide("login", c1, k1, false))
	fmt.Printf("  %-30s%s\n", "violet-teapot-marsh-47", decide("login", c2, k2, false))
	fmt.Printf("  %-30s%s\n", "service down", decide("login", 0, false, false))
	_, known := breachCount("violet-teapot-marsh-47", func(string) (string, bool) { return "", true })
	empty := "clean"
	if !known {
		empty = "unknown"
	}
	fmt.Println("empty 200 reply counted as: " + empty)
	fmt.Printf("bucket at 800,000,000 passwords: %.1f hashes share a 5-character prefix\n", 800000000.0/1048576.0)
}
