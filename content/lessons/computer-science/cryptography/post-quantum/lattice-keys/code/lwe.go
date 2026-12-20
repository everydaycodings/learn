// Toy learning with errors (LWE), from scratch. Not secure: it shows the shape of ML-KEM and nothing more.
package main

import "fmt"

// @step params
const (
	Q = 97 // @note The clock has 97 positions.
	N = 4  // @note The secret has 4 numbers.
	M = 8  // @note The public key has 8 equations.
)

var secret = [N]int{3, 1, 4, 2}                      // @note The one thing Alice keeps to herself.
var baseError = [M]int{1, -1, 0, 1, -1, 1, 0, -1} // @note A fixed pattern of small errors, so every language prints the same numbers. Real code draws them at random.

func mod(a int) int { return ((a % Q) + Q) % Q } // @note Go keeps the minus sign on negatives, so fold them back onto the clock.

func dot(a [N]int) int {
	t := 0
	for j := 0; j < N; j++ {
		t += a[j] * secret[j]
	}
	return mod(t)
}

var state = 1

func rnd() int { // @note A tiny fixed generator, only to get the same "random" numbers everywhere. Never use one like it for secrets.
	state = (state*75 + 74) % 65537
	return state
}

var A [M][N]int // @note The public matrix: 8 rows, 4 numbers each, anyone may see it.
var masks [8]int // @note Eight "which rows to add" choices, used later to hide eight bits.

func setup() {
	for i := 0; i < M; i++ {
		for j := 0; j < N; j++ {
			A[i][j] = rnd() % Q
		}
	}
	for k := range masks {
		masks[k] = rnd() % 256
	}
}

// @end

// @step keygen
func makeB(noise int) (b [M]int) {
	for i := 0; i < M; i++ {
		b[i] = mod(dot(A[i]) + baseError[i]*noise) // @note b = A·s + e. One small error per row is what turns easy equations into a hard puzzle.
	}
	return
}

// @end

// @step encrypt
func encrypt(b [M]int, bit, mask int) (u [N]int, v int) {
	for i := 0; i < M; i++ {
		if (mask>>i)&1 == 1 { // @note Bit i of the mask says whether row i is used.
			for j := 0; j < N; j++ {
				u[j] += A[i][j] // @note Add the chosen rows of A: this is the public part of the ciphertext.
			}
			v += b[i] // @note Add the same rows of b.
		}
	}
	for j := range u {
		u[j] = mod(u[j])
	}
	return u, mod(v + bit*(Q/2)) // @note Turn half a clock (48) for a 1. A 0 adds nothing.
}

// @end

// @step decrypt
func decrypt(u [N]int, v int) (bit, d, dist int) {
	d = mod(v - dot(u)) // @note Taking away u·s cancels the equations and leaves the bit plus the added-up errors.
	dist = min(d, Q-d)  // @note How far d is from 0, going the short way round the clock.
	if dist > Q/4 {     // @note Near 0 is a 0. More than a quarter turn away is a 1.
		bit = 1
	}
	return
}

// @end

func asByte(bits []int) string {
	t := 0
	for _, x := range bits {
		t = t*2 + x
	}
	return fmt.Sprintf("%02x", t)
}

func main() {
	setup()
	b := makeB(1)
	fmt.Println("secret   :", secret[0], secret[1], secret[2], secret[3])
	fmt.Println("public b :", b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7])
	u, v := encrypt(b, 1, 0b00101101)
	bit, d, dist := decrypt(u, v)
	fmt.Printf("bit 1    : u = %d %d %d %d, v = %d\n", u[0], u[1], u[2], u[3], v)
	fmt.Printf("decrypted: %d (v - u.s = %d, distance from 0 is %d)\n", bit, d, dist)

	// @step share
	keyBits := []int{1, 0, 1, 1, 0, 0, 1, 0} // @note Bob picks 8 secret bits. They become a one-byte key.
	got := make([]int, 8)
	for k, kb := range keyBits {
		cu, cv := encrypt(b, kb, masks[k]) // @note Each bit is hidden with its own subset of rows. These 8 pairs travel to Alice.
		got[k], _, _ = decrypt(cu, cv)     // @note Alice reads the bit back with her secret.
	}
	fmt.Println("key sent :", asByte(keyBits))
	fmt.Println("key got  :", asByte(got))
	// @end

	// @step noise
	for _, noise := range []int{1, 9} {
		bn := makeB(noise) // @note Same secret, same matrix, bigger errors.
		wrong := 0
		for mask := 0; mask < 256; mask++ {
			for bit := 0; bit < 2; bit++ {
				cu, cv := encrypt(bn, bit, mask) // @note Try every subset of rows and both bits, count wrong answers.
				if got, _, _ := decrypt(cu, cv); got != bit {
					wrong++
				}
			}
		}
		fmt.Printf("noise %d  : %d of 512 read wrong\n", noise, wrong) // @note Once the added-up error can pass a quarter turn (24), some subsets break.
	}
	// @end
}
