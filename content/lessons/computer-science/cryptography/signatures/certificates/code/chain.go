// A certificate chain checked from scratch, with the toy signature of the last lesson. It is a toy: with 19 points anyone can find a private key.
// Run with: go run chain.go
package main

import (
	"crypto/sha256"
	"fmt"
	"strconv"
	"strings"
)

type Point struct { // @note A point is {x, y}, and inf marks the point at infinity, the zero of this arithmetic.
	x, y int
	inf  bool
}

const P, A, N = 17, 2, 19 // @note The clock of 17 hours, the 2 in the curve's equation, and the order: 19 hops from G bring you back to zero.

var G = Point{x: 5, y: 1}

func md(a, m int) int { return ((a % m) + m) % m } // @note Go keeps the minus sign on a negative remainder, so add m and take it again.

// @step curve
func inverse(a, m int) int {
	for x := 1; x < m; x++ {
		if md(a*x, m) == 1 { // @note Try every number until one multiplies with a to give 1 on the clock. Fine for 17 and 19, hopeless for 256 bits.
			return x
		}
	}
	panic("no inverse")
}

func add(p, q Point) Point {
	if p.inf {
		return q
	}
	if q.inf {
		return p
	}
	if p.x == q.x && md(p.y+q.y, P) == 0 {
		return Point{inf: true}
	}
	var slope int
	if p == q {
		slope = md((3*p.x*p.x+A)*inverse(md(2*p.y, P), P), P)
	} else {
		slope = md((q.y-p.y)*inverse(md(q.x-p.x, P), P), P)
	}
	x3 := md(slope*slope-p.x-q.x, P)
	return Point{x: x3, y: md(slope*(p.x-x3)-p.y, P)}
}

func multiply(k int, p Point) Point {
	result := Point{inf: true}
	for _, bit := range strconv.FormatInt(int64(k), 2) { // @note Double and add, from the top bit of k.
		result = add(result, result)
		if bit == '1' {
			result = add(result, p)
		}
	}
	return result
}

// @end

// @step certs
// A certificate is its fields plus a signature (R, s) made by its issuer.
type Cert struct {
	subject string
	names   []string
	key     Point
	issuer  string
	start   string
	end     string
	ca      bool
	pathLen int // @note -1 means "no limit".
	R       Point
	s       int
}

var (
	root    = Cert{"Example Root CA", []string{}, Point{x: 13, y: 10}, "Example Root CA", "2025-01-01", "2045-01-01", true, -1, Point{x: 16, y: 13}, 6}
	issuing = Cert{"Example Issuing CA", []string{}, Point{x: 0, y: 6}, "Example Root CA", "2025-06-01", "2035-06-01", true, 0, Point{x: 3, y: 1}, 15}
	bank    = Cert{"bank.example", []string{"bank.example", "www.bank.example"}, Point{x: 16, y: 4}, "Example Issuing CA", "2026-12-10", "2027-03-10", false, -1, Point{x: 13, y: 10}, 18}
	mallory = Cert{"Mallory Root CA", []string{}, Point{x: 3, y: 1}, "Mallory Root CA", "2025-01-01", "2045-01-01", true, -1, Point{x: 9, y: 16}, 18}
	forged  = Cert{"shop.example", []string{"shop.example"}, Point{x: 3, y: 1}, "bank.example", "2026-12-10", "2027-03-10", false, -1, Point{x: 9, y: 1}, 3}
)

func tbs(c Cert) string { // @note "To be signed": every field as one text, in a fixed order. Whatever is not in this text is not protected.
	path := "none"
	if c.pathLen >= 0 {
		path = strconv.Itoa(c.pathLen)
	}
	return strings.Join([]string{
		"subject=" + c.subject,
		"names=" + strings.Join(c.names, ","),
		fmt.Sprintf("key=%d,%d", c.key.x, c.key.y),
		"issuer=" + c.issuer,
		"from=" + c.start,
		"to=" + c.end,
		fmt.Sprintf("ca=%t", c.ca),
		"pathLen=" + path,
	}, "\n")
}

// @end

// @step signature
func fold(digest []byte, m int) int {
	acc := 0
	for _, b := range digest {
		acc = (acc*256 + int(b)) % m // @note Reads the 32 hash bytes as one big number and keeps it on a clock of m.
	}
	return acc
}

func signedBy(c, issuer Cert) bool {
	Q := issuer.key // @note The check uses the issuer's public key, taken from the issuer's own certificate.
	data := append([]byte{byte(c.R.x), byte(c.R.y), byte(Q.x), byte(Q.y)}, tbs(c)...)
	sum := sha256.Sum256(data)
	e := fold(sum[:], N)                                                       // @note The same challenge as the last lesson, but the message is the certificate's text.
	return c.s >= 0 && c.s < N && multiply(c.s, G) == add(c.R, multiply(e, Q)) // @note s times G equals R plus e times Q, or the signature is refused.
}

// @end

// @step names
func hostMatches(pattern, host string) bool {
	p, h := strings.Split(strings.ToLower(pattern), "."), strings.Split(strings.ToLower(host), ".")
	if len(p) != len(h) { // @note A wildcard stands for exactly one label, so the lengths must agree, and no label may be empty.
		return false
	}
	for i := range p {
		if p[i] == "" || h[i] == "" || (p[i] != h[i] && !(i == 0 && p[i] == "*")) { // @note Only the whole leftmost label can be a star.
			return false
		}
	}
	return true
}

// @end

// @step chain
// chain[0] is the leaf, then the intermediates the server sent. Returns "ok" or the name of the first check that failed.
func check(chain []Cert, host, today string, store []Cert) string {
	named := false
	for _, n := range chain[0].names {
		named = named || hostMatches(n, host)
	}
	if !named {
		return "name"
	}
	path, anchored := chain, false
	for _, r := range store {
		if !anchored && r.subject == chain[len(chain)-1].issuer { // @note The root is not sent. Look it up in the store by the name the last certificate gives as its issuer.
			path, anchored = append(append([]Cert{}, chain...), r), true
		}
	}
	for i, c := range path {
		if !(c.start <= today && today <= c.end) { // @note Dates in YYYY-MM-DD order compare correctly as text. Both ends are inclusive.
			return "dates"
		}
		if i+1 == len(path) {
			break
		}
		up := path[i+1]
		if c.issuer != up.subject {
			return "issuer"
		}
		if !signedBy(c, up) {
			return "signature"
		}
		if !up.ca { // @note Without this line, anyone with a certificate could issue certificates.
			return "ca"
		}
		if up.pathLen >= 0 && i > up.pathLen { // @note i is how many CA certificates sit between the issuer and the leaf.
			return "pathLen"
		}
	}
	if anchored {
		return "ok"
	}
	return "trust"
}

// @end

func main() {
	// @step demo
	const today = "2026-12-21"
	sent := []Cert{bank, issuing}
	edited := bank
	edited.end = "2040-01-01" // @note One field changed after signing. The signature covers it, so the check fails.
	cases := []struct {
		label string
		chain []Cert
		host  string
		today string
		store []Cert
	}{
		{"bank.example on 2026-12-21", sent, "bank.example", today, []Cert{root}},
		{"wrong name (evil.example)", sent, "evil.example", today, []Cert{root}},
		{"expired (2027-03-11)", sent, "bank.example", "2027-03-11", []Cert{root}},
		{"unknown root (Mallory Root CA)", sent, "bank.example", today, []Cert{mallory}},
		{"edited end date", []Cert{edited, issuing}, "bank.example", today, []Cert{root}},
		{"leaf used as CA (shop.example)", []Cert{forged, bank, issuing}, "shop.example", today, []Cert{root}}, // @note shop.example's certificate was signed by the bank's leaf key. The signature is genuine, and the CA flag still stops it.
	}
	for _, c := range cases {
		verdict := check(c.chain, c.host, c.today, c.store)
		if verdict == "ok" {
			verdict = "accepted"
		} else {
			verdict = "rejected: " + verdict
		}
		fmt.Printf("%-32s: %s\n", c.label, verdict)
	}
	// @end
}
