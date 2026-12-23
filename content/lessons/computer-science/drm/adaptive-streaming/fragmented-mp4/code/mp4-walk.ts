// Walk the boxes of a tiny fragmented MP4, read one fragment, and find where each sample lies. Standard library only.
// The file is a toy: the boxes a player reads for three frames of "Lighthouse", written as hex (257 bytes).
const HEX = "000000146674797069736f350000000069736f35000000506d6f6f76000000487472616b00000018746b686400000003000000000000000000000001000000286d646961000000206d64686400000000000000000000000000015f900000000055c400000000000c6672656570616421000000686d6f6f66000000106d666864000000000000000400000050747261660000001474666864000200080000000100000bb80000001474666474010000000000000000083d60000000207472756e0000020100000003000000700000000a0000000b0000000c000000296d646174493a6c616d702d6f6666503a6265616d2d6c656674503a6265616d2d7269676874"
const CONTAINERS = ["moov", "trak", "mdia", "moof", "traf"]
const file = Uint8Array.from(HEX.match(/../g)!, (h) => parseInt(h, 16))
const u32 = (d: Uint8Array, o: number) => ((d[o] << 24) | (d[o + 1] << 16) | (d[o + 2] << 8) | d[o + 3]) >>> 0
const text = (d: Uint8Array, a: number, b: number) => String.fromCharCode(...d.subarray(a, b))
type Box = { type: string; size: number; header: number }

// @step header
// Read one box header at pos, inside a parent that ends at end. Returns the box or the reason it cannot be right.
function readBox(d: Uint8Array, pos: number, end: number): Box | string {
  if (end - pos < 8) return "header cut short" // @note A header is 8 bytes, so fewer left than that cannot hold one.
  let size = u32(d, pos)
  let header = 8
  if (size === 1) { // @note A size of 1 is a flag: the real size is a 64-bit number in the 8 bytes after the type.
    if (end - pos < 16) return "header cut short"
    size = u32(d, pos + 8) * 2 ** 32 + u32(d, pos + 12)
    header = 16
  } else if (size === 0) size = end - pos // @note A size of 0 means the box runs to the end of its parent.
  if (size < header) return "size below the header" // @note A box is at least as big as its own header. Without this check a size of 0 or 4 would make the walk stand still.
  if (size > end - pos) return "size past the end" // @note The size comes from the file, so it can lie. Never read past the parent.
  return { type: text(d, pos + 4, pos + 8), size, header }
}
// @end

// @step walk
// Print every box under start..end, indented by depth. Returns [boxes seen, reason it stopped or ""].
function walk(d: Uint8Array, start: number, end: number, depth: number, show: boolean): [number, string] {
  if (depth > 8) return [0, "nested too deep"] // @note Real files nest about 6 deep. A cap keeps a hostile file from recursing forever.
  let pos = start
  let seen = 0
  while (pos < end) {
    const b = readBox(d, pos, end)
    if (typeof b === "string") return [seen, b]
    seen++
    if (show) console.log("  ".repeat(depth) + `${b.type} ${b.size} at ${pos}`)
    if (CONTAINERS.includes(b.type)) { // @note A container holds only other boxes, so look inside. Any other type, known or not, is skipped by its size.
      const [n, err] = walk(d, pos + b.header, pos + b.size, depth + 1, show)
      seen += n
      if (err) return [seen, err]
    }
    pos += b.size // @note Every box is at least 8 bytes, so pos always moves forward and the loop must end.
  }
  return [seen, ""]
}
// @end

// @step timescale
// Find the first box of this type, looking inside containers. Returns [start, box] or null.
function find(d: Uint8Array, type: string, start: number, end: number): [number, Box] | null {
  let pos = start
  while (pos < end) {
    const b = readBox(d, pos, end)
    if (typeof b === "string") return null
    if (b.type === type) return [pos, b]
    if (CONTAINERS.includes(b.type)) {
      const hit = find(d, type, pos + b.header, pos + b.size)
      if (hit) return hit
    }
    pos += b.size
  }
  return null
}
// The media header says how many ticks make one second. Version 0 keeps it 12 bytes after the version byte.
function timescale(d: Uint8Array): number {
  const hit = find(d, "mdhd", 0, d.length)
  if (!hit || hit[1].size < 32 || d[hit[0] + 8] !== 0) return 0 // @note Version 1 has 8-byte times and a different layout, so this reader only takes version 0 and 32 bytes.
  return u32(d, hit[0] + 8 + 4 + 8) // @note After the header: version and flags (4), created (4), modified (4), then the timescale.
}
// @end

// Read the fragment and print where each sample lies. Returns the reason it gave up, or "".
function samples(d: Uint8Array, show: boolean): string {
  const rate = timescale(d)
  const moofAt = find(d, "moof", 0, d.length)
  const trafAt = moofAt && find(d, "traf", moofAt[0] + 8, moofAt[0] + moofAt[1].size)
  const mfhd = moofAt && find(d, "mfhd", moofAt[0] + 8, moofAt[0] + moofAt[1].size)
  const tfhd = trafAt && find(d, "tfhd", trafAt[0] + 8, trafAt[0] + trafAt[1].size)
  const tfdt = trafAt && find(d, "tfdt", trafAt[0] + 8, trafAt[0] + trafAt[1].size)
  const trun = trafAt && find(d, "trun", trafAt[0] + 8, trafAt[0] + trafAt[1].size)
  if (!rate || !moofAt || !mfhd || !tfhd || !tfdt || !trun) return "a box is missing"
  if (mfhd[1].size < 16 || tfhd[1].size < 16 || tfdt[1].size < 20 || trun[1].size < 16 || d[tfdt[0] + 8] !== 1) return "a box is too short"
  const tfhdEnd = tfhd[0] + tfhd[1].size
  const trunEnd = trun[0] + trun[1].size
  // @step fragment
  const sequence = u32(d, mfhd[0] + 12) // @note mfhd: version and flags, then the fragment's sequence number.
  const hFlags = u32(d, tfhd[0] + 8) & 0xffffff
  const track = u32(d, tfhd[0] + 12)
  let p = tfhd[0] + 16
  if (hFlags & 0x1) p += 8 // @note The tfhd flags say which optional fields are present. Each one that is switched on takes its bytes, in this order.
  if (hFlags & 0x2) p += 4
  if (hFlags & 0x8 && p + 4 > tfhdEnd) return "a box is too short"
  const defaultDuration = hFlags & 0x8 ? u32(d, p) : 0
  const start = u32(d, tfdt[0] + 12) * 2 ** 32 + u32(d, tfdt[0] + 16) // @note tfdt version 1: the decode time of the first sample, as a 64-bit number of ticks.
  if (show) console.log(`fragment ${sequence}, track ${track}, first sample at ${start} ticks`)
  // @end
  // @step trun
  const tFlags = u32(d, trun[0] + 8) & 0xffffff
  const count = u32(d, trun[0] + 12)
  let q = trun[0] + 16
  if (q + 4 * (tFlags & 0x1) + 4 * ((tFlags >> 2) & 1) > trunEnd) return "a box is too short"
  const dataOffset = tFlags & 0x1 ? u32(d, q) | 0 : 0 // @note A signed number of bytes, counted from the start of the moof (when the tfhd says default-base-is-moof).
  if (tFlags & 0x1) q += 4
  if (tFlags & 0x4) q += 4
  const entry = [0x100, 0x200, 0x400, 0x800].filter((m) => tFlags & m).length * 4
  if (count * entry > trunEnd - q) return "sample count too large" // @note Check the count against the bytes that exist before looping on it.
  // @end
  // @step locate
  const sizes: number[] = []
  const durations: number[] = []
  for (let i = 0; i < count; i++) {
    let duration = defaultDuration
    let size = 0
    if (tFlags & 0x100) { duration = u32(d, q); q += 4 }
    if (tFlags & 0x200) { size = u32(d, q); q += 4 }
    if (tFlags & 0x400) q += 4
    if (tFlags & 0x800) q += 4
    sizes.push(size)
    durations.push(duration)
  }
  let offset = moofAt[0] + dataOffset // @note The first sample starts dataOffset bytes after the start of the moof, and each next one follows the one before.
  const total = sizes.reduce((a, b) => a + b, 0)
  if (offset < 0 || offset + total > d.length) return "data offset outside the file"
  let ticks = start
  sizes.forEach((size, i) => {
    if (show) console.log(`sample ${i}: ${size} bytes at ${offset}, starts ${((ticks * 1000) / rate).toFixed(1)} ms: ${text(d, offset, offset + size)}`)
    offset += size
    ticks += durations[i]
  })
  if (show) console.log(`fragment length: ${(((ticks - start) * 1000) / rate).toFixed(1)} ms`)
  return ""
  // @end
}

const first = readBox(file, 0, file.length) as Box
console.log(`first header: ${first.type}, size ${first.size}, header ${first.header} bytes`)
console.log("boxes")
walk(file, 0, file.length, 0, true)
console.log(`timescale: ${timescale(file)} ticks per second`)
samples(file, true)

// @step refuse
// The same readers on damaged copies. Each says why it stopped, and how many boxes it had read by then.
const set32 = (at: number, v: number) => (d: Uint8Array) => { d.set([v >>> 24, (v >>> 16) & 255, (v >>> 8) & 255, v & 255], at) }
const damaged: [string, (d: Uint8Array) => Uint8Array][] = [
  ["unchanged", (d) => d],
  ["ftyp size set to 4", (d) => (set32(0, 4)(d), d)],
  ["ftyp size set to 0", (d) => (set32(0, 0)(d), d)],
  ["moov size set to 16 million", (d) => (set32(20, 16000000)(d), d)],
  ["file cut after 21 bytes", (d) => d.slice(0, 21)],
  ["sample count set to 4 billion", (d) => (set32(196, 0xffffffff)(d), d)],
  ["data offset set to 5000", (d) => (set32(200, 5000)(d), d)],
]
console.log("damaged copies")
for (const [name, change] of damaged) {
  const d = change(Uint8Array.from(file))
  const [seen, why] = walk(d, 0, d.length, 0, false)
  const fail = why || samples(d, false)
  console.log(`  ${name.padEnd(30)}: ${fail || "ok"} (boxes seen: ${seen})`)
}
// @end
