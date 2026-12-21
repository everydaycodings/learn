// A small passkey-style login with Ed25519 and the Go standard library (crypto/ed25519).
// The seeds are the private keys of RFC 8032 section 7.1, tests 1 and 2, so the public keys can be checked against the RFC. Real keys are made inside the device from a random generator.
// This is the idea in about sixty lines, not the WebAuthn byte format. The webauthn listing does the real format.
package main

import (
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"strings"
)

var origins = []string{"https://shop.example"} // the origins the server accepts: scheme, host and port, exact

func fromSeed(h string) ed25519.PrivateKey {
	s, _ := hex.DecodeString(h)
	return ed25519.NewKeyFromSeed(s)
}
func pub(k ed25519.PrivateKey) []byte { return k.Public().(ed25519.PublicKey) }

// @step key
var alice = fromSeed("9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60")
var mallory = fromSeed("4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb")
var device = map[string]ed25519.PrivateKey{"shop.example": alice} // @note The device keeps one key per site ID, and finds it by that ID alone. It has no key for sh0p.example, so it cannot sign for it.
var accounts = map[string][]byte{"alice": pub(alice)}             // @note The server stores only the public key. Nothing in this table can sign.
// @end

// @step challenge
var issued = map[string]int{} // challenge -> expiry time
var count = 0

func issue(now int) []byte {
	count++
	c := sha256.Sum256([]byte(fmt.Sprintf("challenge %d", count))) // @note Fixed so every language prints the same. A real server uses 32 bytes from a secure random generator.
	issued[string(c[:])] = now + 120                               // @note Each challenge is stored with an expiry time. Taking it out of the map when it is used makes it single use.
	return c[:]
}

// @end

// @step browser
func browserAllows(origin, rpID string) bool { // @note The browser, not the website, decides this. A page may only ask for its own domain, or a parent of it.
	host := strings.TrimPrefix(origin, "https://")
	return host == rpID || strings.HasSuffix(host, "."+rpID)
}

func signedMessage(rpID, origin string, challenge []byte) []byte {
	return append([]byte(rpID+"|"+origin+"|"), challenge...) // @note The origin is part of what is signed. The browser writes it, so the website cannot choose it.
}

// @end

// @step device
func deviceSign(origin, rpID string, challenge []byte) (sig []byte, problem string) {
	if !browserAllows(origin, rpID) {
		return nil, fmt.Sprintf("browser refuses: %s does not fit %s", rpID, origin)
	}
	key, ok := device[rpID]
	if !ok {
		return nil, "device: no passkey for " + rpID
	}
	return ed25519.Sign(key, signedMessage(rpID, origin, challenge)), ""
}

// @end

// @step server
func serverCheck(user, origin string, challenge, signature []byte, now int) string {
	expires, found := issued[string(challenge)]
	delete(issued, string(challenge)) // @note Delete the challenge whatever happens next, so a failed try cannot be repeated with the same one.
	if !found {
		return "rejected: unknown or used challenge"
	}
	if now >= expires {
		return "rejected: challenge expired"
	}
	allowed := false
	for _, o := range origins {
		allowed = allowed || origin == o // @note An exact match against a list, never "starts with" or "contains".
	}
	if !allowed {
		return "rejected: origin not allowed"
	}
	if !ed25519.Verify(accounts[user], signedMessage("shop.example", origin, challenge), signature) { // @note The server rebuilds the message from its own site ID, the origin it received and the challenge it issued.
		return "rejected: bad signature"
	}
	return "accepted"
}

// @end

func show(name, text string) { fmt.Printf("%-17s: %s\n", name, text) }

func main() {
	fmt.Println("alice public     :", hex.EncodeToString(pub(alice)))
	// @step cases
	c := issue(0)
	sig, _ := deviceSign("https://shop.example", "shop.example", c)
	show("genuine login", serverCheck("alice", "https://shop.example", c, sig, 1))
	show("signature", hex.EncodeToString(sig))
	show("replayed login", serverCheck("alice", "https://shop.example", c, sig, 2))
	_, problem := deviceSign("https://sh0p.example", "sh0p.example", issue(0))
	show("lookalike page", problem)
	_, problem = deviceSign("https://sh0p.example", "shop.example", issue(0))
	show("lookalike as shop", problem)
	c = issue(0)
	show("origin rewritten", serverCheck("alice", "https://shop.example", c, ed25519.Sign(alice, signedMessage("shop.example", "https://sh0p.example", c)), 1))
	c = issue(0)
	show("other user's key", serverCheck("alice", "https://shop.example", c, ed25519.Sign(mallory, signedMessage("shop.example", "https://shop.example", c)), 1))
	c = issue(0)
	late, _ := deviceSign("https://shop.example", "shop.example", c)
	show("answered late", serverCheck("alice", "https://shop.example", c, late, 121))
	// @end
}
