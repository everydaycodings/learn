// A Clear Key license server: read a license request, look up the keys, answer with a JWK Set. Rejects what it cannot trust.
package main

import (
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
)

var keys = map[string]string{"7c745cac571cf7d74128e25c83c9a84e": "8a2f2a112c8b2bb32350df1dc6e93ae1"} // key ID -> content key, made up for this course

func unhex(s string) []byte { b, _ := hex.DecodeString(s); return b }

// @step base64url
func b64urlEncode(raw []byte) string {
	return base64.RawURLEncoding.EncodeToString(raw) // @note RFC 4648 section 5 alphabet (- and _), and no = padding at the end.
}

func b64urlDecode(text string) []byte {
	raw, err := base64.RawURLEncoding.Strict().DecodeString(text)
	if err != nil || b64urlEncode(raw) != text {
		return nil // @note Go's decoder skips newlines, so encoding the result must give the text back.
	}
	return raw
}

// @end

// @step parse-request
func parseRequest(text string) ([]string, string, string) {
	var req map[string]any // @note A map, not a struct: Go would match the key "KIDS" to a field called Kids, and this server does not.
	if err := json.Unmarshal([]byte(text), &req); err != nil {
		if _, isType := err.(*json.UnmarshalTypeError); !isType {
			return nil, "", "bad-json"
		}
		return nil, "", "bad-shape" // @note Valid JSON that is not an object, such as a list.
	}
	list, isList := req["kids"].([]any)
	typ, isString := req["type"].(string)
	if !isList || len(list) == 0 || !isString {
		return nil, "", "bad-shape" // @note "kids" must be a non-empty list of strings and "type" a string.
	}
	if typ != "temporary" && typ != "persistent-license" {
		return nil, "", "bad-type" // @note These are the two MediaKeySessionType values.
	}
	var kids []string
	for _, k := range list {
		s, ok := k.(string)
		if !ok {
			return nil, "", "bad-shape"
		}
		raw := b64urlDecode(s)
		if raw == nil || len(raw) != 16 {
			return nil, "", "bad-kid" // @note A key ID is exactly 16 bytes, written in base64url without padding.
		}
		kids = append(kids, hex.EncodeToString(raw))
	}
	return kids, typ, ""
}

// @end

// @step build-license
type jwk struct {
	Kty string `json:"kty"`
	K   string `json:"k"`
	Kid string `json:"kid"`
}

type jwkSet struct {
	Keys []jwk  `json:"keys"`
	Type string `json:"type"`
}

func serve(text string) (string, string) {
	kids, typ, err := parseRequest(text)
	if err != "" {
		return "", err
	}
	set := jwkSet{Keys: []jwk{}, Type: typ}
	for _, kid := range kids {
		key, ok := keys[kid]
		if !ok {
			return "", "unknown-kid" // @note All or nothing: one unknown key ID refuses the whole request.
		}
		set.Keys = append(set.Keys, jwk{"oct", b64urlEncode(unhex(key)), b64urlEncode(unhex(kid))}) // @note A JWK Set: kty "oct" is a symmetric key, k its value, kid its name.
	}
	out, _ := json.Marshal(set)
	return string(out), ""
}

// @end

func main() {
	kidB64 := b64urlEncode(unhex("7c745cac571cf7d74128e25c83c9a84e"))
	unknown := b64urlEncode(unhex("00112233445566778899aabbccddeeff"))
	fmt.Println("kid b64url:", kidB64)
	fmt.Println("kid back:", hex.EncodeToString(b64urlDecode(kidB64)))
	request := fmt.Sprintf(`{"kids":["%s"],"type":"temporary"}`, kidB64)
	fmt.Println("request:", request)
	license, _ := serve(request)
	fmt.Println("license:", license)
	var parsed jwkSet
	json.Unmarshal([]byte(license), &parsed)
	fmt.Println("key back:", hex.EncodeToString(b64urlDecode(parsed.Keys[0].K)))
	cases := [][2]string{
		{"bad json", fmt.Sprintf(`{"kids":["%s"],"type":"temporary",}`, kidB64)},
		{"kids not a list", fmt.Sprintf(`{"kids":"%s","type":"temporary"}`, kidB64)},
		{"type permanent", fmt.Sprintf(`{"kids":["%s"],"type":"permanent"}`, kidB64)},
		{"padded kid", fmt.Sprintf(`{"kids":["%s=="],"type":"temporary"}`, kidB64)},
		{"unknown kid", fmt.Sprintf(`{"kids":["%s"],"type":"temporary"}`, unknown)},
		{"mixed kids", fmt.Sprintf(`{"kids":["%s","%s"],"type":"temporary"}`, kidB64, unknown)},
		{"empty text", ""},
		{"not an object", "[]"},
		{"empty kids", `{"kids":[],"type":"temporary"}`},
		{"no type", fmt.Sprintf(`{"kids":["%s"]}`, kidB64)},
		{"kid in hex", `{"kids":["7c745cac571cf7d74128e25c83c9a84e"],"type":"temporary"}`},
	}
	for _, c := range cases {
		_, err := serve(c[1])
		fmt.Printf("refused %s: %s\n", c[0], err)
	}
}
