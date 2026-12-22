// One-time codes the way RFC 4226 and RFC 6238 describe them, with alice's secret. Standard library only.
package main

import (
	"crypto/hmac"
	"crypto/sha1"
	"crypto/subtle"
	"encoding/binary"
	"fmt"
	"strings"
)

const alice = "HKOF44NQJWBPNQPHUCNV2PZENCWOAE2X" // the secret shown to alice as text, base32
const now = 1700000000                           // a moment in unix seconds: 20 seconds into step 56666666

// @step base32
func base32Decode(text string) []byte {
	const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
	clean := strings.NewReplacer(" ", "", "-", "").Replace(strings.TrimRight(strings.ToUpper(text), "="))
	bits := ""
	for _, c := range clean {
		bits += fmt.Sprintf("%05b", strings.IndexRune(alphabet, c)) // @note Each letter is five bits: its place in the alphabet.
	}
	out := []byte{}
	for i := 0; i+8 <= len(bits); i += 8 { // @note Cut into groups of 8 bits. Spare bits at the end are padding and are dropped.
		var b byte
		fmt.Sscanf(bits[i:i+8], "%b", &b)
		out = append(out, b)
	}
	return out
}

// @end

// @step hotp
func hotp(key []byte, counter uint64, digits int) string {
	msg := make([]byte, 8)
	binary.BigEndian.PutUint64(msg, counter) // @note The counter as 8 bytes, biggest byte first (big-endian).
	mac := hmac.New(sha1.New, key)
	mac.Write(msg)
	digest := mac.Sum(nil)                                         // @note HMAC-SHA-1: 20 bytes that only someone with the key can make.
	offset := digest[19] & 0x0f                                    // @note The last 4 bits of the last byte pick where to read.
	number := binary.BigEndian.Uint32(digest[offset:offset+4]) & 0x7fffffff // @note Four bytes from there, with the top bit cleared.
	mod := uint32(1)
	for i := 0; i < digits; i++ {
		mod *= 10
	}
	return fmt.Sprintf("%0*d", digits, number%mod) // @note Keep the last digits and pad with zeros, so 026920 stays six characters.
}

// @end

// @step totp
func timeStep(unix int64) int64 { return unix / 30 } // @note TOTP is HOTP whose counter is the number of whole 30-second steps since 1970.

func totp(key []byte, unix int64, digits int) string {
	return hotp(key, uint64(timeStep(unix)), digits)
}

// @end

// @step verify
func verify(key []byte, code string, at int64, last int64) (string, int64) {
	here := timeStep(at)
	replay := int64(-1)
	for step := here - 1; step <= here+1; step++ { // @note Look one step back and one forward, for clocks that disagree a little.
		want := hotp(key, uint64(step), 6)
		if subtle.ConstantTimeCompare([]byte(want), []byte(code)) != 1 { // @note A comparison that takes the same time wherever the texts differ.
			continue
		}
		if step > last {
			return "accepted", step
		}
		replay = step // @note The code is right but its step was already used, or is older than one that was. Refuse it.
	}
	if replay >= 0 {
		return "replay", replay
	}
	return "wrong", -1
}

// @end

// @step demo
func uri(secret, issuer, account string) string {
	return fmt.Sprintf("otpauth://totp/%s:%s?secret=%s&issuer=%s&algorithm=SHA1&digits=6&period=30", issuer, account, secret, issuer) // @note What the QR code carries. The app reads the secret from it.
}

func show(label string, value any) { fmt.Printf("%-22s : %v\n", label, value) }

func main() {
	rfc := []byte("12345678901234567890")
	show("rfc4226 counter 0", hotp(rfc, 0, 6))
	show("rfc4226 counter 9", hotp(rfc, 9, 6))
	show("rfc6238 t=59, 8 digits", totp(rfc, 59, 8))
	key := base32Decode(alice)
	show("alice secret", alice)
	show("alice uri", uri(alice, "example.com", "alice@example.com"))
	show("alice step", timeStep(now))
	show("alice code", totp(key, now, 6))
	last := int64(-1)
	tries := []struct {
		label string
		code  string
		at    int64
	}{
		{"submit code", totp(key, now, 6), now},
		{"submit it again", totp(key, now, 6), now},
		{"step before (slow)", totp(key, now-30, 6), now},
		{"next code, 30 s later", totp(key, now+30, 6), now + 30},
		{"code from 120 s ago", totp(key, now-90, 6), now + 30},
	}
	for _, t := range tries {
		result, step := verify(key, t.code, t.at, last)
		if result == "accepted" {
			last = step // @note Only an accepted code moves lastStep forward.
		}
		if step < 0 {
			show(t.label, result)
		} else {
			show(t.label, fmt.Sprintf("%s step %d", result, step))
		}
	}
}

// @end
