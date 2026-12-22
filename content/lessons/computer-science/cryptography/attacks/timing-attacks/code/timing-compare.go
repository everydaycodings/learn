// Compare a secret tag with a guess: the leaky way, the hand-written constant-time way, and the platform's tool. Prints step counts and results, never times.
// Go standard library only.
package main

import (
	"crypto/subtle"
	"fmt"
	"strings"
)

var secret = []byte("K7QZ")
var guesses = []string{"A7QZ", "KXQZ", "K7XZ", "K7QX", "K7QZ"}

// @step early-exit
func earlyExit(a, b []byte) (bool, int) {
	steps := 0
	for i := 0; i < len(a) && i < len(b); i++ {
		steps++
		if a[i] != b[i] { // @note This branch depends on the secret: the loop ends as soon as a byte is wrong, so the work done tells how many leading bytes matched.
			return false, steps
		}
	}
	return len(a) == len(b), steps
}

// @end

// @step xor-accumulate
func xorAccumulate(a, b []byte) (bool, int) {
	diff := len(a) ^ len(b) // @note Start from the length difference, so a tag that is a prefix of the other cannot pass.
	steps := 0
	for i := 0; i < len(a) && i < len(b); i++ {
		diff |= int(a[i] ^ b[i]) // @note XOR is 0 only when the bytes match. OR keeps any difference. There is no branch on the data and every byte is visited.
		steps++
	}
	return diff == 0, steps
}

// @end

// @step platform
func platformEqual(a, b []byte) bool {
	return subtle.ConstantTimeCompare(a, b) == 1 // @note The standard library's tool for exactly this job. It returns 0 at once when the lengths differ.
}

// @end

// @step verify
func verify(secret, guess []byte) bool {
	if len(secret) != len(guess) { // @note The length of a tag is public (it is fixed by the algorithm), so returning early here leaks nothing new.
		return false
	}
	return platformEqual(secret, guess)
}

// @end

func yes(v bool) string {
	if v {
		return "yes"
	}
	return "no"
}

func main() {
	line := func(label string, f func(g string) string) {
		parts := []string{}
		for _, g := range guesses {
			parts = append(parts, g+"="+f(g))
		}
		fmt.Printf("%-22s: %s\n", label, strings.Join(parts, " "))
	}
	line("early-exit steps", func(g string) string { _, s := earlyExit(secret, []byte(g)); return fmt.Sprint(s) })
	line("xor-accumulate steps", func(g string) string { _, s := xorAccumulate(secret, []byte(g)); return fmt.Sprint(s) })
	line("xor-accumulate result", func(g string) string { ok, _ := xorAccumulate(secret, []byte(g)); return yes(ok) })
	line("platform result", func(g string) string { return yes(platformEqual(secret, []byte(g))) })
	guesses = []string{"K7Q", "K7QZ0", "K7QZ"}
	line("verify, other lengths", func(g string) string { return yes(verify(secret, []byte(g))) })
}
