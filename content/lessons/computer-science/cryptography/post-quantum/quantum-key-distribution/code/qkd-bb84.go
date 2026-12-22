// A classical simulation of BB84 on an ordinary computer. There is no quantum hardware here: a "photon" is two numbers (bit, basis)
// and the quantum rule is a coin. Same seed, same output. Standard library only.
package main

import "fmt"

const (
	seed    = 20261240
	photons = 2000
	sample  = 200 // kept bits Alice and Bob read out loud to each other, and then throw away
	limit   = 110 // abort above 110 per thousand (11%)
)

// @step rng
func makeRng(s uint32) func() int {
	x := s
	return func() int {
		x ^= x << 13 // @note Marsaglia's xorshift32: three shift-and-XOR moves on a 32-bit number. Fine for a simulation, never for keys.
		x ^= x >> 17
		x ^= x << 5
		return int(x >> 31) // @note Keep the top bit: one fair coin per call.
	}
}

// @end

// @step measure
func measure(bit, prepBasis, measBasis, flip int) int {
	if prepBasis == measBasis {
		return bit // @note Right basis: the bit comes out.
	}
	return flip // @note Wrong basis: the photon gives a coin flip and the old bit is gone.
}

// @end

// @step run
func run(eve bool) (alice, bob []int) {
	coin := makeRng(seed)
	for i := 0; i < photons; i++ {
		aBit, aBasis, eBasis, bBasis, eFlip, bFlip := coin(), coin(), coin(), coin(), coin(), coin() // @note Six draws every time, so Eve on or off sees the very same photons.
		bit, basis := aBit, aBasis
		if eve {
			bit = measure(bit, basis, eBasis, eFlip) // @note Eve measures, in a basis she guesses.
			basis = eBasis                            // @note She resends a new photon in the basis she used.
		}
		got := measure(bit, basis, bBasis, bFlip)
		if aBasis == bBasis { // @note Sifting: Alice and Bob announce bases (never bits) and keep the positions where they match.
			alice = append(alice, aBit)
			bob = append(bob, got)
		}
	}
	return
}

// @end

// @step check
func decide(alice, bob []int) string {
	errors := 0
	for i := 0; i < sample; i++ {
		if alice[i] != bob[i] { // @note Compare the first sample kept bits out loud. These bits are now public and are dropped.
			errors++
		}
	}
	pm := errors * 1000 / sample
	verdict := "keep"
	if pm > limit { // @note Above the limit, assume someone listened and throw everything away.
		verdict = "abort"
	}
	return fmt.Sprintf("sample errors %d of %d (%d.%d%%): %s", errors, sample, pm/10, pm%10, verdict)
}

// @end

func main() {
	for _, eve := range []bool{false, true} {
		alice, bob := run(eve)
		errors := 0
		for i := range alice {
			if alice[i] != bob[i] {
				errors++
			}
		}
		pm := errors * 1000 / len(alice)
		name := "without Eve"
		if eve {
			name = "with Eve   "
		}
		fmt.Printf("%s: kept %d of %d, wrong %d (%d.%d%%)\n", name, len(alice), photons, errors, pm/10, pm%10)
		fmt.Printf("              %s\n", decide(alice, bob))
	}
}
