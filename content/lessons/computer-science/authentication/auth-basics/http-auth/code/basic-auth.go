// The framework side of HTTP authentication: read a challenge that offers several schemes (RFC 9110), choose one, and answer Bearer requests with the right status and error (RFC 6750). Standard library only.
package main

import (
	"fmt"
	"strings"
)

const realm = "example.com"
const offer = `Bearer realm="example.com", Basic realm="example.com, staff", charset="UTF-8"`
const now = 1000

type token struct {
	scopes  string
	expires int
}

var tokens = map[string]token{"t-9c1e": {"read", 2000}, "t-31d0": {"read write", 500}}

// @step parse
type challengeT struct {
	scheme string
	params map[string]string
}

func splitList(text string) []string {
	var out []string
	cur, inQ := "", false
	for i := 0; i < len(text); i++ {
		c := text[i]
		if inQ && c == '\\' && i+1 < len(text) { // @note Inside quotes a backslash makes the next character plain, so \" does not end the string.
			cur += text[i : i+2]
			i++
			continue
		}
		if c == '"' {
			inQ = !inQ
		}
		if c == ',' && !inQ { // @note Commas split the list only outside quotes. The realm "example.com, staff" stays in one piece.
			out = append(out, strings.TrimSpace(cur))
			cur = ""
		} else {
			cur += string(c)
		}
	}
	out = append(out, strings.TrimSpace(cur))
	var kept []string
	for _, p := range out {
		if p != "" {
			kept = append(kept, p)
		}
	}
	return kept
}

func unquote(v string) string {
	if len(v) < 2 || v[0] != '"' || v[len(v)-1] != '"' {
		return v
	}
	out := ""
	for i := 1; i < len(v)-1; i++ { // @note Drop the quotes, and the backslash of each escape: the character after it is kept as it is.
		if v[i] == '\\' {
			i++
		}
		out += string(v[i])
	}
	return out
}

func put(c challengeT, kv string) {
	j := strings.Index(kv, "=")
	c.params[strings.ToLower(strings.TrimSpace(kv[:j]))] = unquote(strings.TrimSpace(kv[j+1:]))
}

func parseChallenges(text string) []challengeT {
	var out []challengeT
	for _, piece := range splitList(text) {
		i := strings.Index(piece, "=")
		if i >= 0 && !strings.Contains(strings.TrimSpace(piece[:i]), " ") { // @note No space before the equals sign: a parameter of the challenge before it.
			put(out[len(out)-1], piece)
		} else { // @note Otherwise a new challenge begins. The word before the first space is the scheme, and a parameter may follow it.
			scheme, first, _ := strings.Cut(piece, " ")
			out = append(out, challengeT{scheme, map[string]string{}})
			if first != "" {
				put(out[len(out)-1], first)
			}
		}
	}
	return out
}

func pick(cs []challengeT, haveToken bool) string {
	offered := map[string]bool{}
	for _, c := range cs {
		offered[strings.ToLower(c.scheme)] = true // @note Scheme names are case-insensitive.
	}
	for _, s := range []string{"digest", "bearer", "basic"} { // @note The client goes by its own list, strongest first. RFC 9110 says to choose the most secure scheme it understands.
		if offered[s] && (s != "bearer" || haveToken) {
			return strings.ToUpper(s[:1]) + s[1:]
		}
	}
	return "none" // @note Only schemes the client does not know: it cannot log in.
}

// @end

// @step bearer
func challenge(extra ...[2]string) string {
	parts := []string{`realm="` + realm + `"`}
	for _, kv := range extra {
		parts = append(parts, kv[0]+`="`+kv[1]+`"`)
	}
	return "Bearer " + strings.Join(parts, ", ")
}

func bearerReply(header *string, query *string, need string) (int, string) {
	tok := ""
	if header != nil {
		scheme, rest, _ := strings.Cut(*header, " ")
		if strings.ToLower(scheme) != "bearer" { // @note Another scheme: the server says what it accepts, and gives no error code.
			return 401, challenge()
		}
		if query != nil { // @note Two ways to send a token in one request is a malformed request (RFC 6750 section 3.1).
			return 400, challenge([2]string{"error", "invalid_request"})
		}
		tok = rest
	} else if query != nil { // @note RFC 6750 allows access_token in the URL, RFC 9700 says clients must not use it, so this server refuses it. Logs, history and Referer headers would keep it.
		return 400, challenge([2]string{"error", "invalid_request"})
	} else { // @note No credentials at all: 401 and the bare challenge. RFC 6750 says to leave out the error code, because nothing failed yet.
		return 401, challenge()
	}
	rec, ok := tokens[tok]
	if !ok {
		return 401, challenge([2]string{"error", "invalid_token"})
	}
	if rec.expires <= now { // @note Expired is invalid_token too, and the client may fetch a new token and try again.
		return 401, challenge([2]string{"error", "invalid_token"}, [2]string{"error_description", "The access token expired"})
	}
	if !strings.Contains(" "+rec.scopes+" ", " "+need+" ") { // @note A real token that lacks the scope is 403: a new login would not help. The scope that is needed goes into the challenge.
		return 403, challenge([2]string{"error", "insufficient_scope"}, [2]string{"scope", need})
	}
	return 200, ""
}

// @end

// @step demo
func line(label, text string) { fmt.Printf("%-23s: %s\n", label, text) }

func show(label string, status int, www string) {
	if www == "" {
		www = "OK"
	}
	line(label, fmt.Sprintf("%d %s", status, www))
}

func main() {
	cs := parseChallenges(offer)
	line("challenges", cs[0].scheme+", "+cs[1].scheme)
	line("basic realm", cs[1].params["realm"]) // @note The comma and the space are part of the realm, not a separator.
	line("basic charset", cs[1].params["charset"])
	line("no token, client uses", pick(cs, false))
	line("with token, client uses", pick(cs, true))
	line("only Negotiate offered", pick(parseChallenges("Negotiate"), true))
	s := func(v string) *string { return &v }
	st, w := bearerReply(nil, nil, "read")
	show("no credentials", st, w)
	st, w = bearerReply(s("Bearer t-nope"), nil, "read")
	show("unknown token", st, w)
	st, w = bearerReply(s("Bearer t-31d0"), nil, "read")
	show("expired token", st, w)
	st, w = bearerReply(s("Bearer t-9c1e"), nil, "write")
	show("token without scope", st, w)
	st, w = bearerReply(s("Bearer t-9c1e"), nil, "read")
	show("good token", st, w)
	st, w = bearerReply(nil, s("t-9c1e"), "read")
	show("token in the URL", st, w)
	st, w = bearerReply(s("Bearer t-9c1e"), s("t-9c1e"), "read")
	show("header and URL", st, w)
	st, w = bearerReply(s("Basic YWxpY2U6"), nil, "read")
	show("Basic sent instead", st, w)
}

// @end
