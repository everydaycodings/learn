// Rotating an API key without downtime, and answering a leak: two keys at once, a grace period, a scanner for committed keys, revoke first. Standard library only.
// Time is a number of seconds passed in, so the output is the same on every run. The helpers are the ones from the first listing.
package main

import (
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"fmt"
	"hash/crc32"
	"strings"
)

func crcHex(text string) string { return fmt.Sprintf("%08x", crc32.ChecksumIEEE([]byte(text))) }

func makeKey(env string, n int) string {
	pick := func(length, salt int) string {
		b := make([]byte, length)
		for j := range b {
			b[j] = byte((n*53 + j*29 + salt*17 + 11) % 256)
		}
		return hex.EncodeToString(b)
	}
	body := fmt.Sprintf("exa_%s_%s_%s", env, pick(4, 3), pick(20, 7))
	return body + "_" + crcHex(body)
}

func parseKey(key string) (id, secret string, ok bool) {
	parts := strings.Split(key, "_")
	if len(parts) != 5 || parts[0] != "exa" || (parts[1] != "live" && parts[1] != "test") ||
		len(parts[2]) != 8 || len(parts[3]) != 40 || len(parts[4]) != 8 {
		return "", "", false
	}
	for _, c := range strings.Join(parts[2:], "") {
		if !strings.ContainsRune("0123456789abcdef", c) {
			return "", "", false
		}
	}
	if crcHex(key[:strings.LastIndex(key, "_")]) != parts[4] {
		return "", "", false
	}
	return parts[2], parts[3], true
}

func hashSecret(secret string) string {
	h := sha256.Sum256([]byte(secret))
	return hex.EncodeToString(h[:])
}

type row struct {
	label, hash string
	until       int // -1 means no end time
	revoked     bool
	lastUsed    int // -1 means never
}

type Store struct{ rows map[string]*row }

func (s *Store) issue(key, label string) {
	id, secret, _ := parseKey(key)
	s.rows[id] = &row{label, hashSecret(secret), -1, false, -1}
}

func (s *Store) verify(key string, now int) string {
	id, secret, ok := parseKey(key)
	if !ok {
		return "refused: malformed"
	}
	r, found := s.rows[id]
	if !found {
		return "refused: unknown"
	}
	if subtle.ConstantTimeCompare([]byte(r.hash), []byte(hashSecret(secret))) != 1 {
		return "refused: wrong"
	}
	if r.revoked {
		return "refused: revoked"
	}
	if r.until >= 0 && now >= r.until {
		return "refused: expired"
	}
	r.lastUsed = now
	return "ok"
}

// @step grace
func (s *Store) retireAt(key string, t int) {
	id, _, _ := parseKey(key)
	s.rows[id].until = t // @note Give the old key an end time instead of killing it. Programs still holding it keep working until then.
}

// @end

// @step revoke
func (s *Store) revoke(key string) {
	id, _, _ := parseKey(key)
	s.rows[id].revoked = true // @note Revoking is one flag on one row, and it takes effect on the next request. This is why the server keeps a row for every key.
}

// @end

// @step scan
func scan(text string) {
	for n, line := range strings.Split(text, "\n") {
		for i := 0; i < len(line)-66; i++ {
			if strings.HasPrefix(line[i:], "exa_") { // @note The prefix is what makes a scan cheap and precise: only text starting with exa_ is a candidate.
				cand := line[i : i+67]
				verdict := "checksum fails, skipped" // @note A candidate whose checksum fails is a typo or a made-up example. Skipping it keeps alerts rare, so people act on them.
				if _, _, ok := parseKey(cand); ok {
					verdict = "checksum fits"
				}
				fmt.Printf("  line %d: %s... %s\n", n+1, cand[:21], verdict)
			}
		}
	}
}

// @end

func main() {
	s := &Store{rows: map[string]*row{}}
	// @step issue
	old := makeKey("live", 1)
	s.issue(old, "billing-report") // @note The old key is already in use by Alice's script.
	next := makeKey("live", 3)
	s.issue(next, "billing-report") // @note Make the second key while the first still works. Two keys, one program: that is the whole trick.
	// @end
	fmt.Println("t=0    old key in use           :", s.verify(old, 0))
	fmt.Println("t=100  old, new one issued      :", s.verify(old, 100))
	fmt.Println("t=150  new key                  :", s.verify(next, 150))
	s.retireAt(old, 200)
	fmt.Println("t=199  old key, grace period    :", s.verify(old, 199))
	fmt.Println("t=200  old key, grace is over   :", s.verify(old, 200))
	fmt.Println("t=250  new key                  :", s.verify(next, 250))

	last := "0"
	if strings.HasSuffix(next, "0") {
		last = "1"
	}
	file := "API_URL = \"https://api.example.com\"\nAPI_KEY = \"" + next + "\"\nTYPO_KEY = \"" + next[:len(next)-1] + last + "\"\n# built from commit 9fceb02d0ae598e95dc970b74767f19372d61af8\n"
	fmt.Println("leak: scanner on the committed file")
	scan(file)
	s.revoke(next)
	fmt.Println("t=300  revoked first            :", s.verify(next, 300))
	id, _, _ := parseKey(next)
	fmt.Printf("last use of the leaked key      : t=%d (check it against your own traffic)\n", s.rows[id].lastUsed)
	replacement := makeKey("live", 4)
	s.issue(replacement, "billing-report")
	fmt.Println("t=310  replacement key          :", s.verify(replacement, 310))
	fmt.Println("t=310  leaked key still in git  :", s.verify(next, 310))
}
