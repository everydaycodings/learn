// A server checking a passkey sign-in, with the Go standard library only (crypto/ecdsa, crypto/x509, crypto/sha256, encoding/json).
// The data is real: Alice's laptop key is the RFC 6979 A.2.5 test key (never use it), and the bytes below were signed with it. A real server gets them from the browser.
package main

import (
	"bytes"
	"crypto/ecdsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"strings"
)

const rpID = "example.com"
const life = 120 // a challenge is good for two minutes
const issuedAt = 1000

var origins = []string{"https://login.example.com"}
var handles = map[string]string{
	"alice": "c33365947ebc596bd3176c740ce8b1d9b79597663fae9158be49fa5ec44825091034fb42c9a95f4ea0bf357dd99d32234c751e9e778534a4113dd517456d8650",
	"bob":   "b79572d09e39423e2911f8b0df89da2a309de66b53ff0bd1d4ad94aca6ecbb4041a67067463fbd63001591673c58c9096f273e382fa21905c18bf29cf466b054",
}

type cred struct {
	name, account, id string
	counter           uint32
	be                byte
	pub               string
}

// what we stored at registration: id, public key, last counter, backup eligible
var creds = []cred{
	{"Alice's laptop", "alice", "98ae178307cf96da4d8b9b83d8a0d77b", 7, 0, "0460fed4ba255a9d31c961eb74c6356d68c049b8923b61fa6ce669622e60f29fb67903fe1008b8bc99a41ae9e95628bc64f2f1b20c2d7e9f5177a3c294d4462299"},
	{"Alice's phone", "alice", "2119a84fb7add84888dd4736502b8b1e", 0, 1, "0478e5d7ab7643e980345c1378cc0c2ae8696340f3839aea8655d134c8f646c3852955cd5d192342eb38c07682c84583abbe283cc60767bf590860d0c5add55789"},
	{"Bob's laptop", "bob", "b00d29a939ffa28c4d8b557dadf732d4", 3, 0, "04bb6c563a3e27dc1f028d6915905d77e4c269c3f2498fd9151ff8bee81c54bf0f654579be306baac8370e60eadd92b048a2ad4e8fb365bd739d8fd462a2ae3af5"},
}

// issued by this server, one per sign-in page, for sessions s1 to s3
var challenges = map[string]string{
	"gjNGPENM6Ay5mt5iVnphvalvy62fNsaIqlbodGsjSRk": "s1",
	"LEkyHQg3qyEiyZvU25nVlrxoqhVdWiJeMqoEUqk5G28": "s2",
	"cFoYxKiPEKzoo6KrvfjVdA93WW8OVNsGPZX9THCknNQ": "s3",
}

const client = `{"type":"webauthn.get","challenge":"gjNGPENM6Ay5mt5iVnphvalvy62fNsaIqlbodGsjSRk","origin":"https://login.example.com","crossOrigin":false}`
const authHex = "a379a6f6eeafb9a55e378c118034e2751e682fab9f2d30ab13d2125586ce19470500000008"
const sigHex = "3044022009582e56bc24e586c60b11038b6b896c00cb4511ece3d8f9864f4816d1f2f25c02204ec83cc72bd1fed2641607db14cec447f811e4d033fdcd2722183ebc36b59a41"
const clientB = `{"type":"webauthn.get","challenge":"LEkyHQg3qyEiyZvU25nVlrxoqhVdWiJeMqoEUqk5G28","origin":"https://login.example.com","crossOrigin":false}`
const authB = "a379a6f6eeafb9a55e378c118034e2751e682fab9f2d30ab13d2125586ce19470500000003"
const sigB = "304402204bc230a358a1ef962523b92e027c3bca29bcc466fd8ec441d9626e01c410846d0220225c91836a7b13e6c08b637d40051cb6a2dfcf77675ecc669deb90ce05caba72"
const clientC = `{"type":"webauthn.get","challenge":"cFoYxKiPEKzoo6KrvfjVdA93WW8OVNsGPZX9THCknNQ","origin":"https://login.example.com","crossOrigin":false}`
const authC = "a379a6f6eeafb9a55e378c118034e2751e682fab9f2d30ab13d2125586ce19471d00000000"
const sigC = "3044022076577f2d6687e709b253a670b9e55e1e8bfa40594d266cad2e36586e7adc64c0022054178e2dfd4542bbadc910a3e441e59916d59c1145dda3566f142efbc4780286"

// the wrapper that says "P-256 public key follows"
var spkiP256, _ = hex.DecodeString("3059301306072a8648ce3d020106082a8648ce3d030107034200")

type server struct {
	creds []cred
	used  map[string]bool
}
type line struct {
	name   string
	ok     bool
	detail string
}

func newServer(laptopCounter uint32) *server {
	s := &server{creds: append([]cred(nil), creds...), used: map[string]bool{}}
	s.creds[0].counter = laptopCounter
	return s
}
func sum(b []byte) []byte { h := sha256.Sum256(b); return h[:] }
func unhex(s string) []byte { b, _ := hex.DecodeString(s); return b }

func verify(srv *server, session string, now int, credID, handle []byte, clientData string, auth, sig []byte) []line {
	var lines []line
	step := func(name string, ok bool, detail string) bool { lines = append(lines, line{name, ok, detail}); return ok }

	// @step lookup
	var c *cred
	for i := range srv.creds {
		if srv.creds[i].id == hex.EncodeToString(credID) {
			c = &srv.creds[i]
		}
	}
	if c == nil {
		step("credential", false, "unknown credential id")
		return lines
	}
	step("credential", true, "found: "+c.name)
	if handle == nil { // @note The user was not named before the sign-in, so the answer must say who the passkey belongs to. A passkey with no user handle cannot be used this way.
		step("user handle", false, "no user handle in the response")
		return lines
	}
	mine := hex.EncodeToString(handle) == handles[c.account]
	detail := "handle does not match the credential's account"
	if mine {
		detail = "maps to " + c.account
	}
	if !step("user handle", mine, detail) { // @note The handle must belong to the same account as the credential id. Otherwise one account's passkey could be used to claim another account.
		return lines
	}
	// @end

	// @step parse
	var cd map[string]any
	if json.Unmarshal([]byte(clientData), &cd) != nil || cd == nil || len(auth) < 37 { // @note Look at lengths before indexing. Authenticator data is at least 37 bytes: 32 for the hash, 1 for flags, 4 for the counter.
		step("format", false, "client data is not JSON or authenticator data is under 37 bytes")
		return lines
	}
	flags := auth[32]
	counter := binary.BigEndian.Uint32(auth[33:37]) // @note The counter is four bytes, big-endian: the most significant byte first.
	// @end

	// @step challenge
	if !step("type", cd["type"] == "webauthn.get", fmt.Sprintf("%q", fmt.Sprint(cd["type"]))) {
		return lines
	}
	chal := fmt.Sprint(cd["challenge"])
	issuedTo, issued := challenges[chal] // @note Only a challenge this server issued, for this browser's session, counts. The table is ours, not the client's.
	used := srv.used[chal]
	if issued && issuedTo == session {
		srv.used[chal] = true // @note Burn the challenge on first sight, even if a later check fails. A challenge works once.
	}
	age := now - issuedAt
	ok := false
	switch {
	case !issued:
		detail = "not one we issued"
	case issuedTo != session:
		detail = "issued to another session"
	case used:
		detail = "already used"
	case age >= life:
		detail = fmt.Sprintf("expired (%d s old, limit %d)", age, life)
	default:
		ok, detail = true, fmt.Sprintf("issued %d s ago, first use", age)
	}
	if !step("challenge", ok, detail) {
		return lines
	}
	// @end

	// @step origin
	origin, _ := cd["origin"].(string)
	allowed := false
	for _, o := range origins {
		allowed = allowed || origin == o // @note An exact match against our own list. Never HasPrefix, HasSuffix or Contains: https://login.example.com.evil.test starts with the right text. https://app.example.com has the right RP ID but is not on the list either.
	}
	allowed = allowed && cd["crossOrigin"] != true
	detail = origin + " is not on our list"
	if allowed {
		detail = origin
	}
	if !step("origin", allowed, detail) {
		return lines
	}
	// @end

	// @step site
	rightSite := bytes.Equal(auth[:32], sum([]byte(rpID))) // @note The first 32 bytes must be the SHA-256 of our own RP ID.
	detail = "hash of another site"
	if rightSite {
		detail = "SHA-256 of " + rpID
	}
	if !step("rpIdHash", rightSite, detail) {
		return lines
	}
	// @end

	// @step flags
	switch {
	case flags&0x01 == 0: // @note Bit 0, UP: someone touched the device.
		step("flags", false, "user not present (UP=0)")
		return lines
	case flags&0x04 == 0: // @note Bit 2, UV: the device checked a fingerprint, face or PIN. We required it in the options, so we require it here.
		step("flags", false, "user not verified (UV=0)")
		return lines
	case flags&0x10 != 0 && flags&0x08 == 0: // @note Bit 4 (BS, backed up) can only be set when bit 3 (BE, backup eligible) is set.
		step("flags", false, "BS=1 but BE=0: impossible")
		return lines
	case flags>>3&1 != c.be: // @note Backup eligibility is fixed when the passkey is made. If it changes, this is not the passkey we stored.
		step("flags", false, "BE differs from the stored value")
		return lines
	}
	step("flags", true, fmt.Sprintf("UP=%d UV=%d BE=%d", flags&1, flags>>2&1, flags>>3&1))
	// @end

	// @step signature
	signed := append(append([]byte{}, auth...), sum([]byte(clientData))...) // @note The signed bytes are the authenticator data followed by the SHA-256 of the client data JSON, as exact bytes. Not the JSON itself, and not a re-encoded copy.
	good := false
	if key, err := x509.ParsePKIXPublicKey(append(append([]byte{}, spkiP256...), unhex(c.pub)...)); err == nil { // @note ParsePKIXPublicKey also checks that the point is on the curve.
		if k, isEC := key.(*ecdsa.PublicKey); isEC {
			good = ecdsa.VerifyASN1(k, sum(signed), sig) // @note The signature is DER (ASN.1). Go verifies a hash, so we hash `signed` ourselves. A malformed signature just returns false.
		}
	}
	detail = "bad signature"
	if good {
		detail = fmt.Sprintf("valid over %d bytes", len(signed))
	}
	if !step("signature", good, detail) {
		return lines
	}
	// @end

	// @step counter
	switch {
	case c.counter == 0 && counter == 0: // @note Many synced passkeys always send 0. Both zero means this passkey keeps no count, which is normal.
		detail = "0 and 0: this passkey keeps no count"
	case counter > c.counter:
		detail = fmt.Sprintf("%d -> %d", c.counter, counter)
	default: // @note Not higher: a signal, not proof. The passkey may be copied, broken, or two sign-ins raced. We accept the sign-in, flag it, and keep the highest value seen.
		detail = fmt.Sprintf("went back: stored %d, got %d; accepted and flagged", c.counter, counter)
	}
	step("counter", true, detail)
	c.counter = max(c.counter, counter)
	return lines
	// @end
}

func verdict(lines []line) string {
	l := lines[len(lines)-1]
	switch {
	case !l.ok:
		return "rejected: " + l.detail
	case strings.Contains(l.detail, "flagged"):
		return "accepted, flagged"
	}
	return "accepted"
}
func show(l line) string {
	flag := "ok  "
	if !l.ok {
		flag = "FAIL"
	}
	return fmt.Sprintf("  %-12s %s %s", l.name, flag, l.detail)
}

func main() {
	// @step cases
	aID, handleA, handleB := unhex(creds[0].id), unhex(handles["alice"]), unhex(handles["bob"])
	fmt.Println("== genuine sign-in")
	srv := newServer(7)
	first := verify(srv, "s1", 1012, aID, handleA, client, unhex(authHex), unhex(sigHex))
	for _, l := range first {
		fmt.Println(show(l))
	}
	fmt.Println("  => " + verdict(first))
	flipped := unhex(sigHex)
	flipped[len(flipped)-1] ^= 1
	otherSite := unhex(authHex)
	otherSite[0] ^= 1
	badID := unhex(creds[0].id)
	badID[0] ^= 1
	type tc struct {
		name    string
		srv     *server
		session string
		now     int
		id      []byte
		handle  []byte
		client  string
		auth    []byte
		sig     []byte
	}
	a, s := unhex(authHex), unhex(sigHex)
	cases := []tc{
		{"same answer again", srv, "s1", 1012, aID, handleA, client, a, s},
		{"lookalike origin", newServer(7), "s1", 1012, aID, handleA, strings.Replace(client, "https://login.example.com", "https://login.example.com.evil.test", 1), a, s},
		{"origin app.example.com", newServer(7), "s1", 1012, aID, handleA, strings.Replace(client, "https://login.", "https://app.", 1), a, s},
		{"other site's hash", newServer(7), "s1", 1012, aID, handleA, client, otherSite, s},
		{"another account's handle", newServer(7), "s1", 1012, aID, handleB, client, a, s},
		{"no user handle", newServer(7), "s1", 1012, aID, nil, client, a, s},
		{"unknown credential id", newServer(7), "s1", 1012, badID, handleA, client, a, s},
		{"challenge too old", newServer(7), "s1", 1130, aID, handleA, client, a, s},
		{"challenge of another session", newServer(7), "s2", 1012, aID, handleA, client, a, s},
		{"flipped signature", newServer(7), "s1", 1012, aID, handleA, client, a, flipped},
		{"empty signature", newServer(7), "s1", 1012, aID, handleA, client, a, []byte{}},
		{"36-byte auth data", newServer(7), "s1", 1012, aID, handleA, client, a[:36], s},
		{"empty client data", newServer(7), "s1", 1012, aID, handleA, "", a, s},
		{"counter went back", newServer(8), "s2", 1012, aID, handleA, clientB, unhex(authB), unhex(sigB)},
		{"synced passkey, counter 0", newServer(7), "s3", 1012, unhex(creds[1].id), handleA, clientC, unhex(authC), unhex(sigC)},
	}
	for _, t := range cases {
		lines := verify(t.srv, t.session, t.now, t.id, t.handle, t.client, t.auth, t.sig)
		last := lines[len(lines)-1]
		tail := ""
		if last.ok && last.name == "counter" {
			tail = "  [" + last.detail + "]"
		}
		fmt.Printf("%-28s: %s%s\n", t.name, verdict(lines), tail)
	}
	// @end
}
