// SHA-256 from scratch, following FIPS 180-4. Run with: go run sha256.go
package main

import "fmt"

// @step constants
var H0 = [8]uint32{ // @note The eight start values: the first 32 bits of the square roots of the first 8 primes.
	0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
}

var K = [64]uint32{ // @note The 64 round constants: the first 32 bits of the cube roots of the first 64 primes. Nothing hidden up the sleeve.
	0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
	0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
	0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
	0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
	0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
	0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
	0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
	0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
}

// @end

func rotr(x uint32, n uint) uint32 { return x>>n | x<<(32-n) } // @note Rotate right inside 32 bits: the bits that fall off the right come back on the left.

// @step pad
func pad(msg []byte) []byte {
	zeros := (55 - len(msg)) & 63 // @note Zero bytes so that message + 0x80 + zeros + 8 length bytes is a multiple of 64. The mask copes with a negative count.
	out := append([]byte{}, msg...)
	out = append(out, 0x80)                       // @note A single 1 bit (0x80), then zeros, then the length.
	out = append(out, make([]byte, zeros)...)
	bits := uint64(len(msg)) * 8 // @note The length in BITS.
	for i := 7; i >= 0; i-- {
		out = append(out, byte(bits>>(8*uint(i)))) // @note As 8 bytes, biggest first.
	}
	return out
}

// @end

// @step schedule
func schedule(block []byte) [64]uint32 {
	var w [64]uint32
	for i := 0; i < 16; i++ {
		w[i] = uint32(block[4*i])<<24 | uint32(block[4*i+1])<<16 | uint32(block[4*i+2])<<8 | uint32(block[4*i+3]) // @note The 64 bytes become 16 words of 32 bits, biggest byte first.
	}
	for t := 16; t < 64; t++ {
		s0 := rotr(w[t-15], 7) ^ rotr(w[t-15], 18) ^ (w[t-15] >> 3) // @note Small sigma 0: two rotations and one shift, XORed.
		s1 := rotr(w[t-2], 17) ^ rotr(w[t-2], 19) ^ (w[t-2] >> 10)  // @note Small sigma 1, on the word two places back.
		w[t] = w[t-16] + s0 + w[t-7] + s1                           // @note Each new word mixes four earlier ones. uint32 addition wraps by itself, which is the "keep 32 bits".
	}
	return w
}

// @end

// @step rounds
func compress(h [8]uint32, block []byte) [8]uint32 {
	w := schedule(block)
	a, b, c, d, e, f, g, hh := h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7] // @note The eight working variables start as the running value.
	for t := 0; t < 64; t++ {
		s1 := rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)  // @note Big sigma 1: three rotations of e, XORed.
		ch := (e & f) ^ (^e & g)                      // @note Choose: wherever a bit of e is 1 take f, wherever it is 0 take g.
		t1 := hh + s1 + ch + K[t] + w[t]              // @note T1 adds h, the sigma, the choice, the round constant and the schedule word.
		s0 := rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)  // @note Big sigma 0: three rotations of a.
		maj := (a & b) ^ (a & c) ^ (b & c)            // @note Majority: each bit is whatever at least two of a, b, c agree on.
		t2 := s0 + maj
		hh, g, f, e, d, c, b, a = g, f, e, d+t1, c, b, a, t1+t2 // @note Everything slides one place right. Only a and e get new values.
	}
	v := [8]uint32{a, b, c, d, e, f, g, hh}
	for i := range h {
		h[i] += v[i] // @note Add the result back onto the running value. This is what makes it one-way.
	}
	return h
}

// @end

// @step digest
func sha256(msg []byte) string {
	h := H0 // @note The running value starts at the fixed start values.
	padded := pad(msg)
	for i := 0; i < len(padded); i += 64 {
		h = compress(h, padded[i:i+64]) // @note One block at a time. The result of one block is the start of the next.
	}
	out := ""
	for _, x := range h {
		out += fmt.Sprintf("%08x", x) // @note Eight words become 32 bytes, shown as 64 hex digits.
	}
	return out
}

// @end

func main() {
	fmt.Println("abc :", sha256([]byte("abc")))
	fmt.Println("448 :", sha256([]byte("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq")))
}
