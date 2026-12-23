// An API that accepts Alice's bearer token: read the header, check the signature, then the expiry and the audience. Standard library only.
package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"regexp"
	"strings"
)

const key = "example-api-signing-key-0123456789" // In production this comes from a secrets manager, never from source code.
const aud = "api.example.com"                    // this API's own name
const now = 1700000000                           // a fixed clock, passed in, so the output never changes

var enc = base64.RawURLEncoding

func b64(s string) string { return enc.EncodeToString([]byte(s)) }

func mac(text string) []byte {
	m := hmac.New(sha256.New, []byte(key))
	m.Write([]byte(text))
	return m.Sum(nil)
}

// @step header
var bearer = regexp.MustCompile(`(?i)^Bearer +([A-Za-z0-9\-._~+/]+=*)$`) // @note RFC 6750: the word Bearer, one or more spaces, then token characters. The scheme name is not case sensitive.

func bearerOf(header string) (string, bool) {
	m := bearer.FindStringSubmatch(header)
	if m == nil {
		return "", false // @note No match means no usable token, so the caller answers 401 and asks for credentials.
	}
	return m[1], true
}

// @end

// @step sign
func sign(header, payload string) string {
	text := b64(header) + "." + b64(payload) // @note The signature covers these exact characters.
	return text + "." + enc.EncodeToString(mac(text))
}

func issue(audience, exp string) string {
	claims := fmt.Sprintf(`{"iss":"https://auth.example.com","sub":"alice","aud":"%s","scope":"read","iat":%d%s}`, audience, now, exp)
	return sign(`{"alg":"HS256","typ":"JWT"}`, claims)
}

// @end

// @step verify
func decode(part string) map[string]any {
	raw, err := enc.Strict().DecodeString(part) // @note Strict: padding, stray characters and leftover bits are refused.
	if err != nil {
		return nil
	}
	var v map[string]any
	if json.Unmarshal(raw, &v) != nil {
		return nil
	}
	return v
}

func verify(token string, at int64) string {
	if token == "" {
		return "empty token" // @note An empty string is still a string. Say no before parsing anything.
	}
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return "malformed"
	}
	header := decode(parts[0])
	if header == nil {
		return "malformed"
	}
	if header["alg"] != "HS256" {
		return "algorithm" // @note The server decides the algorithm, not the token. "none", "hs256" and "HS512" are all refused.
	}
	given, err := enc.Strict().DecodeString(parts[2])
	if err != nil || !hmac.Equal(given, mac(parts[0]+"."+parts[1])) { // @note Constant time. hmac.Equal returns false for different lengths.
		return "bad signature"
	}
	claims := decode(parts[1]) // @note Only now is the payload trusted enough to read.
	if claims == nil {
		return "malformed"
	}
	exp, ok := claims["exp"].(float64)
	if !ok || exp != float64(int64(exp)) {
		return "bad exp" // @note Missing, text, a fraction or true all fail.
	}
	if float64(at) >= exp {
		return "expired" // @note exp is the first second the token no longer works.
	}
	if claims["aud"] != aud {
		return "wrong audience" // @note A token made for another service must not work here, even with a real signature.
	}
	return fmt.Sprintf("ok sub=%v scope=%v", claims["sub"], claims["scope"])
}

func respond(token string, at int64) string {
	r := verify(token, at)
	if strings.HasPrefix(r, "ok ") {
		return "200 " + r[3:]
	}
	return "401 invalid_token (logged: " + r + ")" // @note The client is told only invalid_token. The reason goes to the server log, so an attacker learns nothing about which check failed.
}

func handle(header *string, at int64) string {
	if header != nil {
		if token, ok := bearerOf(*header); ok {
			return respond(token, at)
		}
	}
	return "401 no credentials"
}

// @end

// @step demo
func show(label, value string) { fmt.Printf("%-22s: %s\n", label, value) }

func main() {
	at := int64(now)
	exp := func(n int) string { return fmt.Sprintf(`,"exp":%d`, now+n) }
	h := func(s string) *string { return &s }
	token := issue(aud, exp(900))
	p := strings.Split(token, ".")
	show("token length", fmt.Sprint(len(token)))
	show("genuine", handle(h("Bearer "+token), at))
	show("lower-case scheme", handle(h("bearer "+token), at))
	show("no header", handle(nil, at))
	show("wrong scheme", handle(h("Basic YWxpY2U6cGFzcw=="), at))
	show("empty token", respond("", at))
	admin := b64(fmt.Sprintf(`{"iss":"https://auth.example.com","sub":"alice","aud":"%s","scope":"admin","iat":%d,"exp":%d}`, aud, now, now+900))
	show("scope edited", handle(h("Bearer "+p[0]+"."+admin+"."+p[2]), at))                     // @note Someone changed read to admin and kept the old signature.
	show("alg none", handle(h("Bearer "+b64(`{"alg":"none","typ":"JWT"}`)+"."+admin+"."), at)) // @note A token that claims to need no signature at all.
	show("899 seconds later", handle(h("Bearer "+token), at+899))
	show("900 seconds later", handle(h("Bearer "+token), at+900))                           // @note One second more and the same genuine token is refused.
	show("other audience", handle(h("Bearer "+issue("billing.example.com", exp(900))), at)) // @note Signed with the right key, for a different service.
	show("exp as text", handle(h("Bearer "+issue(aud, fmt.Sprintf(`,"exp":"%d"`, now+900))), at))
}

// @end
