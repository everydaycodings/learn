// An ID token checked the way OpenID Connect Core 1.0 section 3.1.3.7 asks, with ES256 from the Go standard library.
// The keys are test keys: anyone can read the private ones here. A real provider keeps its private key in a vault and publishes only the public half.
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
	issuer = "https://accounts.example.com"
	client = "printshop-web"          // printshop's client_id at example.com
	nonce  = "n-0S6_WzA2Mjf3kQp9XvTg" // stored in alice's session before she was sent away
	now    = 1700000100
	leeway = 30 // seconds of clock difference we forgive
)

type jwk struct{ kid, x, y string }

// Private test keys: d is the secret number (hex). x and y are the public point (base64url).
var private = map[string]struct{ d, x, y string }{
	"k1":      {"c9afa9d845ba75166b5c215767b1d6934e50c3db36e89b127b8a622b120f6721", "YP7UuiVanTHJYet0xjVtaMBJuJI7Yfps5mliLmDyn7Y", "eQP-EAi4vJmkGunpVii8ZPLxsgwtfp9Rd6PClNRGIpk"}, // RFC 6979 appendix A.2.5
	"k2":      {"7f1e3a5c9b2d4e60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8", "nWCYQnDDZvgZXHeQ52gDK5fNpk0grlHHgVExg25hlvI", "9GaO7yy8YpxOXr_hm2YrvtGfWq-ylN1EvMjWx_KYK6I"},
	"mallory": {"1f2e3d4c5b6a79880716253443526170899a8b7c6d5e4f30211203948576a5b4", "1H5l7--Kx6K-RY4hMBk7Mr60WHV-IDd67XmU5XT71nQ", "prNsOg7tShxXgBz4Ahfgni1mJnX50AEfPUHwkni5DW0"},
}

// What example.com publishes at its jwks_uri: public keys only, each with a key id.
var jwks = []jwk{{"k1", "YP7UuiVanTHJYet0xjVtaMBJuJI7Yfps5mliLmDyn7Y", "eQP-EAi4vJmkGunpVii8ZPLxsgwtfp9Rd6PClNRGIpk"}}

// @step encoding
func b64e(data []byte) string {
	return base64.RawURLEncoding.EncodeToString(data) // @note Base64url without padding, as JWS requires.
}

var alphabet = regexp.MustCompile(`^[A-Za-z0-9_-]*$`)

func b64d(text string) []byte {
	if !alphabet.MatchString(text) || len(text)%4 == 1 { // @note Refuse anything the encoder could not have written: padding, spaces, other characters.
		return nil
	}
	data, err := base64.RawURLEncoding.DecodeString(text)
	if err != nil {
		return nil
	}
	return data
}

// @end

// @step sign
func sign(payload, key, header string) string {
	if header == "" {
		kid := key
		if key == "mallory" {
			kid = "k1" // @note The kid in the header says which published key to use. Mallory writes k1 and hopes.
		}
		header = fmt.Sprintf(`{"alg":"ES256","kid":"%s","typ":"JWT"}`, kid)
	}
	signingInput := b64e([]byte(header)) + "." + b64e([]byte(payload)) // @note The signature covers these exact characters.
	d, _ := hex.DecodeString(private[key].d)
	priv, _ := ecdsa.ParseRawPrivateKey(elliptic.P256(), d)
	hash := sha256.Sum256([]byte(signingInput))
	r, s, _ := ecdsa.Sign(rand.Reader, priv, hash[:])
	sig := append(r.FillBytes(make([]byte, 32)), s.FillBytes(make([]byte, 32))...) // @note JWS wants the two numbers side by side, 32 bytes each, not the DER wrapper most libraries return.
	return signingInput + "." + b64e(sig)
}

// @end

func signatureOK(signingInput string, sig []byte, x, y string) bool {
	xb, yb := b64d(x), b64d(y)
	if len(sig) != 64 || len(xb) != 32 || len(yb) != 32 {
		return false
	}
	pub, err := ecdsa.ParseUncompressedPublicKey(elliptic.P256(), append([]byte{4}, append(xb, yb...)...)) // @note Parsing refuses a point that is not on the curve.
	if err != nil {
		return false
	}
	hash := sha256.Sum256([]byte(signingInput))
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

func validate(token string, keys []jwk, expected string, at int64) string {
	// @step decode
	parts := strings.Split(token, ".")
	if len(parts) != 3 { // @note Exactly three parts. Anything else is not a signed token, so stop before looking inside.
		return "rejected: malformed"
	}
	header, claims, sig := object(parts[0]), object(parts[1]), b64d(parts[2])
	if header == nil || claims == nil || sig == nil {
		return "rejected: malformed"
	}
	// @end
	// @step signature
	if header["alg"] != "ES256" { // @note The relying party decides the algorithm, not the token. "none" and "HS256" are both refused.
		return "rejected: algorithm"
	}
	var key *jwk
	for i := range keys { // @note Pick the key by its id. An id we do not know means no key, never a guess.
		if keys[i].kid == header["kid"] {
			key = &keys[i]
		}
	}
	if key == nil {
		return "rejected: unknown key"
	}
	if !signatureOK(parts[0]+"."+parts[1], sig, key.x, key.y) { // @note The signature is checked on the characters that arrived, with a key we fetched ourselves.
		return "rejected: bad signature"
	}
	// @end
	// @step claims
	if claims["iss"] != issuer { // @note Exactly the issuer we asked. A token from another provider with a valid signature of its own still fails here.
		return "rejected: wrong issuer"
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
	if azp, has := claims["azp"]; !audience || (has && azp != client) { // @note The token must be made for this app. A token for another app is real, but not for us.
		return "rejected: wrong audience"
	}
	exp, isNumber := claims["exp"].(float64)
	if !isNumber || exp != math.Trunc(exp) || float64(at) >= exp+leeway { // @note exp is the first second the token is no longer good.
		return "rejected: expired"
	}
	// @end
	// @step nonce
	if expected == "" || claims["nonce"] != expected { // @note The nonce must be there and equal the one stored in this browser's session. A missing one never matches.
		return "rejected: nonce mismatch"
	}
	return fmt.Sprintf("accepted sub=%v", claims["sub"])
	// @end
}

func payload(iss, sub, aud, n string) string {
	extra := ""
	if n != "" {
		extra = `,"nonce":"` + n + `"`
	}
	return fmt.Sprintf(`{"iss":"%s","sub":"%s","aud":"%s","exp":1700000600,"iat":1700000000,"auth_time":1699999950%s}`, iss, sub, aud, extra)
}

func show(label, token string, at int64) {
	fmt.Printf("%-14s: %s\n", label, validate(token, jwks, nonce, at))
}

func main() {
	token := sign(payload(issuer, "248289761001", client, nonce), "k1", "")
	p := strings.Split(token, ".")
	fmt.Printf("header        : %s\n", b64d(p[0]))
	fmt.Printf("payload       : %s\n", b64d(p[1]))

	// RFC 7515 appendix A.3: the published ES256 example and its key, checked by our code
	a3Input := "eyJhbGciOiJFUzI1NiJ9.eyJpc3MiOiJqb2UiLA0KICJleHAiOjEzMDA4MTkzODAsDQogImh0dHA6Ly9leGFtcGxlLmNvbS9pc19yb290Ijp0cnVlfQ"
	a3Sig := b64d("DtEhU3ljbEg8L38VWAfUAqOyKAM6-Xx-F4GawxaepmXFCgfTjDxw5djxLa8ISlSApmWQxfKTUJqPP3-Kg6NU1Q")
	ok := signatureOK(a3Input, a3Sig, "f83OJ3D2xF1Bg8vub9tLe1gHMzV76e8Tus9uPHvRVEU", "x_FEzRu9m36HLN_tue659LNpXW6pCyStikYjKIWI5a0")
	fmt.Printf("rfc 7515 A.3  : %s\n", map[bool]string{true: "ok", false: "WRONG"}[ok]) // @note The signature in the RFC's own example, checked by our code.

	show("genuine", token, now)
	show("wrong key", sign(payload(issuer, "248289761001", client, nonce), "mallory", ""), now)  // @note Signed with Mallory's key but claiming to be k1.
	show("edited sub", p[0]+"."+b64e([]byte(payload(issuer, "1", client, nonce)))+"."+p[2], now) // @note Someone changed the user and kept the old signature.
	show("alg none", b64e([]byte(`{"alg":"none","kid":"k1","typ":"JWT"}`))+"."+p[1]+".", now)    // @note A token that says it needs no signature at all.
	show("alg HS256", sign(payload(issuer, "248289761001", client, nonce), "k1", `{"alg":"HS256","kid":"k1","typ":"JWT"}`), now)
	show("unknown kid", sign(payload(issuer, "248289761001", client, nonce), "k2", ""), now)
	show("wrong iss", sign(payload("https://accounts.example.org", "248289761001", client, nonce), "k1", ""), now)
	show("other app", sign(payload(issuer, "248289761001", "photoprint-app", nonce), "k1", ""), now) // @note Signed by the right provider, for a different app.
	show("expired", token, now+700)                                                                  // @note The same genuine token, 700 seconds later.
	show("wrong nonce", sign(payload(issuer, "248289761001", client, "n-an-old-one"), "k1", ""), now)
	show("no nonce", sign(payload(issuer, "248289761001", client, ""), "k1", ""), now)
}
