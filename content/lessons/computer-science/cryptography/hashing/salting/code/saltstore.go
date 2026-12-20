// Storing a password with a random salt, a pepper and PBKDF2. Go standard library only (crypto/pbkdf2, Go 1.24 and later).
// PBKDF2 (RFC 8018) is the one password hash all five languages have built in. Prefer Argon2id where you can: see the next lesson.
package main

import (
	"crypto/hmac"
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"fmt"
	"strconv"
	"strings"
)

const iterations = 600_000 // @note OWASP's current figure for PBKDF2-HMAC-SHA256. Each guess an attacker makes costs this many hash calls.

var pepper = []byte("demo-pepper-from-a-secrets-manager") // @note A secret shared by every record, kept OUT of the database. In production it comes from a vault or an HSM.

func peppered(dk, pepper []byte) string {
	m := hmac.New(sha256.New, pepper) // @note The pepper: one more step with a key the database does not hold. Without it a stolen table cannot even be checked.
	m.Write(dk)
	return hex.EncodeToString(m.Sum(nil))
}

// @step store
func store(password string, pepper []byte) string {
	salt := make([]byte, 16) // @note A fresh 16-byte random salt for every password, every time the password changes.
	rand.Read(salt)
	dk, _ := pbkdf2.Key(sha256.New, password, salt, iterations, 32) // @note The slow, salted part. The salt is an input of the function itself, so no careless joining.
	return fmt.Sprintf("$pbkdf2-sha256$i=%d$%s$%s", iterations, hex.EncodeToString(salt), peppered(dk, pepper)) // @note A record in the style of the PHC string format: the algorithm, its cost, the salt, the result.
}

// @end

// @step verify
func verify(record, password string, pepper []byte) bool {
	p := strings.Split(record, "$") // @note Everything needed except the pepper is in the record itself.
	n, _ := strconv.Atoi(strings.TrimPrefix(p[2], "i=")) // @note Read the cost from the record, so you can raise it for new users without breaking old ones.
	salt, _ := hex.DecodeString(p[3])
	dk, _ := pbkdf2.Key(sha256.New, password, salt, n, 32)
	return p[1] == "pbkdf2-sha256" && subtle.ConstantTimeCompare([]byte(peppered(dk, pepper)), []byte(p[4])) == 1 // @note Compare in constant time.
}

// @end

// @step migrate
func wrapLegacy(oldHashHex string, pepper []byte) string {
	return strings.Replace(store(oldHashHex, pepper), "$", "$wrapped-", 1) // @note The database only ever held sha256(password). Treat that old hash as the password and store it properly. No user has to log in. The name wrapped- marks it, so the normal verify refuses it.
}

func verifyLegacy(record, password string, pepper []byte) bool {
	inner, ok := strings.CutPrefix(record, "$wrapped-") // @note Only accept a wrapped record here. Without the mark, a thief could type a stolen old hash as the password and get in.
	if !ok {
		return false
	}
	old := sha256.Sum256([]byte(password)) // @note At login, compute the old hash first, then check the wrapper.
	return verify("$"+inner, hex.EncodeToString(old[:]), pepper)
}

// @end

func yes(b bool) string {
	if b {
		return "True"
	}
	return "False"
}

func main() {
	a, b := store("hunter2", pepper), store("hunter2", pepper)
	salt, _ := hex.DecodeString(strings.Split(a, "$")[3])
	fmt.Println("record format:", strings.Join(strings.Split(a, "$")[:3], "$")+"$<salt>$<hash>")
	fmt.Println("salt bytes in the record:", len(salt))
	fmt.Println("same password, two records equal:", yes(a == b))
	fmt.Println("verify right password:", yes(verify(a, "hunter2", pepper)))
	fmt.Println("verify wrong password:", yes(verify(a, "hunter3", pepper)))
	fmt.Println("verify with the wrong pepper:", yes(verify(a, "hunter2", []byte("another-pepper"))))
	old := sha256.Sum256([]byte("hunter2"))
	wrapped := wrapLegacy(hex.EncodeToString(old[:]), pepper)
	fmt.Println("migrated old hash verifies:", yes(verifyLegacy(wrapped, "hunter2", pepper)))
	fmt.Println("migrated, wrong password:", yes(verifyLegacy(wrapped, "hunter3", pepper)))
	fmt.Println("stolen old hash typed as the password:", yes(verify(wrapped, hex.EncodeToString(old[:]), pepper)))
}
