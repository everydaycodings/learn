// The practical pattern: short-lived signed access tokens (Ed25519, with a kid), and opaque refresh tokens kept only as hashes.
package main

import (
	"crypto/ed25519"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"math"
	"strings"
)

const issuer = "https://auth.example.test"
const audience = "shop-api"
const leeway = 30
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"

func b64e(data []byte) string { return base64.RawURLEncoding.EncodeToString(data) }

func b64d(text string) ([]byte, bool) {
	for _, c := range text {
		if !strings.ContainsRune(alphabet, c) {
			return nil, false
		}
	}
	data, err := base64.RawURLEncoding.Strict().DecodeString(text)
	return data, err == nil
}

func readObject(part string) map[string]any {
	data, ok := b64d(part)
	if !ok {
		return nil
	}
	var value map[string]any
	if json.Unmarshal(data, &value) != nil {
		return nil
	}
	return value
}

// @step keys
// The issuer's private seeds are RFC 8032 section 7.1 tests 1 and 2. Real keys come from a random generator and stay on the issuer.
var seeds = map[string]string{
	"k1": "9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60",
	"k2": "4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb",
}

// What a server that checks tokens holds: public keys only, by key id. k2 signs now. k1 is retired but still listed, until its last token has expired.
var keySet = map[string]string{
	"k1": "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a", // @note A fixed list inside our own code. The kid picks an entry from it. It is never a file name, a URL or a database query.
	"k2": "3d4017c3e843895a92b70aa74d1b7ebc9c982ccf2ec4968cc0cd55f12af4660c",
}

func issue(kid, header, payload string) string {
	if header == "" {
		header = fmt.Sprintf(`{"alg":"EdDSA","kid":"%s","typ":"at+jwt"}`, kid) // @note typ at+jwt says this is an access token (RFC 9068). An ID token from the same issuer would carry a different typ.
	}
	if payload == "" {
		payload = fmt.Sprintf(`{"iss":"https://auth.example.test","sub":"alice","aud":"shop-api","iat":1700000000,"exp":1700000900,"jti":"a-%s"}`, kid)
	}
	signingInput := b64e([]byte(header)) + "." + b64e([]byte(payload))
	seed, _ := hex.DecodeString(seeds[kid])
	signature := ed25519.Sign(ed25519.NewKeyFromSeed(seed), []byte(signingInput)) // @note Ed25519 needs no hash choice and no random nonce. The same input always gives the same 64 bytes.
	return signingInput + "." + b64e(signature)
}

// @end

func verify(token string, now int, keys map[string]string) string {
	// @step verify
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return "rejected: malformed"
	}
	header := readObject(parts[0])
	signature, ok := b64d(parts[2])
	if header == nil || !ok {
		return "rejected: malformed"
	}
	if header["alg"] != "EdDSA" { // @note The algorithm is fixed by our key set, which holds only Ed25519 keys. A header that asks for HS256 or none is refused before any key is touched.
		return "rejected: algorithm"
	}
	if header["typ"] != "at+jwt" { // @note A signed ID token, or a token for another purpose, is refused here even though the issuer signed it.
		return "rejected: wrong type"
	}
	kid, _ := header["kid"].(string)
	pubHex, found := keys[kid] // @note A lookup in a fixed set. A kid we do not know is a rejection, never a reason to fetch anything.
	if !found {
		return "rejected: unknown key"
	}
	pub, _ := hex.DecodeString(pubHex)
	if len(signature) != ed25519.SignatureSize || !ed25519.Verify(pub, []byte(parts[0]+"."+parts[1]), signature) { // @note Verify panics on a public key of the wrong size, and our set holds only 32-byte keys. Check the signature length ourselves.
		return "rejected: bad signature"
	}
	claims := readObject(parts[1])
	if claims == nil {
		return "rejected: malformed"
	}
	exp, isNumber := claims["exp"].(float64)
	if !isNumber || exp != math.Trunc(exp) {
		return "rejected: bad exp"
	}
	if float64(now) >= exp+leeway { // @note A short life is the revocation plan for access tokens: this one is good for 900 seconds.
		return "rejected: expired"
	}
	if claims["iss"] != issuer {
		return "rejected: wrong issuer"
	}
	if claims["aud"] != audience {
		return "rejected: wrong audience"
	}
	return fmt.Sprintf("accepted sub=%v", claims["sub"])
	// @end
}

// @step refresh
type record struct {
	family int
	used   bool
}

var store = map[string]*record{} // sha256 of a refresh token -> its record. The tokens themselves are never stored.
var revoked = map[int]bool{}     // families of tokens that must stop working
var issued = 0

func sum(text string) []byte {
	h := sha256.Sum256([]byte(text))
	return h[:]
}

func newRefresh(family int) string {
	issued++
	token := b64e(sum(fmt.Sprintf("demo refresh token %d", issued))) // @note Fixed here so the output repeats. A real server fills 32 bytes from the operating system's random generator (crypto/rand).
	store[hex.EncodeToString(sum(token))] = &record{family: family}  // @note A plain SHA-256 is enough for a value with 256 bits of randomness: there is nothing to guess, so no salt or slow hash is needed. A stolen table cannot be turned back into tokens.
	return token
}

func rotate(token string) (string, string) {
	r, found := store[hex.EncodeToString(sum(token))]
	if !found {
		return "rejected: unknown token", ""
	}
	if revoked[r.family] {
		return "rejected: family revoked", ""
	}
	if r.used { // @note A token that was already exchanged is being shown again. The honest client holds the newer one, so someone has a copy. Cancel the whole family.
		revoked[r.family] = true
		return "rejected: reuse detected, family revoked", ""
	}
	r.used = true // @note In a real database this is one atomic update (set used where used is false), or two requests at once could both win.
	next := newRefresh(r.family)
	return fmt.Sprintf("accepted, token %d issued", issued), next
}

// @end

func main() {
	// @step demo
	const now = 1700000300
	t2, t1 := issue("k2", "", ""), issue("k1", "", "")
	fmt.Println("access k2          :", verify(t2, now, keySet))
	fmt.Println("access k1          :", verify(t1, now, keySet))                                // @note Tokens signed with the old key keep working while it stays in the set.
	fmt.Println("k1 removed         :", verify(t1, now, map[string]string{"k2": keySet["k2"]})) // @note After rotation is finished, the old key leaves the set and its tokens stop working.

	// What someone who knows our public key could send. None of it gets in.
	p2 := strings.Split(t2, ".")
	confused := b64e([]byte(`{"alg":"HS256","kid":"k2","typ":"at+jwt"}`)) + "." + p2[1]
	pub, _ := hex.DecodeString(keySet["k2"])
	m := hmac.New(sha256.New, pub) // @note The public key is public, so anyone can use its bytes as an HMAC secret. A server that lets the header choose HS256 would accept this.
	m.Write([]byte(confused))
	fmt.Println("alg HS256 + pubkey :", verify(confused+"."+b64e(m.Sum(nil)), now, keySet))
	fmt.Println("alg none           :", verify(b64e([]byte(`{"alg":"none","kid":"k2","typ":"at+jwt"}`))+"."+p2[1]+".", now, keySet))
	fmt.Println("kid ../../etc      :", verify(issue("k2", `{"alg":"EdDSA","kid":"../../etc","typ":"at+jwt"}`, ""), now, keySet))
	fmt.Println("id token           :", verify(issue("k2", `{"alg":"EdDSA","kid":"k2","typ":"id+jwt"}`, ""), now, keySet))
	edited := p2[0] + "." + b64e([]byte(`{"iss":"https://auth.example.test","sub":"root","aud":"shop-api","iat":1700000000,"exp":1700000900,"jti":"a-k2"}`)) + "." + p2[2]
	fmt.Println("edited sub         :", verify(edited, now, keySet))
	fmt.Println("expired            :", verify(t2, now+700, keySet))

	r1 := newRefresh(1)
	fmt.Println("login              : token 1 issued, store holds", len(store), "record")
	fmt.Println("store key 1        :", hex.EncodeToString(sum(r1)))
	msg, r2 := rotate(r1)
	fmt.Println("rotate 1           :", msg)
	msg, r3 := rotate(r2)
	fmt.Println("rotate 2           :", msg)
	msg, _ = rotate(r1)
	fmt.Println("replay 1           :", msg) // @note The attacker, or the honest client, shows token 1 again after it was exchanged.
	msg, _ = rotate(r3)
	fmt.Println("rotate 3           :", msg) // @note Token 3 was valid a moment ago. The family is revoked, so now the user has to sign in again.
	msg, _ = rotate("not-a-token")
	fmt.Println("random string      :", msg)
	// @end
}
