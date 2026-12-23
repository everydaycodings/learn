// Build Lighthouse's init data for three DRM systems, then read the PlayReady one back the way a player would.
package main

import (
	"encoding/base64"
	"encoding/binary"
	"encoding/hex"
	"errors"
	"fmt"
	"strings"
	"unicode/utf16"
)

const kidHex = "7c745cac571cf7d74128e25c83c9a84e"
const commonID, widevineID, playreadyID = "1077efecc0b24d02ace33c1e52e2fb4b", "edef8ba979d64acea3c827dcd51d21ed", "9a04f07998404286ab92e65be0885f95"
const namespace = "http://schemas.microsoft.com/DRM/2007/03/PlayReadyHeader"
const cbcs = 0x63626373 // the four letters "cbcs" as one number, how Widevine's data writes the scheme

func unhex(s string) []byte { b, _ := hex.DecodeString(s); return b }

// @step guid-swap
func guidSwap(kid string) (string, error) {
	b, err := hex.DecodeString(kid)
	if err != nil || len(kid) != 32 || kid != strings.ToLower(kid) {
		return "", errors.New("key ID must be 32 lowercase hex digits")
	}
	// @note A GUID is written as 4 bytes, 2 bytes, 2 bytes, then 8 bytes. PlayReady writes the first three groups backwards (little-endian) and the last group as it is.
	out := append([]byte{b[3], b[2], b[1], b[0], b[5], b[4], b[7], b[6]}, b[8:]...)
	return hex.EncodeToString(out), nil
}

// @end

// @step common
func pssh(version byte, systemID string, kids []string, data []byte) []byte {
	body := append([]byte{version, 0, 0, 0}, unhex(systemID)...)
	if version == 1 { // @note Only version 1 lists key IDs outside the system's own data. Version 0 leaves them inside the data.
		body = binary.BigEndian.AppendUint32(body, uint32(len(kids)))
		for _, k := range kids {
			body = append(body, unhex(k)...)
		}
	}
	body = binary.BigEndian.AppendUint32(body, uint32(len(data)))
	body = append(body, data...)
	out := binary.BigEndian.AppendUint32(nil, uint32(8+len(body)))
	return append(append(out, "pssh"...), body...)
}

func commonPssh(kid string) []byte { return pssh(1, commonID, []string{kid}, nil) } // @note The W3C common system: version 1, the key ID, and no data at all.

// @end

// @step widevine
func varint(n uint64) []byte {
	var out []byte
	for n > 127 {
		out = append(out, byte(n%128)|128)
		n /= 128
	}
	return append(out, byte(n))
}

func widevineData(kid, contentID string, scheme uint64) []byte {
	// @note Protobuf writes each field as a tag, then the value. 0x12 is field 2 (key_id, length-delimited), 0x22 is field 4 (content_id), 0x48 is field 9 (protection_scheme, a number).
	out := append([]byte{0x12, 16}, unhex(kid)...)
	out = append(out, 0x22, byte(len(contentID)))
	out = append(out, contentID...)
	return append(append(out, 0x48), varint(scheme)...)
}

func widevinePssh(kid string) []byte {
	return pssh(0, widevineID, nil, widevineData(kid, "lighthouse", cbcs))
}

// @end

// @step playready-header
func playreadyHeader(kid string) string {
	swapped, _ := guidSwap(kid)
	value := base64.StdEncoding.EncodeToString(unhex(swapped)) // @note The KID in the header is the swapped GUID, in base64. Writing it unswapped is the classic bug.
	return `<WRMHEADER xmlns="` + namespace + `" version="4.3.0.0"><DATA><PROTECTINFO><KIDS>` +
		`<KID ALGID="AESCBC" VALUE="` + value + `"></KID></KIDS></PROTECTINFO>` +
		"<LA_URL>https://license.example.com/playready</LA_URL></DATA></WRMHEADER>"
}

// @end

// @step playready-object
func playreadyObject(xml string) []byte {
	var text []byte
	for _, u := range utf16.Encode([]rune(xml)) { // @note The header is UTF-16, two bytes per letter.
		text = binary.LittleEndian.AppendUint16(text, u)
	}
	record := binary.LittleEndian.AppendUint16(nil, 1) // @note One record: type 1 (a PlayReady Header), its length, its text. All little-endian, unlike the pssh box around it.
	record = binary.LittleEndian.AppendUint16(record, uint16(len(text)))
	record = append(record, text...)
	out := binary.LittleEndian.AppendUint32(nil, uint32(6+len(record)))
	return append(binary.LittleEndian.AppendUint16(out, 1), record...)
}

// @end

// @step read-back
func readObject(b []byte) (string, error) {
	if len(b) < 10 {
		return "", errors.New("PlayReady Object is shorter than 10 bytes")
	}
	if total := binary.LittleEndian.Uint32(b); int(total) != len(b) {
		return "", fmt.Errorf("length field says %d but there are %d bytes", total, len(b))
	}
	if binary.LittleEndian.Uint16(b[4:]) == 0 {
		return "", errors.New("record count is 0")
	}
	kind, n := binary.LittleEndian.Uint16(b[6:]), int(binary.LittleEndian.Uint16(b[8:])) // @note This toy reads the first record only.
	if 10+n > len(b) {
		return "", fmt.Errorf("record says %d bytes but %d are left", n, len(b)-10)
	}
	if kind != 1 {
		return "", errors.New("first record is not a PlayReady Header")
	}
	if n%2 == 1 {
		return "", errors.New("header text has an odd number of bytes")
	}
	units := make([]uint16, n/2)
	for i := range units {
		units[i] = binary.LittleEndian.Uint16(b[10+2*i:])
	}
	return string(utf16.Decode(units)), nil
}

func headerKid(xml string) (string, error) {
	i := strings.Index(xml, `VALUE="`)
	j := -1
	if i >= 0 {
		if k := strings.Index(xml[i+7:], `"`); k >= 0 {
			j = i + 7 + k
		}
	}
	if j < 0 {
		return "", errors.New("no KID in the header")
	}
	raw, _ := base64.StdEncoding.DecodeString(xml[i+7 : j])
	if len(raw) != 16 {
		return "", fmt.Errorf("KID is %d bytes, not 16", len(raw))
	}
	return guidSwap(hex.EncodeToString(raw)) // @note Swapping again undoes the swap: this is the key ID the license server looks up.
}

func psshPayload(box []byte) (string, []byte, error) {
	if len(box) < 32 || string(box[4:8]) != "pssh" || int(binary.BigEndian.Uint32(box)) != len(box) {
		return "", nil, errors.New("not exactly one pssh box")
	}
	if box[8] > 1 {
		return "", nil, fmt.Errorf("pssh version %d is not 0 or 1", box[8])
	}
	o := 28
	if box[8] == 1 {
		o += 4 + 16*int(binary.BigEndian.Uint32(box[28:]))
	}
	if o+4 > len(box) {
		return "", nil, errors.New("pssh is cut short")
	}
	size := int(binary.BigEndian.Uint32(box[o:]))
	if o+4+size != len(box) {
		return "", nil, fmt.Errorf("pssh data size is %d but %d bytes are left", size, len(box)-o-4)
	}
	return hex.EncodeToString(box[12:28]), box[o+4:], nil
}

// @end

// @step show
func main() {
	swapped, _ := guidSwap(kidHex)
	fmt.Println("key ID", kidHex)
	fmt.Println("PlayReady order", swapped)
	fmt.Println("PlayReady base64", base64.StdEncoding.EncodeToString(unhex(swapped)))
	common, wvData, wv := commonPssh(kidHex), widevineData(kidHex, "lighthouse", cbcs), widevinePssh(kidHex)
	fmt.Printf("common pssh %d bytes %x\n", len(common), common)
	fmt.Printf("widevine data %d bytes %x\n", len(wvData), wvData)
	fmt.Printf("widevine pssh %d bytes %x...\n", len(wv), wv[:28])
	xml := playreadyHeader(kidHex)
	fmt.Printf("playready header %d characters\n%s\n", len(xml), xml)
	obj := playreadyObject(xml)
	pr := pssh(0, playreadyID, nil, obj)
	fmt.Printf("playready object %d bytes, begins %x\n", len(obj), obj[:10])
	fmt.Printf("playready pssh %d bytes\n", len(pr))
	system, payload, _ := psshPayload(pr)
	text, _ := readObject(payload)
	kid, _ := headerKid(text)
	fmt.Println("read back:", system, kid)
	edit := func(b []byte, at int, v ...byte) []byte { c := append([]byte(nil), b...); copy(c[at:], v); return c }
	odd := binary.LittleEndian.AppendUint16(nil, uint16(len(obj)-11))
	tries := []struct {
		name string
		run  func() error
	}{
		{"short key ID", func() error { _, e := guidSwap("7c745cac"); return e }},
		{"object one byte short", func() error { _, e := readObject(obj[:len(obj)-1]); return e }},
		{"record count 0", func() error { _, e := readObject(edit(obj, 4, 0, 0)); return e }},
		{"record longer than the object", func() error { _, e := readObject(edit(obj, 8, 255, 255)); return e }},
		{"odd record length", func() error { _, e := readObject(edit(obj, 8, odd...)); return e }},
		{"record of type 2", func() error { _, e := readObject(edit(obj, 6, 2, 0)); return e }},
		{"header without a KID", func() error { _, e := headerKid("<WRMHEADER></WRMHEADER>"); return e }},
		{"KID of 3 bytes", func() error { _, e := headerKid(`<KID VALUE="AAAA"></KID>`); return e }},
		{"pssh version 2", func() error { _, _, e := psshPayload(edit(wv, 8, 2)); return e }},
		{"pssh cut short", func() error { _, _, e := psshPayload(pr[:len(pr)-1]); return e }},
	}
	for _, t := range tries {
		if err := t.run(); err != nil {
			fmt.Printf("%s: refused: %s\n", t.name, err)
		}
	}
}

// @end
