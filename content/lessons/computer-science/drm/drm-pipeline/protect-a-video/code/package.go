// Package and lock three tiny samples: the boxes a packager writes (tenc, pssh) and one media segment (moof with senc, saiz, saio, then mdat).
package main

import (
	"crypto/aes"
	"crypto/cipher"
	"encoding/binary"
	"encoding/hex"
	"fmt"
	"strings"
)

var kid, _ = hex.DecodeString("7c745cac571cf7d74128e25c83c9a84e") // made up for this course
var key, _ = hex.DecodeString("8a2f2a112c8b2bb32350df1dc6e93ae1")
var commonSystemID, _ = hex.DecodeString("1077efecc0b24d02ace33c1e52e2fb4b") // the system ID for "any player"

const iv0 uint64 = 0x9F3B7A1C52D0E468 // the first sample's IV; every sample after it gets one more

var samples = []string{"the lamp turns slowly", "one flash every 10s", "keeper climbs 92 steps"}

// @step boxes
func u32(n int) []byte {
	b := make([]byte, 4)
	binary.BigEndian.PutUint32(b, uint32(n))
	return b
}

func cat(parts ...[]byte) []byte {
	var out []byte
	for _, p := range parts {
		out = append(out, p...)
	}
	return out
}

func box(kind string, parts ...[]byte) []byte {
	body := cat(parts...)
	return cat(u32(8+len(body)), []byte(kind), body) // @note A box is a 32-bit size (header included), a 4-letter type, then the body.
}

func fullBox(kind string, version byte, flags int, parts ...[]byte) []byte {
	vf := []byte{version, byte(flags >> 16), byte(flags >> 8), byte(flags)} // @note Most boxes begin with one byte of version and three bytes of flags.
	return box(kind, append([][]byte{vf}, parts...)...)
}

// @end

// @step iv
func ivFor(i int) []byte {
	b := make([]byte, 8)
	binary.BigEndian.PutUint64(b, iv0+uint64(i)) // @note One more for each sample. The rule is only that no IV repeats under one key.
	return b
}

// @end

// @step encrypt
func lock(sample, iv []byte) []byte {
	counter := cat(iv, make([]byte, 8)) // @note The 16-byte counter block: the 8-byte IV, then an 8-byte block counter that starts at 0 for every sample.
	block, _ := aes.NewCipher(key)
	out := make([]byte, len(sample))
	cipher.NewCTR(block, counter).XORKeyStream(out, sample) // @note Counter mode makes a keystream and XORs it in: same length out as in, and the same call unlocks it.
	return out
}

// @end

// @step protection
var tenc = fullBox("tenc", 0, 0, []byte{0, 0, 1, 8}, kid)                     // @note is_protected 1, per-sample IV size 8, then the key ID. A player reads the key ID from here.
var pssh = fullBox("pssh", 1, 0, commonSystemID, u32(1), kid, u32(0)) // @note Version 1 lists key IDs itself. System ID, one key ID, no system data: enough for Clear Key.

// @end

// @step segment
type segment struct {
	moof, trun, saiz, saio, senc, mdat []byte
	dataOffset, ivOffset               int
}

func build(locked, ivs [][]byte, dataOffset, ivOffset int) segment {
	parts := [][]byte{u32(len(locked)), u32(dataOffset)}
	for i, s := range locked {
		flags := 0x01010000
		if i == 0 {
			flags = 0x02000000
		}
		parts = append(parts, u32(1000), u32(len(s)), u32(flags)) // @note Per sample: duration, size, flags (the first is a keyframe).
	}
	trun := fullBox("trun", 0, 0x701, parts...)
	sizes := make([]byte, len(ivs))
	for i, iv := range ivs {
		sizes[i] = byte(len(iv))
	}
	saiz := fullBox("saiz", 0, 0, []byte{0}, u32(len(ivs)), sizes)
	saio := fullBox("saio", 0, 0, u32(1), u32(ivOffset))
	senc := fullBox("senc", 0, 0, u32(len(ivs)), cat(ivs...)) // @note Sample auxiliary info: here only the 8-byte IV of each sample.
	traf := box("traf", fullBox("tfhd", 0, 0x020000, u32(1)), fullBox("tfdt", 0, 0, u32(0)), trun, saiz, saio, senc)
	moof := box("moof", fullBox("mfhd", 0, 0, u32(1)), traf)
	return segment{moof, trun, saiz, saio, senc, box("mdat", cat(locked...)), dataOffset, ivOffset}
}

func makeSegment(locked, ivs [][]byte) segment {
	size := len(build(locked, ivs, 0, 0).moof) // @note The moof's size does not depend on the offsets, so measure it first, then fill them in.
	sencLen := len(build(locked, ivs, size+8, 0).senc)
	ivStart := size - sencLen + 16 // the first IV sits after senc's header, version and count: 8 + 4 + 4 bytes
	return build(locked, ivs, size+8, ivStart) // @note trun's data offset counts from the start of the moof to the first byte after the mdat header. saio counts from the start of the moof to the first IV.
}

// @end

// @step show
func main() {
	var ivs, locked [][]byte
	for i, s := range samples {
		ivs = append(ivs, ivFor(i))
		locked = append(locked, lock([]byte(s), ivs[i]))
	}
	s := makeSegment(locked, ivs)
	fmt.Printf("tenc %d: %x\n", len(tenc), tenc)
	fmt.Printf("pssh %d: %x\n", len(pssh), pssh)
	for i, text := range samples {
		fmt.Printf("sample %d: iv %x clear \"%s\" locked %x\n", i, ivs[i], text, locked[i])
	}
	for _, p := range []struct {
		name string
		b    []byte
	}{{"trun", s.trun}, {"saiz", s.saiz}, {"saio", s.saio}, {"senc", s.senc}, {"mdat", s.mdat}} {
		fmt.Printf("%s %d: %x\n", p.name, len(p.b), p.b)
	}
	fmt.Printf("segment %d bytes: moof %d, mdat %d\n", len(s.moof)+len(s.mdat), len(s.moof), len(s.mdat))
	fmt.Printf("trun data offset %d = moof %d + 8; saio offset %d points at %x\n", s.dataOffset, len(s.moof), s.ivOffset, s.moof[s.ivOffset:s.ivOffset+8])
	var back []string
	for i, l := range locked {
		back = append(back, string(lock(l, ivs[i]))) // @note The same function with the same IV gives the clear text back.
	}
	fmt.Println("unlocked: " + strings.Join(back, " | "))
}

// @end
