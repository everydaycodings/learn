// Read a version 1 tenc box and work out which blocks of a protected range the 'cbcs' pattern encrypts.
package main

import (
	"bytes"
	"encoding/hex"
	"fmt"
	"strings"
)

var tenc, _ = hex.DecodeString("0000003174656e6301000000001901007c745cac571cf7d74128e25c83c9a84e106c0e4b9d27a5f1830be2d4c7a951368f")

type Tenc struct {
	crypt, skip, protected, ivSize int
	kid, constant                  string
}

// @step parse
func parseTenc(b []byte) (Tenc, error) { // b is the payload, after the 8-byte box header
	if len(b) < 24 {
		return Tenc{}, fmt.Errorf("tenc is %d bytes, needs at least 24", len(b))
	}
	if b[0] > 1 {
		return Tenc{}, fmt.Errorf("tenc version %d is not 0 or 1", b[0])
	}
	t := Tenc{crypt: int(b[5] >> 4), skip: int(b[5] & 15), protected: int(b[6]), ivSize: int(b[7]), kid: hex.EncodeToString(b[8:24])} // @note Version 1 keeps the pattern in one byte: crypt_byte_block in the high 4 bits, skip_byte_block in the low 4 bits. 0x19 is 1 and 9.
	rest := b[24:]
	if t.ivSize != 0 && t.ivSize != 8 && t.ivSize != 16 {
		return t, fmt.Errorf("per-sample IV size %d is not 0, 8 or 16", t.ivSize)
	}
	if t.protected == 1 && t.ivSize == 0 { // @note No IV per sample: one constant IV for the whole track follows the key ID, with its own size byte.
		if len(rest) == 0 {
			return t, fmt.Errorf("per-sample IV size is 0 but there is no constant IV size")
		}
		if rest[0] != 8 && rest[0] != 16 {
			return t, fmt.Errorf("constant IV size %d is not 8 or 16", rest[0])
		}
		if len(rest) != 1+int(rest[0]) {
			return t, fmt.Errorf("constant IV size is %d but %d IV bytes follow", rest[0], len(rest)-1)
		}
		t.constant = hex.EncodeToString(rest[1:])
	}
	return t, nil
}

// @end

// @step runs
func runs(size, crypt, skip int) ([][2]int, error) {
	if crypt == 0 && skip > 0 {
		return nil, fmt.Errorf("pattern %d:%d would encrypt nothing", crypt, skip)
	}
	blocks := size / 16 // @note Only whole 16-byte blocks are encrypted. The partial block at the end, size % 16 bytes, stays clear.
	out := [][2]int{}
	if skip == 0 { // @note A pattern with no skip, such as 0:0 or 10:0, encrypts every whole block.
		if blocks > 0 {
			out = append(out, [2]int{0, blocks * 16})
		}
		return out, nil
	}
	for b := 0; b < blocks; b += crypt + skip {
		out = append(out, [2]int{b * 16, min(b+crypt, blocks) * 16})
	}
	return out, nil
}

// @end

// @step show
func describe(size, crypt, skip int, note string) {
	r, _ := runs(size, crypt, skip)
	parts := []string{}
	for _, s := range r {
		parts = append(parts, fmt.Sprintf("%d-%d", s[0], s[1]))
	}
	spans := strings.Join(parts, " ")
	if spans == "" {
		spans = "nothing"
	}
	fmt.Printf("%d bytes at %d:%d%s: encrypt %s, partial block at the end: %d bytes\n", size, crypt, skip, note, spans, size%16)
}

func main() {
	payload := tenc[8:]
	t, _ := parseTenc(payload)
	fmt.Printf("tenc version 1, pattern %d:%d, protected %d, per-sample IV size %d\n", t.crypt, t.skip, t.protected, t.ivSize)
	fmt.Println("  key ID", t.kid)
	fmt.Println("  constant IV", t.constant)
	describe(407, t.crypt, t.skip, "")
	describe(176, 2, 3, "")
	describe(165, 0, 0, ", no subsamples")
	describe(21, t.crypt, t.skip, "")
	describe(15, t.crypt, t.skip, "")
	if _, err := runs(100, 0, 9); err != nil {
		fmt.Println("pattern 0:9: refused:", err)
	}
	cut := func(parts ...[]byte) []byte { return bytes.Join(parts, nil) }
	cases := []struct {
		name string
		bad  []byte
	}{
		{"no constant IV", payload[:24]},
		{"constant IV size 12", cut(payload[:24], []byte{12}, payload[25:37])},
		{"constant IV cut short", payload[:30]},
		{"version 2", cut([]byte{2}, payload[1:])},
	}
	for _, c := range cases {
		if _, err := parseTenc(c.bad); err != nil {
			fmt.Printf("%s: refused: %v\n", c.name, err)
		}
	}
}

// @end
