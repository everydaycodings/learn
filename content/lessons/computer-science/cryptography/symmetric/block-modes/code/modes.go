// ECB, CBC and CTR written by hand over one cipher.Block (the standard library's AES).
package main

import (
	"crypto/aes"
	"crypto/cipher"
	"encoding/binary"
	"fmt"
)

var (
	key   = []byte{0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15}
	iv    = []byte{16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31}
	nonce = []byte{32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43}
	text  = []byte("PAY 100 TO ALICEPAY 100 TO ALICEPAY 900 TO MALLO") // 48 bytes: three blocks
)

// @step block
func newBlock() cipher.Block {
	b, err := aes.NewCipher(key) // @note A 16-byte key selects AES-128. The Block interface only knows how to encrypt ONE 16-byte block.
	if err != nil {
		panic(err)
	}
	return b
}

// @end

func xor(dst, a, b []byte) {
	for i := range dst {
		dst[i] = a[i] ^ b[i] // @note dst may be shorter than 16 bytes (the last CTR block).
	}
}

// @step ecb
func ecb(b cipher.Block, data []byte) []byte {
	out := make([]byte, len(data))
	for i := 0; i < len(data); i += 16 {
		b.Encrypt(out[i:], data[i:i+16]) // @note Every block is encrypted alone, so equal plaintext blocks give equal ciphertext blocks.
	}
	return out
}

// @end

// @step cbc
func cbc(b cipher.Block, data, iv []byte) []byte {
	out, prev := make([]byte, len(data)), iv
	for i := 0; i < len(data); i += 16 {
		x := make([]byte, 16)
		xor(x, data[i:i+16], prev) // @note Mix in the previous ciphertext block first. This chaining hides repeats.
		b.Encrypt(out[i:], x)
		prev = out[i : i+16]
	}
	return out // @note Whole blocks only. Real data needs padding (PKCS#7), and CBC alone does not detect tampering.
}

// @end

// @step ctr
func ctr(b cipher.Block, data, nonce []byte) []byte {
	out, ks, counter := make([]byte, len(data)), make([]byte, 16), make([]byte, 16)
	copy(counter, nonce) // @note 12-byte nonce plus a 32-bit counter. The counter starts at 1.
	for i := 0; i < len(data); i += 16 {
		binary.BigEndian.PutUint32(counter[12:], uint32(i/16+1))
		b.Encrypt(ks, counter) // @note We encrypt the counter, not the data, and XOR the result in. No padding, any length.
		end := min(i+16, len(data))
		xor(out[i:end], data[i:end], ks)
	}
	return out
}

// @end

func main() {
	// @step main
	b := newBlock()
	fmt.Printf("ecb %x\n", ecb(b, text)) // @note The first two 16-byte groups are identical, because the first two plaintext blocks are.
	fmt.Printf("cbc %x\n", cbc(b, text, iv))
	fmt.Printf("ctr %x\n", ctr(b, text, nonce))
	// @end
}
