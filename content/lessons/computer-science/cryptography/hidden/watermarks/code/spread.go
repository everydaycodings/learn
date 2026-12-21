// A spread-spectrum watermark on a grey picture, with Go's standard library only.
package main

import (
	"fmt"
	"math"
)

const (
	W        = 48
	H        = 32
	KEY      = 20261221
	STRENGTH = 4
	ALPHA    = 1e-6
)

func clamp(v int) int { return max(0, min(255, v)) }

// @step picture
func makePicture() []int {
	px := []int{}
	s := uint32(12345)
	for y := 0; y < H; y++ {
		for x := 0; x < W; x++ {
			s = s*1664525 + 1013904223
			n := int(s>>24) & 3 // @note Camera-like noise, 0 to 3, the same picture as the steganography lessons.
			r, g, b := 70+3*y, 120+2*y, 200+y // @note Sky, lighter towards the horizon.
			if (x-36)*(x-36)+(y-8)*(y-8) <= 25 {
				r, g, b = 240, 200, 70 // @note The sun.
			}
			tri := (x * 2) % 16 - 8
			if tri < 0 {
				tri = -tri
			}
			if y >= 20+(tri>>1) {
				r, g, b = 50+2*y-40, 120+(tri<<2), 60 // @note Zigzag hills.
			}
			px = append(px, (77*(r+n)+150*(g+n)+29*(b+n))>>8) // @note Red, green and blue become one grey value. The weights add up to 256, so the shift by 8 divides by 256.
		}
	}
	return px
}

// @end

// @step pattern
func mix32(x uint32) uint32 {
	x = (x ^ (x >> 16)) * 0x85ebca6b // @note A scrambler for 32-bit numbers: shifts, XORs and multiplies. It is a toy. A real mark takes its pattern from a keyed cryptographic generator.
	x = (x ^ (x >> 13)) * 0xc2b2ae35
	return x ^ (x >> 16)
}

func sign(key uint32, i int) int {
	if mix32(key+uint32(i)*0x9e3779b9)>>31 == 1 { // @note Place i of the pattern for this key: +1 or -1. The same key always gives the same pattern, and a different key gives an unrelated one.
		return 1
	}
	return -1
}

// @end

// @step embed
func embed(px []int, key uint32, strength int) []int {
	out := make([]int, len(px))
	for i, v := range px {
		out[i] = clamp(v + strength*sign(key, i)) // @note Every grey value moves up or down by the strength. Clamping keeps it between 0 and 255.
	}
	return out
}

// @end

// @step detect
func detect(px []int, w, h int, key uint32, ox, oy int) (S, Q int64, m int) {
	for y := 1; y < h-1; y++ {
		for x := 1; x < w-1; x++ {
			i := y*w + x
			v := int64(4*px[i] - px[i-1] - px[i+1] - px[i-w] - px[i+w]) // @note High-pass: four times the pixel, minus its four neighbours. Smooth areas and brightness give 0, so what is left is fine grain.
			S += v * int64(sign(key, (y+oy)*W+x+ox)) // @note Multiply each value by the pattern's sign and add up. A matching pattern makes every term count the same way.
			Q += v * v // @note The sum of squares measures how big the grain is, which sets how large a chance match can be.
			m++
		}
	}
	return
}

func zOf(S, Q int64) float64 { return float64(S) / math.Sqrt(float64(Q)) } // @note How many typical chance wobbles the match is above zero.

// @end

// @step threshold
func tail(z float64) float64 {
	t := z
	for k := 60; k >= 1; k-- {
		t = z + float64(k)/t // @note A continued fraction for the area under the normal curve beyond z. It is accurate from z = 3 up.
	}
	return math.Exp(-z*z/2) / math.Sqrt(2*math.Pi) / t
}

func threshold(alpha float64) float64 {
	lo, hi := 3.0, 40.0
	for i := 0; i < 60; i++ {
		mid := (lo + hi) / 2
		if tail(mid) > alpha { // @note Halve the gap 60 times: lo always has a false alarm rate above alpha and hi never does.
			lo = mid
		} else {
			hi = mid
		}
	}
	return (lo + hi) / 2
}

// @end

// @step attacks
func brighten(px []int, d int) []int {
	out := make([]int, len(px))
	for i, v := range px {
		out[i] = clamp(v + d)
	}
	return out
}

func noise(px []int, amp int) []int {
	out := make([]int, len(px))
	for i, v := range px {
		out[i] = clamp(v + int(mix32(99+uint32(i)*0x9e3779b9)%uint32(2*amp+1)) - amp)
	}
	return out
}

func roundTo(px []int, q int) []int {
	out := make([]int, len(px))
	for i, v := range px {
		out[i] = min(255, (v+q/2)/q*q) // @note The lossy heart of compression: snap every value to the nearest multiple of q.
	}
	return out
}

func blankRightHalf(px []int) []int {
	out := append([]int{}, px...)
	for i := range out {
		if i%W >= W/2 {
			out[i] = 128
		}
	}
	return out
}

func cut(px []int, x0, y0, cw, ch int) []int {
	out := []int{}
	for y := y0; y < y0+ch; y++ {
		for x := x0; x < x0+cw; x++ {
			out = append(out, px[y*W+x])
		}
	}
	return out
}

func blur(px []int) []int {
	out := append([]int{}, px...)
	for y := 1; y < H-1; y++ {
		for x := 1; x < W-1; x++ {
			s := 0
			for dy := -1; dy <= 1; dy++ {
				for dx := -1; dx <= 1; dx++ {
					s += px[(y+dy)*W+x+dx]
				}
			}
			out[y*W+x] = (s + 4) / 9 // @note Each pixel becomes the mean of itself and its eight neighbours.
		}
	}
	return out
}

// @end

func show(label string, px []int, w, h int, key uint32, ox, oy int) {
	S, Q, m := detect(px, w, h, key, ox, oy)
	fmt.Printf("%-31s: z = %6.2f   score = %5.2f\n", label, zOf(S, Q), float64(S)/float64(4*m))
}

func main() {
	picture := makePicture()
	marked := embed(picture, KEY, STRENGTH)
	lo, hi, changed, biggest := 255, 0, 0, 0
	for i, v := range picture {
		lo, hi = min(lo, v), max(hi, v)
		d := marked[i] - v
		if d < 0 {
			d = -d
		}
		if d != 0 {
			changed++
		}
		biggest = max(biggest, d)
	}
	fmt.Printf("picture                        : %d x %d, grey values %d to %d\n", W, H, lo, hi)
	fmt.Printf("mark                           : strength %d, %d of %d values changed, by %d\n", STRENGTH, changed, len(picture), biggest)
	show("unmarked picture, right key", picture, W, H, KEY, 0, 0)
	show("marked picture, right key", marked, W, H, KEY, 0, 0)
	show("marked picture, wrong key", marked, W, H, KEY+1, 0, 0)
	limit := threshold(ALPHA)
	fmt.Printf("limit, false alarm 1 in %d : z = %.2f\n", int(math.Round(1/ALPHA)), limit)
	worst, above := -99.0, 0
	for k := 0; k < 1000; k++ {
		S, Q, _ := detect(marked, W, H, uint32(1000+k*7919), 0, 0)
		z := zOf(S, Q)
		worst = math.Max(worst, z)
		if z > limit {
			above++
		}
	}
	fmt.Printf("1000 wrong keys                : highest z = %.2f, above the limit: %d\n", worst, above)
	show("brightened by 20", brighten(marked, 20), W, H, KEY, 0, 0)
	show("noise of up to 16 added", noise(marked, 16), W, H, KEY, 0, 0)
	show("rounded to multiples of 16", roundTo(marked, 16), W, H, KEY, 0, 0)
	show("right half painted grey", blankRightHalf(marked), W, H, KEY, 0, 0)
	show("blurred", blur(marked), W, H, KEY, 0, 0)
	cropped := cut(marked, 3, 2, 40, 24)
	show("cut, offset unknown", cropped, 40, 24, KEY, 0, 0)
	show("cut, offset known (3, 2)", cropped, 40, 24, KEY, 3, 2)
	bestZ, bx, by := -99.0, 0, 0
	for oy := 0; oy < 5; oy++ {
		for ox := 0; ox < 5; ox++ {
			S, Q, _ := detect(cropped, 40, 24, KEY, ox, oy)
			if z := zOf(S, Q); z > bestZ {
				bestZ, bx, by = z, ox, oy
			}
		}
	}
	fmt.Printf("cut, 25 offsets searched       : best z = %.2f at (%d, %d), limit for 25 tries = %.2f\n", bestZ, bx, by, threshold(ALPHA/25))
}
