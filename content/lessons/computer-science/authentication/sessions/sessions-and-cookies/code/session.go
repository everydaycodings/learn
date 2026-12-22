// A session store with idle and absolute timeouts, a new id at login and rotation, and the Set-Cookie header. Standard library only.
// Time is a number of seconds passed in, so the output is the same on every run.
package main

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"regexp"
	"strings"
)

const idle = 1800      // 30 minutes without use
const absolute = 28800 // 8 hours since login

// @step id
func realID() string {
	b := make([]byte, 16)
	rand.Read(b) // @note 16 bytes from the operating system's secure generator: 128 bits, written as 32 hex characters. Never math/rand.
	return hex.EncodeToString(b)
}

func pretendID(n int) string {
	s := ""
	for j := 0; j < 16; j++ {
		s += fmt.Sprintf("%02x", (n*37+j*11+5)%256) // @note Only for this demo: a counter turned into 32 hex characters, so every run prints the same ids.
	}
	return s
}

var idShape = regexp.MustCompile(`^[0-9a-f]{32}$`)

func wellFormed(id string) bool {
	return idShape.MatchString(id) // @note Anything that is not exactly 32 lowercase hex characters is refused before the store is even asked: empty, short, long, or a name like constructor.
}

// @end

type row struct {
	user          string // "" means nobody has logged in yet
	created, seen int
}

type Store struct {
	rows  map[string]*row
	newID func() string
}

// @step create
func (s *Store) create(user string, now int) string {
	id := s.newID()
	s.rows[id] = &row{user, now, now} // @note The server keeps the facts. The browser only holds the id.
	return id
}

// @end

// @step lookup
func (s *Store) lookup(id string, now int) (string, bool) {
	if !wellFormed(id) {
		return "", false // @note A bad shape never reaches the map.
	}
	r, ok := s.rows[id]
	if !ok {
		return "", false // @note Unknown id: nobody. Includes ids that were destroyed.
	}
	if now-r.seen >= idle || now-r.created >= absolute { // @note Two clocks. Idle restarts at every use. Absolute never restarts. Reaching either limit ends the session.
		delete(s.rows, id) // @note Remove the row, so an expired id cannot come back.
		return "", false
	}
	r.seen = now // @note A use restarts the idle clock, and only that one.
	return r.user, true
}

// @end

// @step rotate
func (s *Store) rotate(id string, now int) (string, bool) {
	user, ok := s.lookup(id, now)
	if !ok {
		return "", false // @note Only a live session can be rotated.
	}
	old := s.rows[id]
	delete(s.rows, id) // @note The old id stops working at once.
	fresh := s.newID()
	s.rows[fresh] = &row{user, old.created, now} // @note created is copied, not reset. Otherwise rotating every few minutes would make the absolute limit never arrive.
	return fresh, true
}

// @end

// @step login
func (s *Store) login(oldID, user string, now int) string {
	s.destroy(oldID)           // @note Whatever id the browser sent is thrown away, even if it looks fine. This is what stops session fixation.
	return s.create(user, now) // @note A brand new id and a fresh absolute clock: logging in is a new start.
}

// @end

// @step destroy
func (s *Store) destroy(id string) { delete(s.rows, id) } // @note Logout removes the row on the server. Clearing the cookie in the browser alone would leave the id working for anyone who copied it.

func (s *Store) destroyAll(user string) int { // @note Log out everywhere: remove every row of one user, for example after a password change.
	n := 0
	for id, r := range s.rows {
		if r.user == user {
			delete(s.rows, id)
			n++
		}
	}
	return n
}

// @end

var nameShape = regexp.MustCompile(`^[A-Za-z0-9_-]+$`)
var valueShape = regexp.MustCompile(`^[A-Za-z0-9._~+/=-]*$`)

// @step cookie
func setCookie(name, value string, maxAge int, path, domain string, secure, httpOnly bool, sameSite string) (string, error) {
	if !nameShape.MatchString(name) {
		return "", errors.New("bad cookie name")
	}
	if !valueShape.MatchString(value) {
		return "", errors.New("bad cookie value") // @note No semicolon, space, quote or line break in a value: that is how a header gets cut in two.
	}
	if strings.HasPrefix(name, "__Host-") && !(secure && path == "/" && domain == "") {
		return "", errors.New("__Host- needs Secure, Path=/ and no Domain") // @note The three rules browsers check for this prefix. The server keeps to them, so a mistake shows up in testing and not as a cookie that silently vanishes.
	}
	if sameSite == "None" && !secure {
		return "", errors.New("SameSite=None needs Secure") // @note Browsers ignore a SameSite=None cookie that is not Secure.
	}
	h := fmt.Sprintf("%s=%s; Max-Age=%d", name, value, maxAge)
	if domain != "" {
		h += "; Domain=" + domain
	}
	if path != "" {
		h += "; Path=" + path
	}
	if secure {
		h += "; Secure"
	}
	if httpOnly {
		h += "; HttpOnly" // @note Scripts cannot read this cookie.
	}
	if sameSite != "" {
		h += "; SameSite=" + sameSite
	}
	return h, nil
}

// @end

func show(u string, ok bool) string {
	if !ok {
		return "none"
	}
	if u == "" {
		return "anonymous"
	}
	return u
}

func main() {
	n := 0
	st := &Store{rows: map[string]*row{}, newID: func() string { n++; return pretendID(n) }}
	fmt.Printf("real id from the secure generator: %d hex characters\n", len(realID()))
	id := st.create("alice", 0)
	fmt.Println("alice logs in at t=0, id " + id)
	h, _ := setCookie("__Host-sid", id, absolute, "/", "", true, true, "Lax")
	fmt.Println("Set-Cookie: " + h)
	for _, t := range []int{600, 2000, 3800, 3900} {
		u, ok := st.lookup(id, t)
		fmt.Printf("lookup t=%-5d : %s\n", t, show(u, ok))
	}
	anon := st.create("", 5000)
	u, ok := st.lookup(anon, 5001)
	fmt.Println("before login      : " + show(u, ok))
	logged := st.login(anon, "alice", 5100)
	u1, ok1 := st.lookup(anon, 5101)
	u2, ok2 := st.lookup(logged, 5101)
	fmt.Printf("after login       : new id %t, old id %s, new id %s\n", logged != anon, show(u1, ok1), show(u2, ok2))
	rot, _ := st.rotate(logged, 5200)
	u1, ok1 = st.lookup(logged, 5201)
	u2, ok2 = st.lookup(rot, 5201)
	fmt.Printf("after rotate      : old id %s, new id %s\n", show(u1, ok1), show(u2, ok2))
	busy := st.create("alice", 6000)
	for t := 7200; t <= 6000+27600; t += 1200 {
		st.lookup(busy, t)
	}
	u, ok = st.lookup(busy, 34900)
	fmt.Println("used every 1200 s : at t=34900 " + show(u, ok))
	fmt.Println("attacks on lookup")
	for _, c := range [][2]string{{"empty id", ""}, {"unknown id", strings.Repeat("0", 32)}, {"constructor", "constructor"}, {"short id", rot[:8]}} {
		u, ok = st.lookup(c[1], 5300)
		fmt.Printf("  %-12s: %s\n", c[0], show(u, ok))
	}
	st.destroy(rot)
	u, ok = st.lookup(rot, 5400)
	fmt.Println("after logout      : " + show(u, ok))
	h, _ = setCookie("__Host-sid", "", 0, "/", "", true, true, "Lax")
	fmt.Println("Set-Cookie: " + h)
	st.create("alice", 0)
	st.create("bob", 0)
	st.create("alice", 0)
	removed := st.destroyAll("alice")
	fmt.Printf("log out everywhere: %d removed, %d left\n", removed, len(st.rows))
	fmt.Println("cookie checks")
	type try struct {
		name                string
		value, path, domain string
		secure              bool
		sameSite            string
	}
	for _, c := range []try{{"Domain on __Host-", id, "/", "example.com", true, "Lax"}, {"None without Secure", id, "/", "", false, "None"}, {"semicolon in value", "a;b", "/", "", true, "Lax"}} {
		cname := "sid"
		if strings.HasPrefix(c.name, "Domain") {
			cname = "__Host-sid"
		}
		if _, err := setCookie(cname, c.value, 60, c.path, c.domain, c.secure, true, c.sameSite); err != nil {
			fmt.Printf("  %-19s: refused (%s)\n", c.name, err)
		} else {
			fmt.Printf("  %-19s: accepted\n", c.name)
		}
	}
}
