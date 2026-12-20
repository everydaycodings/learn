// Hide a message in the lowest bit of a picture's colour values. Standard library only.
package main

import "fmt"

const W, H = 48, 32
const KEY = 20261220

var MESSAGE = []byte("MEET AT 6")

func lcg(s uint32) uint32 { return s*1664525 + 1013904223 } // @note A tiny number generator, 32 bits wide. It makes the same noise and the same order everywhere.

func abs(a int) int {
	if a < 0 {
		return -a
	}
	return a
}

// @step picture
func makePicture() []int {
	px := []int{}
	s := uint32(12345)
	for y := 0; y < H; y++ {
		for x := 0; x < W; x++ {
			s = lcg(s)
			n := int(s>>24) & 3 // @note Camera-like noise, 0 to 3, added to red, green and blue alike.
			r, g, b := 70+3*y, 120+2*y, 200+y // @note Sky, lighter towards the horizon.
			if (x-36)*(x-36)+(y-8)*(y-8) <= 25 {
				r, g, b = 240, 200, 70 // @note The sun: every pixel within 5 steps of (36, 8).
			}
			tri := abs((x*2)%16 - 8)
			if y >= 20+(tri>>1) {
				r, g, b = 50+2*y-40, 120+(tri<<2), 60 // @note Zigzag hills along the bottom.
			}
			px = append(px, r+n, g+n, b+n) // @note Three numbers per pixel, each 0 to 255, row by row.
		}
	}
	return px
}

// @end

// @step bits
func toBits(data []byte) []int {
	bits := []int{}
	for _, b := range data {
		for i := 0; i < 8; i++ {
			bits = append(bits, int(b>>(7-i))&1) // @note Each byte becomes eight bits, the top bit first.
		}
	}
	return bits
}

func fromBits(bits []int) []byte {
	out := []byte{}
	for k := 0; k+8 <= len(bits); k += 8 {
		v := 0
		for _, bit := range bits[k : k+8] {
			v = v*2 + bit // @note Eight bits back into one byte.
		}
		out = append(out, byte(v))
	}
	return out
}

func stream(data []byte) []int {
	return append(toBits([]byte{byte(len(data) >> 8), byte(len(data) & 255)}), toBits(data)...) // @note Two length bytes first, so the reader knows where to stop.
}

// @end

// @step hide
func hide(px []int, data []byte, order []int) []int {
	bits := stream(data)
	if len(bits) > len(px) {
		panic("message too long for this picture") // @note One bit per value is all the room there is.
	}
	out := append([]int{}, px...) // @note Work on a copy, so the cover stays as it was.
	for i, bit := range bits {
		at := i // @note Without a key the bits go in from the top. With one, to the places the key picks.
		if order != nil {
			at = order[i]
		}
		out[at] = (out[at] &^ 1) | bit // @note Clear the lowest bit, then put the message bit there.
	}
	return out
}

// @end

// @step reveal
func reveal(px []int, order []int) []byte {
	low := func(i int) int { // @note Read only the lowest bit of the i-th place.
		if order != nil {
			i = order[i]
		}
		return px[i] & 1
	}
	n := 0
	for i := 0; i < 16; i++ {
		n = n*2 + low(i) // @note The first 16 bits are the length in bytes.
	}
	if 16+n*8 > len(px) {
		return nil // @note A length that cannot fit means this is not our message (wrong key, or a damaged picture).
	}
	bits := make([]int, n*8)
	for i := range bits {
		bits[i] = low(16 + i)
	}
	return fromBits(bits)
}

// @end

// @step spread
func keyedOrder(n int, key uint32) []int {
	order := make([]int, n)
	for i := range order {
		order[i] = i
	}
	s := key
	for i := n - 1; i > 0; i-- { // @note A shuffle of all the places 0 to n-1, steered by the key.
		s = lcg(s)
		j := int(s>>8) % (i + 1)
		order[i], order[j] = order[j], order[i]
	}
	return order
}

// @end

func main() {
	cover := makePicture()
	fmt.Printf("picture  : %d x %d, %d values, room for %d bytes\n", W, H, len(cover), (len(cover)-16)/8)
	fmt.Println("first six:", cover[0], cover[1], cover[2], cover[3], cover[4], cover[5])

	stego := hide(cover, MESSAGE, nil)
	changed, biggest := 0, 0
	for i := range cover {
		if d := abs(cover[i] - stego[i]); d > 0 {
			changed++
			if d > biggest {
				biggest = d
			}
		}
	}
	fmt.Printf("hidden   : %d bits, %d values changed, biggest change %d\n", len(stream(MESSAGE)), changed, biggest)
	fmt.Println("revealed :", string(reveal(stego, nil)))

	order := keyedOrder(len(cover), KEY)
	spread := hide(cover, MESSAGE, order)
	fmt.Println("spread   : first places", order[0], order[1], order[2], order[3], order[4])
	fmt.Println("spread revealed :", string(reveal(spread, order)))
	fmt.Println("wrong key reads it :", string(reveal(spread, keyedOrder(len(cover), KEY+1))) == string(MESSAGE))
}
