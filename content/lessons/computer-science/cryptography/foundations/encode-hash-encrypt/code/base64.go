// Base64 from scratch (RFC 4648). No package: only slices of numbers and a 64-character alphabet.
package main

import (
	"fmt"
	"strings"
)

// @step alphabet
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/" // @note Number 0 is A, 25 is Z, 26 is a, 51 is z, 52 is 0, 61 is 9, 62 is + and 63 is /. Six bits can hold 0 to 63, so this is one character per six bits.

// @end

func encode(data []byte) string {
	out := ""
	for i := 0; i < len(data); i += 3 { // @note Three bytes at a time: 24 bits, which is exactly four groups of six.
		group := data[i:min(i+3, len(data))]
		// @step join
		padded := append(append([]byte{}, group...), make([]byte, 3-len(group))...) // @note The last group may hold fewer than three bytes. Missing bytes count as zero for now.
		n := int(padded[0])<<16 | int(padded[1])<<8 | int(padded[2])                  // @note Shift each byte to its place and combine: one 24-bit number.
		// @end
		// @step split
		sextets := []int{(n >> 18) & 63, (n >> 12) & 63, (n >> 6) & 63, n & 63} // @note Cut the 24 bits into four numbers from 0 to 63. & 63 keeps the lowest six bits.
		// @end
		// @step lookup
		chars := ""
		for _, s := range sextets {
			chars += string(alphabet[s]) // @note Each number picks one character of the alphabet.
		}
		// @end
		// @step pad
		kept := len(group) + 1                              // @note 1 byte holds 8 bits, which fill 2 characters. 2 bytes fill 3 characters. 3 bytes fill 4.
		out += chars[:kept] + strings.Repeat("=", 4-kept) // @note The characters that only held filler zeros are replaced by =, so the length is always a multiple of 4.
		// @end
	}
	return out
}

// @step decode
// decode returns the bytes, or ok=false when the text is not exactly what encode could have written.
func decode(text string) (out []byte, ok bool) {
	if len(text)%4 != 0 { // @note Encoder output is always a multiple of 4 characters.
		return nil, false
	}
	body := strings.TrimSuffix(strings.TrimSuffix(text, "="), "=") // @note Only the last one or two characters may be =.
	out = []byte{}
	for i := 0; i < len(body); i += 4 {
		group := body[i:min(i+4, len(body))]
		n := 0
		for k, c := range group {
			v := strings.IndexRune(alphabet, c)
			if v < 0 { // @note A character outside the alphabet, or an = in the middle. Refuse, do not guess.
				return nil, false
			}
			n |= v << (18 - 6*k) // @note Put the six-bit numbers side by side again.
		}
		count := len(group) * 6 / 8 // @note 4 characters give 3 bytes, 3 give 2, 2 give 1.
		if n&(1<<(24-8*count)-1) != 0 { // @note The bits beyond the last whole byte must be zero. Otherwise two different texts would decode to the same bytes.
			return nil, false
		}
		out = append(out, []byte{byte(n >> 16), byte(n >> 8), byte(n)}[:count]...)
	}
	return out, true
}

// @end

func main() {
	// @step check
	for _, word := range []string{"Hi Bob", "Hi B", "Hi"} {
		fmt.Printf("%s -> %s\n", word, encode([]byte(word)))
	}
	rfc := [][2]string{{"", ""}, {"f", "Zg=="}, {"fo", "Zm8="}, {"foo", "Zm9v"}, {"foob", "Zm9vYg=="}, {"fooba", "Zm9vYmE="}, {"foobar", "Zm9vYmFy"}} // @note The test vectors from RFC 4648 section 10.
	good := true
	for _, v := range rfc {
		back, ok := decode(v[1])
		good = good && encode([]byte(v[0])) == v[1] && ok && string(back) == v[0]
	}
	fmt.Println("rfc 4648 section 10 :", map[bool]string{true: "ok", false: "FAILED"}[good])
	hi, _ := decode("SGkgQm9i")
	fmt.Println("decode SGkgQm9i :", string(hi))
	for _, bad := range []string{"SGk", "SG!g", "SGk=SGk=", "Zh=="} {
		_, ok := decode(bad)
		fmt.Printf("refused %s : %s\n", bad, map[bool]string{true: "NO", false: "yes"}[ok])
	}
	// @end
}
