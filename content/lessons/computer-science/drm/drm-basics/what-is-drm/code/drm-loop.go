// A toy DRM loop: encrypt a film once, a license server that wraps the content key for one device, and a CDM that unwraps it.
// This is a toy of our own. Real license formats differ, and some are not public. The keys are made-up demo values.
// Go's standard library has no AES key wrap, so RFC 3394 is written out below (it is short).
package main

import (
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"encoding/binary"
	"encoding/hex"
	"fmt"
	"strings"
)

func unhex(s string) []byte { b, _ := hex.DecodeString(s); return b }

const rentalEnds = 7 // the last day a license lets the film play

var keyID = "7c745cac571cf7d74128e25c83c9a84e"
var contentKey = unhex("8a2f2a112c8b2bb32350df1dc6e93ae1")
var iv = unhex("f0e1d2c3b4a59687")

// the license server knows each device's secret key
var devices = map[string][]byte{
	"alice-phone": unhex("0d1e2f3a4b5c6d7e8f90a1b2c3d4e5f6"),
	"bob-tv":      unhex("9f8e7d6c5b4a39281706f5e4d3c2b1a0"),
}

// who has paid for which key ID
var entitled = map[string][]string{"alice": {keyID}, "bob": {}}

// @step film
func ctr(key, iv, data []byte) []byte {
	block, _ := aes.NewCipher(key)
	stream := cipher.NewCTR(block, append(append([]byte{}, iv...), make([]byte, 8)...)) // @note The counter block is the 8-byte IV, then an 8-byte counter that starts at 0.
	out := make([]byte, len(data))
	stream.XORKeyStream(out, data) // @note Counter mode makes a stream of bytes and XORs it with the data. Running it again with the same key and IV undoes it.
	return out
}

// @end

var a6 = bytes.Repeat([]byte{0xa6}, 8)

func wrap(kek, data []byte) []byte {
	block, _ := aes.NewCipher(kek)
	n := len(data) / 8
	a := append([]byte{}, a6...)
	r := append([]byte{}, data...)
	for j := 0; j < 6; j++ {
		for i := 0; i < n; i++ {
			b := make([]byte, 16)
			block.Encrypt(b, append(append([]byte{}, a...), r[8*i:8*i+8]...))
			t := uint64(n*j + i + 1)
			copy(a, b[:8])
			for k := 0; k < 8; k++ {
				a[7-k] ^= byte(t >> (8 * k))
			}
			copy(r[8*i:], b[8:])
		}
	}
	return append(a, r...)
}

func unwrap(kek, data []byte) []byte {
	if len(data) < 24 || len(data)%8 != 0 {
		return nil
	}
	block, _ := aes.NewCipher(kek)
	n := len(data)/8 - 1
	a := append([]byte{}, data[:8]...)
	r := append([]byte{}, data[8:]...)
	for j := 5; j >= 0; j-- {
		for i := n - 1; i >= 0; i-- {
			t := uint64(n*j + i + 1)
			for k := 0; k < 8; k++ {
				a[7-k] ^= byte(t >> (8 * k))
			}
			b := make([]byte, 16)
			block.Decrypt(b, append(append([]byte{}, a...), r[8*i:8*i+8]...))
			copy(a, b[:8])
			copy(r[8*i:], b[8:])
		}
	}
	if !bytes.Equal(a, a6) {
		return nil
	}
	return r
}

// @step server
func issueLicense(user, device, id string) ([]byte, string) {
	paid := false
	for _, k := range entitled[user] {
		paid = paid || k == id
	}
	if !paid {
		return nil, "not entitled" // @note Entitlement comes first: no payment, no license, whatever the device.
	}
	dk, known := devices[device]
	if !known {
		return nil, "unknown device" // @note A key can only be wrapped for a device the server knows a secret for.
	}
	payload := binary.BigEndian.AppendUint64(append([]byte{}, contentKey...), rentalEnds) // @note The rule travels inside the wrapped data, so editing it breaks the check.
	return wrap(dk, payload), ""                                                          // @note AES key wrap (RFC 3394): 24 bytes in, 32 bytes out. Only the device key opens it.
}

// @end

// @step cdm
func cdmOpen(deviceKey, license []byte, today uint64) ([]byte, string) {
	payload := unwrap(deviceKey, license) // @note Unwrap checks an 8-byte value on the way out. A wrong key or an edited license fails here.
	if payload == nil {
		return nil, "unwrap check failed"
	}
	if today > binary.BigEndian.Uint64(payload[16:]) {
		return nil, "license expired" // @note The CDM, not the player, enforces the rule.
	}
	return payload[:16], "" // @note The content key stays inside the CDM. In this toy that is only a promise; real CDMs get help from the system.
}

// @end

// @step play
func play(user, device string, today uint64, film []byte, cdmDevice string) string {
	license, why := issueLicense(user, device, keyID) // @note The player found the key ID in the file and asks the server for a license.
	if license == nil {
		return "refused, " + why
	}
	key, why := cdmOpen(devices[cdmDevice], license, today)
	if key == nil {
		return "refused, " + why
	}
	return "plays \"" + string(ctr(key, iv, film)) + "\"" // @note The CDM decrypts and the screen shows the frames.
}

// @end

func show(label, text string) { fmt.Println(label + strings.Repeat(" ", 24-len(label)) + ": " + text) }

func main() {
	kek := make([]byte, 16)
	for i := range kek {
		kek[i] = byte(i)
	}
	show("key wrap test", hex.EncodeToString(wrap(kek, unhex("00112233445566778899aabbccddeeff")))) // RFC 3394 section 4.1
	film := ctr(contentKey, iv, []byte("Lighthouse, frame 1"))
	show("key ID", keyID)
	show("encrypted film", hex.EncodeToString(film))
	lic, _ := issueLicense("alice", "alice-phone", keyID)
	show("alice, phone (license)", fmt.Sprint(len(lic), " bytes ", hex.EncodeToString(lic)))
	show("alice, phone", play("alice", "alice-phone", 3, film, "alice-phone"))
	show("mallory, phone", play("mallory", "alice-phone", 3, film, "alice-phone"))
	show("alice, old laptop", play("alice", "old-laptop", 3, film, "old-laptop"))
	show("copy on bob's tv", play("alice", "alice-phone", 3, film, "bob-tv"))
	show("alice, phone, day 9", play("alice", "alice-phone", 9, film, "alice-phone"))

	// @step limit
	holder := unwrap(devices["alice-phone"], lic)[:16] // @note Anyone who holds the device key can do exactly what the CDM does.
	show("device key holder", hex.EncodeToString(holder)+" plays \""+string(ctr(holder, iv, film))+"\"")
	// @end
}
