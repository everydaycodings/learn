// ChaCha20 written out in full, following RFC 8439. Standard library only.
package main

import (
	"encoding/hex"
	"fmt"
	"math/bits"
)

// @step rotate
func rotl(x uint32, n int) uint32 {
	return bits.RotateLeft32(x, n) // @note Shift left n places, and bring the bits that fell off the left end back in on the right. The standard library has it built in.
}

// @end

// @step quarter
func quarterRound(s *[16]uint32, a, b, c, d int) { // @note Mixes four of the sixteen state words, in place. a, b, c and d are positions in the array.
	s[a] += s[b]               // @note Add. uint32 arithmetic wraps at 32 bits by itself.
	s[d] = rotl(s[d]^s[a], 16) // @note XOR the sum into d, then rotate d left by 16.
	s[c] += s[d]
	s[b] = rotl(s[b]^s[c], 12)
	s[a] += s[b]
	s[d] = rotl(s[d]^s[a], 8)
	s[c] += s[d]
	s[b] = rotl(s[b]^s[c], 7) // @note Four lines, three operations each: twelve in all. The rotations are 16, 12, 8 and 7.
}

// @end

// @step state
func le32(b []byte) uint32 { // @note Little-endian: the first byte is the lowest part of the word, the fourth is the highest.
	return uint32(b[0]) | uint32(b[1])<<8 | uint32(b[2])<<16 | uint32(b[3])<<24
}

func makeState(key []byte, counter uint32, nonce []byte) [16]uint32 {
	s := [16]uint32{0x61707865, 0x3320646e, 0x79622d32, 0x6b206574} // @note Row 0: four fixed constants. They spell "expand 32-byte k" in ASCII.
	for i := 0; i < 8; i++ {
		s[4+i] = le32(key[4*i:]) // @note Rows 1 and 2: the 32-byte key as eight words.
	}
	s[12] = counter // @note Word 12: the block counter, which goes up by one for each 64 bytes of message.
	for i := 0; i < 3; i++ {
		s[13+i] = le32(nonce[4*i:]) // @note Words 13 to 15: the 12-byte nonce as three words.
	}
	return s
}

// @end

var columns = [4][4]int{{0, 4, 8, 12}, {1, 5, 9, 13}, {2, 6, 10, 14}, {3, 7, 11, 15}}
var diagonals = [4][4]int{{0, 5, 10, 15}, {1, 6, 11, 12}, {2, 7, 8, 13}, {3, 4, 9, 14}}

func block(key []byte, counter uint32, nonce []byte) []byte {
	start := makeState(key, counter, nonce)
	x := start
	// @step rounds
	for i := 0; i < 10; i++ { // @note Ten double rounds are twenty rounds.
		for _, q := range columns { // @note A column round: one quarter-round down each of the four columns.
			quarterRound(&x, q[0], q[1], q[2], q[3])
		}
		for _, q := range diagonals { // @note A diagonal round: the same quarter-round along four diagonals, so columns get mixed with each other.
			quarterRound(&x, q[0], q[1], q[2], q[3])
		}
	}
	// @end
	// @step add
	for i := range x {
		x[i] += start[i] // @note Add the starting state back in, word by word. Without this the rounds could be run backwards from the output.
	}
	// @end
	// @step serialize
	out := make([]byte, 0, 64)
	for _, w := range x {
		out = append(out, byte(w), byte(w>>8), byte(w>>16), byte(w>>24)) // @note Each word becomes four bytes, lowest byte first.
	}
	return out // @note 64 bytes of keystream.
	// @end
}

// @step encrypt
func chacha20(key []byte, counter uint32, nonce, data []byte) []byte {
	out := make([]byte, len(data))
	for i := 0; i < len(data); i += 64 { // @note The message is cut into pieces of 64 bytes.
		stream := block(key, counter+uint32(i/64), nonce) // @note A new counter value for each piece gives a new block of keystream.
		for j := i; j < len(data) && j < i+64; j++ {
			out[j] = data[j] ^ stream[j-i] // @note XOR hides the message. XOR with the same keystream again gives it back.
		}
	}
	return out
}

// @end

func main() {
	// @step run
	key := make([]byte, 32)
	for i := range key {
		key[i] = byte(i)
	}
	q := [16]uint32{0x11111111, 0x01020304, 0x9b8d6f43, 0x01234567}
	quarterRound(&q, 0, 1, 2, 3)
	fmt.Printf("quarter-round: %08x %08x %08x %08x\n", q[0], q[1], q[2], q[3])
	nonce, _ := hex.DecodeString("000000000000004a00000000")
	fmt.Println("block 1:", hex.EncodeToString(block(key, 1, nonce)))
	message := []byte("Ladies and Gentlemen of the class of '99: If I could offer you only one tip for the future, sunscreen would be it.")
	sealed := chacha20(key, 1, nonce, message)
	fmt.Println("ciphertext:", hex.EncodeToString(sealed))
	fmt.Println("decrypted:", string(chacha20(key, 1, nonce, sealed)))
	// @end
}
