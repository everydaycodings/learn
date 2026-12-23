// A whole sign-in in one process: a provider with discovery, signing keys and key rotation, and a relying party that checks everything.
// Then four attacks, printed failing. Both sides share one process so every step can be printed; a real provider is another server reached over https.
// ES256 from the Go standard library. The keys are test keys: anyone can read the private ones here.
package main

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"math"
	"math/big"
	"regexp"
	"strings"
)

const (
	client = "printshop-web" // printshop's client_id at example.com
	now    = 1700000100
	leeway = 30 // seconds of clock difference we forgive
)

type jwk struct{ kid, x, y string }

// Private test keys: d is the secret number (hex). x and y are the public point (base64url).
var keys = map[string]struct{ d, x, y string }{
	"k1": {"c9afa9d845ba75166b5c215767b1d6934e50c3db36e89b127b8a622b120f6721", "YP7UuiVanTHJYet0xjVtaMBJuJI7Yfps5mliLmDyn7Y", "eQP-EAi4vJmkGunpVii8ZPLxsgwtfp9Rd6PClNRGIpk"}, // RFC 6979 appendix A.2.5
	"k2": {"7f1e3a5c9b2d4e60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8", "nWCYQnDDZvgZXHeQ52gDK5fNpk0grlHHgVExg25hlvI", "9GaO7yy8YpxOXr_hm2YrvtGfWq-ylN1EvMjWx_KYK6I"},
	"o1": {"3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f8091a2b", "1OlbxUJdwIsKjMUzuISEtK6LRzlLXav7lS3dDHC2TE0", "8HXnrvZEL_Ff3nh6AdrgziPvysOIqwYVrwi2ixkAelo"},
}

func b64e(data []byte) string { return base64.RawURLEncoding.EncodeToString(data) }

var alphabet = regexp.MustCompile(`^[A-Za-z0-9_-]*$`)

func b64d(text string) []byte {
	if !alphabet.MatchString(text) || len(text)%4 == 1 {
		return nil
	}
	data, err := base64.RawURLEncoding.DecodeString(text)
	if err != nil {
		return nil
	}
	return data
}

func jwkOf(kid string) jwk { return jwk{kid, keys[kid].x, keys[kid].y} }

// @step provider
type provider struct {
	issuer, active string
	published      []jwk // the public keys at its jwks_uri; active is the key it signs with now
}

func (p *provider) discovery() string { // @note The document at /.well-known/openid-configuration. Real ones list many more fields.
	i := p.issuer
	return fmt.Sprintf(`{"issuer":"%s","authorization_endpoint":"%s/authorize","token_endpoint":"%s/token","jwks_uri":"%s/jwks.json"}`, i, i, i, i)
}

func (p *provider) rotate(kid string) { // @note Rotation: publish the new key next to the old one, then start signing with it. The old key stays up until old tokens have expired.
	p.published = append(p.published, jwkOf(kid))
	p.active = kid
}

func (p *provider) idToken(aud, sub, email, nonce string) string { // @note What the provider does after alice proves who she is: it signs a token for the app that asked, with the nonce the app sent.
	header := fmt.Sprintf(`{"alg":"ES256","kid":"%s","typ":"JWT"}`, p.active)
	payload := fmt.Sprintf(`{"iss":"%s","sub":"%s","aud":"%s","exp":1700000600,"iat":1700000000,"auth_time":1699999950,"nonce":"%s","email":"%s"}`, p.issuer, sub, aud, nonce, email)
	input := b64e([]byte(header)) + "." + b64e([]byte(payload))
	d, _ := hex.DecodeString(keys[p.active].d)
	priv, _ := ecdsa.ParseRawPrivateKey(elliptic.P256(), d)
	hash := sha256.Sum256([]byte(input))
	r, s, _ := ecdsa.Sign(rand.Reader, priv, hash[:])
	return input + "." + b64e(append(r.FillBytes(make([]byte, 32)), s.FillBytes(make([]byte, 32))...))
}

// @end

func signatureOK(input string, sig []byte, k jwk) bool {
	xb, yb := b64d(k.x), b64d(k.y)
	if len(sig) != 64 || len(xb) != 32 || len(yb) != 32 {
		return false
	}
	pub, err := ecdsa.ParseUncompressedPublicKey(elliptic.P256(), append([]byte{4}, append(xb, yb...)...))
	if err != nil {
		return false
	}
	hash := sha256.Sum256([]byte(input))
	return ecdsa.Verify(pub, hash[:], new(big.Int).SetBytes(sig[:32]), new(big.Int).SetBytes(sig[32:]))
}

func object(part string) map[string]any {
	data := b64d(part)
	var o map[string]any
	if data == nil || json.Unmarshal(data, &o) != nil {
		return nil
	}
	return o
}

// The checks of the previous listing, in the same order. Returns "" and the claims, or the reason for refusing.
func validate(token string, jwks []jwk, issuer, nonce string, at int64) (string, map[string]any) {
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return "malformed", nil
	}
	header, claims, sig := object(parts[0]), object(parts[1]), b64d(parts[2])
	if header == nil || claims == nil || sig == nil {
		return "malformed", nil
	}
	if header["alg"] != "ES256" {
		return "algorithm", nil
	}
	var key *jwk
	for i := range jwks {
		if jwks[i].kid == header["kid"] {
			key = &jwks[i]
		}
	}
	if key == nil {
		return "unknown key", nil
	}
	if !signatureOK(parts[0]+"."+parts[1], sig, *key) {
		return "bad signature", nil
	}
	if claims["iss"] != issuer {
		return "wrong issuer", nil
	}
	audience := false
	switch a := claims["aud"].(type) {
	case string:
		audience = a == client
	case []any:
		audience = len(a) > 0
		for _, v := range a {
			audience = audience && v == client
		}
	}
	if azp, has := claims["azp"]; !audience || (has && azp != client) {
		return "wrong audience", nil
	}
	exp, isNumber := claims["exp"].(float64)
	if !isNumber || exp != math.Trunc(exp) || float64(at) >= exp+leeway {
		return "expired", nil
	}
	if claims["nonce"] != nonce {
		return "nonce mismatch", nil
	}
	return "", claims
}

// ---- The relying party: printshop ----
type account struct {
	id       int
	iss, sub string
	email    string
}
type session struct{ state, nonce string }

var (
	accounts []account
	sessions []session                                                                                                                                                                                           // one entry per sign-in in progress, kept on the server
	cache    = map[string][]jwk{}                                                                                                                                                                                // each provider's keys, fetched once
	nonces   = []string{"n-0S6_WzA2Mjf3kQp9XvTg", "n-Bq7LxT0dYv4Hs1mUe8Kc", "n-Zk3Wm9PaR2tN6yJf5DhQ", "n-Hs5Lc8VxB1gT4uQe7Nyr", "n-Pw2Jd6RmK9aY3zFt0XbEg", "n-Ue4Gt7CnA8oL1vSq5IkMw", "n-Rd9Fh2XjB6pV0cYa3TnLs"} // real ones are random, at least 128 bits
	started  int
)

// @step relying-party
func begin() session { // @note Alice clicks "Sign in with example.com". Printshop picks a state and a nonce, stores them in her session, and sends her to the provider with both.
	started++
	s := session{fmt.Sprintf("st-%d", started), nonces[started-1]}
	sessions = append(sessions, s)
	return s
}

func callback(p *provider, state, token string, byEmail bool) string {
	at := -1
	for i, s := range sessions {
		if s.state == state {
			at = i
		}
	}
	if at < 0 { // @note The state must be one this server issued, and it works once. A second use of the same callback finds nothing.
		return "rejected: unknown state"
	}
	nonce := sessions[at].nonce
	sessions = append(sessions[:at], sessions[at+1:]...)
	why, claims := validate(token, cache[p.issuer], p.issuer, nonce, now)
	note := ""
	if why == "unknown key" { // @note A key id we have never seen. The provider may have rotated, so fetch its key set again, once, and try again. Never loop.
		cache[p.issuer] = append([]jwk{}, p.published...)
		note = "rejected: unknown key, refetched " + kids(p.published) + ", "
		why, claims = validate(token, cache[p.issuer], p.issuer, nonce, now)
	}
	if why != "" {
		return note + "rejected: " + why
	}
	email, _ := claims["email"].(string)
	found := -1
	for i, a := range accounts {
		if (byEmail && a.email == email) || (!byEmail && a.iss == claims["iss"] && a.sub == claims["sub"]) { // @note Who is this? "iss + sub" is the provider and its id for the person. An email is only text the provider put in the token.
			found = i
		}
	}
	if found < 0 {
		accounts = append(accounts, account{len(accounts) + 1, claims["iss"].(string), claims["sub"].(string), email})
		found = len(accounts) - 1
	}
	return fmt.Sprintf("%saccepted sub=%v, account %d", note, claims["sub"], accounts[found].id)
}

// @end

func kids(keys []jwk) string {
	names := []string{}
	for _, k := range keys {
		names = append(names, k.kid)
	}
	return strings.Join(names, " ")
}

func show(label, text string) { fmt.Printf("%-15s: %s\n", label, text) }

func main() {
	example := &provider{"https://accounts.example.com", "k1", []jwk{jwkOf("k1")}}
	other := &provider{"https://login.other.example", "o1", []jwk{jwkOf("o1")}} // a second provider the app also trusts

	// Discovery: ask the address, check that the document names the same issuer, then fetch the keys it points to.
	var doc map[string]string
	json.Unmarshal([]byte(example.discovery()), &doc)
	verdict := "matches"
	if doc["issuer"] != example.issuer {
		verdict = "DIFFERS"
	}
	show("discovery", fmt.Sprintf("issuer %s, jwks_uri %s", verdict, doc["jwks_uri"]))
	cache[example.issuer] = append([]jwk{}, example.published...)
	cache[other.issuer] = append([]jwk{}, other.published...)
	show("jwks cache", kids(cache[example.issuer]))

	a := begin()
	first := example.idToken(client, "248289761001", "alice@example.com", a.nonce)
	show("login 1", callback(example, a.state, first, false))
	show("callback twice", callback(example, a.state, first, false)) // @note The same callback sent again.

	example.rotate("k2")
	show("rotated", fmt.Sprintf("example.com signs with %s and publishes %s", example.active, kids(example.published)))
	a = begin()
	show("login 2", callback(example, a.state, example.idToken(client, "248289761001", "alice@example.com", a.nonce), false))

	a = begin()
	show("other app", callback(example, a.state, example.idToken("photoprint-app", "248289761001", "alice@example.com", a.nonce), false)) // @note A real token from example.com, made for a different app.
	a = begin()
	show("replayed token", callback(example, a.state, first, false)) // @note Login 1's genuine token, sent into a new sign-in. Its nonce is the old one.
	a = begin()
	parts := strings.Split(first, ".")
	show("unsigned token", callback(example, a.state, b64e([]byte(strings.Replace(string(b64d(parts[0])), "ES256", "none", 1)))+"."+parts[1]+".", false)) // @note The same token with alg changed to none and the signature removed.

	// The account trap. Mallory has an account at the other provider, which lets him write any email he likes.
	a = begin()
	m := other.idToken(client, "m-77", "alice@example.com", a.nonce)
	show("by email", callback(other, a.state, m, true)+" (account 1 is alice's)") // @note The token is genuine and valid. Matching on the email hands Mallory alice's account.
	a = begin()
	show("by iss + sub", callback(other, a.state, other.idToken(client, "m-77", "alice@example.com", a.nonce), false)) // @note The pair (other provider, m-77) is not alice's pair. Mallory gets a new, empty account.
}
