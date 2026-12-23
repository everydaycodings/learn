// HTTP Digest authentication (RFC 7616) with qop=auth: the client's response, a server that stores only HA1 and refuses replays, and the RFC's own test vector. Standard library only.
package main

import (
	"crypto/md5"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"fmt"
	"strconv"
	"strings"
)

const realm, user, password = "example.com", "alice", "lantern-5e7b"
const nonce0, cnonce0 = "a41f90c3d27b6e58", "9c3e51a7"

type hash func(string) string

func sha256h(t string) string { s := sha256.Sum256([]byte(t)); return hex.EncodeToString(s[:]) }
func md5h(t string) string    { s := md5.Sum([]byte(t)); return hex.EncodeToString(s[:]) } // RFC 7616 keeps MD5 for old clients and marks it NOT RECOMMENDED.

// @step ha1
func ha1(h hash, user, realm, password string) string {
	return h(user + ":" + realm + ":" + password) // @note Everything the server needs to remember about alice. The realm is inside, so the same password gives a different value on another site.
}

func ha2(h hash, method, uri string) string {
	return h(method + ":" + uri) // @note This part ties the response to one method and page, so a response for GET /reports does not fit DELETE /reports.
}

// @end

// @step response
func response(h hash, h1, nonce, nc, cnonce, h2 string) string {
	return h(h1 + ":" + nonce + ":" + nc + ":" + cnonce + ":auth:" + h2) // @note The password never appears. The server's nonce, the client's own cnonce and the counter nc make every response new.
}

func clientResponse(h hash, user, realm, password, method, uri, nonce, nc, cnonce string) string {
	return response(h, ha1(h, user, realm, password), nonce, nc, cnonce, ha2(h, method, uri))
}

// @end

// @step server
type server struct {
	h      hash
	users  map[string]string // @note users maps a name to HA1. The password itself is never stored.
	issued map[string]bool
	last   map[string]int64
}

// ncValue is the count as a number, or 0 when nc is not exactly 8 lower-case hex digits.
func ncValue(nc string) int64 {
	if len(nc) != 8 || strings.Trim(nc, "0123456789abcdef") != "" {
		return 0
	}
	n, _ := strconv.ParseInt(nc, 16, 64)
	return n
}

func (s *server) challenge(nonce string) string {
	s.issued[nonce] = true // @note A real server picks the nonce at random, and may expire it. It is fixed here so the output repeats.
	return `Digest realm="` + realm + `", qop="auth", algorithm=SHA-256, nonce="` + nonce + `"`
}

func (s *server) check(u, uri, nonce, nc, cnonce, resp string) string {
	if !s.issued[nonce] {
		return "401 stale nonce" // @note Not issued, or let go: send a fresh challenge (RFC 7616 calls this stale).
	}
	n := ncValue(nc)
	if n == 0 {
		return "401 bad response"
	}
	if n <= s.last[nonce] {
		return "401 replay" // @note The count rises with every request on one nonce. A count that does not rise is a copy.
	}
	h1, ok := s.users[u]
	if !ok {
		return "401 unknown user"
	}
	want := response(s.h, h1, nonce, nc, cnonce, ha2(s.h, "GET", uri))
	if subtle.ConstantTimeCompare([]byte(want), []byte(resp)) != 1 { // @note Constant-time comparison, as for any secret-derived value.
		return "401 bad response"
	}
	s.last[nonce] = n // @note Counted only after a valid response, so a stranger cannot use up alice's counts with junk.
	return "200 OK"
}

// @end

// @step demo
func line(label, text string) { fmt.Printf("%-19s: %s\n", label, text) }

func main() {
	mufasa := []string{"Mufasa", "http-auth@example.org", "Circle of Life", "GET", "/dir/index.html", "7ypf/xlj9XXwfDPEoM4URrv/xwf94BcCAzFZH4GiTo0v", "00000001", "f2/wE4q74E6zIJEtWaHKaf5wv/H5QzzpXusqGemxURZJ"}
	rfc := func(h hash) string {
		return clientResponse(h, mufasa[0], mufasa[1], mufasa[2], mufasa[3], mufasa[4], mufasa[5], mufasa[6], mufasa[7])
	}
	line("rfc 7616 sha-256", rfc(sha256h)) // @note The RFC 7616 section 3.9.1 example. The same code gives the published value.
	line("rfc 7616 md5", rfc(md5h))

	h1 := ha1(sha256h, user, realm, password)
	line("alice ha1", h1)
	line("userhash", sha256h(user+":"+realm)) // @note With userhash=true the client sends this in place of the name, so the name is not on the wire.
	srv := &server{sha256h, map[string]string{user: h1}, map[string]bool{}, map[string]int64{}}
	line("challenge", srv.challenge(nonce0))

	alice := func(nc int, pw, nonce string) string {
		n := fmt.Sprintf("%08x", nc)
		return srv.check(user, "/reports", nonce, n, cnonce0, clientResponse(sha256h, user, realm, pw, "GET", "/reports", nonce, n, cnonce0))
	}
	line("alice response", clientResponse(sha256h, user, realm, password, "GET", "/reports", nonce0, "00000001", cnonce0))
	line("first request", alice(1, password, nonce0))
	line("sent again", alice(1, password, nonce0)) // @note The same bytes a second time: the count did not rise.
	line("next request", alice(2, password, nonce0))
	line("wrong password", alice(3, "guess", nonce0))
	line("stranger, junk nc", srv.check(user, "/reports", nonce0, "ffffffff", cnonce0, strings.Repeat("0", 64)))
	line("alice, next count", alice(3, password, nonce0)) // @note The junk did not spend count 3, so alice carries on.
	line("unknown nonce", alice(1, password, "n-never-issued"))
	line("stolen ha1 only", srv.check(user, "/reports", nonce0, "00000004", "00ff00ff", response(sha256h, h1, nonce0, "00000004", "00ff00ff", ha2(sha256h, "GET", "/reports")))) // @note Someone who holds HA1 needs no password: HA1 is all the response is made from.
}

// @end
