// API keys: make a key with a prefix and a checksum, read it back, keep only a hash of its secret, and check it. Standard library only.
// The "random" bytes of the demo are a counter that looks random, so every run prints the same text.
package main

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"fmt"
	"hash/crc32"
	"strings"
)

func crcHex(text string) string { return fmt.Sprintf("%08x", crc32.ChecksumIEEE([]byte(text))) }

// @step make
func makeKey(env string, id, secret []byte) string {
	body := fmt.Sprintf("exa_%s_%s_%s", env, hex.EncodeToString(id), hex.EncodeToString(secret)) // @note Service name, environment, a public id (4 bytes) and the secret (20 bytes, 160 bits), all joined by underscores. Bytes are written as hex.
	return body + "_" + crcHex(body)                                                             // @note The checksum is a CRC-32 of everything before it, written as 8 hex characters. It catches typos. It is not secret and not a defence.
}

// @end

func pretend(n int) ([]byte, []byte) {
	pick := func(length, salt int) []byte {
		b := make([]byte, length)
		for j := range b {
			b[j] = byte((n*53 + j*29 + salt*17 + 11) % 256)
		}
		return b
	}
	return pick(4, 3), pick(20, 7)
}

// @step parse
type parsed struct{ env, id, secret string }

func parseKey(key string) (*parsed, string) {
	if key == "" {
		return nil, "empty" // @note An empty key is its own answer, so the log says what really happened.
	}
	parts := strings.Split(key, "_")
	shaped := len(parts) == 5 && parts[0] == "exa" && (parts[1] == "live" || parts[1] == "test") &&
		len(parts[2]) == 8 && len(parts[3]) == 40 && len(parts[4]) == 8
	if shaped {
		for _, c := range strings.Join(parts[2:], "") {
			if !strings.ContainsRune("0123456789abcdef", c) {
				shaped = false
			}
		}
	}
	if !shaped {
		return nil, "shape" // @note Anything that is not exactly this shape is refused before any database is asked: wrong length, capital letters, other characters.
	}
	if crcHex(key[:strings.LastIndex(key, "_")]) != parts[4] {
		return nil, "checksum" // @note A typo or a cut-off paste fails here, with no database work.
	}
	return &parsed{parts[1], parts[2], parts[3]}, "ok"
}

// @end

// @step store
func hashSecret(secret string) string {
	h := sha256.Sum256([]byte(secret)) // @note A plain fast hash is right here. The secret is 160 random bits, so there is nothing to guess; a slow hash would only slow every request.
	return hex.EncodeToString(h[:])
}

type row struct {
	label, env, hash string
	scopes           []string
	revoked          bool
}

type Store struct {
	rows    map[string]*row
	lookups int
}

func (s *Store) issue(label, env string, id, secret []byte, scopes []string) string {
	key := makeKey(env, id, secret)
	p, _ := parseKey(key)
	s.rows[p.id] = &row{label, env, hashSecret(p.secret), scopes, false} // @note The row holds the id, a hash of the secret and the rules. The secret itself is never written down.
	return key                                                           // @note The only time the full key exists on the server. The caller shows it once.
}

// @end

// @step verify
func (s *Store) verify(key, need string) string {
	p, why := parseKey(key)
	if p == nil {
		return "refused: " + why
	}
	s.lookups++
	r, ok := s.rows[p.id] // @note The id is public, so looking it up by id is fine. The secret part never goes into a query.
	if !ok {
		return "refused: unknown"
	}
	if subtle.ConstantTimeCompare([]byte(r.hash), []byte(hashSecret(p.secret))) != 1 { // @note Compare hashes in constant time. A match on the id alone proves nothing.
		return "refused: wrong"
	}
	if r.revoked {
		return "refused: revoked" // @note Checked after the secret, so a guesser never learns which ids are revoked.
	}
	for _, sc := range r.scopes {
		if sc == need {
			return "ok (" + r.label + ")"
		}
	}
	return "refused: scope" // @note Least privilege: this key may read invoices, nothing else.
}

// @end

func main() {
	rb := make([]byte, 24)
	rand.Read(rb)
	real := makeKey("live", rb[:4], rb[4:])
	_, why := parseKey(real)
	fmt.Println("real key from the secure generator:", len(real), "characters, shape", why)
	fmt.Println(`crc32 of "123456789"              :`, crcHex("123456789"))

	s := &Store{rows: map[string]*row{}}
	idb, secb := pretend(1)
	key := s.issue("billing-report", "live", idb, secb, []string{"invoices:read"})
	p, _ := parseKey(key)
	fmt.Println("key, shown once                   :", key)
	fmt.Println("parts                             : env", p.env+", id", p.id+", secret", p.secret[:8]+"...")
	r := s.rows[p.id]
	fmt.Println("stored row                        : id", p.id+", hash", r.hash[:16]+"..., scopes", strings.Join(r.scopes, ","))
	found := "no"
	if strings.Contains(fmt.Sprint(r.label, r.env, r.hash, r.scopes, p.id), p.secret) {
		found = "yes"
	}
	fmt.Println("secret anywhere in the store      :", found)
	fmt.Println("good key                          :", s.verify(key, "invoices:read"))
	fmt.Println("good key, wants invoices:write    :", s.verify(key, "invoices:write"))
	fmt.Println("empty key                         :", s.verify("", "invoices:read"))
	last := "0"
	if strings.HasSuffix(key, "0") {
		last = "1"
	}
	fmt.Println("one character changed             :", s.verify(key[:len(key)-1]+last, "invoices:read"))
	oid, osec := pretend(2)
	fmt.Println("unknown id                        :", s.verify(makeKey("live", oid, osec), "invoices:read"))
	fmt.Println("right id, wrong secret            :", s.verify(makeKey("live", idb, osec), "invoices:read"))
	body := "exa_live_" + p.id + "_" + r.hash[:40]
	fmt.Println("the stored hash used as the key   :", s.verify(body+"_"+crcHex(body), "invoices:read"))
	r.revoked = true
	fmt.Println("after revoking                    :", s.verify(key, "invoices:read"))
	fmt.Println("database lookups                  :", s.lookups, "of 8 requests")
}
