// A toy license exchange: a device certificate chained to a vendor, a signed request with a nonce, a server that seals the key
// for one device, and a CDM that checks and opens it. This is a toy of our own, not the Widevine format (which is not public).
// The keys come from fixed seeds and the demo values are made up, so every run prints the same bytes. Real keys are random.
package main

import (
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"crypto/ecdh"
	"crypto/ed25519"
	"crypto/hkdf"
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"fmt"
	"slices"
	"strconv"
)

type Device struct {
	id   []byte
	sign ed25519.PrivateKey
	enc  *ecdh.PrivateKey
	cert []byte
}

var (
	keyID      = unhex("7c745cac571cf7d74128e25c83c9a84e")
	contentKey = unhex("8a2f2a112c8b2bb32350df1dc6e93ae1")
	iv         = unhex("f0e1d2c3b4a59687")
	film       = []byte("Lighthouse, frame 1")
	lastDay    = uint32(7)                            // the policy in the license: play until day 7
	tokens     = []string{"alice-token", "bob-token"} // what the site's own backend accepts as signed in
	revoked    = []string{"oldlap01"}                 // the server's revocation list
)

func unhex(s string) []byte { b, _ := hex.DecodeString(s); return b }

func sha(parts ...[]byte) []byte {
	h := sha256.New()
	for _, p := range parts {
		h.Write(p)
	}
	return h.Sum(nil)
}

func nonce(n int) []byte { return sha([]byte("nonce " + strconv.Itoa(n)))[:16] } // a real device uses 16 random bytes; fixed here so the output repeats

func cat(parts ...[]byte) []byte { return slices.Concat(parts...) }

// @step keys
func edPair(seed []byte) ed25519.PrivateKey { return ed25519.NewKeyFromSeed(seed) } // @note Ed25519 signs. The same 32-byte seed always gives the same key pair.

func xPair(seed []byte) *ecdh.PrivateKey {
	k, _ := ecdh.X25519().NewPrivateKey(seed) // @note X25519 agrees on a shared secret with someone else's public key.
	return k
}

var (
	vendor = edPair(sha([]byte("toy vendor ca")))
	rogue  = edPair(sha([]byte("toy rogue ca")))
	server = edPair(sha([]byte("toy license server")))
)

func makeDevice(name string, issuer ed25519.PrivateKey) Device {
	s, e := edPair(sha([]byte(name+" sign"))), xPair(sha([]byte(name+" enc")))
	body := cat([]byte(name), s.Public().(ed25519.PublicKey), e.PublicKey().Bytes())               // @note The certificate body: an 8-byte device ID and the two public keys. 72 bytes.
	return Device{[]byte(name), s, e, cat(body, ed25519.Sign(issuer, cat([]byte("cert:"), body)))} // @note The vendor signs the body. That signature is the link of the chain.
}

// @end

var (
	alice   = makeDevice("alice-01", vendor)
	bob     = makeDevice("bobtv-01", vendor)
	old     = makeDevice("oldlap01", vendor)
	mallory = makeDevice("mallory1", rogue)
)

// @step request
func makeRequest(dev Device, kid, n []byte, signer ed25519.PrivateKey) []byte {
	body := cat(kid, n, dev.cert)                                      // @note The key ID from the pssh, a fresh nonce and the device certificate: 16 + 16 + 136 bytes.
	return cat(body, ed25519.Sign(signer, cat([]byte("requ:"), body))) // @note The device signs all of it, so nothing can be changed on the way.
}

// @end

func verify(pub []byte, tag string, body, sig []byte) bool {
	return ed25519.Verify(pub, cat([]byte(tag), body), sig)
}

func derive(secret, n, eph, encPub []byte) []byte {
	okm, _ := hkdf.Key(sha256.New, secret, n, "toy-lic"+string(eph)+string(encPub), 28) // 16 bytes of AES key, then a 12-byte GCM nonce
	return okm
}

func gcm(key []byte) cipher.AEAD {
	b, _ := aes.NewCipher(key)
	g, _ := cipher.NewGCM(b)
	return g
}

// @step server
func handle(seen *[][]byte, token string, req []byte) ([]byte, string) {
	if !slices.Contains(tokens, token) {
		return nil, "not signed in" // @note The site's own backend checks the viewer, then forwards the request bytes unread.
	}
	return issue(seen, req)
}

func issue(seen *[][]byte, req []byte) ([]byte, string) {
	if len(req) != 232 {
		return nil, "malformed request"
	}
	cert := req[32:168]
	body := cert[:72]
	if !verify(vendor.Public().(ed25519.PublicKey), "cert:", body, cert[72:]) {
		return nil, "certificate not signed by the vendor" // @note The chain check: does the vendor's signature on the certificate hold?
	}
	if slices.Contains(revoked, string(body[:8])) {
		return nil, "device revoked" // @note A device known to be broken is refused even though its certificate is genuine.
	}
	if !verify(body[8:40], "requ:", req[:168], req[168:]) {
		return nil, "bad request signature" // @note The request was signed with the key in the certificate: whoever sent it holds that key.
	}
	if !bytes.Equal(req[:16], keyID) {
		return nil, "unknown key ID"
	}
	n := req[16:32]
	for _, s := range *seen {
		if bytes.Equal(s, n) {
			return nil, "nonce already used" // @note A request seen before is a copy. Remember a nonce only after every check above has passed.
		}
	}
	*seen = append(*seen, n)
	eph := xPair(sha([]byte("ephemeral"), n)) // @note A one-time key pair for this response. Fixed here for repeatable output; real servers use a random one.
	peer, _ := ecdh.X25519().NewPublicKey(body[40:72])
	secret, _ := eph.ECDH(peer) // @note The shared secret only this device can also work out.
	okm := derive(secret, n, eph.PublicKey().Bytes(), body[40:72])
	plain := cat(keyID, contentKey, binary.BigEndian.AppendUint32(nil, lastDay)) // @note The license: key ID, content key and the policy (the last day).
	sealed := gcm(okm[:16]).Seal(nil, okm[16:], plain, cat(n, body[:8]))         // @note AES-GCM seals it. The nonce and device ID are authenticated but not hidden.
	head := cat(n, eph.PublicKey().Bytes(), sealed)
	return cat(head, ed25519.Sign(server, cat([]byte("resp:"), head))), "" // @note The server signs the whole response, so the CDM can tell it is genuine.
}

// @end

// @step cdm
func openLicense(dev Device, outstanding, resp []byte, today uint32, checkNonce bool) ([]byte, string) {
	if len(resp) != 164 {
		return nil, "malformed response"
	}
	n, eph, sealed := resp[:16], resp[16:48], resp[48:100]
	if checkNonce && !bytes.Equal(n, outstanding) {
		return nil, "response is for a different request" // @note The CDM only accepts an answer to the request it made itself.
	}
	if !verify(server.Public().(ed25519.PublicKey), "resp:", resp[:100], resp[100:]) {
		return nil, "bad server signature" // @note The server's public key is built into the CDM.
	}
	peer, _ := ecdh.X25519().NewPublicKey(eph)
	secret, _ := dev.enc.ECDH(peer) // @note Only this device's private key gives the same secret.
	okm := derive(secret, n, eph, dev.enc.PublicKey().Bytes())
	plain, err := gcm(okm[:16]).Open(nil, okm[16:], sealed, cat(n, dev.id)) // @note A wrong device, or any changed byte, fails the GCM tag.
	if err != nil {
		return nil, "license cannot be opened"
	}
	if today > binary.BigEndian.Uint32(plain[32:]) {
		return nil, "license expired" // @note The CDM enforces the policy, not the page.
	}
	return plain[16:32], "" // @note The key stays inside the CDM. In this toy that is only a promise.
}

// @end

func ctr(key, data []byte) []byte {
	b, _ := aes.NewCipher(key)
	out := make([]byte, len(data))
	cipher.NewCTR(b, cat(iv, make([]byte, 8))).XORKeyStream(out, data)
	return out
}

var filmCT = ctr(contentKey, film)

func result(key []byte, why string) string {
	if key != nil {
		return `plays "` + string(ctr(key, filmCT)) + `"`
	}
	return "refused, " + why
}

func show(label, text string) { fmt.Printf("%-36s: %s\n", label, text) }

func flip(b []byte, at int) []byte { c := slices.Clone(b); c[at] ^= 1; return c }

func through(seen [][]byte, dev Device, outstanding, req []byte, token string, tamper func([]byte) []byte) string {
	r, why := handle(&seen, token, req)
	if r == nil {
		return result(nil, why)
	}
	if tamper != nil {
		r = tamper(r)
	}
	return result(openLicense(dev, outstanding, r, 3, true))
}

func main() {
	req := makeRequest(alice, keyID, nonce(1), alice.sign)
	resp, _ := handle(&[][]byte{}, "alice-token", req)
	show("request from alice-01", fmt.Sprintf("%d bytes, sha-256 starts %x", len(req), sha(req)[:8]))
	show("license response", fmt.Sprintf("%d bytes, sha-256 starts %x", len(resp), sha(resp)[:8]))
	visible := "no"
	if bytes.Contains(cat(req, resp), contentKey) { // the page sees both messages
		visible = "yes"
	}
	show("key bytes visible to the page", visible)
	for _, day := range []uint32{3, 9} {
		show("alice-01, day "+strconv.Itoa(int(day)), result(openLicense(alice, nonce(1), resp, day, true)))
	}
	show("no sign-in at the proxy", through(nil, alice, nonce(1), req, "", nil))
	show("replayed request", through([][]byte{nonce(1)}, bob, nonce(60), req, "bob-token", nil))
	show("unknown device, rogue vendor", through(nil, mallory, nonce(2), makeRequest(mallory, keyID, nonce(2), mallory.sign), "bob-token", nil))
	show("alice-01 certificate, bobtv-01 key", through(nil, bob, nonce(3), makeRequest(alice, keyID, nonce(3), bob.sign), "bob-token", nil))
	show("revoked device oldlap01", through(nil, old, nonce(4), makeRequest(old, keyID, nonce(4), old.sign), "alice-token", nil))
	show("request edited in transit", result(handle(&[][]byte{}, "alice-token", flip(req, 3))))
	show("unknown key ID", result(handle(&[][]byte{}, "bob-token", makeRequest(bob, unhex("11112222333344445555666677778888"), nonce(5), bob.sign))))
	show("response edited in transit", through(nil, alice, nonce(1), req, "alice-token", func(r []byte) []byte { return flip(r, 60) }))
	show("old response replayed", through([][]byte{nonce(1)}, alice, nonce(2), makeRequest(alice, keyID, nonce(2), alice.sign), "alice-token", func([]byte) []byte { return resp }))
	show("alice-01 response on bobtv-01", through(nil, bob, nonce(60), req, "alice-token", nil))
	show("same, nonce check skipped", result(openLicense(bob, nonce(1), resp, 3, false)))
}
