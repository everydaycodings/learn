// HKDF-SHA-256 (RFC 5869) from scratch, on top of Go's own HMAC.
package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"strings"
)

const hashLen = 32 // SHA-256 makes 32 bytes

func hmacSha256(key, msg []byte) []byte {
	m := hmac.New(sha256.New, key)
	m.Write(msg)
	return m.Sum(nil)
}

// @step extract
func extract(salt, secret []byte) []byte {
	if len(salt) == 0 {
		salt = make([]byte, hashLen) // @note No salt means 32 zero bytes.
	}
	return hmacSha256(salt, secret) // @note One HMAC. The salt is the HMAC key and the secret is the message. The result, the PRK, is 32 bytes that look random.
}

// @end

// @step expand
func expand(prk, info []byte, length int) ([]byte, error) {
	if length > 255*hashLen {
		return nil, errors.New("HKDF cannot make more than 255 blocks") // @note The counter below is one byte and starts at 1, so 255 blocks of 32 bytes is the most there is.
	}
	var out, block []byte
	for counter := 1; counter <= (length+hashLen-1)/hashLen; counter++ { // @note One block for every 32 bytes wanted, rounded up.
		input := append(append(append([]byte{}, block...), info...), byte(counter)) // @note The previous block, the label, and a one-byte counter.
		block = hmacSha256(prk, input)                                              // @note The PRK is the HMAC key.
		out = append(out, block...)
	}
	return out[:length], nil // @note The last block is cut to fit. Asking for less never gives different bytes, only fewer.
}

// @end

// @step hkdf
func hkdf(secret, salt, info []byte, length int) []byte {
	out, _ := expand(extract(salt, secret), info, length) // @note The whole function: concentrate, then stretch. The length is checked by expand.
	return out
}

// @end

// @step check
func rfcCase(ikm, salt, info string, length int, want string) bool {
	i, _ := hex.DecodeString(ikm)
	s, _ := hex.DecodeString(salt)
	n, _ := hex.DecodeString(info)
	return hex.EncodeToString(hkdf(i, s, n, length)) == want
}

// @end

func verdict(ok bool) string {
	if ok {
		return "ok"
	}
	return "WRONG"
}

func main() {
	// @step demo
	fmt.Println("rfc 5869 case 1 :", verdict(rfcCase(strings.Repeat("0b", 22), "000102030405060708090a0b0c", "f0f1f2f3f4f5f6f7f8f9", 42, "3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865"))) // @note Published answers, so a typo in the code shows up here.
	fmt.Println("rfc 5869 case 3 :", verdict(rfcCase(strings.Repeat("0b", 22), "", "", 42, "8da4e775a563c18f715f802a063c5a31b8a11f5c5ee1879ec3454e5f3c738d2d9d201395faa4b61a96c8"))) // @note Case 3 has no salt and no info.
	secret, _ := hex.DecodeString("9f2e7c41d0b86a35e1f4083c7a95d2b64c81e07fa3592d6bb0c4178e3a5f9d02") // @note Our running secret: the 32 bytes two sides agreed on.
	prk := extract([]byte("salt-8e31c2a7d4"), secret)
	fmt.Println("prk     :", hex.EncodeToString(prk))
	c2s, _ := expand(prk, []byte("example v1 client to server key"), 32) // @note One label per job. Different labels give unrelated keys.
	s2c, _ := expand(prk, []byte("example v1 server to client key"), 32)
	nonce, _ := expand(prk, []byte("example v1 nonce base"), 12)
	fmt.Println("c2s     :", hex.EncodeToString(c2s))
	fmt.Println("s2c     :", hex.EncodeToString(s2c))
	fmt.Println("nonce   :", hex.EncodeToString(nonce))
	if _, err := expand(prk, []byte("x"), 255*hashLen+1); err != nil {
		fmt.Println("too long: refused") // @note HKDF cannot stretch without limit.
	}
	// @end
}
