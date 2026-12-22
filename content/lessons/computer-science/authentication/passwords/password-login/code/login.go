// A password login: sign-up rules, a stored record, a sign-in that tells nothing, an upgrade at the next login, a throttle. Standard library only.
// OWASP prefers Argon2id. PBKDF2 is used here because all five languages can do it with the standard tools, and it is the FIPS-approved choice.
// Go's standard library has crypto/pbkdf2 (since Go 1.24) but no scrypt or Argon2, which live in golang.org/x/crypto.
package main

import (
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"fmt"
	"strconv"
	"strings"
	"unicode/utf8"
)

const iter = 600_000    // @note OWASP's current figure for PBKDF2-HMAC-SHA256. Raise it over time; every record says which cost it was made with.
const oldIter = 100_000 // @note What an account made years ago may still use.
const freeTries = 5     // @note Failures allowed before the account refuses to answer for a while.

var blocklist = map[string]bool{"correct horse battery staple": true, "password1234567": true} // @note A real one is a list of millions of breached and common passwords.
var guesses = []string{"123456", "password", "qwerty", "letmein", "dragon", "monkey", "sunshine", "iloveyou", "admin", "welcome", "football", "shadow"}

type db map[string]string

func pbkdf2Key(password string, salt []byte, iterations int) []byte {
	k, err := pbkdf2.Key(sha256.New, password, salt, iterations, 32)
	if err != nil {
		panic(err)
	}
	return k
}

// @step register
func checkNew(password string) string {
	n := utf8.RuneCountInString(password) // @note Count characters, not bytes. This listing uses plain ASCII; real input is normalised to Unicode NFC first.
	if n < 15 {
		return "too short" // @note NIST SP 800-63B-4: at least 15 characters when the password is the only factor.
	}
	if n > 128 {
		return "too long" // @note Allow at least 64. A cap stops someone sending a megabyte to be hashed.
	}
	if blocklist[strings.ToLower(password)] {
		return "blocklist" // @note Refuse known passwords. There are no rules about capitals, digits or symbols.
	}
	return "ok"
}

func makeRecord(password string, iterations int) string {
	salt := make([]byte, 16) // @note A new random salt for every password, every time it is set.
	rand.Read(salt)
	return fmt.Sprintf("$pbkdf2-sha256$i=%d$%x$%x", iterations, salt, pbkdf2Key(password, salt, iterations)) // @note One record holds the algorithm, the cost, the salt and the hash.
}

func register(d db, name, password string) string {
	why := checkNew(password)
	if why == "ok" {
		d[name] = makeRecord(password, iter)
	}
	return why
}

// @end

var dummy = makeRecord("a password nobody types", iter) // @note Made once at start-up, at today's cost. It is only ever used to burn time.

// @step check
func check(d db, name, password string, pad bool) (bool, string, int) {
	rec, known := d[name]
	if !known {
		rec = dummy // @note An unknown name borrows the dummy record, so it takes the same path as a known one.
	}
	p := strings.Split(rec, "$")
	iterations, _ := strconv.Atoi(p[2][2:]) // @note The record says which cost it was made with, so old and new records both work.
	salt, _ := hex.DecodeString(p[3])
	want, _ := hex.DecodeString(p[4])
	got := pbkdf2Key(password, salt, iterations)
	work := iterations
	if pad && iterations < iter {
		pbkdf2Key(password, salt, iter-iterations) // @note An old, cheaper record would answer faster and give itself away. Top it up to today's cost.
		work = iter
	}
	if !known || subtle.ConstantTimeCompare(got, want) != 1 { // @note Compare in constant time, and refuse an unknown name here, after the work was done.
		return false, "wrong user or password", work // @note One answer for every failure.
	}
	if iterations < iter {
		d[name] = makeRecord(password, iter) // @note The right password is in hand, so store it again at today's cost. Never re-hash the stored hash.
	}
	return true, "welcome", work
}

// @end

// @step throttle
func login(d db, fails map[string]int, name, password string) (bool, string, int) {
	if fails[name] >= freeTries { // @note Counted for every name typed, real or not, so the refusal does not show who exists.
		return false, "try again later", 0
	}
	ok, message, work := check(d, name, password, true)
	if ok {
		fails[name] = 0
	} else {
		fails[name]++
	}
	return ok, message, work
}

// @end

func naive(d db, name, password string) (bool, string, int) { // the login to attack: quick exit, two messages, no limit
	rec, known := d[name]
	if !known {
		return false, "no such user", 0
	}
	p := strings.Split(rec, "$")
	iterations, _ := strconv.Atoi(p[2][2:])
	salt, _ := hex.DecodeString(p[3])
	if hex.EncodeToString(pbkdf2Key(password, salt, iterations)) == p[4] {
		return true, "welcome", iterations
	}
	return false, "wrong password", iterations
}

func fresh() db {
	d := db{}
	register(d, "alice", "violet-teapot-marsh-47")
	d["bob"] = makeRecord("sunshine", oldIter)
	return d
}

func yes(b bool) string {
	if b {
		return "True"
	}
	return "False"
}

func main() {
	for _, t := range [][2]string{{`"Tr0ub4dor&3"`, "Tr0ub4dor&3"}, {`"correct horse battery staple"`, "correct horse battery staple"}, {"129 characters", strings.Repeat("x", 129)}, {`"violet-teapot-marsh-47"`, "violet-teapot-marsh-47"}} {
		fmt.Printf("policy %s: %s\n", t[0], checkNew(t[1]))
	}
	d := fresh()
	p := strings.Split(d["alice"], "$")
	fmt.Printf("record parts: algo=%s %s salt=%d bytes hash=%d bytes\n", p[1], p[2], len(p[3])/2, len(p[4])/2)
	for _, t := range [][3]string{{"right password", "alice", "violet-teapot-marsh-47"}, {"wrong password", "alice", "violet-teapot-marsh-48"}, {"unknown user", "nobody", "violet-teapot-marsh-47"}} {
		ok, message, work := check(d, t[1], t[2], true)
		fmt.Printf("%s: %s %s, work %d\n", t[0], yes(ok), message, work)
	}
	_, _, w := check(d, "bob", "nope", false)
	fmt.Printf("old account, wrong password, dummy only: work %d\n", w)
	_, _, w = check(d, "bob", "nope", true)
	fmt.Printf("old account, wrong password, padded: work %d\n", w)
	ok, message, _ := check(d, "bob", "sunshine", true)
	fmt.Printf("old account, right password: %s %s, now stored at %s\n", yes(ok), message, strings.Split(d["bob"], "$")[2])
	ok, _, _ = check(d, "alice", p[4], true)
	fmt.Printf("stored hash typed as the password: %s\n", yes(ok))
	d = fresh()
	_, m1, _ := naive(d, "alice", "x")
	_, m2, _ := naive(d, "nobody", "x")
	fmt.Printf("attack 1, naive: alice -> %s, nobody -> %s\n", m1, m2)
	_, m1, _ = check(d, "alice", "x", true)
	_, m2, _ = check(d, "nobody", "x", true)
	fmt.Printf("attack 1, fixed: alice -> %s, nobody -> %s\n", m1, m2)
	_, _, w1 := naive(d, "alice", "x")
	_, _, w2 := naive(d, "nobody", "x")
	fmt.Printf("attack 2, naive work: alice %d, nobody %d\n", w1, w2)
	_, _, w1 = check(d, "alice", "x", true)
	_, _, w2 = check(d, "nobody", "x", true)
	fmt.Printf("attack 2, fixed work: alice %d, nobody %d\n", w1, w2)
	found := 0
	for n, g := range guesses {
		if ok, _, _ := naive(d, "bob", g); ok {
			found = n + 1
			break
		}
	}
	fmt.Printf("attack 3, naive: found \"%s\" at guess %d\n", guesses[found-1], found)
	fails := map[string]int{}
	refused, hit := 0, false
	for _, g := range guesses {
		ok, message, _ := login(d, fails, "bob", g)
		if message == "try again later" {
			refused++
		}
		hit = hit || ok
	}
	result := "nothing found"
	if hit {
		result = "found"
	}
	fmt.Printf("attack 3, throttled: %d guesses, %d refused, %s\n", len(guesses), refused, result)
}
