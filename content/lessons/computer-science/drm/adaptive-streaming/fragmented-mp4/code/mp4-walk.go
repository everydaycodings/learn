// Walk the boxes of a tiny fragmented MP4, read one fragment, and find where each sample lies. Standard library only.
// The file is a toy: the boxes a player reads for three frames of "Lighthouse", written as hex (257 bytes).
package main

import (
	"encoding/binary"
	"encoding/hex"
	"fmt"
	"strings"
)

const toyHex = "000000146674797069736f350000000069736f35000000506d6f6f76000000487472616b00000018746b686400000003000000000000000000000001000000286d646961000000206d64686400000000000000000000000000015f900000000055c400000000000c6672656570616421000000686d6f6f66000000106d666864000000000000000400000050747261660000001474666864000200080000000100000bb80000001474666474010000000000000000083d60000000207472756e0000020100000003000000700000000a0000000b0000000c000000296d646174493a6c616d702d6f6666503a6265616d2d6c656674503a6265616d2d7269676874"

var containers = []string{"moov", "trak", "mdia", "moof", "traf"}

func isContainer(kind string) bool {
	for _, c := range containers {
		if c == kind {
			return true
		}
	}
	return false
}

func u32(d []byte, o int) uint64 {
	if o < 0 || o+4 > len(d) {
		return 0
	}
	return uint64(binary.BigEndian.Uint32(d[o:]))
}

type box struct {
	kind         string
	size, header int
}

// @step header
// readBox reads one box header at pos, inside a parent that ends at end. It returns the box or the reason it cannot be right.
func readBox(d []byte, pos, end int) (box, string) {
	if end-pos < 8 {
		return box{}, "header cut short" // @note A header is 8 bytes, so fewer left than that cannot hold one.
	}
	size := u32(d, pos)
	header := 8
	if size == 1 { // @note A size of 1 is a flag: the real size is a 64-bit number in the 8 bytes after the type.
		if end-pos < 16 {
			return box{}, "header cut short"
		}
		size = binary.BigEndian.Uint64(d[pos+8:])
		header = 16
	} else if size == 0 {
		size = uint64(end - pos) // @note A size of 0 means the box runs to the end of its parent.
	}
	if size < uint64(header) {
		return box{}, "size below the header" // @note A box is at least as big as its own header. Without this check a size of 0 or 4 would make the walk stand still.
	}
	if size > uint64(end-pos) {
		return box{}, "size past the end" // @note The size comes from the file, so it can lie. Never read past the parent.
	}
	return box{string(d[pos+4 : pos+8]), int(size), header}, ""
}

// @end

// @step walk
// walk prints every box under start..end, indented by depth. It returns the boxes seen and the reason it stopped, or "".
func walk(d []byte, start, end, depth int, show bool) (int, string) {
	if depth > 8 {
		return 0, "nested too deep" // @note Real files nest about 6 deep. A cap keeps a hostile file from recursing forever.
	}
	pos, seen := start, 0
	for pos < end {
		b, why := readBox(d, pos, end)
		if why != "" {
			return seen, why
		}
		seen++
		if show {
			fmt.Printf("%s%s %d at %d\n", strings.Repeat("  ", depth), b.kind, b.size, pos)
		}
		if isContainer(b.kind) { // @note A container holds only other boxes, so look inside. Any other type, known or not, is skipped by its size.
			n, err := walk(d, pos+b.header, pos+b.size, depth+1, show)
			seen += n
			if err != "" {
				return seen, err
			}
		}
		pos += b.size // @note Every box is at least 8 bytes, so pos always moves forward and the loop must end.
	}
	return seen, ""
}

// @end

// @step timescale
// find returns the first box of this type, looking inside containers, and where it starts.
func find(d []byte, kind string, start, end int) (box, int, bool) {
	pos := start
	for pos < end {
		b, why := readBox(d, pos, end)
		if why != "" {
			return box{}, 0, false
		}
		if b.kind == kind {
			return b, pos, true
		}
		if isContainer(b.kind) {
			if hit, at, ok := find(d, kind, pos+b.header, pos+b.size); ok {
				return hit, at, true
			}
		}
		pos += b.size
	}
	return box{}, 0, false
}

// timescale reads how many ticks make one second from the media header.
func timescale(d []byte) uint64 {
	b, at, ok := find(d, "mdhd", 0, len(d))
	if !ok || b.size < 32 || d[at+8] != 0 {
		return 0 // @note Version 1 has 8-byte times and a different layout, so this reader only takes version 0 and 32 bytes.
	}
	return u32(d, at+8+4+8) // @note After the header: version and flags (4), created (4), modified (4), then the timescale.
}

// @end

type found struct {
	b  box
	at int
	ok bool
}

func inside(d []byte, kind string, parent found) found {
	if !parent.ok {
		return found{}
	}
	b, at, ok := find(d, kind, parent.at+8, parent.at+parent.b.size)
	return found{b, at, ok}
}

// samples reads the fragment and prints where each sample lies. It returns the reason it gave up, or "".
func samples(d []byte, show bool) string {
	rate := timescale(d)
	mb, mat, mok := find(d, "moof", 0, len(d))
	moof := found{mb, mat, mok}
	traf := inside(d, "traf", moof)
	mfhd, tfhd, tfdt, trun := inside(d, "mfhd", moof), inside(d, "tfhd", traf), inside(d, "tfdt", traf), inside(d, "trun", traf)
	if rate == 0 || !(moof.ok && mfhd.ok && tfhd.ok && tfdt.ok && trun.ok) {
		return "a box is missing"
	}
	if mfhd.b.size < 16 || tfhd.b.size < 16 || tfdt.b.size < 20 || trun.b.size < 16 || d[tfdt.at+8] != 1 {
		return "a box is too short"
	}
	tfhdEnd := tfhd.at + tfhd.b.size
	trunEnd := trun.at + trun.b.size
	// @step fragment
	sequence := u32(d, mfhd.at+12) // @note mfhd: version and flags, then the fragment's sequence number.
	hFlags := u32(d, tfhd.at+8) & 0xffffff
	track := u32(d, tfhd.at+12)
	p := tfhd.at + 16
	if hFlags&0x1 != 0 {
		p += 8 // @note The tfhd flags say which optional fields are present. Each one that is switched on takes its bytes, in this order.
	}
	if hFlags&0x2 != 0 {
		p += 4
	}
	if hFlags&0x8 != 0 && p+4 > tfhdEnd {
		return "a box is too short"
	}
	defaultDuration := uint64(0)
	if hFlags&0x8 != 0 {
		defaultDuration = u32(d, p)
	}
	start := binary.BigEndian.Uint64(d[tfdt.at+12:]) // @note tfdt version 1: the decode time of the first sample, as a 64-bit number of ticks.
	if show {
		fmt.Printf("fragment %d, track %d, first sample at %d ticks\n", sequence, track, start)
	}
	// @end
	// @step trun
	tFlags := u32(d, trun.at+8) & 0xffffff
	count := u32(d, trun.at+12)
	q := trun.at + 16
	if q+4*int(tFlags&1)+4*int((tFlags>>2)&1) > trunEnd {
		return "a box is too short"
	}
	dataOffset := 0
	if tFlags&0x1 != 0 {
		dataOffset = int(int32(u32(d, q))) // @note A signed number of bytes, counted from the start of the moof (when the tfhd says default-base-is-moof).
		q += 4
	}
	if tFlags&0x4 != 0 {
		q += 4
	}
	entry := 0
	for _, m := range []uint64{0x100, 0x200, 0x400, 0x800} {
		if tFlags&m != 0 {
			entry += 4
		}
	}
	if count*uint64(entry) > uint64(trunEnd-q) {
		return "sample count too large" // @note Check the count against the bytes that exist before looping on it.
	}
	// @end
	// @step locate
	var sizes, durations []int
	for i := uint64(0); i < count; i++ {
		duration, size := int(defaultDuration), 0
		if tFlags&0x100 != 0 {
			duration = int(u32(d, q))
			q += 4
		}
		if tFlags&0x200 != 0 {
			size = int(u32(d, q))
			q += 4
		}
		if tFlags&0x400 != 0 {
			q += 4
		}
		if tFlags&0x800 != 0 {
			q += 4
		}
		sizes = append(sizes, size)
		durations = append(durations, duration)
	}
	offset, total := moof.at+dataOffset, 0 // @note The first sample starts dataOffset bytes after the start of the moof, and each next one follows the one before.
	for _, s := range sizes {
		total += s
	}
	if offset < 0 || offset+total > len(d) {
		return "data offset outside the file"
	}
	ticks := start
	for i, size := range sizes {
		if show {
			fmt.Printf("sample %d: %d bytes at %d, starts %.1f ms: %s\n", i, size, offset, float64(ticks)*1000/float64(rate), d[offset:offset+size])
		}
		offset += size
		ticks += uint64(durations[i])
	}
	if show {
		fmt.Printf("fragment length: %.1f ms\n", float64(ticks-start)*1000/float64(rate))
	}
	return ""
	// @end
}

func main() {
	file, _ := hex.DecodeString(toyHex)
	first, _ := readBox(file, 0, len(file))
	fmt.Printf("first header: %s, size %d, header %d bytes\n", first.kind, first.size, first.header)
	fmt.Println("boxes")
	walk(file, 0, len(file), 0, true)
	fmt.Printf("timescale: %d ticks per second\n", timescale(file))
	samples(file, true)
	refuse(file)
}

// @step refuse
func set32(d []byte, at int, v uint32) []byte {
	binary.BigEndian.PutUint32(d[at:], v)
	return d
}

// refuse runs the same readers on damaged copies. Each says why it stopped, and how many boxes it had read by then.
func refuse(file []byte) {
	damaged := []struct {
		name   string
		change func(d []byte) []byte
	}{
		{"unchanged", func(d []byte) []byte { return d }},
		{"ftyp size set to 4", func(d []byte) []byte { return set32(d, 0, 4) }},
		{"ftyp size set to 0", func(d []byte) []byte { return set32(d, 0, 0) }},
		{"moov size set to 16 million", func(d []byte) []byte { return set32(d, 20, 16000000) }},
		{"file cut after 21 bytes", func(d []byte) []byte { return d[:21] }},
		{"sample count set to 4 billion", func(d []byte) []byte { return set32(d, 196, 0xffffffff) }},
		{"data offset set to 5000", func(d []byte) []byte { return set32(d, 200, 5000) }},
	}
	fmt.Println("damaged copies")
	for _, c := range damaged {
		d := c.change(append([]byte{}, file...))
		seen, why := walk(d, 0, len(d), 0, false)
		if why == "" {
			why = samples(d, false)
		}
		if why == "" {
			why = "ok"
		}
		fmt.Printf("  %-30s: %s (boxes seen: %d)\n", c.name, why, seen)
	}
}

// @end
