// A toy A/B forensic watermark: a 24-bit session ID plus a CRC-8 check, spelled out one bit per segment as variant A (0) or B (1),
// read back from a damaged leak by majority vote, and compared with every known session. A toy of our own, not a real system.
package main

import (
	"fmt"
	"sort"
	"strings"
)

const segments = 160 // a made-up live event: 160 segments of 6 seconds
const alice, bob, carol = 7381920, 12906054, 2218377

// @step crc
func crc8(data []int) int {
	c := 0
	for _, b := range data {
		c ^= b // @note Bring the next byte into the running value.
		for i := 0; i < 8; i++ {
			if c&0x80 != 0 {
				c = ((c << 1) ^ 0x07) & 0xff // @note Eight times: shift left, and when a 1 falls off the top, XOR in the polynomial 0x07 (7 in hex).
			} else {
				c = (c << 1) & 0xff
			}
		}
	}
	return c
}

// @end

// @step frame
func bitsOf(v, n int) []int {
	out := make([]int, n)
	for i := range out {
		out[i] = (v >> (n - 1 - i)) & 1
	}
	return out
}
func idBytes(id int) []int { return []int{(id >> 16) & 255, (id >> 8) & 255, id & 255} }
func frame(id int) []int {
	return append(bitsOf(id, 24), bitsOf(crc8(idBytes(id)), 8)...) // @note 24 bits of ID, then 8 bits of check: 32 bits, most significant first.
}

// @end

// @step schedule
func schedule(id int) string {
	f := frame(id)
	var sb strings.Builder
	for s := 0; s < segments; s++ {
		if f[s%32] == 1 { // @note Segment s carries frame bit s mod 32, so the 32 bits repeat five times along 160 segments.
			sb.WriteByte('B')
		} else {
			sb.WriteByte('A')
		}
	}
	return sb.String()
}

// @end

// @step damage
func damage(copy string, cut int) string {
	out := []byte(copy)
	for s := range out {
		if s < cut || s%11 == 5 {
			out[s] = '?' // @note "?" is a segment that is missing or cannot be read: the first ones were cut off, and every 11th is unreadable.
		} else if s%29 == 3 {
			if out[s] == 'A' { // @note Every 29th is read the wrong way round.
				out[s] = 'B'
			} else {
				out[s] = 'A'
			}
		}
	}
	return string(out)
}

// @end

// @step read
func vote(readings []byte) int {
	a, b := 0, 0
	for _, r := range readings {
		if r == 'A' {
			a++
		} else if r == 'B' {
			b++
		}
	}
	if a == b {
		return -1 // @note Majority of the readable repeats. No readings, or a tie, gives -1: unknown.
	}
	if b > a {
		return 1
	}
	return 0
}

func extract(leak string) (unknown int, id int, ok bool, readable int) {
	bits := make([]int, 32)
	for p := 0; p < 32; p++ {
		var r []byte
		for s := p; s < len(leak); s += 32 { // @note The readings of frame bit p are the segments p, p + 32, p + 64 and so on.
			r = append(r, leak[s])
		}
		bits[p] = vote(r)
		if bits[p] < 0 {
			unknown++
		}
	}
	for i := 0; i < len(leak); i++ {
		if leak[i] != '?' {
			readable++
		}
	}
	if unknown > 0 {
		return unknown, 0, false, readable // @note One unknown bit and there is no ID. The code does not guess.
	}
	num := func(a []int) int {
		n := 0
		for _, b := range a {
			n = n*2 + b
		}
		return n
	}
	id = num(bits[:24])
	return 0, id, num(bits[24:]) == crc8(idBytes(id)), readable // @note The check must match the ID. If not, some bits are wrong and nothing is accused.
}

// @end

// @step compare
func matches(leak, mine string) int {
	n := 0
	for s := 0; s < len(leak); s++ {
		if leak[s] != '?' && leak[s] == mine[s] { // @note Count the readable segments where the leak and this session's schedule agree.
			n++
		}
	}
	return n
}

func nearest(leak string) string {
	type r struct{ id, agree int }
	ids := []int{alice, bob, carol}
	for i := 1; len(ids) < 2000; i++ { // @note 2000 made-up sessions, alice, bob and carol among them.
		ids = append(ids, (i*2654435761+40503)%16777216)
	}
	ranked := make([]r, len(ids))
	for i, id := range ids {
		ranked[i] = r{id, matches(leak, schedule(id))}
	}
	sort.Slice(ranked, func(i, j int) bool {
		if ranked[i].agree != ranked[j].agree {
			return ranked[i].agree > ranked[j].agree
		}
		return ranked[i].id < ranked[j].id
	})
	return fmt.Sprintf("%d:%d %d:%d %d:%d", ranked[0].id, ranked[0].agree, ranked[1].id, ranked[1].agree, ranked[2].id, ranked[2].agree) // @note The three sessions that agree with the leak most.
}

// @end

func mix(a, b string, alternate bool) string {
	out := []byte(a)
	for s := range out {
		first := s < len(a)/2
		if alternate {
			first = s%2 == 0
		}
		if !first {
			out[s] = b[s]
		}
	}
	return string(out)
}

func report(label, leak string) {
	unknown, id, ok, readable := extract(leak)
	res := "none"
	if ok {
		res = fmt.Sprint(id)
	}
	fmt.Printf("%s: readable %d unknown %d id %s\n", label, readable, unknown, res)
}

func main() {
	a, b := schedule(alice), schedule(bob)
	var fb strings.Builder
	for _, x := range frame(alice) {
		fb.WriteString(fmt.Sprint(x))
	}
	fmt.Printf("alice frame %s crc %d\n", fb.String(), crc8(idBytes(alice)))
	fmt.Printf("alice copy %s\n", a[:40])
	report("damaged (cut 30)", damage(a, 30))
	report("heavy (cut 100)", damage(a, 100))
	for _, c := range []struct {
		name string
		alt  bool
	}{{"alternate", true}, {"halves", false}} {
		m := mix(a, b, c.alt)
		report(c.name+" mix", m)
		fmt.Println("  nearest " + nearest(m))
		fmt.Printf("  alice %d bob %d\n", matches(m, a), matches(m, b))
	}
}
