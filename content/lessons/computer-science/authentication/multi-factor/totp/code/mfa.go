// The server side of alice's second factor: replay, a limit on wrong guesses, recovery codes stored hashed, and a phishing relay. Standard library only.
package main

import (
	"crypto/hmac"
	"crypto/sha1"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/binary"
	"encoding/hex"
	"fmt"
	"strings"
)

const now = 1700000000 // the moment alice types her code: 20 seconds into step 56666666
const limit = 5        // wrong submissions before the account locks
const window = 1       // steps either side of now that are accepted

var key, _ = hex.DecodeString("3a9c5e71b04d82f6c1e7a09b5d3f2468ace01357") // alice's 20-byte secret

func hotp(counter int64) string {
	msg := make([]byte, 8)
	binary.BigEndian.PutUint64(msg, uint64(counter))
	mac := hmac.New(sha1.New, key)
	mac.Write(msg)
	d := mac.Sum(nil)
	o := d[19] & 0x0f
	return fmt.Sprintf("%06d", (binary.BigEndian.Uint32(d[o:o+4])&0x7fffffff)%1000000)
}

// @step account
type account struct {
	lastStep int64
	fails    int
	locked   bool
	recovery map[string]bool
}

func recoveryHash(code string) string {
	clean := strings.ToUpper(strings.ReplaceAll(code, "-", ""))
	sum := sha256.Sum256([]byte(clean)) // @note Recovery codes are random with 80 bits, so a fast hash is enough. A password would need a slow one.
	return hex.EncodeToString(sum[:])
}

func newAccount() *account {
	return &account{lastStep: -1, recovery: map[string]bool{recoveryHash("ZK4M-7QP2-VN8T-XH3R"): true}} // @note Only hashes are stored. A stolen database does not give working codes.
}

// @end

// @step login
func secondFactor(a *account, code string, at int64) string {
	if a.locked {
		return "locked" // @note Checked first: a locked account does not even look at the code, so a guess cannot be confirmed.
	}
	here := at / 30
	for step := here - window; step <= here+window; step++ {
		if subtle.ConstantTimeCompare([]byte(hotp(step)), []byte(code)) == 1 && step > a.lastStep { // @note A step at or below lastStep was used already.
			a.lastStep, a.fails = step, 0
			return fmt.Sprintf("accepted step %d", step)
		}
	}
	a.fails++ // @note A wrong code and a replayed code both count as failures.
	if a.fails >= limit {
		a.locked = true
	}
	return "refused"
}

func redeemRecovery(a *account, code string) string {
	h := recoveryHash(code)
	if a.recovery[h] {
		delete(a.recovery, h) // @note Single use: it is removed the moment it works.
		return "accepted"
	}
	return "refused"
}

// @end

// @step demo
func show(label, value string) { fmt.Printf("%-26s : %s\n", label, value) }

func main() {
	typed := hotp(now / 30) // what alice reads from her app and types into the fake page
	a := newAccount()
	show("relay, 12 s after typing", secondFactor(a, typed, now+12))
	show("alice's own submit", secondFactor(a, typed, now+13)) // @note The attacker used the code first, so alice's genuine attempt is the replay.
	b := newAccount()
	show("relay, 45 s after typing", secondFactor(b, typed, now+45))
	c := newAccount()
	guesses := 0
	for g := 0; g < 1000000; g++ {
		guesses++
		secondFactor(c, fmt.Sprintf("%06d", g), now) // @note The attacker counts up from 000000. A code that matches would be accepted, so the limit has to stop it.
		if c.locked || c.fails == 0 {
			break
		}
	}
	if c.locked {
		show("brute force, limit 5", fmt.Sprintf("locked after %d guesses", guesses))
	} else {
		show("brute force, limit 5", "got in")
	}
	show("chance in those guesses", fmt.Sprintf("%d in 1000000", guesses*(2*window+1)))
	show("alice's right code now", secondFactor(c, hotp(now/30), now))
	d := newAccount()
	for h := range d.recovery {
		show("stored recovery hash", h[:16]+"...")
	}
	show("recovery code", redeemRecovery(d, "zk4m-7qp2-vn8t-xh3r"))
	show("recovery code again", redeemRecovery(d, "ZK4M-7QP2-VN8T-XH3R"))
}

// @end
