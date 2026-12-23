// A Clear Key license server with a gate in front: check the ticket, read the request, check the ticket covers the key, answer with a JWK Set.
package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"regexp"
	"strconv"
	"strings"
)

const secret = "lighthouse-demo-secret"                                          // shared by the film service's backend, which mints tickets, and this server, which checks them
const kid = "7c745cac571cf7d74128e25c83c9a84e"                                    // made up for this course
const other = "c3a1f07e92b64d58a0e7314b9d26c8f5"                                  // another film's key ID, which this server does not know
const now = 1798000010                                                            // the server's clock, in seconds, fixed so every run prints the same
var keys = map[string]string{kid: "8a2f2a112c8b2bb32350df1dc6e93ae1"}              // key ID -> content key

func unhex(s string) []byte { b, _ := hex.DecodeString(s); return b }

func b64url(h string) string {
	return base64.RawURLEncoding.EncodeToString(unhex(h)) // @note RFC 4648 section 5 alphabet (- and _), and no = padding at the end.
}

func unb64url(text string) []byte {
	raw, err := base64.RawURLEncoding.Strict().DecodeString(text)
	if err != nil || base64.RawURLEncoding.EncodeToString(raw) != text {
		return nil // @note Go's decoder skips newlines, so encoding the result must give the text back.
	}
	return raw
}

// @step ticket
func mac(payload string) string {
	m := hmac.New(sha256.New, []byte(secret)) // @note HMAC-SHA-256 over the text of the claims. Only the backend and this server know the secret.
	m.Write([]byte(payload))
	return hex.EncodeToString(m.Sum(nil))
}

func mint(user, k, device string, exp int, jti string) string {
	payload := strings.Join([]string{user, k, device, strconv.Itoa(exp), jti}, "|") // @note The claims: who, which film (by its key ID), which device, when it ends, and a unique ticket ID.
	return payload + "." + mac(payload)
}

var digits = regexp.MustCompile(`^[0-9]+$`)

func verify(token string, at int) (string, string) {
	dot := strings.LastIndex(token, ".")
	if dot < 0 {
		return "", "bad token"
	}
	claims := strings.Split(token[:dot], "|")
	if len(claims) != 5 || !digits.MatchString(claims[3]) {
		return "", "bad token"
	}
	if !hmac.Equal([]byte(mac(token[:dot])), []byte(token[dot+1:])) { // @note hmac.Equal compares in constant time.
		return "", "bad signature"
	}
	if exp, _ := strconv.Atoi(claims[3]); at >= exp {
		return "", "token expired" // @note The ticket is good for the seconds before exp. At exp it is already over.
	}
	return claims[1], ""
}

// @end

// @step request
func parseRequest(text string) ([]string, string, string) {
	var req map[string]any // @note A map, not a struct: Go would match the key "KIDS" to a field called Kids, and this server does not.
	if err := json.Unmarshal([]byte(text), &req); err != nil {
		if _, isType := err.(*json.UnmarshalTypeError); !isType {
			return nil, "", "bad-json"
		}
		return nil, "", "bad-shape"
	}
	list, isList := req["kids"].([]any)
	typ, isString := req["type"].(string)
	if !isList || len(list) == 0 || !isString {
		return nil, "", "bad-shape" // @note "kids" must be a non-empty list of strings and "type" a string.
	}
	if typ != "temporary" && typ != "persistent-license" {
		return nil, "", "bad-type"
	}
	var kids []string
	for _, k := range list {
		s, ok := k.(string)
		if !ok {
			return nil, "", "bad-shape"
		}
		raw := unb64url(s)
		if raw == nil || len(raw) != 16 {
			return nil, "", "bad-kid" // @note A key ID is exactly 16 bytes, written in base64url without padding.
		}
		kids = append(kids, hex.EncodeToString(raw))
	}
	return kids, typ, ""
}

// @end

// @step license
type jwk struct {
	Kty string `json:"kty"`
	K   string `json:"k"`
	Kid string `json:"kid"`
}

type jwkSet struct {
	Keys []jwk  `json:"keys"`
	Type string `json:"type"`
}

func serve(token, text string, at int) (int, string) {
	ticketKid, err := verify(token, at)
	if err != "" {
		return 401, err // @note Ticket first: a request without a good ticket is not even read.
	}
	kids, typ, err := parseRequest(text)
	if err != "" {
		return 400, err
	}
	set := jwkSet{Keys: []jwk{}, Type: typ}
	for _, k := range kids {
		if k != ticketKid {
			return 403, "token does not cover this key ID" // @note The ticket names one film's key ID. Asking for any other key is refused, even a known one.
		}
	}
	for _, k := range kids {
		key, ok := keys[k]
		if !ok {
			return 404, "unknown-kid"
		}
		set.Keys = append(set.Keys, jwk{"oct", b64url(key), b64url(k)}) // @note A JWK Set: kty "oct" is a symmetric key, k its value, kid its name.
	}
	out, _ := json.Marshal(set)
	return 200, string(out)
}

// @end

// @step show
func ask(kind string, ks ...string) string {
	var enc []string
	for _, k := range ks {
		enc = append(enc, `"`+b64url(k)+`"`)
	}
	return `{"kids":[` + strings.Join(enc, ",") + `],"type":"` + kind + `"}`
}

func main() {
	good := mint("alice", kid, "alice-phone", now+300, "tok-0001")
	fmt.Println("ticket", good)
	fmt.Println("request", ask("temporary", kid))
	status, license := serve(good, ask("temporary", kid), now)
	fmt.Println(status, license)
	var parsed jwkSet
	json.Unmarshal([]byte(license), &parsed)
	fmt.Println("key back", hex.EncodeToString(unb64url(parsed.Keys[0].K)))
	cases := []struct {
		label, token, text string
		at                 int
	}{
		{"no ticket", "", ask("temporary", kid), now},
		{"edited ticket", strings.Replace(good, "alice-phone", "mallory-pc", 1), ask("temporary", kid), now},
		{"expired ticket", good, ask("temporary", kid), now + 300},
		{"ticket for another film", mint("alice", other, "alice-phone", now+300, "tok-0002"), ask("temporary", kid), now},
		{"two keys on one ticket", good, ask("temporary", kid, other), now},
		{"ticket for an unknown key", mint("alice", other, "alice-phone", now+300, "tok-0003"), ask("temporary", other), now},
		{"bad json", good, "{", now},
		{"wrong session type", good, ask("forever", kid), now},
		{"key ID in hex", good, `{"kids":["` + kid + `"],"type":"temporary"}`, now},
		{"no key IDs", good, `{"kids":[],"type":"temporary"}`, now},
	}
	for _, c := range cases {
		status, body := serve(c.token, c.text, c.at)
		fmt.Printf("refused %s: %d %s\n", c.label, status, body)
	}
}

// @end
