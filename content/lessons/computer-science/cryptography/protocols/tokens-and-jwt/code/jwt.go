// A JSON Web Token signed with HMAC-SHA-256 (HS256), built from primitives, and a verifier that checks everything itself.
package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"math"
	"strings"
)

const key = "demo-hs256-key-not-a-real-secret" // In production this comes from a secrets manager, never from source code.
const issuer = "https://auth.example.test"
const audience = "shop-api"
const leeway = 30 // seconds of clock skew we forgive
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"

// @step encoding
func b64e(data []byte) string {
	return base64.RawURLEncoding.EncodeToString(data) // @note Base64url: 64 safe characters, with - and _ instead of + and /, and no = padding.
}

func b64d(text string) ([]byte, bool) {
	for _, c := range text {
		if !strings.ContainsRune(alphabet, c) { // @note Go's decoder silently skips \r and \n. Check the alphabet first.
			return nil, false
		}
	}
	data, err := base64.RawURLEncoding.Strict().DecodeString(text) // @note Strict also refuses a lone last character and leftover bits that are not zero.
	return data, err == nil
}

// @end

// @step sign
func mac(input string) []byte {
	h := hmac.New(sha256.New, []byte(key)) // @note HMAC-SHA-256 with a 32-byte key. RFC 7518 asks for a key at least as long as the hash output.
	h.Write([]byte(input))
	return h.Sum(nil)
}

func sign(header, payload string) string {
	signingInput := b64e([]byte(header)) + "." + b64e([]byte(payload)) // @note The signature covers these exact characters: both parts as base64url, joined by a dot.
	return signingInput + "." + b64e(mac(signingInput))
}

// @end

func readObject(part string) map[string]any {
	data, ok := b64d(part)
	if !ok {
		return nil
	}
	var value map[string]any
	if json.Unmarshal(data, &value) != nil { // @note A JSON list fails here, because we asked for an object.
		return nil
	}
	return value // @note The JSON text null gives a nil map with no error, so callers must treat nil as malformed.
}

func verify(token string, now int) string {
	// @step shape
	parts := strings.Split(token, ".")
	if len(parts) != 3 { // @note Exactly three parts. Anything else is not a signed token, so stop before looking inside.
		return "rejected: malformed"
	}
	header := readObject(parts[0])
	given, ok := b64d(parts[2])
	if header == nil || !ok {
		return "rejected: malformed"
	}
	// @end
	// @step algorithm
	if header["alg"] != "HS256" { // @note The server decides the algorithm, not the token. "none", "hs256" and "HS512" are all refused.
		return "rejected: algorithm"
	}
	// @end
	// @step signature
	expected := mac(parts[0] + "." + parts[1]) // @note Compute the signature again from the characters that arrived, not from re-encoded JSON.
	if !hmac.Equal(expected, given) {          // @note Constant time, and it returns false for a different length instead of failing.
		return "rejected: bad signature"
	}
	// @end
	// @step claims
	claims := readObject(parts[1]) // @note Only now is the payload trusted enough to read.
	if claims == nil {
		return "rejected: malformed"
	}
	exp, isNumber := claims["exp"].(float64) // @note JSON numbers arrive as float64. Missing, text, null and true are not float64, so they fail.
	if !isNumber || exp != math.Trunc(exp) {
		return "rejected: bad exp"
	}
	if float64(now) >= exp+leeway { // @note exp is the first second the token is no longer good. The leeway forgives a clock that is a little off.
		return "rejected: expired"
	}
	if claims["iss"] != issuer {
		return "rejected: wrong issuer"
	}
	if claims["aud"] != audience { // @note A token made for another service must not work here, even with a real signature.
		return "rejected: wrong audience"
	}
	return fmt.Sprintf("accepted sub=%v role=%v", claims["sub"], claims["role"])
	// @end
}

func payload(role, aud, exp string) string {
	return fmt.Sprintf(`{"iss":"https://auth.example.test","sub":"alice","aud":"%s","role":"%s","iat":1700000000%s}`, aud, role, exp)
}

func main() {
	const header = `{"alg":"HS256","typ":"JWT"}`
	const now = 1700000300
	const exp = `,"exp":1700000900`

	// @step demo
	token := sign(header, payload("user", "shop-api", exp))
	p := strings.Split(token, ".")
	fmt.Println("token         :", token)

	// RFC 7515 appendix A.1: the published example and its key
	a1Key, _ := b64d("AyM1SysPpbyDfgZld3umj1qzKObwVMkoqQ-EstJQLr_T-1qS0gZH75aKtMN3Yj0iPS4hcgUuTwjAzZr1Z9CAow")
	a1Input := "eyJ0eXAiOiJKV1QiLA0KICJhbGciOiJIUzI1NiJ9.eyJpc3MiOiJqb2UiLA0KICJleHAiOjEzMDA4MTkzODAsDQogImh0dHA6Ly9leGFtcGxlLmNvbS9pc19yb290Ijp0cnVlfQ"
	a1 := hmac.New(sha256.New, a1Key)
	a1.Write([]byte(a1Input))
	ok := "WRONG"
	if b64e(a1.Sum(nil)) == "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk" { // @note The signature in the RFC's own example, made by our code.
		ok = "ok"
	}
	fmt.Println("rfc 7515 A.1  :", ok)

	fmt.Println("genuine       :", verify(token, now))
	fmt.Println("edited role   :", verify(p[0]+"."+b64e([]byte(payload("admin", "shop-api", exp)))+"."+p[2], now))                                  // @note Someone changed user to admin and kept the old signature.
	fmt.Println("alg none      :", verify(b64e([]byte(`{"alg":"none","typ":"JWT"}`))+"."+b64e([]byte(payload("admin", "shop-api", exp)))+".", now)) // @note A token that claims to need no signature at all.
	fmt.Println("expired       :", verify(token, now+700))                                                                                          // @note The same genuine token, 700 seconds later: 1000 seconds after it was made, long past its 900.
	fmt.Println("other aud     :", verify(sign(header, payload("user", "admin-api", exp)), now))                                                    // @note Signed with the right key, for a different service.
	fmt.Println("exp as text   :", verify(sign(header, payload("user", "shop-api", `,"exp":"1700000900"`)), now))
	fmt.Println("no exp        :", verify(sign(header, payload("user", "shop-api", "")), now))
	fmt.Println("two parts     :", verify(p[0]+"."+p[1], now))
	fmt.Println("padding added :", verify(token+"=", now)) // @note Go's strict decoder refuses padding in the raw alphabet, and so do we.
	// @end
}
