// A toy license server that reads a device's security level from a vendor-signed certificate and grants keys per level and per
// screen cable (HDCP). A toy of our own: real certificate formats and policies are not public. Keys come from fixed seeds, so every run prints the same text.
package main

import (
	"bytes"
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"slices"
	"strings"
)

type Device struct {
	key  ed25519.PrivateKey
	cert []byte
}

const (
	keyID      = "7c745cac571cf7d74128e25c83c9a84e"
	otherKeyID = "11112222333344445555666677778888"
)

var (
	hdcpName       = []string{"none", "1.4", "2.2", "2.3"}
	revokedModels  = []string{"oldtv-x1"} // a whole model: every device built like it
	revokedDevices = []string{"bobtv-02"} // one single device
)

func pair(seedText string) ed25519.PrivateKey {
	seed := sha256.Sum256([]byte(seedText))
	return ed25519.NewKeyFromSeed(seed[:])
}

func pub(k ed25519.PrivateKey) []byte { return k.Public().(ed25519.PublicKey) }

func signWith(k ed25519.PrivateKey, tag string, body []byte) []byte {
	return ed25519.Sign(k, append([]byte(tag), body...))
}

func verify(p []byte, tag string, body, sig []byte) bool {
	return ed25519.Verify(p, append([]byte(tag), body...), sig)
}

var vendor, rogue = pair("toy vendor ca"), pair("toy rogue ca")

// @step certificate
func makeDevice(model, id, level string, issuer ed25519.PrivateKey) Device {
	key := pair(id + " sign")
	body := slices.Concat([]byte(model), []byte(id), []byte(level), pub(key)) // @note The certificate body: 8-byte model, 8-byte device ID, one level character ("1" or "3") and the device's public key. 49 bytes.
	return Device{key, slices.Concat(body, signWith(issuer, "cert:", body))} // @note The vendor signs the body. The level is inside what is signed, so it cannot be changed afterwards.
}

// @end

// @step request
func makeRequest(d Device, kid, hdcp string, signer ed25519.PrivateKey) []byte {
	id, _ := hex.DecodeString(kid)
	body := slices.Concat(id, []byte(hdcp), d.cert) // @note The key ID, the HDCP version the CDM reports for the screen cable ("0" none, "1" 1.4, "2" 2.2, "3" 2.3) and the certificate. 130 bytes.
	return slices.Concat(body, signWith(signer, "requ:", body)) // @note The device signs all of it. Only the holder of the device key can make this signature.
}

// @end

// @step decide
func decide(req []byte, claimed string) string { // claimed is whatever the page wrote beside the request, such as "level=L1". It is never read.
	if len(req) != 194 {
		return "refused: bad request length"
	}
	body, cert := req[:130], req[17:130]
	if !verify(pub(vendor), "cert:", cert[:49], cert[49:]) { // @note The chain check: did the vendor sign this certificate, level byte included?
		return "refused: certificate not signed by the vendor"
	}
	if !verify(cert[17:49], "requ:", body, req[130:]) { // @note The request was signed with the key in the certificate.
		return "refused: bad request signature"
	}
	model, id, level := string(cert[:8]), string(cert[8:16]), string(cert[16:17])
	if slices.Contains(revokedModels, model) { // @note Revoke a model and every device of it is refused.
		return "refused: model revoked"
	}
	if slices.Contains(revokedDevices, id) { // @note Or revoke one device and its siblings still work.
		return "refused: device revoked"
	}
	if level != "1" && level != "3" { // @note A level this server does not know is refused, even when the vendor signed it.
		return "refused: unknown level"
	}
	if hex.EncodeToString(req[:16]) != keyID {
		return "refused: unknown key ID"
	}
	hdcp := int(req[16]) - 48
	if hdcp < 0 || hdcp > 3 {
		return "refused: unknown HDCP value"
	}
	tracks := []string{"sd"} // @note Every level gets standard definition.
	if level == "1" && hdcp >= 1 {
		tracks = append(tracks, "hd") // @note High definition: hardware-backed (L1) and at least HDCP 1.4 on the cable.
	}
	if level == "1" && hdcp >= 2 {
		tracks = append(tracks, "uhd") // @note 4K: hardware-backed (L1) and at least HDCP 2.2. A software device could report any HDCP value, so its report is not trusted for this.
	}
	return fmt.Sprintf("ok: level=L%s hdcp=%s tracks=%s", level, hdcpName[hdcp], strings.Join(tracks, ","))
}

// @end

func edited(req []byte, at int, to byte) []byte {
	b := bytes.Clone(req)
	b[at] = to
	return b
}

func main() {
	phone := makeDevice("phone-a1", "alice-01", "1", vendor)
	tv := makeDevice("tv4k-b02", "bobtv-01", "1", vendor)
	tvRevoked := makeDevice("tv4k-b02", "bobtv-02", "1", vendor)
	oldTv := makeDevice("oldtv-x1", "oldtv-01", "1", vendor)
	laptop := makeDevice("lapsoft1", "lap-0001", "3", vendor)
	roguePhone := makeDevice("phone-a1", "rogue-01", "1", rogue)
	oddLevel := makeDevice("phone-a1", "odd-0001", "9", vendor)
	req := func(d Device, kid, hdcp string) []byte { return makeRequest(d, kid, hdcp, d.key) }
	cases := []struct {
		label string
		run   func() string
	}{
		{"alice phone, L1, HDCP 2.2", func() string { return decide(req(phone, keyID, "2"), "") }},
		{"alice phone, L1, HDCP 1.4", func() string { return decide(req(phone, keyID, "1"), "") }},
		{"alice phone, L1, no HDCP", func() string { return decide(req(phone, keyID, "0"), "") }},
		{"bob tv, L1, HDCP 2.3", func() string { return decide(req(tv, keyID, "3"), "") }},
		{"laptop, L3, HDCP 2.3", func() string { return decide(req(laptop, keyID, "3"), "") }},
		{"laptop, page claims level=L1", func() string { return decide(req(laptop, keyID, "3"), "level=L1") }},
		{"laptop certificate, level edited 3 to 1", func() string { return decide(edited(req(laptop, keyID, "3"), 33, '1'), "") }},
		{"phone request, HDCP edited 1.4 to 2.2", func() string { return decide(edited(req(phone, keyID, "1"), 16, '2'), "") }},
		{"phone certificate from a rogue vendor", func() string { return decide(req(roguePhone, keyID, "2"), "") }},
		{"revoked model oldtv-x1", func() string { return decide(req(oldTv, keyID, "2"), "") }},
		{"revoked device bobtv-02, same model as tv", func() string { return decide(req(tvRevoked, keyID, "2"), "") }},
		{"vendor-signed certificate with level 9", func() string { return decide(req(oddLevel, keyID, "2"), "") }},
		{"signed request with HDCP value 9", func() string { return decide(req(phone, keyID, "9"), "") }},
		{"unknown key ID", func() string { return decide(req(phone, otherKeyID, "2"), "") }},
		{"request cut by one byte", func() string { return decide(req(phone, keyID, "2")[1:], "") }},
		{"empty request", func() string { return decide(nil, "") }},
	}
	for _, c := range cases {
		fmt.Printf("%-42s: %s\n", c.label, c.run())
	}
}
