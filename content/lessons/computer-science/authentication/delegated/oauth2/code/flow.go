// The authorization code flow with PKCE, in one process: example.com's authorization server and photo API, alice's browser and the client printshop.example. Then the attacks. Standard library only.
package main

import (
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"fmt"
	"net/url"
	"regexp"
	"strings"
)

const redirectURI = "https://printshop.example/callback"
const evil = "https://printshop.example.evil.example/cb"

func sha256Of(s string) [32]byte { return sha256.Sum256([]byte(s)) }
func b64url(b []byte) string     { return base64.RawURLEncoding.EncodeToString(b) }
func pct(s string) string        { return strings.ReplaceAll(url.QueryEscape(s), "+", "%20") }

type kv struct{ k, v string }

func query(p []kv) string {
	parts := []string{}
	for _, e := range p {
		parts = append(parts, e.k+"="+pct(e.v))
	}
	return strings.Join(parts, "&")
}

func param(u, key string) string {
	if i := strings.Index(u, "?"); i >= 0 {
		for _, e := range strings.Split(u[i+1:], "&") {
			if strings.HasPrefix(e, key+"=") {
				return e[len(key)+1:]
			}
		}
	}
	return ""
}

// @step server
type grant struct {
	redirect, challenge, scope, token string
	expires                           int
	used                              bool
}
type tok struct {
	scope   string
	expires int
	revoked bool
}
type result struct{ code, location, access, scope, text, errName, by string }

var codes = map[string]*grant{}
var tokens = map[string]*tok{}
var n = 0
var verifierRe = regexp.MustCompile(`^[A-Za-z0-9\-._~]{43,128}$`)

func pretend(prefix string) string {
	n++
	h := sha256Of(fmt.Sprintf("%s%d", prefix, n)) // @note Pretend-random so every run prints the same. A real server draws codes and tokens from a secure random generator.
	return prefix + hex.EncodeToString(h[:])[:16]
}

func authorize(q map[string]string, now int) result {
	if q["client_id"] != "printshop" {
		return result{errName: "unknown client_id", by: "client"}
	}
	if q["redirect_uri"] != redirectURI {
		return result{errName: "redirect_uri is not registered", by: "redirect"} // @note Exact string match, and alice sees an error page. A server that redirected on a bad redirect_uri would hand the attacker the code.
	}
	if q["response_type"] != "code" {
		return result{errName: "unsupported_response_type", by: "response_type"}
	}
	if q["code_challenge"] == "" || q["code_challenge_method"] != "S256" {
		return result{errName: "invalid_request", by: "pkce"} // @note PKCE is required for every client. A request without a challenge is refused, so it cannot be downgraded.
	}
	if q["scope"] != "photos:read" {
		return result{errName: "invalid_scope", by: "scope"}
	}
	code := pretend("c_")
	codes[code] = &grant{redirect: q["redirect_uri"], challenge: q["code_challenge"], scope: q["scope"], expires: now + 60} // @note The code is bound to the redirect URI, the challenge and the scope. It lives 60 seconds (RFC 6749 allows at most 10 minutes).
	return result{code: code, location: redirectURI + "?code=" + code + "&state=" + q["state"]}
}

func token(f map[string]string, now int) result {
	no := func(e, by string) result { return result{errName: e, by: by} }
	g, ok := codes[f["code"]]
	if !ok {
		return no("invalid_grant", "code")
	}
	if g.used {
		tokens[g.token].revoked = true // @note A second use is refused, and the token the first use produced is revoked: someone else may hold it.
		return no("invalid_grant", "once")
	}
	if now >= g.expires {
		return no("invalid_grant", "expired")
	}
	if f["redirect_uri"] != g.redirect {
		return no("invalid_grant", "binding") // @note The token request must repeat the redirect URI of the authorization request.
	}
	v := f["code_verifier"]
	h := sha256Of(v)
	if !verifierRe.MatchString(v) || subtle.ConstantTimeCompare([]byte(b64url(h[:])), []byte(g.challenge)) != 1 {
		return no("invalid_grant", "pkce") // @note S256: hash the verifier and compare with the challenge stored at the start. Only the client that made the verifier can pass.
	}
	g.used = true // @note Marked used only after every check passed, so a thief's wrong guess does not burn alice's code.
	access := pretend("t_")
	g.token = access
	tokens[access] = &tok{scope: g.scope, expires: now + 3600}
	return result{access: access, scope: g.scope}
}

func api(access, need string, now int) (int, string, string) {
	t, ok := tokens[access]
	if !ok || t.revoked || now >= t.expires {
		return 401, "invalid_token", "token"
	}
	for _, s := range strings.Split(t.scope, " ") {
		if s == need {
			return 200, "beach.jpg, dog.jpg, cake.jpg", ""
		}
	}
	return 403, "insufficient_scope", "scopes" // @note The token is the whole permission. The API checks the scope it holds on every call.
}

// @end

// @step client
var verifier = b64url([]byte{116, 24, 223, 180, 151, 153, 224, 37, 79, 250, 96, 125, 216, 173, 187, 186, 22, 212, 37, 77, 105, 214, 191, 240, 91, 88, 5, 88, 83, 132, 141, 121}) // @note The RFC 7636 example bytes, so the output can be checked. A real client draws 32 fresh random bytes for every sign-in.
var state = b64url([]byte{9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 255, 254, 253, 252, 251, 250})
var challenge = func() string { h := sha256Of(verifier); return b64url(h[:]) }() // @note BASE64URL(SHA256(verifier)). Only the challenge travels through the browser; the verifier stays in the client.

func request(drop string, over map[string]string) map[string]string {
	q := map[string]string{"response_type": "code", "client_id": "printshop", "redirect_uri": redirectURI, "scope": "photos:read", "state": state, "code_challenge": challenge, "code_challenge_method": "S256"}
	for k, v := range over {
		q[k] = v
	}
	if drop != "" {
		delete(q, "code_challenge")
		delete(q, "code_challenge_method")
	}
	return q
}

func authorizeURL() string {
	q := request("", nil)
	order := []string{"response_type", "client_id", "redirect_uri", "scope", "state", "code_challenge", "code_challenge_method"}
	p := []kv{}
	for _, k := range order {
		p = append(p, kv{k, q[k]})
	}
	return "https://example.com/oauth/authorize?" + query(p)
}

func finish(code, cbState string, now int) result {
	if cbState != state {
		return result{errName: "refused", by: "state"} // @note The state must come back unchanged. A callback that alice's session did not start is dropped before any code is sent anywhere.
	}
	return token(map[string]string{"grant_type": "authorization_code", "code": code, "client_id": "printshop", "redirect_uri": redirectURI, "code_verifier": verifier}, now)
}

// @end

// @step run
func main() {
	const now = 1700000000
	line := func(label, text string) { fmt.Printf("%-18s: %s\n", label, text) }
	line("authorize url", authorizeURL())
	a := authorize(request("", nil), now)
	line("callback", a.location)
	t := finish(param(a.location, "code"), param(a.location, "state"), now+2)
	line("access token", fmt.Sprintf("%s (scope %s)", t.access, t.scope))
	st, text, _ := api(t.access, "photos:read", now+3)
	line("GET /photos", fmt.Sprintf("%d %s", st, text))

	fresh := func() string { return authorize(request("", nil), now+10).code }
	base := func(code string) map[string]string {
		return map[string]string{"grant_type": "authorization_code", "code": code, "client_id": "printshop", "redirect_uri": redirectURI}
	}
	show := func(label string, r result) { line(label, fmt.Sprintf("%s (stopped by %s)", r.errName, r.by)) }
	show("stolen code", token(base(fresh()), now+12)) // @note The attacker saw the code in the redirect. He has no verifier.
	other := base(fresh())
	other["code_verifier"] = b64url([]byte{1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32})
	show("wrong verifier", token(other, now+12))
	bad := authorize(request("", map[string]string{"redirect_uri": evil}), now+10)
	line("evil redirect", fmt.Sprintf("%s, nobody is redirected (stopped by %s)", bad.errName, bad.by))
	swap := base(fresh())
	swap["redirect_uri"], swap["code_verifier"] = evil, verifier
	show("redirect at token", token(swap, now+12))
	cb := fresh()
	show("no state", finish(cb, "", now+12))
	show("wrong state", finish(cb, "AAAA", now+12))
	again := fresh()
	first := finish(again, state, now+12)
	r := finish(again, state, now+13)
	st, _, _ = api(first.access, "photos:read", now+14)
	line("code twice", fmt.Sprintf("%s (stopped by %s), first token now %d", r.errName, r.by, st))
	st, text, by := api(t.access, "photos:write", now+15)
	line("write scope", fmt.Sprintf("%d %s (stopped by %s)", st, text, by))
	np := authorize(request("drop", nil), now+10)
	line("no challenge", fmt.Sprintf("%s (stopped by %s)", np.errName, np.by))
}

// @end
