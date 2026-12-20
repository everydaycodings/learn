// Caesar and Vigenere on capital letters. For learning only: both are easy to break.
package main

import (
	"fmt"
	"strings"
)

// @step shift
func shiftLetter(ch rune, k int) rune {
	n := int(ch - 'A') // @note A is 0, B is 1, and Z is 25.
	return rune('A' + ((n+k)%26+26)%26) // @note Add the shift, wrap round after Z with % 26, and turn the number back into a letter. The extra + 26 keeps a negative shift positive.
}

// @end

// @step cipher
func vigenere(text, key string, decrypt bool) string {
	var out strings.Builder
	used := 0
	for _, ch := range text {
		if ch >= 'A' && ch <= 'Z' {
			k := int(key[used%len(key)] - 'A') // @note The key letter for this message letter. A means 0, so key A changes nothing.
			if decrypt {                        // @note Unlocking is locking with the opposite shift.
				k = -k
			}
			out.WriteRune(shiftLetter(ch, k))
			used++ // @note The key moves on only when a letter was locked, so spaces do not use up key letters.
		} else {
			out.WriteRune(ch)
		}
	}
	return out.String()
}

// @end

func main() {
	// @step demo
	message, key := "MEET ME AT NOON", "RIVER"
	locked := vigenere(message, key, false)
	fmt.Println("message   :", message)
	fmt.Println("key       :", key)
	fmt.Println("locked    :", locked)
	fmt.Println("unlocked  :", vigenere(locked, key, true))
	fmt.Println("caesar 3  :", vigenere(message, "D", false)) // @note A key of one letter is a Caesar cipher. D is 3.
	shifted := strings.Map(func(c rune) rune {
		if c == ' ' {
			return c
		}
		return shiftLetter(c, 3)
	}, message)
	fmt.Println("shift 3   :", shifted)
	// @end
}
