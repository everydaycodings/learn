// Encrypt with AES-256-GCM first, then hide the sealed bytes in a picture. Standard library only.
package main

import (
	"crypto/aes"
	"crypto/cipher"
	"fmt"
)

const W, H = 48, 32

func demoKey() []byte { // @note A fixed demo key, so the output is the same every run. A real key is random, secret and never in source code.
	k := make([]byte, 32)
	for i := range k {
		k[i] = byte(i)
	}
	return k
}

func demoNonce() []byte { // @note A fixed demo nonce for the same reason. A real one is fresh for every message.
	n := make([]byte, 12)
	for i := range n {
		n[i] = byte(0xa0 + i)
	}
	return n
}

func lcg(s uint32) uint32 { return s*1664525 + 1013904223 }

func abs(a int) int {
	if a < 0 {
		return -a
	}
	return a
}

func makePicture() []int { // the same picture as the previous listing
	px := []int{}
	s := uint32(12345)
	for y := 0; y < H; y++ {
		for x := 0; x < W; x++ {
			s = lcg(s)
			n := int(s>>24) & 3
			r, g, b := 70+3*y, 120+2*y, 200+y
			if (x-36)*(x-36)+(y-8)*(y-8) <= 25 {
				r, g, b = 240, 200, 70
			}
			tri := abs((x*2)%16 - 8)
			if y >= 20+(tri>>1) {
				r, g, b = 50+2*y-40, 120+(tri<<2), 60
			}
			px = append(px, r+n, g+n, b+n)
		}
	}
	return px
}

func stream(data []byte) []int {
	bits := []int{}
	for _, b := range append([]byte{byte(len(data) >> 8), byte(len(data) & 255)}, data...) {
		for i := 0; i < 8; i++ {
			bits = append(bits, int(b>>(7-i))&1)
		}
	}
	return bits
}

func hide(px []int, data []byte) []int {
	out := append([]int{}, px...)
	for i, bit := range stream(data) {
		out[i] = (out[i] &^ 1) | bit
	}
	return out
}

func reveal(px []int) []byte {
	n := 0
	for i := 0; i < 16; i++ {
		n = n*2 + px[i]&1
	}
	if 16+n*8 > len(px) {
		return nil
	}
	out := make([]byte, n)
	for k := range out {
		for j := 0; j < 8; j++ {
			out[k] = out[k]*2 + byte(px[16+k*8+j]&1)
		}
	}
	return out
}

// @step seal
func aadOf(px []int) []byte {
	aad := []byte{W, H}
	for _, v := range px {
		aad = append(aad, byte(v&254)) // @note Everything about the picture except its lowest bits. Hiding never changes these, so sender and reader get the same bytes.
	}
	return aad
}

func newGCM() cipher.AEAD {
	block, _ := aes.NewCipher(demoKey())
	g, _ := cipher.NewGCM(block) // @note Go's standard AES-GCM, with a 12-byte nonce and a 16-byte tag.
	return g
}

func seal(px []int, message string) []byte {
	return append(demoNonce(), newGCM().Seal(nil, demoNonce(), []byte(message), aadOf(px))...) // @note Encrypt first. The result is nonce, then ciphertext, then the 16-byte tag, which also covers the picture's upper bits.
}

// @end

// @step open
func openSealed(px []int) (string, bool) {
	blob := reveal(px) // @note Find the bytes in the lowest bits, exactly as before.
	if len(blob) < 28 {
		return "", false // @note Too short to hold a nonce and a tag.
	}
	plain, err := newGCM().Open(nil, blob[:12], blob[12:], aadOf(px)) // @note The tag is checked before any plaintext comes out.
	if err != nil {
		return "", false // @note Damaged or changed: say so, and hand back nothing at all.
	}
	return string(plain), true
}

// @end

func verdict(px []int) string {
	if got, ok := openSealed(px); ok {
		return "accepted: " + got
	}
	return "rejected"
}

func withChange(px []int, i, delta int) []int {
	out := append([]int{}, px...)
	out[i] ^= delta
	return out
}

func main() {
	cover := makePicture()
	blob := seal(cover, "MEET AT 6")

	// @step hide
	stego := hide(cover, blob) // @note The hidden bytes now look like random noise, because that is what ciphertext is.
	// @end
	used := len(stream(blob))
	changed := 0
	for i := range cover {
		if cover[i] != stego[i] {
			changed++
		}
	}
	fmt.Printf("sealed   : %d bytes, %x\n", len(blob), blob)
	fmt.Printf("hidden   : %d bits, %d values changed\n", used, changed)
	got, _ := openSealed(stego)
	fmt.Println("opened   :", got)

	// @step attack
	bright := make([]int, len(stego))
	for i, v := range stego {
		bright[i] = v + 1
	}
	fmt.Println("one hidden bit flipped         :", verdict(withChange(stego, 40, 1))) // @note Changes the ciphertext, so the tag fails.
	fmt.Println("one upper bit changed elsewhere:", verdict(withChange(stego, used+100, 2))) // @note Not a hidden bit at all, but the tag covers the picture, so it fails too.
	fmt.Println("whole picture brightened by 1  :", verdict(bright)) // @note Every lowest bit flips, so the message is damaged.
	fmt.Println("unused lowest bit flipped      :", verdict(withChange(stego, used+100, 1))) // @note Past the end of the message there is nothing to protect, so this is not noticed.
	// @end
}
