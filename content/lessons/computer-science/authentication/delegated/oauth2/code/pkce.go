// PKCE (RFC 7636) in small pieces: make a verifier and its challenge, build the authorization URL, and a server that issues a code once and checks the verifier. Standard library only.
package main

import (
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"fmt"
	"net/url"
	"regexp"
	"strings"
)

// @step verifier
func b64url(b []byte) string {
	return base64.RawURLEncoding.EncodeToString(b) // @note Base64url: the usual base64 with "-" for "+", "_" for "/" and no "=" padding at the end.
}

func challengeOf(verifier string) string {
	h := sha256.Sum256([]byte(verifier)) // @note BASE64URL(SHA256(verifier)), method S256. The text is hashed as ASCII, not as the bytes it was made from.
	return b64url(h[:])
}

var verifierBytes = []byte{116, 24, 223, 180, 151, 153, 224, 37, 79, 250, 96, 125, 216, 173, 187, 186, 22, 212, 37, 77, 105, 214, 191, 240, 91, 88, 5, 88, 83, 132, 141, 121}
var verifier = b64url(verifierBytes) // @note 32 bytes make 43 characters, the shortest verifier RFC 7636 allows.
var challenge = challengeOf(verifier)

// @end

// @step url
func pct(s string) string {
	return strings.ReplaceAll(url.QueryEscape(s), "+", "%20") // @note Every value is percent-encoded, so the ":" and "/" inside redirect_uri cannot be mistaken for the URL's own.
}

func authorizeURL(keys []string, vals map[string]string) string {
	parts := []string{}
	for _, k := range keys {
		parts = append(parts, k+"="+pct(vals[k]))
	}
	return "https://example.com/oauth/authorize?" + strings.Join(parts, "&")
}

// @end

// @step server
type grant struct {
	client, redirect, challenge string
	used                        bool
}

var grants = map[string]*grant{}
var counter = 0
var verifierRe = regexp.MustCompile(`^[A-Za-z0-9\-._~]{43,128}$`)

func issueCode(client, redirect, challenge string) string {
	counter++
	code := fmt.Sprintf("c_%d", counter)                                            // @note Pretend-random. A real code is unguessable and short-lived.
	grants[code] = &grant{client: client, redirect: redirect, challenge: challenge} // @note Bound to the client, the redirect URI and the challenge.
	return code
}

func redeem(code, client, redirect, verifier string) string {
	g, ok := grants[code]
	if !ok || g.used {
		return "invalid_grant" // @note Unknown, or already used: the same answer, so it tells a guesser nothing.
	}
	if client != g.client || redirect != g.redirect {
		return "invalid_grant"
	}
	if !verifierRe.MatchString(verifier) || subtle.ConstantTimeCompare([]byte(challengeOf(verifier)), []byte(g.challenge)) != 1 {
		return "invalid_grant" // @note Length and alphabet first, then a comparison that does not stop at the first difference.
	}
	g.used = true // @note Only after everything passed.
	return "ok"
}

// @end

// @step run
func main() {
	const redirect = "https://printshop.example/callback"
	fmt.Printf("verifier          : %s\n", verifier)
	fmt.Printf("challenge         : %s\n", challenge)
	match := "no"
	if challenge == "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM" {
		match = "yes"
	}
	fmt.Printf("matches RFC 7636  : %s\n", match)
	fmt.Printf("authorize url     : %s\n", authorizeURL(
		[]string{"response_type", "client_id", "redirect_uri", "scope", "state", "code_challenge", "code_challenge_method"},
		map[string]string{"response_type": "code", "client_id": "printshop", "redirect_uri": redirect, "scope": "photos:read photos:write", "state": "af0ifjsldkj", "code_challenge": challenge, "code_challenge_method": "S256"}))
	fresh := func() string { return issueCode("printshop", redirect, challenge) }
	fmt.Printf("right verifier    : %s\n", redeem(fresh(), "printshop", redirect, verifier))
	used := fresh()
	redeem(used, "printshop", redirect, verifier)
	fmt.Printf("same code again   : %s\n", redeem(used, "printshop", redirect, verifier))
	flipped := make([]byte, len(verifierBytes))
	for i, x := range verifierBytes {
		flipped[i] = x ^ 1
	}
	fmt.Printf("wrong verifier    : %s\n", redeem(fresh(), "printshop", redirect, b64url(flipped)))
	fmt.Printf("no verifier       : %s\n", redeem(fresh(), "printshop", redirect, ""))
	fmt.Printf("too short         : %s\n", redeem(fresh(), "printshop", redirect, verifier[1:]))
	fmt.Printf("other redirect    : %s\n", redeem(fresh(), "printshop", "https://printshop.example.evil.example/cb", verifier))
	fmt.Printf("other client      : %s\n", redeem(fresh(), "photobook", redirect, verifier))
	fmt.Printf("plain method      : %s\n", redeem(issueCode("printshop", redirect, verifier), "printshop", redirect, verifier))
}

// @end
