// The account side of passkeys: the options we send at registration, the checks on the response, what we store, and what keeps Alice from locking herself out.
// Go standard library only. The registration response below is built the way a browser builds it (attestation "none"); a real server gets it from navigator.credentials.create().
package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/base64"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"slices"
	"strings"
)

const rpID = "example.com"
const rpName = "Example"
const life = 120
const issuedAt = 1000

var origins = []string{"https://login.example.com"}

// 64 random bytes in real code (crypto/rand); no name, no email
const handleHex = "c33365947ebc596bd3176c740ce8b1d9b79597663fae9158be49fa5ec44825091034fb42c9a95f4ea0bf357dd99d32234c751e9e778534a4113dd517456d8650"
const chal1 = "RAQG0CbLDiYMoqnaohGi9nsIXpAHp-bXpHP16KTu7mo"

// issued for the registration page; the value is the session
var challenges = map[string]string{chal1: "r1", "DUeK1pCi041n6yJsy1TTnrvNLMeiUwX_8e65VpYY7wI": "r2"}

const client = `{"type":"webauthn.create","challenge":"RAQG0CbLDiYMoqnaohGi9nsIXpAHp-bXpHP16KTu7mo","origin":"https://login.example.com","crossOrigin":false}`
const client2 = `{"type":"webauthn.create","challenge":"DUeK1pCi041n6yJsy1TTnrvNLMeiUwX_8e65VpYY7wI","origin":"https://login.example.com","crossOrigin":false}`

// rpIdHash (32) | flags 45 (UP, UV, AT) | counter (4) | AAGUID (16) | id length (2) | id (16) | public key in COSE form (77)
const authHex = "a379a6f6eeafb9a55e378c118034e2751e682fab9f2d30ab13d2125586ce1947450000000000000000000000000000000000000000001098ae178307cf96da4d8b9b83d8a0d77ba501020326200121582060fed4ba255a9d31c961eb74c6356d68c049b8923b61fa6ce669622e60f29fb62258207903fe1008b8bc99a41ae9e95628bc64f2f1b20c2d7e9f5177a3c294d4462299"

var recoveryHashes = []string{"2a0f1f4a5cb998c54c4d890b4a7bd22697b48d9cf31c9272c43cd66fd93cc33f", "ce0f2615fa62d1d23a736e72ff7fabfffd2380ab10655d2c82927fed903ed291"}

type server struct{ knownIDs, used map[string]bool }
type line struct {
	name   string
	ok     bool
	detail string
}

func newServer() *server { return &server{map[string]bool{}, map[string]bool{}} }
func sum(b []byte) []byte { h := sha256.Sum256(b); return h[:] }
func unhex(s string) []byte { b, _ := hex.DecodeString(s); return b }

// @step options
type m = map[string]any

func options(existingIDs []string) m {
	var exclude []m
	for _, id := range existingIDs {
		exclude = append(exclude, m{"type": "public-key", "id": id})
	}
	return m{
		"challenge":              chal1, // @note 32 random bytes from the operating system, remembered with the session that asked. Here a fixed one, so the output repeats.
		"rp":                     m{"id": rpID, "name": rpName},
		"user":                   m{"id": base64.RawURLEncoding.EncodeToString(unhex(handleHex)), "name": "alice@example.com", "displayName": "Alice"}, // @note The id is the user handle: random, at most 64 bytes, never an email or a name. The name is only shown on screen.
		"pubKeyCredParams":       []int{-7, -257},                                                                                                      // @note Algorithms we can verify, best first: -7 is ES256 (ECDSA on P-256), -257 is RS256. Each is sent as {"type":"public-key","alg":...}.
		"excludeCredentials":     exclude,                                                                                                              // @note Passkeys Alice already has here. The browser will not make a second one on the same device.
		"authenticatorSelection": m{"residentKey": "required", "userVerification": "required"},                                                         // @note A discoverable credential, so sign-in can start with no username, and a fingerprint, face or PIN every time.
		"attestation":            "none",                                                                                                               // @note We do not ask which device model made the key.
	}
}

// @end

// @step cose
func parseCose(b []byte) (alg int, pub []byte, ok bool) {
	// a5 = map of five; 1:2 = key type EC2; 3:alg; -1:1 = curve P-256; -2 = x (32 bytes); -3 = y (32 bytes)
	fixed := map[int]byte{0: 0xa5, 1: 1, 2: 2, 3: 3, 5: 0x20, 6: 1, 7: 0x21, 8: 0x58, 9: 0x20, 42: 0x22, 43: 0x58, 44: 0x20}
	if len(b) != 77 || b[4] < 0x20 || b[4] > 0x37 { // @note This reads exactly one layout and refuses everything else. A real server uses a CBOR library.
		return 0, nil, false
	}
	for i, v := range fixed {
		if b[i] != v {
			return 0, nil, false
		}
	}
	return -1 - int(b[4]-0x20), append(append([]byte{4}, b[10:42]...), b[45:77]...), true
}

// @end

func verifyRegistration(srv *server, session string, now int, clientData string, auth []byte, transports []string) ([]line, [][2]string) {
	var lines []line
	step := func(name string, ok bool, detail string) bool { lines = append(lines, line{name, ok, detail}); return ok }

	// @step response
	var c map[string]any
	n := 0
	if len(auth) >= 55 {
		n = int(binary.BigEndian.Uint16(auth[53:55]))
	}
	if json.Unmarshal([]byte(clientData), &c) != nil || c == nil || len(auth) < 55+n+77 || auth[32]&0x40 == 0 { // @note Attested credential data is only there when the AT flag (bit 6) is set. Check every length before slicing.
		step("format", false, "client data is not JSON or no attested credential data")
		return lines, nil
	}
	flags, credID, cose := auth[32], auth[55:55+n], auth[55+n:]
	step("format", true, fmt.Sprintf("%d bytes of authenticator data", len(auth)))
	if !step("type", c["type"] == "webauthn.create", fmt.Sprintf("%q", fmt.Sprint(c["type"]))) { // @note A registration response must say webauthn.create. A sign-in answer (webauthn.get) must not register a key.
		return lines, nil
	}
	chal := fmt.Sprint(c["challenge"])
	issuedTo, issued := challenges[chal]
	used := srv.used[chal]
	if issued && issuedTo == session {
		srv.used[chal] = true
	}
	ok, detail := false, ""
	switch {
	case !issued:
		detail = "not one we issued"
	case issuedTo != session:
		detail = "issued to another session"
	case used:
		detail = "already used"
	case now-issuedAt >= life:
		detail = "expired"
	default:
		ok, detail = true, "issued by us, first use"
	}
	if !step("challenge", ok, detail) {
		return lines, nil
	}
	origin := fmt.Sprint(c["origin"])
	allowed := slices.Contains(origins, origin)
	detail = origin + " is not on our list"
	if allowed {
		detail = origin
	}
	if !step("origin", allowed, detail) {
		return lines, nil
	}
	right := bytes.Equal(auth[:32], sum([]byte(rpID)))
	detail = "hash of another site"
	if right {
		detail = "SHA-256 of " + rpID
	}
	if !step("rpIdHash", right, detail) {
		return lines, nil
	}
	// @end

	// @step store
	upuv := flags&1 == 1 && flags&4 == 4
	detail = "UP=1 UV=1"
	if flags&1 == 0 {
		detail = "user not present (UP=0)"
	} else if flags&4 == 0 {
		detail = "user not verified (UV=0)"
	}
	if !step("user", upuv, detail) { // @note We asked for user verification, so UV must be set. UP must always be set.
		return lines, nil
	}
	be, bs := flags>>3&1, flags>>4&1
	detail = fmt.Sprintf("BE=%d BS=%d", be, bs)
	if bs == 1 && be == 0 {
		detail = "BS=1 but BE=0: impossible"
	}
	if !step("backup", !(bs == 1 && be == 0), detail) { // @note BE (can be backed up) is fixed for the life of the passkey. BS (is backed up now) can change. BS without BE cannot be true.
		return lines, nil
	}
	alg, pub, parsed := parseCose(cose)
	detail = "ES256, P-256 point of 65 bytes"
	if !parsed {
		detail = "not an ES256 key layout"
	} else if alg != -7 {
		detail = fmt.Sprintf("alg %d is not one we asked for", alg)
	}
	if !step("key", parsed && alg == -7, detail) { // @note The key must use an algorithm from the list we sent in the options.
		return lines, nil
	}
	id := hex.EncodeToString(credID)
	fresh := !srv.knownIDs[id] && len(credID) <= 1023
	detail = fmt.Sprintf("%d bytes, new", len(credID))
	if !fresh {
		detail = "already registered"
		if len(credID) > 1023 {
			detail = "longer than 1023 bytes"
		}
	}
	if !step("credential id", fresh, detail) { // @note Two accounts must never share a credential id. Refusing a duplicate stops someone from registering a copy of a victim's passkey as their own.
		return lines, nil
	}
	srv.knownIDs[id] = true
	backup := "device-bound"
	if be == 1 {
		backup = "can sync, not yet"
		if bs == 1 {
			backup = "synced"
		}
	}
	uv := "no"
	if flags&4 != 0 {
		uv = "yes"
	}
	return lines, [][2]string{ // @note The credential record: everything sign-in will need later. The counter starts at what the passkey reported, and the backup flags are stored for later comparison.
		{"id", id}, {"public key", hex.EncodeToString(pub)}, {"sign count", fmt.Sprint(binary.BigEndian.Uint32(auth[33:37]))},
		{"backup", backup}, {"user verified", uv}, {"transports", strings.Join(transports, ",")},
	}
	// @end
}

// @step recovery
func removeCheck(passkeys int, hasRecovery bool) string {
	switch {
	case passkeys-1 >= 1:
		return "ok"
	case hasRecovery:
		return "ok, but only a recovery code is left"
	}
	return "refused: add another passkey first" // @note Never let the last way in disappear. If one passkey is all there is, ask for a second one first.
}

func redeemRecovery(hashes *[]string, code string) string {
	h := hex.EncodeToString(sum([]byte(strings.ToLower(strings.TrimSpace(code))))) // @note Codes are 80 random bits, so a fast hash is enough: there is nothing to guess. Normalise what the user typed before hashing.
	i := slices.Index(*hashes, h)
	if i < 0 {
		return "refused"
	}
	*hashes = slices.Delete(*hashes, i, i+1) // @note Each code works once.
	return "accepted, code used up"
}

// @end

func main() {
	// @step demo
	srv := newServer()
	o := options(nil)
	user := o["user"].(m)
	sel := o["authenticatorSelection"].(m)
	fmt.Println("== registration options")
	fmt.Printf("challenge              : %s (%d characters)\n", o["challenge"], len(o["challenge"].(string)))
	fmt.Printf("rp                     : %s (%s)\n", o["rp"].(m)["id"], o["rp"].(m)["name"])
	fmt.Printf("user.id                : %d characters, from %d random bytes\n", len(user["id"].(string)), len(unhex(handleHex)))
	fmt.Printf("user.name              : %s\n", user["name"])
	algs := []string{}
	for _, a := range o["pubKeyCredParams"].([]int) {
		algs = append(algs, fmt.Sprint(a))
	}
	fmt.Printf("pubKeyCredParams       : %s\n", strings.Join(algs, ", "))
	fmt.Printf("excludeCredentials     : %d passkeys already registered\n", len(o["excludeCredentials"].([]m)))
	fmt.Printf("authenticatorSelection : residentKey=%s userVerification=%s\n", sel["residentKey"], sel["userVerification"])
	fmt.Printf("attestation            : %s\n", o["attestation"])
	fmt.Println("== genuine registration")
	auth := unhex(authHex)
	lines, record := verifyRegistration(srv, "r1", 1012, client, auth, []string{"internal"})
	for _, l := range lines {
		flag := "ok  "
		if !l.ok {
			flag = "FAIL"
		}
		fmt.Printf("  %-13s %s %s\n", l.name, flag, l.detail)
	}
	fmt.Println("== stored record")
	for _, kv := range record {
		fmt.Printf("  %-13s: %s\n", kv[0], kv[1])
	}
	edit := func(i int, v byte) []byte { b := append([]byte{}, auth...); b[i] = v; return b }
	otherSite := edit(0, auth[0]^1)
	type tc struct {
		name    string
		srv     *server
		session string
		client  string
		auth    []byte
	}
	cases := []tc{
		{"same answer again", srv, "r1", client, auth},
		{"same passkey, new challenge", srv, "r2", client2, auth},
		{"sign-in answer, not a registration", newServer(), "r1", strings.Replace(client, "webauthn.create", "webauthn.get", 1), auth},
		{"lookalike origin", newServer(), "r1", strings.Replace(client, ".com", ".com.evil.test", 1), auth},
		{"other site's hash", newServer(), "r1", client, otherSite},
		{"user not verified", newServer(), "r1", client, edit(32, 0x41)},
		{"backed up but not eligible", newServer(), "r1", client, edit(32, 0x55)},
		{"key for another algorithm", newServer(), "r1", client, edit(75, 0x27)},
		{"no credential data (AT=0)", newServer(), "r1", client, edit(32, 0x05)},
		{"cut short", newServer(), "r1", client, auth[:100]},
		{"empty client data", newServer(), "r1", "", auth},
	}
	for _, t := range cases {
		ls, rec := verifyRegistration(t.srv, t.session, 1012, t.client, t.auth, []string{"internal"})
		out := "stored"
		if rec == nil {
			out = "rejected: " + ls[len(ls)-1].detail
		}
		fmt.Printf("%-35s: %s\n", t.name, out)
	}
	fmt.Println("== removing passkeys")
	fmt.Printf("%-35s: %s\n", "only passkey, no recovery codes", removeCheck(1, false))
	fmt.Printf("%-35s: %s\n", "one of two passkeys", removeCheck(2, false))
	fmt.Printf("%-35s: %s\n", "only passkey, recovery codes left", removeCheck(1, true))
	fmt.Println("== recovery codes")
	hashes := slices.Clone(recoveryHashes)
	fmt.Printf("%-35s: %s\n", "right code", redeemRecovery(&hashes, "4fa9-27cc-b8e1-0d35-96ab"))
	fmt.Printf("%-35s: %s\n", "same code again", redeemRecovery(&hashes, "4fa9-27cc-b8e1-0d35-96ab"))
	fmt.Printf("%-35s: %s\n", "capitals and spaces", redeemRecovery(&hashes, " E03D-5B71-AA42-C8F6-1790 "))
	fmt.Printf("%-35s: %s\n", "wrong code", redeemRecovery(&hashes, "0000-0000-0000-0000-0000"))
	fmt.Printf("%-35s: %d\n", "codes left", len(hashes))
	// @end
}
