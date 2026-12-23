// Read the protection boxes of a CENC file: pssh, sinf (frma, schm, tenc) and senc, and refuse a senc that does not fit.
package main

import (
	"encoding/binary"
	"encoding/hex"
	"errors"
	"fmt"
	"strings"
)

func unhex(s string) []byte { b, _ := hex.DecodeString(s); return b }

var file = unhex("0000003470737368010000001077efecc0b24d02ace33c1e52e2fb4b000000017c745cac571cf7d74128e25c83c9a84e00000000" +
	"0000005073696e660000000c66726d6161766331000000147363686d0000000063656e630001000000000028736368690000002074656e" +
	"6300000000000001087c745cac571cf7d74128e25c83c9a84e" +
	"0000005273656e6300000002000000039f3b7a1c52d0e46800020005000000150005000000139f3b7a1c52d0e46900020005000000160005" +
	"000000149f3b7a1c52d0e46a0002000500000015000500000015")
var sizes = []int{50, 52, 52} // sample sizes, which a real player reads from the trun box
var sizesBad = unhex("0000005273656e6300000002000000039f3b7a1c52d0e46800020005000000150005000000139f3b7a1c52d0e46900020005000000150005000000129f3b7a1c52d0e46a0002000500000015000500000015")
var countBad = unhex("0000003c73656e6300000002000000029f3b7a1c52d0e46800020005000000150005000000139f3b7a1c52d0e4690002000500000016000500000014")

type box struct {
	kind   string
	p, end int
}

// @step boxes
func boxes(data []byte, start, end int) ([]box, error) {
	var out []box
	for start < end {
		size := int(binary.BigEndian.Uint32(data[start:]))
		if size < 8 || start+size > end { // @note A box that is too small or runs past its parent is damage, not data.
			return nil, errors.New("bad box size")
		}
		out = append(out, box{string(data[start+4 : start+8]), start + 8, start + size})
		start += size
	}
	return out, nil
}

// @end

func uuid(b []byte) string {
	h := hex.EncodeToString(b)
	return h[:8] + "-" + h[8:12] + "-" + h[12:16] + "-" + h[16:20] + "-" + h[20:]
}

type entry struct {
	iv   []byte
	subs [][2]int
}

// @step senc
func readSenc(data []byte, ivSize int, sizes []int) ([]entry, error) {
	// senc is not self-describing: the IV size comes from tenc, the sample sizes from trun.
	bs, _ := boxes(data, 0, len(data))
	p, end := bs[0].p, bs[0].end
	withSub := data[p+3]&2 != 0 // @note Flag bit 2 says each entry has subsamples. Without it (audio) the whole sample is encrypted.
	count := int(binary.BigEndian.Uint32(data[p+4:]))
	if count != len(sizes) {
		return nil, fmt.Errorf("senc has %d entries but the track has %d samples", count, len(sizes))
	}
	o := p + 8
	var entries []entry
	for i := 0; i < count; i++ {
		need := func(n int) error {
			if o+n > end {
				return fmt.Errorf("sample %d: senc ends %d bytes too early", i, o+n-end)
			}
			return nil
		}
		if err := need(ivSize); err != nil {
			return nil, err
		}
		e := entry{iv: data[o : o+ivSize]}
		o += ivSize
		if withSub {
			if err := need(2); err != nil {
				return nil, err
			}
			n := int(binary.BigEndian.Uint16(data[o:]))
			o += 2
			if err := need(6 * n); err != nil {
				return nil, err
			}
			total := 0
			for k := 0; k < n; k++ {
				c, pr := int(binary.BigEndian.Uint16(data[o:])), int(binary.BigEndian.Uint32(data[o+2:]))
				e.subs = append(e.subs, [2]int{c, pr})
				total += c + pr
				o += 6
			}
			if total != sizes[i] { // @note The ranges must tile the sample exactly. Any gap or overlap means the file is wrong, so stop.
				return nil, fmt.Errorf("sample %d: subsamples cover %d bytes, sample is %d bytes", i, total, sizes[i])
			}
		}
		entries = append(entries, e)
	}
	if o != end {
		return nil, fmt.Errorf("%d bytes left over after %d samples (is the IV size %d right?)", end-o, count, ivSize)
	}
	return entries, nil
}

// @end

// @step walk
var ivSize int
var senc []byte

func walk(data []byte, start, end int) {
	bs, _ := boxes(data, start, end)
	for _, b := range bs {
		p, e := b.p, b.end
		switch b.kind {
		case "sinf", "schi":
			walk(data, p, e) // @note sinf and schi are containers: look inside. The others are leaves.
		case "pssh":
			n := int(binary.BigEndian.Uint32(data[p+20:])) // @note Version 1 lists key IDs. Version 0 has no list, and then the data is all there is.
			fmt.Printf("pssh version %d, system %s, %d key ID, %d data bytes\n", data[p], uuid(data[p+4:p+20]), n, binary.BigEndian.Uint32(data[p+24+16*n:]))
			for k := 0; k < n; k++ {
				fmt.Println("  key ID", hex.EncodeToString(data[p+24+16*k:p+40+16*k]))
			}
		case "frma":
			fmt.Println("frma", string(data[p:e]))
		case "schm":
			fmt.Println("schm", string(data[p+4:p+8]))
		case "tenc":
			ivSize = int(data[p+7]) // @note One byte: how long each sample's IV is. senc needs it to know where one entry ends.
			fmt.Printf("tenc protected %d, IV size %d, key ID %s\n", data[p+6], data[p+7], hex.EncodeToString(data[p+8:p+24]))
		case "senc":
			senc = data[p-8 : e]
		}
	}
}

func main() {
	walk(file, 0, len(file))
	entries, _ := readSenc(senc, ivSize, sizes)
	fmt.Printf("senc %d samples\n", len(entries))
	for i, e := range entries {
		var parts []string
		for _, s := range e.subs {
			parts = append(parts, fmt.Sprintf("%d+%d", s[0], s[1]))
		}
		fmt.Printf("  sample %d: IV %s, subsamples %s\n", i, hex.EncodeToString(e.iv), strings.Join(parts, " "))
	}
	for _, c := range []struct {
		name string
		data []byte
		iv   int
	}{{"sizes", sizesBad, 8}, {"iv", senc, 16}, {"count", countBad, 8}} {
		if _, err := readSenc(c.data, c.iv, sizes); err != nil {
			fmt.Printf("bad %s: %v\n", c.name, err)
		}
	}
}

// @end
