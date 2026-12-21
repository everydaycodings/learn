// A server-side WebAuthn assertion check with the Go standard library (crypto/ecdsa, crypto/sha256, encoding/json).
// The data is one real assertion: P-256 key from RFC 6979 A.2.5 (a test key, never use it). A real server gets these fields from the browser.
package main

import (
	"bytes"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/sha256"
	"encoding/base64"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"strings"
)

const clientData = `{"type":"webauthn.get","challenge":"pqjedRPH69FRuIhfJcJFmAoEiSpwg_YaKAoUZUsbCDs","origin":"https://shop.example","crossOrigin":false}`
const rpID = "shop.example"
const storedCounter = 7

var origins = []string{"https://shop.example"}

func unhex(s string) []byte { b, _ := hex.DecodeString(s); return b }

var authData = unhex("0f59463c606c5b0e5d3da81f36e3f7c175ac230c60e75c2144ce3b752247607c1d00000008")
var signature = unhex("3045022100cd39dd1703f3f1dbabe1b0d52396504090f13b723b39623421bfb1985398b4e00220563eec9eb28f51d4fbe4495250b1fe4678d1dabd6f38d3ef313c12a05517b040")
var publicKey = unhex("0460fed4ba255a9d31c961eb74c6356d68c049b8923b61fa6ce669622e60f29fb67903fe1008b8bc99a41ae9e95628bc64f2f1b20c2d7e9f5177a3c294d4462299")
var challenge = unhex("a6a8de7513c7ebd151b8885f25c245980a04892a7083f61a280a14654b1b083b") // what the server issued for this login

func sha(b []byte) []byte { h := sha256.Sum256(b); return h[:] }

func verify(clientData string, authData, signature, challenge []byte, stored uint32) string {
	// @step parse
	var c map[string]any
	if err := json.Unmarshal([]byte(clientData), &c); err != nil || c == nil || len(authData) < 37 { // @note Look at lengths before indexing. Authenticator data is at least 37 bytes: 32 for the hash, 1 for flags, 4 for the counter.
		return "rejected: authenticator data too short or client data not JSON"
	}
	flags := authData[32]
	counter := binary.BigEndian.Uint32(authData[33:37]) // @note The counter is four bytes, big-endian: the most significant byte first.
	// @end

	// @step client
	if c["type"] != "webauthn.get" {
		return "rejected: wrong type"
	}
	if c["challenge"] != base64.RawURLEncoding.EncodeToString(challenge) { // @note The challenge must be the one this server issued for this login, and not used before. Here it is a plain comparison; the lesson's exercise adds the use and expiry rules.
		return "rejected: wrong challenge"
	}
	origin, _ := c["origin"].(string)
	allowed := false
	for _, o := range origins {
		allowed = allowed || origin == o // @note An exact match against a list. Never HasPrefix, HasSuffix or Contains: https://shop.example.evil.test starts with the right text.
	}
	if !allowed {
		return "rejected: origin not allowed"
	}
	if c["crossOrigin"] == true {
		return "rejected: cross-origin use not expected"
	}
	// @end

	// @step site
	if !bytes.Equal(authData[:32], sha([]byte(rpID))) { // @note The first 32 bytes must be the SHA-256 of our own site ID. A passkey made for another site gives another hash.
		return "rejected: rpIdHash is for another site"
	}
	// @end

	// @step flags
	if flags&0x01 == 0 { // @note Bit 0, UP: someone touched the device.
		return "rejected: user not present"
	}
	if flags&0x04 == 0 { // @note Bit 2, UV: the device checked a fingerprint, face or PIN. We require it here.
		return "rejected: user not verified"
	}
	if flags&0x10 != 0 && flags&0x08 == 0 { // @note Bit 4 (BS, backed up) can only be set when bit 3 (BE, may be backed up) is set.
		return "rejected: backup flags impossible"
	}
	// @end

	// @step signature
	signed := append(append([]byte{}, authData...), sha([]byte(clientData))...) // @note The signed bytes are the authenticator data followed by the SHA-256 of the client data JSON, as exact bytes. Not the JSON itself, and not a re-encoded copy.
	key, err := ecdsa.ParseUncompressedPublicKey(elliptic.P256(), publicKey)    // @note Parsing checks that the point really is on the P-256 curve. A stored key that fails to parse means refuse.
	if err != nil {
		return "rejected: bad signature"
	}
	if !ecdsa.VerifyASN1(key, sha(signed), signature) { // @note VerifyASN1 reads the DER signature itself and returns false for anything malformed. It wants the hash, not the message.
		return "rejected: bad signature"
	}
	// @end

	// @step counter
	if (counter != 0 || stored != 0) && counter <= stored { // @note If either is nonzero, the new counter must be higher. Synced passkeys often send 0 every time, so 0 and 0 passes.
		return "rejected: counter did not go up"
	}
	return "accepted"
	// @end
}

func main() {
	// @step cases
	fmt.Println("signed bytes     :", len(authData)+32, "(37 authenticator data + 32 hash of client data)")
	fl := authData[32]
	fmt.Printf("flags            : 0x%02x UP=%d UV=%d BE=%d BS=%d\n", fl, fl&1, fl>>2&1, fl>>3&1, fl>>4&1)
	fmt.Printf("counter          : %d (stored %d)\n", binary.BigEndian.Uint32(authData[33:37]), storedCounter)
	flipped := append([]byte{}, signature...)
	flipped[len(flipped)-1] ^= 1
	otherSite := append([]byte{}, authData...)
	otherSite[0] ^= 1
	noUV := append([]byte{}, authData...)
	noUV[32] &^= 0x04
	type tc struct {
		name, client    string
		auth, sig, chal []byte
		stored          uint32
	}
	cases := []tc{
		{"genuine", clientData, authData, signature, challenge, storedCounter},
		{"lookalike origin", strings.Replace(clientData, "shop", "sh0p", 1), authData, signature, challenge, storedCounter},
		{"wrong challenge", clientData, authData, signature, make([]byte, 32), storedCounter},
		{"other site's hash", clientData, otherSite, signature, challenge, storedCounter},
		{"user not verified", clientData, noUV, signature, challenge, storedCounter},
		{"flipped signature", clientData, authData, flipped, challenge, storedCounter},
		{"empty signature", clientData, authData, []byte{}, challenge, storedCounter},
		{"replayed counter", clientData, authData, signature, challenge, 8},
		{"36-byte auth data", clientData, authData[:36], signature, challenge, storedCounter},
		{"empty auth data", clientData, []byte{}, signature, challenge, storedCounter},
		{"empty client data", "", authData, signature, challenge, storedCounter},
	}
	for _, c := range cases {
		fmt.Printf("%-17s: %s\n", c.name, verify(c.client, c.auth, c.sig, c.chal, c.stored))
	}
	// @end
}
