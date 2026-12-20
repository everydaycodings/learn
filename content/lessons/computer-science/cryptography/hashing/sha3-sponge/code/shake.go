// SHA-3 and SHAKE with Go's standard library (crypto/sha3, Go 1.24 or newer). Run: go run shake.go
package main

import (
	"bytes"
	"crypto/sha3"
	"encoding/hex"
	"fmt"
)

func yesno(b bool, yes, no string) string {
	if b {
		return yes
	}
	return no
}

// @step join
func tag(parts [][]byte, prefix bool) string {
	var data []byte
	for _, p := range parts {
		if prefix {
			data = append(data, byte(len(p))) // @note With prefix: each part is stored with its length first, so the boundaries count.
		}
		data = append(data, p...)
	}
	out := sha3.SumSHAKE128(data, 16)
	return hex.EncodeToString(out)
}

// @end

func main() {
	// @step fixed
	sum := sha3.Sum256([]byte("abc")) // @note A fixed-size hash: always 32 bytes.
	fmt.Println("sha3-256 abc :", hex.EncodeToString(sum[:]))
	// @end

	// @step xof
	long := sha3.SumSHAKE128([]byte("abc"), 32) // @note SHAKE128 lets you ask for any length. Here 32 bytes.
	short := sha3.SumSHAKE128([]byte("abc"), 16) // @note The same input, 16 bytes.
	fmt.Println("shake128 32  :", hex.EncodeToString(long))
	fmt.Println("shake128 16  :", hex.EncodeToString(short))
	fmt.Println("prefix       :", yesno(bytes.HasPrefix(long, short), "yes", "no")) // @note The short output is the start of the long one. Ask for 16 and 32 bytes and the first 16 are identical, so never treat them as two separate keys.
	// @end

	ab, c, a, bc := []byte("ab"), []byte("c"), []byte("a"), []byte("bc")
	fmt.Println("ab|c, a|bc joined  :", yesno(tag([][]byte{ab, c}, false) == tag([][]byte{a, bc}, false), "same", "different")) // @note Plain joining: ab+c and a+bc are the same bytes, so the same tag. An attacker can move the boundary.
	fmt.Println("with lengths       :", yesno(tag([][]byte{ab, c}, true) == tag([][]byte{a, bc}, true), "same", "different")) // @note With lengths the two inputs differ. SP 800-185 standardises this idea as TupleHash.
}
