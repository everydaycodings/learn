// Run: node lib/__checks__/fmp4.check.ts
// The reader is checked against ffprobe (ffmpeg 6.1.1) on a real fragmented MP4 made on this machine, and against edge cases
// of the box header: size smaller than 8, size past the end, size 0, largesize, unknown types, truncation, deep nesting.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import {
  DAMAGES, damaged, readSampleTable, TOY_DURATION, TOY_FRAMES, TOY_SEQUENCE, TOY_START, TOY_TIMESCALE, ascii, be32, be64, box, child, flat, fromHex, fullBox, fullHeader, readBoxes,
  readMdhd, readMovie, readTfhd, readTree, readTrun, ticksToMs, toHex, toyFile,
} from "../fmp4.ts"
import { FIXTURE_BASE64, PLAIN_BASE64 } from "../../components/lesson/fmp4/fixture.ts"

const file = new Uint8Array(readFileSync(new URL("./fixtures/fmp4-test.mp4", import.meta.url)))
assert.equal(file.length, 2622)
assert.deepEqual(Buffer.from(FIXTURE_BASE64, "base64"), Buffer.from(file), "the lesson's embedded copy must equal the fixture file")

// ---- the real file ----
// Box offsets and sizes: from a second, independent walker (Python struct, written separately), run on the same file.
const TOP = [["ftyp", 0, 28], ["moov", 28, 752], ["moof", 780, 124], ["mdat", 904, 1051], ["moof", 1955, 124], ["mdat", 2079, 457], ["mfra", 2536, 86]]
const w = readBoxes(file)
assert.equal(w.error, null)
assert.deepEqual(w.boxes.map((x) => [x.type, x.start, x.size]), TOP)
const tree = readTree(file)
assert.equal(tree.error, null)
const names = flat(tree.nodes).map(({ node, depth }) => " ".repeat(depth) + node.type)
assert.deepEqual(names.slice(0, 8), ["ftyp", "moov", " mvhd", " trak", "  tkhd", "  mdia", "   mdhd", "   hdlr"])
assert.ok(names.includes("    stbl") && names.includes(" mvex") && names.includes("  trex"))
// The sample table of a fragmented file is empty: stts has entry_count 0.
const stbl = child(child(child(child(tree.nodes[1], "trak"), "mdia"), "minf"), "stbl")!
assert.deepEqual(stbl.children.map((c) => c.type), ["stsd", "stts", "stsc", "stsz", "stco"])
const stts = stbl.children[1]
assert.equal(fullHeader(file, stts).version, 0)
assert.equal(new DataView(file.buffer).getUint32(stts.start + 12), 0)

// ffprobe -v error -show_entries stream=time_base:packet=stream_index,dts,duration,size,pos,flags -of csv=p=0 fmp4-test.mp4
// (columns come out as stream, dts, duration, size, pos, flags). Stream time_base was 1/10240.
const FFPROBE_TIMESCALE = 10240
const FFPROBE = [[0, 1024, 930, 912, "K"], [1024, 1024, 30, 1842, ""], [2048, 1024, 26, 1872, ""], [3072, 1024, 29, 1898, ""], [4096, 1024, 28, 1927, ""],
  [5120, 1024, 354, 2087, "K"], [6144, 1024, 18, 2441, ""], [7168, 1024, 27, 2459, ""], [8192, 1024, 28, 2486, ""], [9216, 1024, 22, 2514, ""]] as const
const mdhd = child(child(child(tree.nodes[1], "trak"), "mdia"), "mdhd")!
assert.equal(readMdhd(file, mdhd).timescale, FFPROBE_TIMESCALE)
const movie = readMovie(file)
assert.equal(movie.error, null)
assert.deepEqual(movie.timescales, { 1: FFPROBE_TIMESCALE })
assert.deepEqual(movie.fragments.map((f) => f.sequence), [1, 2])
const got = movie.fragments.flatMap((f) => f.samples)
assert.equal(got.length, FFPROBE.length)
got.forEach((s, i) => {
  const [dts, duration, size, pos, key] = FFPROBE[i]
  assert.deepEqual([s.dts, s.duration, s.size, s.offset, s.sync ? "K" : ""], [dts, duration, size, pos, key], `sample ${i}`)
  assert.ok(s.inMdat)
})
// Pinned for the lesson: the first fragment's trun (data offset 132 = moof 124 + mdat header 8) and the tfhd defaults.
const f1 = movie.fragments[0]
const traf = child(f1.moof, "traf")!
const tfhd = readTfhd(file, child(traf, "tfhd")!)
assert.deepEqual(tfhd, { trackId: 1, flags: 0x20038, baseOffset: undefined, duration: 1024, size: 930, sampleFlags: 0x1010000 })
const trun = readTrun(file, child(traf, "trun")!)
assert.equal(trun.flags, 0x205)
assert.equal(trun.dataOffset, 132)
assert.equal(trun.samples.map((s) => s.size).join(), "930,30,26,29,28")
assert.equal(f1.moof.start + 132, f1.mdat!.start + 8)
// ticks to time: 5 frames of 1024 ticks at 10240 per second is half a second; the second fragment starts there.
assert.equal(ticksToMs(5 * 1024, FFPROBE_TIMESCALE), 500)
assert.equal(ticksToMs(movie.fragments[1].samples[0].dts, FFPROBE_TIMESCALE), 500)

// ---- the toy file of the listing ----
const toy = toyFile()
assert.equal(toy.length, 257)
assert.equal(toHex(toy).slice(0, 40), "0000001466747970" + "69736f35" + "00000000" + "69736f35")
const tm = readMovie(toy)
assert.equal(tm.error, null)
assert.deepEqual(tm.top.map((x) => x.type), ["ftyp", "moov", "free", "moof", "mdat"])
assert.deepEqual(tm.timescales, { 1: TOY_TIMESCALE })
assert.equal(tm.fragments[0].sequence, TOY_SEQUENCE)
const ts = tm.fragments[0].samples
assert.deepEqual(ts.map((s) => s.size), TOY_FRAMES.map((f) => f.length))
assert.deepEqual(ts.map((s) => s.dts), [TOY_START, TOY_START + TOY_DURATION, TOY_START + 2 * TOY_DURATION])
ts.forEach((s, i) => assert.equal(Buffer.from(toy.subarray(s.offset, s.offset + s.size)).toString(), TOY_FRAMES[i]))
assert.equal(ticksToMs(TOY_START, TOY_TIMESCALE), 6000)
assert.equal(ticksToMs(TOY_DURATION, TOY_TIMESCALE), 100 / 3)
assert.ok(ts.every((s) => s.inMdat))

// ---- header edge cases: every one ends, none reads outside the data ----
const t = (hex: string) => readBoxes(fromHex(hex))
// size 0 means "to the end": the last box takes the remaining bytes
assert.deepEqual(t("0000000061626364" + "aabbcc").boxes.map((x) => [x.type, x.size, x.toEnd]), [["abcd", 11, true]])
assert.equal(t("00000000616263").error, "header cut short")
// size 0 inside a parent ends at the parent's end, not the file's
const inner = readTree(fromHex("0000000b" + "6d6f6f76" + "000000"))
assert.match(inner.error!, /header cut short/)
const zero = readTree(fromHex("00000014" + "6d6f6f76" + "00000000" + "7a7a7a7a" + "01020304" + "0000000874657374"))
assert.equal(zero.error, null)
assert.deepEqual(flat(zero.nodes).map((x) => [x.node.type, x.node.size, x.node.toEnd]), [["moov", 20, false], ["zzzz", 12, true], ["test", 8, false]])
// size 1: a 64-bit largesize follows the type, and the header is 16 bytes
const big = t("00000001" + "62696767" + "0000000000000014" + "01020304")
assert.deepEqual(big.boxes.map((x) => [x.type, x.header, x.size, x.big]), [["bigg", 16, 20, true]])
assert.equal(t("00000001" + "62696767" + "0000000000000010").boxes[0].size, 16) // exactly the header: legal and empty
assert.match(t("00000001" + "62696767" + "000000000000000f").error!, /size below the header/)
assert.match(t("00000001" + "62696767" + "00000000").error!, /header cut short/)
assert.match(t("00000001" + "62696767" + "0020000000000000" + "00").error!, /size past the end/)
assert.match(t("00000001" + "62696767" + "0000000100000000").error!, /size past the end/)
// size 2..7 cannot even hold a header; size 8 is the smallest legal box
for (const n of [2, 3, 4, 7]) assert.match(t(n.toString(16).padStart(8, "0") + "74657374").error!, /size below the header/)
assert.deepEqual(t("0000000874657374").boxes.map((x) => x.size), [8])
// size past the end, one byte too many
assert.match(t("00000009" + "74657374").error!, /size past the end/)
assert.match(t("ffffffff" + "74657374").error!, /size past the end/)
// truncated header, empty input, unknown and non-letter types
assert.equal(t("").error, null)
assert.equal(t("").boxes.length, 0)
assert.match(t("000000").error!, /header cut short/)
assert.deepEqual(t("0000000cffffffff00000000").boxes.map((x) => x.type.length), [4])
assert.deepEqual(t("00000008a9746f6f").boxes.map((x) => x.type), ["\u00a9too"])
// boxes found before the error are kept
const part = t("00000008" + "61616161" + "00000003" + "62626262")
assert.deepEqual([part.boxes.length, part.errorAt], [1, 8])
// a truncated real file: cut anywhere, the walk ends, never reads past the data, and returns only whole boxes
for (let n = 0; n <= file.length; n++) {
  const r = readBoxes(file.subarray(0, n))
  for (const x of r.boxes) assert.ok(x.end <= n)
  const m = readMovie(file.subarray(0, n))
  for (const f of m.fragments) for (const s of f.samples) assert.ok(s.offset + s.size <= n)
}
assert.match(readBoxes(file.subarray(0, 1500)).error!, /size past the end/)
// every byte flipped in the header area of the real file: the reader returns, no exception escapes
for (let i = 0; i < 1000; i++) for (const v of [0, 1, 0x7f, 0xff]) {
  const c = Uint8Array.from(file)
  c[i] = v
  readMovie(c)
}
// nesting: a box inside a box inside a box ... stops at the cap instead of recursing
let deep = box("free", ascii("x"))
for (let i = 0; i < 40; i++) deep = box("moov", deep)
assert.equal(readTree(deep).error, "boxes nested too deep")
// a chain of 100000 minimum boxes walks in one pass
const many = new Uint8Array(8 * 100000)
for (let i = 0; i < 100000; i++) many.set(box("free"), i * 8)
assert.equal(readBoxes(many).boxes.length, 100000)

// ---- fragment edge cases ----
const TFHD_MOOF = 0x20000
const hdr = (flags: number) => fullBox("tfhd", 0, flags, be32(1))
const moofOf = (trun: Uint8Array) => box("moof", fullBox("mfhd", 0, 0, be32(1)), box("traf", hdr(TFHD_MOOF), fullBox("tfdt", 0, 0, be32(0)), trun))
const movieWith = (trun: Uint8Array, mdatBytes = 8) => readMovie(Uint8Array.from([...moofOf(trun), ...box("mdat", new Uint8Array(mdatBytes))]))
const goodTrun = (off: number) => fullBox("trun", 0, 0x301, be32(2), be32(off), be32(100), be32(4), be32(100), be32(4))
const moofLen = moofOf(goodTrun(0)).length
const ok = movieWith(goodTrun(moofLen + 8))
assert.equal(ok.error, null)
assert.deepEqual(ok.fragments[0].samples.map((s) => [s.offset, s.size, s.dts, s.inMdat]), [[moofLen + 8, 4, 0, true], [moofLen + 12, 4, 100, true]])
// data offset pointing past the file, or before it, is refused and never read
assert.match(movieWith(goodTrun(5000)).error!, /outside the file/)
assert.match(movieWith(fullBox("trun", 0, 0x301, be32(1), be32(-1 >>> 0), be32(100), be32(4))).error!, /outside the file/)
// a sample count of 4 billion with no bytes behind it is refused before any loop
assert.match(movieWith(fullBox("trun", 0, 0x301, be32(0xffffffff), be32(0))).error!, /sample count too large/)
// no size anywhere
assert.match(movieWith(fullBox("trun", 0, 0x101, be32(1), be32(0), be32(100))).error!, /without a size/)
// version 1 trun and signed composition offsets
const v1 = readTrun(Uint8Array.from(fullBox("trun", 1, 0x800, be32(1), be32(-3 >>> 0))), { type: "trun", start: 0, header: 8, size: 24, end: 24, big: false, toEnd: false })
assert.equal(v1.samples[0].cto, -3)
// mdhd version 1 (64-bit duration)
const m1 = fullBox("mdhd", 1, 0, be64(0), be64(0), be32(48000), be64(2 ** 40), be32(0))
assert.deepEqual(readMdhd(m1, readBoxes(m1).boxes[0]), { timescale: 48000, duration: 2 ** 40 })
// a 64-bit value above 2^53 is refused, not rounded
const m2 = fullBox("mdhd", 1, 0, be64(0), be64(0), be32(48000), Uint8Array.of(0xff, 0xff, 0xff, 0xff, 0, 0, 0, 0), be32(0))
assert.throws(() => readMdhd(m2, readBoxes(m2).boxes[0]), /2\^53/)
assert.ok(be64(2 ** 40).length === 8)

// ---- the plain MP4: the sample table in moov must give the same samples as ffprobe ----
const plain = new Uint8Array(readFileSync(new URL("./fixtures/fmp4-plain.mp4", import.meta.url)))
assert.deepEqual(Buffer.from(PLAIN_BASE64, "base64"), Buffer.from(plain))
const pt = readTree(plain)
assert.equal(pt.error, null)
assert.deepEqual(pt.nodes.map((x) => [x.type, x.start, x.size]), [["ftyp", 0, 32], ["free", 32, 8], ["mdat", 40, 1500], ["moov", 1540, 856]]) // independent Python walker
const table = readSampleTable(plain, child(child(child(child(pt.nodes[3], "trak"), "mdia"), "minf"), "stbl")!)
// ffprobe -show_entries packet=dts,duration,size,pos on plain.mp4
const PLAIN_FFPROBE = [[0, 1024, 930, 48], [1024, 1024, 30, 978], [2048, 1024, 26, 1008], [3072, 1024, 29, 1034], [4096, 1024, 28, 1063],
  [5120, 1024, 354, 1091], [6144, 1024, 18, 1445], [7168, 1024, 27, 1463], [8192, 1024, 28, 1490], [9216, 1024, 22, 1518]]
let dts = 0
assert.deepEqual(table.sizes.map((size, i) => { const r = [dts, table.durations[i], size, table.offsets[i]]; dts += table.durations[i]; return r }), PLAIN_FFPROBE)
// The same ten samples, the same bytes, in both files.
const bytesAt = (f: Uint8Array, o: number, n: number) => Buffer.from(f.subarray(o, o + n)).toString("hex")
got.forEach((s, i) => assert.equal(bytesAt(file, s.offset, s.size), bytesAt(plain, table.offsets[i], table.sizes[i])))
// a plain file has no fragments
assert.equal(readMovie(plain).fragments.length, 0)

// ---- the seven damaged copies of the listing: pinned to the output of mp4-walk (all five languages print these lines) ----
assert.deepEqual(damaged().map((x) => `${x.name.padEnd(30)}: ${x.why} (boxes seen: ${x.seen})`), [
  "unchanged                     : ok (boxes seen: 14)",
  "ftyp size set to 4            : size below the header (boxes seen: 0)",
  "ftyp size set to 0            : a box is missing (boxes seen: 1)",
  "moov size set to 16 million   : size past the end (boxes seen: 1)",
  "file cut after 21 bytes       : header cut short (boxes seen: 1)",
  "sample count set to 4 billion : sample count too large (boxes seen: 14)",
  "data offset set to 5000       : data offset outside the file (boxes seen: 14)",
])
assert.equal(DAMAGES.length, 7)
// sample table edge cases: a table with a huge count and no bytes behind it is refused, not looped on
const badStsz = Uint8Array.from(plain)
const stszAt = 2218
badStsz.set(be32(0xffffffff), stszAt + 8 + 8)
assert.throws(() => readSampleTable(badStsz, child(child(child(child(readTree(badStsz).nodes[3], "trak"), "mdia"), "minf"), "stbl")!), /too many samples|sample count/)
console.log("fmp4 ok")
