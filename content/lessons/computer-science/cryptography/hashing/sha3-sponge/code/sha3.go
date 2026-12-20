// SHA3-256 from scratch, following FIPS 202. Run: go run sha3.go
package main

import (
	"fmt"
	"math/bits"
	"strings"
)

// @step constants
var rho = [25]int{ // @note How far rho turns each lane, in bits. Lane (x, y) is at index x + 5y.
	0, 1, 62, 28, 27,
	36, 44, 6, 55, 20,
	3, 10, 43, 25, 39,
	41, 45, 15, 21, 8,
	18, 2, 61, 56, 14,
}
var rc = [24]uint64{ // @note One round constant per round. Iota XORs it into lane 0, so no two rounds are the same.
	0x0000000000000001, 0x0000000000008082, 0x800000000000808A, 0x8000000080008000,
	0x000000000000808B, 0x0000000080000001, 0x8000000080008081, 0x8000000000008009,
	0x000000000000008A, 0x0000000000000088, 0x0000000080008009, 0x000000008000000A,
	0x000000008000808B, 0x800000000000008B, 0x8000000000008089, 0x8000000000008003,
	0x8000000000008002, 0x8000000000000080, 0x000000000000800A, 0x800000008000000A,
	0x8000000080008081, 0x8000000000008080, 0x0000000080000001, 0x8000000080008008,
}

// @end

// @step rotl
func rotl(x uint64, n int) uint64 {
	return bits.RotateLeft64(x, n) // @note Turn a 64-bit lane left by n places. Bits that fall off the left come back on the right.
}

// @end

// @step theta
func theta(a *[25]uint64) {
	var c [5]uint64
	for x := 0; x < 5; x++ {
		c[x] = a[x] ^ a[x+5] ^ a[x+10] ^ a[x+15] ^ a[x+20] // @note The parity of each column: five lanes XORed together.
	}
	for i := 0; i < 25; i++ {
		x := i % 5
		a[i] ^= c[(x+4)%5] ^ rotl(c[(x+1)%5], 1) // @note Each column gets the parity of its left neighbour and its right neighbour turned by one bit, XORed into every lane. This is the main spreading step.
	}
}

// @end

// @step rho_pi
func rhoPi(a *[25]uint64) {
	var b [25]uint64
	for x := 0; x < 5; x++ {
		for y := 0; y < 5; y++ {
			b[y+5*((2*x+3*y)%5)] = rotl(a[x+5*y], rho[x+5*y]) // @note Rho turns the lane, pi moves it to a new place: (x, y) goes to (y, 2x + 3y).
		}
	}
	*a = b
}

// @end

// @step chi
func chi(a *[25]uint64) {
	b := *a
	for y := 0; y < 5; y++ {
		for x := 0; x < 5; x++ {
			a[x+5*y] = b[x+5*y] ^ (^b[(x+1)%5+5*y] & b[(x+2)%5+5*y]) // @note The only step that is not a plain XOR: a lane is changed by an AND of its two right neighbours in the row.
		}
	}
}

// @end

// @step iota
func iota(a *[25]uint64, rnd int) {
	a[0] ^= rc[rnd] // @note A fixed constant into one lane, different every round.
}

// @end

// @step permute
func keccakF(a *[25]uint64) {
	for rnd := 0; rnd < 24; rnd++ { // @note Twenty-four rounds of the same five steps.
		theta(a)
		rhoPi(a)
		chi(a)
		iota(a, rnd)
	}
}

// @end

// @step sponge
func pad(msg []byte, rate int, suffix byte) []byte {
	q := rate - len(msg)%rate // @note Bytes left in the last block, at least 1.
	p := append([]byte{}, msg...)
	if q == 1 {
		return append(p, suffix|0x80) // @note One byte left: the domain bits and the final 1 bit share it (0x86 for SHA3-256).
	}
	p = append(p, suffix) // @note The domain bits, zeros, then a last 1 bit.
	p = append(p, make([]byte, q-2)...)
	return append(p, 0x80)
}

func sponge(msg []byte, rate int, suffix byte, outLen int) string {
	var a [25]uint64 // @note 1600 bits, all zero. Only the first `rate` bytes ever meet the message.
	p := pad(msg, rate, suffix)
	for off := 0; off < len(p); off += rate {
		for i := 0; i < rate; i++ {
			a[i/8] ^= uint64(p[off+i]) << (8 * (i % 8)) // @note Soak: XOR the block into the first `rate` bytes of the state, lane by lane, least significant byte first.
		}
		keccakF(&a) // @note Stir the whole state, including the part the message never touched.
	}
	var sb strings.Builder
	for i := 0; i < outLen; i++ {
		fmt.Fprintf(&sb, "%02x", byte(a[i/8]>>(8*(i%8)))) // @note Squeeze: read bytes from the same first `rate` bytes. The rest stays hidden. 32 bytes is less than one block, so one squeeze is enough.
	}
	return sb.String()
}

// @end

func sha3x256(msg []byte) string {
	return sponge(msg, 136, 0x06, 32) // @note Rate 136 bytes = 1088 bits, so the capacity is 512 bits. The domain byte 0x06 marks SHA-3.
}

func main() {
	fmt.Println("abc         :", sha3x256([]byte("abc")))
	fmt.Println("empty       :", sha3x256([]byte("")))
	fmt.Println("200 letters :", sha3x256([]byte(strings.Repeat("a", 200))))
	fmt.Println("keccak-256  :", sponge([]byte("abc"), 136, 0x01, 32))
}
