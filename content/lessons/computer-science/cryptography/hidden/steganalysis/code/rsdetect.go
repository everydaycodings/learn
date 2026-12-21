// RS analysis, and how hiding by +1 or -1 slips past it and past the pairs test. Standard library only.
package main

import (
	"fmt"
	"math"
)

const SIDE, W, H = 64, 48, 32
const KEY = 20261220

func lcg(s uint32) uint32 { return s*1664525 + 1013904223 } // @note The same small generator as the picture lesson, 32 bits wide.

// @step pictures
func wave(t, period, amp int) int {
	m := t % period
	if m >= period/2 {
		m = period - m
	}
	return amp * m / (period / 2) // @note A zigzag that rises and falls smoothly: neighbours are close.
}

func makeSmooth() []int {
	px := []int{}
	var s uint32 = 1
	for y := 0; y < SIDE; y++ {
		for x := 0; x < SIDE; x++ {
			s = lcg(s)
			a := int((s >> 24) & 1)
			s = lcg(s)
			b := int((s >> 24) & 1)
			px = append(px, 60+wave(x, 40, 50)+wave(y, 28, 40)+a+b) // @note Two gentle waves plus noise of 0, 1 or 2: a stand-in for a grey photograph.
		}
	}
	return px
}

func makeQuiet() []int {
	px := []int{}
	var s uint32 = 12345
	for y := 0; y < H; y++ {
		for x := 0; x < W; x++ {
			s = lcg(s)
			n := int((s >> 24) & 1) // @note The lesson's scene, seen by a quieter sensor: noise of 0 or 1.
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
		out[i] = int((s >> 20) & 1)
	}
	return out
}

func keyedOrder(n int, key uint32) []int {
	order := make([]int, n)
	for i := range order {
		order[i] = i
	}
	s := key
	for i := n - 1; i > 0; i-- {
		s = lcg(s)
		j := int((s >> 8) % uint32(i+1))
		order[i], order[j] = order[j], order[i]
	}
	return order // @note The keyed spread of the picture lesson: the message is not in one block.
}

func replaceBits(px, bits, order []int) []int {
	out := append([]int{}, px...)
	for i, bit := range bits {
		out[order[i]] = (out[order[i]] & 254) | bit // @note Replacement: the last bit becomes the message bit.
	}
	return out
}

func matchBits(px, bits []int, seed uint32, order []int) []int {
	out := append([]int{}, px...)
	s := seed
	for i, bit := range bits {
		at := order[i]
		if out[at]&1 == bit {
			continue // @note Already right: nothing to do.
		}
		s = lcg(s)
		up := (s>>24)&1 == 1 // @note A coin: add 1 or subtract 1. Either way the last bit is right afterwards.
		if out[at] == 0 {
			out[at] = 1
		} else if out[at] == 255 {
			out[at] = 254
		} else if up {
			out[at]++
		} else {
			out[at]--
		}
	}
	return out
}

// @end

// @step rs
func flip1(v int) int { return v ^ 1 }             // @note 2k and 2k+1 swap.
func flip2(v int) int { return ((v + 1) ^ 1) - 1 } // @note 2k-1 and 2k swap: the other way to pair the values.

func roughness(g []int) int { // @note How much a group of neighbours jumps up and down.
	sum := 0
	for i := 1; i < len(g); i++ {
		d := g[i] - g[i-1]
		if d < 0 {
			d = -d
		}
		sum += d
	}
	return sum
}

func rsCounts(px []int, flip func(int) int) int {
	rougher, smoother := 0, 0
	for a := 0; a+4 <= len(px); a += 4 {
		g := px[a : a+4]
		h := []int{g[0], flip(g[1]), flip(g[2]), g[3]} // @note Flip the middle two values of a group of four and see whether the group gets rougher or smoother.
		if roughness(h) > roughness(g) {
			rougher++
		} else if roughness(h) < roughness(g) {
			smoother++
		}
	}
	return rougher - smoother
}

func rsEstimate(px []int) (float64, bool) {
	groups := float64(len(px) / 4)
	if groups == 0 {
		return 0, false
	}
	every := make([]int, len(px)) // @note The same picture with every last bit flipped: the second half of the evidence.
	for i, v := range px {
		every[i] = v ^ 1
	}
	d0, e0 := float64(rsCounts(px, flip1))/groups, float64(rsCounts(px, flip2))/groups
	d1, e1 := float64(rsCounts(every, flip1))/groups, float64(rsCounts(every, flip2))/groups
	qa, qb, qc := 2*(d1+d0), e0-e1-d1-3*d0, d0-e0 // @note Hiding a share p of the values bends these four numbers along known curves. Solving gives p.
	disc := qb*qb - 4*qa*qc
	if math.Abs(qa) < 1e-12 || disc < 0 {
		return 0, false
	}
	r1, r2 := (-qb+math.Sqrt(disc))/(2*qa), (-qb-math.Sqrt(disc))/(2*qa)
	x := r2
	if math.Abs(r1) < math.Abs(r2) {
		x = r1
	}
	return x / (x - 0.5), true
}

// @end

// @step pairs
func pairsRatio(px []int) float64 {
	var h [256]int
	for _, v := range px {
		h[v]++
	}
	chi2, bins := 0.0, 0
	for k := 0; k < 128; k++ {
		e := float64(h[2*k]+h[2*k+1]) / 2
		if e < 4 {
			continue
		}
		d := float64(h[2*k]) - e
		chi2 += d * d / e
		bins++
	}
	return chi2 / float64(bins-1) // @note The pairs statistic divided by its degrees of freedom. Far above 1: pairs unequal. Near 1/2: pairs as equal as full hiding leaves them.
}

// @end

func show(p float64, ok bool) string {
	if !ok {
		return "    -"
	}
	return fmt.Sprintf("%6.3f", p)
}

func main() {
	grey := makeSmooth()
	order := keyedOrder(len(grey), KEY)
	fmt.Printf("smooth grey picture, %d x %d. RS estimate of the share of values that carry a hidden bit:\n", SIDE, SIDE)
	fmt.Println("share hidden   replace   matching")
	for _, pct := range []int{0, 10, 25, 50} {
		bits := randomBits(len(grey)*pct/100, 5)
		a, aok := rsEstimate(replaceBits(grey, bits, order))
		b, bok := rsEstimate(matchBits(grey, bits, 7, order))
		fmt.Printf("%9d%%   %s   %s\n", pct, show(a, aok), show(b, bok))
	}

	quiet := makeQuiet()
	bits := randomBits(len(quiet), 5)
	inOrder := make([]int, len(quiet))
	for i := range inOrder {
		inOrder[i] = i
	}
	fmt.Println("pairs test, quiet colour picture, every value hidden (chi2 / df):")
	fmt.Printf("clean      %8.3f\n", pairsRatio(quiet))
	fmt.Printf("replace    %8.3f\n", pairsRatio(replaceBits(quiet, bits, inOrder)))
	fmt.Printf("matching   %8.3f\n", pairsRatio(matchBits(quiet, bits, 7, inOrder)))
}
