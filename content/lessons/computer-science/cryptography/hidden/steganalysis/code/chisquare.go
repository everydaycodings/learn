// The pairs-of-values test (Westfeld and Pfitzmann) on the lesson's picture. Standard library only.
package main

import (
	"fmt"
	"math"
)

const W, H = 48, 32

var MESSAGE = []byte("MEET AT 6")

func lcg(s uint32) uint32 { return s*1664525 + 1013904223 } // @note The same small generator as the picture lesson, 32 bits wide.

// @step picture
func makePicture(noise uint32) []int {
	px := []int{}
	var s uint32 = 12345
	for y := 0; y < H; y++ {
		for x := 0; x < W; x++ {
			s = lcg(s)
			n := int((s >> 24) & noise) // @note Camera noise. 3 is the lesson's picture; 1 is a quieter sensor.
			r, g, b := 70+3*y, 120+2*y, 200+y
			if (x-36)*(x-36)+(y-8)*(y-8) <= 25 {
				r, g, b = 240, 200, 70
			}
			d := (x*2)%16 - 8
			if d < 0 {
				d = -d
			}
			if y >= 20+(d>>1) {
				r, g, b = 50+2*y-40, 120+(d<<2), 60
			}
			px = append(px, r+n, g+n, b+n)
		}
	}
	return px
}

// @end

// @step hide
func randomBits(n int, seed uint32) []int {
	out := make([]int, n)
	s := seed
	for i := range out {
		s = lcg(s)
		out[i] = int((s >> 20) & 1) // @note Coin flips, as an encrypted message looks.
	}
	return out
}

func messageBits() []int {
	data := append([]byte{0, byte(len(MESSAGE))}, MESSAGE...) // @note Two length bytes, then the letters: 88 bits, as in the picture lesson.
	bits := []int{}
	for _, b := range data {
		for i := 7; i >= 0; i-- {
			bits = append(bits, int(b>>uint(i))&1)
		}
	}
	return bits
}

func replaceBits(px []int, bits []int) []int {
	out := append([]int{}, px...)
	for i, bit := range bits {
		out[i] = (out[i] & 254) | bit // @note Hiding by replacement: the last bit becomes the message bit.
	}
	return out
}

// @end

// @step histogram
func histogram(px []int, start, end int) [256]int {
	var h [256]int
	for _, v := range px[start:end] {
		h[v]++ // @note How many times each value from 0 to 255 occurs in the part we look at.
	}
	return h
}

// @end

// @step tail
func lnGamma(z float64) float64 {
	c := []float64{0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
		-176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7}
	a := c[0]
	t := z - 1 + 7.5
	for i := 1; i < 9; i++ {
		a += c[i] / (z - 1 + float64(i))
	}
	return 0.5*math.Log(2*math.Pi) + (z-0.5)*math.Log(t) - t + math.Log(a) // @note A standard approximation of the logarithm of the gamma function.
}

func chiSquareTail(x0 float64, df int) float64 {
	a, x := float64(df)/2, x0/2 // @note The chance that a chi-square number with df degrees of freedom is at least x: an incomplete gamma function.
	if x <= 0 {
		return 1
	}
	if x < a+1 {
		ap, sum := a, 1/a
		delta := sum
		for n := 0; n < 1000 && math.Abs(delta) > math.Abs(sum)*1e-15; n++ {
			ap++
			delta *= x / ap
			sum += delta
		}
		return 1 - sum*math.Exp(-x+a*math.Log(x)-lnGamma(a))
	}
	b, c := x+1-a, 1e300
	d := 1 / b
	h := d
	for i := 1; i < 1000; i++ {
		an := -float64(i) * (float64(i) - a)
		b += 2
		d = an*d + b
		if math.Abs(d) < 1e-300 {
			d = 1e-300
		}
		c = b + an/c
		if math.Abs(c) < 1e-300 {
			c = 1e-300
		}
		d = 1 / d
		delta := d * c
		h *= delta
		if math.Abs(delta-1) < 1e-15 {
			break
		}
	}
	return math.Exp(-x+a*math.Log(x)-lnGamma(a)) * h
}

// @end

// @step test
func pairsTest(px []int, start, end int) (chi2 float64, df int, p float64, ok bool) {
	h := histogram(px, start, end)
	bins := 0
	for k := 0; k < 128; k++ {
		e := float64(h[2*k]+h[2*k+1]) / 2 // @note Values 2k and 2k+1 are a pair. If hiding rewrote the last bits, both counts sit near their mean e.
		if e < 4 {
			continue // @note A pair that hardly occurs says nothing, so it is left out.
		}
		d := float64(h[2*k]) - e
		chi2 += d * d / e // @note How far the first count of the pair is from the mean, squared, divided by the mean.
		bins++
	}
	if bins < 2 {
		return chi2, bins - 1, 0, false
	}
	return chi2, bins - 1, chiSquareTail(chi2, bins-1), true // @note p near 1: the pairs are as equal as hiding leaves them. Near 0: clearly unequal.
}

// @end

func report(name, what string, px []int, start, end int) {
	chi2, df, p, ok := pairsTest(px, start, end)
	ps := "-"
	if ok {
		ps = fmt.Sprintf("%.3f", p)
	}
	fmt.Printf("%-8s%-30schi2 %9.3f  df %3d  p %s\n", name, what, chi2, df, ps)
}

func main() {
	for _, c := range []struct {
		name  string
		noise uint32
	}{{"lesson", 3}, {"quiet", 1}} {
		cover := makePicture(c.noise)
		n := len(cover)
		report(c.name, "clean", cover, 0, n)
		report(c.name, "MEET AT 6 (88 bits)", replaceBits(cover, messageBits()), 0, n)
		quarter := replaceBits(cover, randomBits(1152, 5))
		report(c.name, "1152 bits, whole picture", quarter, 0, n)
		report(c.name, "1152 bits, first 1152 values", quarter, 0, 1152)
		report(c.name, "every value hidden", replaceBits(cover, randomBits(n, 5)), 0, n)
	}
}
