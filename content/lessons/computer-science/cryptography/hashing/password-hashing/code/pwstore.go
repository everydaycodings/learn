// Register, log in, and upgrade the cost at the next login.
// Go's standard library has no scrypt (it lives in golang.org/x/crypto, outside the standard library), so this version uses PBKDF2
// from crypto/pbkdf2 instead. The cost level here is a power of two: level L means 10 * 2^L iterations. The records, the login flow and the output are the same.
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
)

const want = 14 // @note The cost we want today. Level 14 is 163,840 PBKDF2 iterations here. Raise it when your servers allow.

var db = map[string]string{} // @note The "database": user name to one record string. Everything needed to check a password is inside it.
var hashes = 0               // @note Counts hash computations, so the output can show that an unknown user costs the same as a known one.

func derive(password string, salt []byte, level int) []byte {
	hashes++
	key, _ := pbkdf2.Key(sha256.New, password, salt, 10<<level, 32) // @note The password hash. The salt is a separate input, and the iteration count is the cost setting.
	return key
}

// @step register
func makeRecord(password string, level int) string {
	salt := make([]byte, 16)
	rand.Read(salt) // @note A fresh random 16-byte salt for every record, including every time the cost is raised.
	return fmt.Sprintf("$pbkdf2$ln=%d$%s$%s", level, hex.EncodeToString(salt), hex.EncodeToString(derive(password, salt, level))) // @note The cost and the salt travel inside the record, so old records keep working after you change want.
}

func register(user, password string, level int) {
	db[user] = makeRecord(password, level)
}

// @end

// @step verify
func costOf(record string) int {
	n, _ := strconv.Atoi(strings.TrimPrefix(strings.Split(record, "$")[2], "ln="))
	return n
}

func check(record, password string) bool {
	parts := strings.Split(record, "$") // @note A record has five pieces, the first one empty: $scheme$cost$salt$hash.
	salt, _ := hex.DecodeString(parts[3])
	wantHash, _ := hex.DecodeString(parts[4])
	got := derive(password, salt, costOf(record)) // @note Derive again with the cost and salt stored in the record, not with today's settings.
	return parts[1] == "pbkdf2" && subtle.ConstantTimeCompare(got, wantHash) == 1 // @note Compare in constant time, so the time taken does not tell how many characters matched.
}

// @end

// @step login
var dummy = makeRecord("no such user", want) // @note A real record for a password nobody has. Unknown names are checked against it, so they cost the same time as records at today's cost. Records still at an older, lower cost answer faster: wrap them, as the text explains.

func login(user, password string) bool {
	record, found := db[user]
	if !found {
		check(dummy, password) // @note Do the whole expensive step even though the answer is already no. A fast refusal would tell an attacker which names exist.
		return false
	}
	if !check(record, password) {
		return false
	}
	if costOf(record) < want { // @note Only now do we hold the real password for a moment: the one time we can re-hash it.
		db[user] = makeRecord(password, want) // @note Replace the record with one at today's cost and a new salt. The user notices nothing.
	}
	return true
}

// @end

func word(ok bool) string {
	if ok {
		return "accepted"
	}
	return "refused"
}

func main() {
	register("alice", "hunter2", 12)
	fmt.Printf("alice registered at cost %d\n", costOf(db["alice"]))
	fmt.Printf("wrong password : %s, cost stays %d\n", word(login("alice", "hunter3")), costOf(db["alice"]))
	fmt.Printf("right password : %s, cost now %d\n", word(login("alice", "hunter2")), costOf(db["alice"]))
	fmt.Printf("right again    : %s, cost stays %d\n", word(login("alice", "hunter2")), costOf(db["alice"]))
	before := hashes
	fmt.Printf("unknown user   : %s, hashes computed: %d\n", word(login("mallory", "hunter2")), hashes-before)
	same := "False"
	if makeRecord("hunter2", want) == makeRecord("hunter2", want) {
		same = "True"
	}
	fmt.Println("same password, two records equal:", same)
}
