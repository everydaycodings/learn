// Fingerprints: one mark per recipient, a trace of a leak, and a signed label. Go's standard library only.
package main

import (
	"bytes"
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"math"
	"strings"
)

const (
	W          = 48
	H          = 32
	MASTER     = 20261222
	STRENGTH   = 4
	ALPHA      = 1e-6
	RECIPIENTS = 8
	SEED       = "9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60" // RFC 8032 test seed. A real signing key is random and secret.
)

func clamp(v int) int { return max(0, min(255, v)) }

func makePicture() []int {
	px := []int{}
	s := uint32(12345)
	for y := 0; y < H; y++ {
		for x := 0; x < W; x++ {
			s = s*1664525 + 1013904223
			n := int(s>>24) & 3
			r, g, b := 70+3*y, 120+2*y, 200+y
			if (x-36)*(x-36)+(y-8)*(y-8) <= 25 {
				r, g, b = 240, 200, 70
			}
			tri := (x*2)%16 - 8
			if tri < 0 {
				tri = -tri
			}
			if y >= 20+(tri>>1) {
				r, g, b = 50+2*y-40, 120+(tri<<2), 60
			}
			px = append(px, (77*(r+n)+150*(g+n)+29*(b+n))>>8)
		}
	}
	return px
}

func mix32(x uint32) uint32 {
	x = (x ^ (x >> 16)) * 0x85ebca6b
	x = (x ^ (x >> 13)) * 0xc2b2ae35
	return x ^ (x >> 16)
}

func sign(key uint32, i int) int {
	if mix32(key+uint32(i)*0x9e3779b9)>>31 == 1 {
		return 1
	}
	return -1
}

func embed(px []int, key uint32, strength int) []int {
	out := make([]int, len(px))
	for i, v := range px {
		out[i] = clamp(v + strength*sign(key, i))
	}
	return out
}

func zScore(px []int, key uint32) float64 {
	var S, Q int64
	for y := 1; y < H-1; y++ {
		for x := 1; x < W-1; x++ {
			i := y*W + x
			v := int64(4*px[i] - px[i-1] - px[i+1] - px[i-W] - px[i+W])
			S += v * int64(sign(key, i))
			Q += v * v
		}
	}
	return float64(S) / math.Sqrt(float64(Q))
}

func tail(z float64) float64 {
	t := z
	for k := 60; k >= 1; k-- {
		t = z + float64(k)/t
	}
	return math.Exp(-z*z/2) / math.Sqrt(2*math.Pi) / t
}

func threshold(alpha float64) float64 {
	lo, hi := 3.0, 40.0
	for i := 0; i < 60; i++ {
		mid := (lo + hi) / 2
		if tail(mid) > alpha {
			lo = mid
		} else {
			hi = mid
		}
	}
	return (lo + hi) / 2
}

// @step copies
func recipientKey(id int) uint32 {
	return mix32(MASTER + uint32(id+1)*0x9e3779b1) // @note One key per recipient, made from the master secret and the recipient's number. Nobody can make another recipient's key without the master.
}

// @end

// @step trace
var limit = threshold(ALPHA / RECIPIENTS) // @note Eight tries, so each one gets an eighth of the false-alarm budget. Otherwise an innocent recipient would be accused more often than 1 in a million.

func trace(px []int) ([]float64, []int) {
	z := make([]float64, RECIPIENTS)
	accused := []int{}
	for id := range z {
		z[id] = zScore(px, recipientKey(id)) // @note Test the leaked picture against every recipient's pattern.
		if z[id] > limit {
			accused = append(accused, id) // @note Accuse only those above the limit. The highest score alone proves nothing.
		}
	}
	return z, accused
}

// @end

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

func average(pics [][]int) []int {
	out := make([]int, len(pics[0]))
	for i := range out {
		sum := 0
		for _, p := range pics {
			sum += p[i]
		}
		out[i] = (2*sum + len(pics)) / (2 * len(pics)) // @note The colluders' attack: average their copies, so each pattern is left at about 1 / (number of colluders) of its strength.
	}
	return out
}

func list(a []int) string {
	s := make([]string, len(a))
	for i, v := range a {
		s[i] = fmt.Sprint(v)
	}
	return "[" + strings.Join(s, ", ") + "]"
}

func line(z []float64, ids []int) string {
	s := make([]string, len(ids))
	for i, id := range ids {
		s[i] = fmt.Sprintf("%d:%.2f", id, z[id])
	}
	return strings.Join(s, " ")
}

// @step label
func labelFor(px []int) []byte {
	raw := make([]byte, len(px))
	for i, v := range px {
		raw[i] = byte(v)
	}
	sum := sha256.Sum256(raw)
	return []byte(`{"creator":"Hill Studio","picture_sha256":"` + hex.EncodeToString(sum[:]) + `"}`) // @note The label says who made the picture and holds a SHA-256 hash of every grey value.
}

func labelOk(public ed25519.PublicKey, px []int, label, signature []byte) bool {
	if !ed25519.Verify(public, label, signature) { // @note First check: the label is the one the signer signed.
		return false
	}
	return bytes.Equal(label, labelFor(px)) // @note Second check: the label belongs to this picture. A single grey value changed makes the hash differ.
}

// @end

func verdict(ok bool) string {
	if ok {
		return "accepted"
	}
	return "rejected"
}

func main() {
	picture := makePicture()
	copies := make([][]int, RECIPIENTS)
	for id := range copies {
		copies[id] = embed(picture, recipientKey(id), STRENGTH)
	}
	all := []int{0, 1, 2, 3, 4, 5, 6, 7}
	fmt.Printf("copies          : %d recipients, strength %d, one pattern each\n", RECIPIENTS, STRENGTH)
	z, accused := trace(noise(brighten(copies[5], 20), 8))
	fmt.Println("leaked copy     : recipient 5's picture, brightened by 20, noise up to 8 added")
	fmt.Println("scores          :", line(z, all))
	fmt.Printf("limit           : z above %.2f\n", limit)
	fmt.Println("accused         :", list(accused))
	for _, who := range [][]int{{2, 6}, {2, 5, 6}} {
		pics := [][]int{}
		for _, id := range who {
			pics = append(pics, copies[id])
		}
		z, accused = trace(average(pics))
		fmt.Printf("%-16s: accused %s, scores %s\n", strings.Trim(list(who), "[]")+" average", list(accused), line(z, who))
	}

	seed, _ := hex.DecodeString(SEED)
	private := ed25519.NewKeyFromSeed(seed) // @note The seed is 32 bytes. Ed25519 hashes it into the secret scalar and a second secret used to make nonces.
	public := private.Public().(ed25519.PublicKey)
	label := labelFor(copies[5])
	signature := ed25519.Sign(private, label) // @note The signature covers the label exactly. Change one character of it and the check fails.
	fmt.Println("label           :", string(label))
	fmt.Println("signature       :", hex.EncodeToString(signature))
	fmt.Printf("%-16s: %s\n", "label as sent", verdict(labelOk(public, copies[5], label, signature)))
	bright := brighten(copies[5], 1)
	z, accused = trace(bright)
	fmt.Printf("%-16s: label %s, mark still names %s (z %.2f)\n", "brightened by 1", verdict(labelOk(public, bright, label, signature)), list(accused), z[5])
	z, accused = trace(copies[5])
	fmt.Printf("%-16s: nothing to check, mark still names %s (z %.2f)\n", "label cut off", list(accused), z[5])
}
