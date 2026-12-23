// A refresh token store with three behaviours: no rotation, rotation only, and rotation with reuse detection. Standard library only.
package main

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
)

type rec struct {
	family  int
	used    bool
	expires int
}

type store struct {
	mode     string // "none", "rotate" or "detect"
	tokens   map[string]*rec
	revoked  map[int]bool
	count    int
	families int
}

const day = 86400
const lifetime = 30 * day // a refresh token works for thirty days from the moment it is made

func sha(text string) string {
	h := sha256.Sum256([]byte(text))
	return hex.EncodeToString(h[:])
}

func mint(n int) string {
	return "rt_" + sha(fmt.Sprintf("demo-refresh-%d", n))[:32] // @note Demo only: a counter makes the output repeatable. A real server draws 32 bytes from its secure random generator.
}

// @step store
func newStore(mode string) *store {
	return &store{mode: mode, tokens: map[string]*rec{}, revoked: map[int]bool{}}
}

func (s *store) add(family, now int) string {
	s.count++
	token := mint(s.count)
	s.tokens[sha(token)] = &rec{family, false, now + lifetime} // @note Only the hash is stored. A stolen database does not hand out working tokens.
	return token
}

func (s *store) login(now int) string {
	s.families++ // @note Each sign-in starts a new family. Every token made by rotating it belongs to the same family.
	return s.add(s.families, now)
}

// @end

// @step rotate
func decide(r *rec, revoked bool, now int) string {
	switch {
	case r == nil:
		return "unknown"
	case revoked:
		return "revoked"
	case now >= r.expires:
		return "expired"
	case r.used:
		return "reuse" // @note A token already traded in should never come back. If it does, two parties hold a copy.
	}
	return "ok"
}

func (s *store) refresh(token string, now int) (string, string) {
	r := s.tokens[sha(token)]
	d := decide(r, r != nil && s.revoked[r.family], now)
	switch d {
	case "unknown":
		return "unknown token", ""
	case "revoked":
		return "family revoked", ""
	case "expired":
		return "expired", ""
	case "reuse":
		if s.mode != "detect" {
			return "refused: used before", ""
		}
		s.revoked[r.family] = true // @note The server cannot tell who is who. It kills the whole family, so the thief's newest token dies too. Alice signs in again.
		return "reuse: family revoked", ""
	}
	if s.mode == "none" {
		return "ok", token // @note Without rotation the same token works again and again until it expires.
	}
	r.used = true                     // @note Rotation: the old token is retired the moment it is traded in...
	return "ok", s.add(r.family, now) // @note ...and the answer carries a new one in the same family.
}

// @end

// @step demo
func story(title, mode string) {
	fmt.Println(title)
	s := newStore(mode)
	alice := s.login(0) // @note Alice signs in at second 0 and gets the first refresh token.
	attacker := alice   // @note A copy leaks at second 100: from here two parties hold the same token.
	step := func(who *string, label string, at int) {
		status, next := s.refresh(*who, at)
		if next != "" {
			*who = next
		}
		fmt.Printf("%-20s: %s\n", label, status)
	}
	step(&attacker, "attacker, minute 3", 200)
	step(&alice, "alice, hour 1", 3600)
	step(&attacker, "attacker, day 10", 10*day)
	step(&attacker, "attacker, day 29", 29*day)
	step(&attacker, "attacker, day 45", 45*day)
	step(&attacker, "attacker, day 70", 70*day)
}

func main() {
	fmt.Printf("stored for token 1  : %s...\n", sha(mint(1))[:16])
	story("no rotation", "none")
	story("rotation only", "rotate")
	story("rotation and reuse detection", "detect")
}

// @end
