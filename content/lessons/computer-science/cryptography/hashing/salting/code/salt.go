// A salted hash, a record that carries its salt, and the attack a salt stops. Go standard library only.
// SHA-256 stands in for "a hash" so every step stays visible. It is NOT a password hash: see saltstore.
package main

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"fmt"
	"strings"
)

type user struct{ name, password, salt string }

var users = []user{ // four invented users; the salts are fixed so every run prints the same lines
	{"alice", "hunter2", "5b1e0c7a9d3f42e8a6c1b07d94e2f358"},
	{"bob", "hunter2", "c04a7e19b2d85f63e1a9047bd3c6285f"},
	{"carol", "2580", "7d93f1a5c80e264b9a1d5e7f30c2b846"},
	{"dave", "dragon", "e8216bd0a47c93f5128e6a0db95c7f31"},
}

// @step hash
func saltedHash(salt []byte, password string) string {
	sum := sha256.Sum256(append(append([]byte{}, salt...), password...)) // @note The salt goes in front, then the password. An empty salt gives the plain, unsalted hash.
	return hex.EncodeToString(sum[:])
}

func newSalt() []byte {
	s := make([]byte, 16) // @note A real site draws 16 fresh random bytes for every user. The demo users above use fixed salts so the output repeats.
	rand.Read(s)
	return s
}

// @end

// @step record
func makeRecord(salt []byte, password string) string {
	return "$s256$" + hex.EncodeToString(salt) + "$" + saltedHash(salt, password) // @note The salt is stored right beside the hash. It is not a secret.
}

// @end

// @step verify
func verify(record, password string) bool {
	p := strings.Split(record, "$") // @note The record starts with $, so the first piece is empty. Then come the name, the salt and the hash.
	salt, _ := hex.DecodeString(p[2])
	got := saltedHash(salt, password) // @note Use the salt from the record, never a global one.
	return p[1] == "s256" && subtle.ConstantTimeCompare([]byte(got), []byte(p[3])) == 1 // @note ConstantTimeCompare takes the same time wherever the strings differ.
}

// @end

func yes(b bool) string {
	if b {
		return "True"
	}
	return "False"
}

func hashOf(record string) string { return strings.Split(record, "$")[3] }

func main() {
	_ = newSalt
	records := map[string]string{}
	var plain []string // what a table would hold with no salt at all
	for _, u := range users {
		salt, _ := hex.DecodeString(u.salt)
		records[u.name] = makeRecord(salt, u.password)
		plain = append(plain, saltedHash(nil, u.password))
	}
	fmt.Println("alice", records["alice"])
	fmt.Println("bob  ", records["bob"])
	fmt.Println("unsalted: alice and bob have equal hashes:", yes(plain[0] == plain[1]))
	fmt.Println("salted: alice and bob have equal hashes:", yes(hashOf(records["alice"]) == hashOf(records["bob"])))
	fmt.Println("verify alice hunter2:", yes(verify(records["alice"], "hunter2")))
	fmt.Println("verify alice hunter3:", yes(verify(records["alice"], "hunter3")))

	// @step attack
	guesses := []string{"123456", "password", "qwerty", "letmein", "dragon", "monkey", "sunshine", "iloveyou", "admin", "welcome", "football", "shadow",
		"master", "login", "princess", "abc123", "hunter2", "trustno1", "superman", "batman", "michael", "freedom", "whatever", "starwars"}
	for n := 0; n < 10000; n++ {
		guesses = append(guesses, fmt.Sprintf("%04d", n)) // @note 24 common passwords, then every four-digit PIN: 10024 guesses.
	}

	table := map[string]string{}
	for _, g := range guesses {
		table[saltedHash(nil, g)] = g // @note Done once, before any theft: every guess hashed, kept as hash -> password.
	}
	hit := 0
	for _, h := range plain {
		if _, ok := table[h]; ok {
			hit++ // @note One lookup per stolen hash. No hashing at all.
		}
	}
	fmt.Printf("unsalted: table of %d hashes cracks %d of 4\n", len(guesses), hit)
	hit = 0
	for _, r := range records {
		if _, ok := table[hashOf(r)]; ok {
			hit++ // @note A salted hash is in nobody's table.
		}
	}
	fmt.Println("salted: same table cracks", hit, "of 4")

	hashes, cracked := 0, 0
	for _, u := range users { // @note The attacker must start over for each user, because each has a different salt.
		salt, _ := hex.DecodeString(u.salt)
		for _, g := range guesses {
			hashes++
			if saltedHash(salt, g) == hashOf(records[u.name]) {
				cracked++ // @note We keep going after a hit so the count is a full pass over the guess list, the worst case.
			}
		}
	}
	fmt.Printf("salted: one table per user, %d hashes in all, cracks %d of 4\n", hashes, cracked)
	// @end
}
