// An Enigma I with rotors I, II, III (left to right), reflector B, ring settings AAA and a plugboard. Go standard library only.
// Wirings and notches: Wikipedia, "Enigma rotor details". Check: thirty A's with start AAA give BDZGOWCXLTKSBTMCDLPBMUQOFXYHCX.
package main

import (
	"fmt"
	"strings"
)

const alpha = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
const reflector = "YRUHQSLDPXNGOKMIEBFZCWVJAT"

var rotors = [3]string{"EKMFLGDQVZNTOWYHXUSPAIBRCJ", "AJDKSIRUXBLHWTMCQGZNPYFVOE", "BDFHJLCPRTXVZNYEIWGAKMUSQO"}
var notch = [3]int{16, 4, 21} // Q, E, V: the window letter at which each rotor carries the next one along

func mod(n int) int { return ((n % 26) + 26) % 26 }

// @step rotor
func forward(c int, wiring string, offset int) int {
	return mod(strings.IndexByte(alpha, wiring[mod(c+offset)]) - offset) // @note Shift the letter by the rotor's turn, read the wire, shift back. A turned rotor is a different substitution.
}

func backward(c int, wiring string, offset int) int {
	return mod(strings.IndexByte(wiring, alpha[mod(c+offset)]) - offset) // @note On the way back the current runs through the same wires the other way: find which wire ends here.
}

// @end

// @step step
func step(pos [3]int) [3]int {
	midOnNotch := pos[1] == notch[1]
	rightOnNotch := pos[2] == notch[2]
	next := pos
	if midOnNotch {
		next[0] = mod(pos[0] + 1) // @note The left rotor moves only when the middle one sits on its notch.
	}
	if midOnNotch || rightOnNotch {
		next[1] = mod(pos[1] + 1) // @note The middle rotor moves when the right one is on its notch, and also when it is on its own notch: the double step.
	}
	next[2] = mod(pos[2] + 1) // @note The right rotor moves on every key press, like the last digit of an odometer.
	return next
}

// @end

// @step letter
func plugMap(plugs string) [26]int {
	var m [26]int
	for i := range m {
		m[i] = i
	}
	for _, pair := range strings.Fields(plugs) {
		a, b := strings.IndexByte(alpha, pair[0]), strings.IndexByte(alpha, pair[1])
		m[a], m[b] = b, a // @note A cable swaps two letters in both directions.
	}
	return m
}

func press(c int, pos [3]int, plug [26]int) int {
	c = plug[c]
	for _, i := range []int{2, 1, 0} {
		c = forward(c, rotors[i], pos[i]) // @note In through the right rotor first.
	}
	c = strings.IndexByte(alpha, reflector[c]) // @note The reflector pairs the letters up, so a letter is sent back as its partner and never as itself.
	for _, i := range []int{0, 1, 2} {
		c = backward(c, rotors[i], pos[i]) // @note Back out through the left rotor first.
	}
	return plug[c]
}

// @end

// @step message
func encrypt(text string, start [3]int, plugs string) string {
	pos, plug, out := start, plugMap(plugs), ""
	for _, ch := range text {
		pos = step(pos) // @note The rotors move before the lamp lights, so the first letter is already at AAB, not AAA.
		out += string(alpha[press(strings.IndexRune(alpha, ch), pos, plug)])
	}
	return out
}

// @end

// @step crib
func cribOffsets(cipher, crib string) []int {
	var out []int
	for at := 0; at+len(crib) <= len(cipher); at++ {
		ok := true
		for i := range crib {
			if crib[i] == cipher[at+i] {
				ok = false // @note A letter never becomes itself, so any offset where the guess meets the same letter is impossible.
			}
		}
		if ok {
			out = append(out, at)
		}
	}
	return out
}

// @end

func yesNo(b bool) string {
	if b {
		return "yes"
	}
	return "no"
}

func window(s string) [3]int {
	return [3]int{strings.IndexByte(alpha, s[0]), strings.IndexByte(alpha, s[1]), strings.IndexByte(alpha, s[2])}
}

func main() {
	aaa := [3]int{}
	const plugs = "AM FI NV PS TU WZ"
	fmt.Println("AAAAA ->", encrypt("AAAAA", aaa, ""))
	fmt.Println("A x 30 ->", encrypt(strings.Repeat("A", 30), aaa, ""))
	fmt.Println("HELLOWORLD ->", encrypt("HELLOWORLD", aaa, ""))
	fmt.Println("HELLOWORLD with plugs", plugs, "->", encrypt("HELLOWORLD", aaa, plugs))
	fmt.Println("back again ->", encrypt(encrypt("HELLOWORLD", aaa, plugs), aaa, plugs))
	p := window("ADU")
	walk := []string{"ADU"}
	for i := 0; i < 4; i++ {
		p = step(p)
		walk = append(walk, string([]byte{alpha[p[0]], alpha[p[1]], alpha[p[2]]}))
	}
	fmt.Println("double step:", strings.Join(walk, " "))
	fmt.Println("A x 26 contains an A:", yesNo(strings.Contains(encrypt(strings.Repeat("A", 26), aaa, ""), "A")))
	plain := "NOTHINGTOREPORTWETTERBERICHTFROMTHEFLEETTODAY"
	cipher := encrypt(plain, window("QEV"), plugs)
	spots := cribOffsets(cipher, "WETTERBERICHT")
	real := strings.Index(plain, "WETTERBERICHT")
	kept := false
	for _, s := range spots {
		kept = kept || s == real
	}
	fmt.Printf("crib WETTERBERICHT in %s: %d of %d offsets possible, true offset %d kept: %s\n", cipher, len(spots), len(cipher)-12, real, yesNo(kept))
}
