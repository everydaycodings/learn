// An MP4 box walker and a fragment reader: every number in the "Inside an MP4" lesson comes from here.
// Checked against ffprobe in lib/__checks__/fmp4.check.ts. Written for hostile input: every read is bounds-checked,
// every box moves the cursor forward by at least 8 bytes, and nesting is capped, so a walk always ends.

export type Box = {
  type: string // four characters, one per byte (Latin-1)
  start: number // offset of the first header byte
  header: number // 8, or 16 when the size is written as a 64-bit "largesize"
  size: number // whole box, header included
  end: number // start + size
  big: boolean // size field was 1, real size in the 8 bytes after the type
  toEnd: boolean // size field was 0: the box runs to the end of its parent
}
export type Walk = { boxes: Box[]; error: string | null; errorAt: number }
export type Node = Box & { children: Node[] }
export type Tree = { nodes: Node[]; error: string | null; errorAt: number }

// Boxes whose payload is only other boxes. The rest are leaves (stsd, meta and udta are left as leaves on purpose).
export const CONTAINERS = ["moov", "trak", "mdia", "minf", "stbl", "dinf", "edts", "mvex", "moof", "traf", "mfra"]
// Boxes that begin with one byte of version and three bytes of flags after the header.
export const FULL_BOXES = ["mvhd", "tkhd", "mdhd", "hdlr", "vmhd", "smhd", "stsd", "stts", "stss", "stsc", "stsz", "stco", "co64", "mfhd", "tfhd", "tfdt", "trun", "trex", "tfra", "mfro"]
const MAX_DEPTH = 12 // real files nest about 6 deep; a cap keeps a hostile file from recursing without end

export class Mp4Error extends Error {}
const bad = (m: string): never => { throw new Mp4Error(m) }
const need = (b: Uint8Array, at: number, n: number, what: string) => {
  if (at < 0 || n < 0 || at + n > b.length) bad(`${what}: needs ${n} bytes at ${at}, the data has ${b.length}`)
}
export const u16 = (b: Uint8Array, o: number) => (b[o] << 8) | b[o + 1]
export const u32 = (b: Uint8Array, o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0
export const i32 = (b: Uint8Array, o: number) => u32(b, o) | 0
// 64-bit values are read as a number; above 2^53 they would lose digits, so those are refused.
export const u64 = (b: Uint8Array, o: number) => {
  const hi = u32(b, o)
  if (hi > 0x1fffff) bad("a 64-bit value above 2^53")
  return hi * 2 ** 32 + u32(b, o + 4)
}
const fourcc = (b: Uint8Array, o: number) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3])

// Read the boxes that sit side by side in b[start..end). Stops at the first box that cannot be right and says why.
export function readBoxes(b: Uint8Array, start = 0, end = b.length): Walk {
  const boxes: Box[] = []
  const stop = (at: number, error: string): Walk => ({ boxes, error, errorAt: at })
  if (start < 0 || end > b.length || start > end) return stop(start, "range outside the data")
  let p = start
  while (p < end) {
    if (end - p < 8) return stop(p, "header cut short")
    let size = u32(b, p)
    const type = fourcc(b, p + 4)
    let header = 8
    let big = false
    let toEnd = false
    if (size === 1) {
      if (end - p < 16) return stop(p, "header cut short")
      const hi = u32(b, p + 8)
      if (hi > 0x1fffff) return stop(p, "size past the end")
      size = hi * 2 ** 32 + u32(b, p + 12)
      header = 16
      big = true
    } else if (size === 0) {
      size = end - p
      toEnd = true
    }
    if (size < header) return stop(p, "size below the header")
    if (size > end - p) return stop(p, "size past the end")
    boxes.push({ type, start: p, header, size, end: p + size, big, toEnd })
    p += size
  }
  return { boxes, error: null, errorAt: -1 }
}

// The whole nesting: containers are opened, everything else is a leaf.
export function readTree(b: Uint8Array, start = 0, end = b.length, depth = 0): Tree {
  const w = readBoxes(b, start, end)
  const nodes: Node[] = []
  for (const x of w.boxes) {
    let children: Node[] = []
    if (CONTAINERS.includes(x.type)) {
      if (depth + 1 >= MAX_DEPTH) return { nodes, error: "boxes nested too deep", errorAt: x.start }
      const t = readTree(b, x.start + x.header, x.end, depth + 1)
      children = t.nodes
      if (t.error) return { nodes: [...nodes, { ...x, children }], error: t.error, errorAt: t.errorAt }
    }
    nodes.push({ ...x, children })
  }
  return { nodes, error: w.error, errorAt: w.errorAt }
}

export const child = (n: Node | undefined, type: string) => n?.children.find((c) => c.type === type)
export const flat = (nodes: Node[], depth = 0): { node: Node; depth: number }[] =>
  nodes.flatMap((n) => [{ node: n, depth }, ...flat(n.children, depth + 1)])

// Version and flags of a full box, and where its fields start.
export function fullHeader(b: Uint8Array, x: Box) {
  need(b, x.start + x.header, 4, x.type)
  if (x.size < x.header + 4) bad(`${x.type}: too short for version and flags`)
  const o = x.start + x.header
  return { version: b[o], flags: (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3], at: o + 4 }
}
const fields = (b: Uint8Array, x: Box, n: number) => {
  const h = fullHeader(b, x)
  if (h.at + n > x.end) bad(`${x.type}: too short, needs ${n} bytes after version and flags`)
  return h
}

// mdhd (media header): the timescale, in ticks per second, and the duration in ticks.
export function readMdhd(b: Uint8Array, x: Box) {
  const h = fields(b, x, 4)
  if (h.version === 1) { fields(b, x, 28); return { timescale: u32(b, h.at + 16), duration: u64(b, h.at + 20) } }
  if (h.version !== 0) bad(`mdhd version ${h.version}`)
  fields(b, x, 16)
  return { timescale: u32(b, h.at + 8), duration: u32(b, h.at + 12) }
}

// trex: defaults for the fragments of one track, set once in the init segment.
export function readTrex(b: Uint8Array, x: Box) {
  const h = fields(b, x, 20)
  return { trackId: u32(b, h.at), duration: u32(b, h.at + 8), size: u32(b, h.at + 12), flags: u32(b, h.at + 16) }
}
export const readMfhd = (b: Uint8Array, x: Box) => u32(b, fields(b, x, 4).at)
export const readTfdt = (b: Uint8Array, x: Box) => {
  const h = fields(b, x, 4)
  if (h.version === 1) { fields(b, x, 8); return u64(b, h.at) }
  return u32(b, h.at)
}

export const TFHD = { BASE_OFFSET: 0x1, DESC_INDEX: 0x2, DURATION: 0x8, SIZE: 0x10, FLAGS: 0x20, MOOF_BASE: 0x20000 }
export const TRUN = { DATA_OFFSET: 0x1, FIRST_FLAGS: 0x4, DURATION: 0x100, SIZE: 0x200, FLAGS: 0x400, CTO: 0x800 }

export type Tfhd = { trackId: number; flags: number; baseOffset?: number; duration?: number; size?: number; sampleFlags?: number }
export function readTfhd(b: Uint8Array, x: Box): Tfhd {
  const h = fields(b, x, 4)
  let p = h.at + 4
  const take = (on: number, n: number) => {
    if (!(h.flags & on)) return undefined
    if (p + n > x.end) bad("tfhd: too short for its flags")
    const v = n === 8 ? u64(b, p) : u32(b, p)
    p += n
    return v
  }
  const baseOffset = take(TFHD.BASE_OFFSET, 8)
  take(TFHD.DESC_INDEX, 4)
  const duration = take(TFHD.DURATION, 4)
  const size = take(TFHD.SIZE, 4)
  const sampleFlags = take(TFHD.FLAGS, 4)
  return { trackId: u32(b, h.at), flags: h.flags, baseOffset, duration, size, sampleFlags }
}

export type TrunSample = { duration?: number; size?: number; flags?: number; cto?: number }
export type Trun = { flags: number; dataOffset?: number; firstFlags?: number; samples: TrunSample[] }
export function readTrun(b: Uint8Array, x: Box): Trun {
  const h = fields(b, x, 4)
  const count = u32(b, h.at)
  let p = h.at + 4
  const f = h.flags
  const grab = (on: number) => {
    if (!(f & on)) return undefined
    if (p + 4 > x.end) bad("trun: too short for its flags")
    p += 4
    return p - 4
  }
  const o1 = grab(TRUN.DATA_OFFSET)
  const o2 = grab(TRUN.FIRST_FLAGS)
  const entry = [TRUN.DURATION, TRUN.SIZE, TRUN.FLAGS, TRUN.CTO].filter((m) => f & m).length * 4
  // A count of 4 billion with no bytes behind it must fail here, before any loop or allocation.
  if (count * entry > x.end - p) bad("sample count too large")
  const samples: TrunSample[] = []
  for (let i = 0; i < count; i++) {
    const s: TrunSample = {}
    if (f & TRUN.DURATION) { s.duration = u32(b, p); p += 4 }
    if (f & TRUN.SIZE) { s.size = u32(b, p); p += 4 }
    if (f & TRUN.FLAGS) { s.flags = u32(b, p); p += 4 }
    if (f & TRUN.CTO) { s.cto = h.version === 0 ? u32(b, p) : i32(b, p); p += 4 }
    samples.push(s)
  }
  return { flags: f, dataOffset: o1 === undefined ? undefined : i32(b, o1), firstFlags: o2 === undefined ? undefined : u32(b, o2), samples }
}

export type Sample = {
  track: number
  index: number // position in the fragment, from 0
  offset: number // where its bytes start in the file
  size: number
  dts: number // decode time in ticks of its track's timescale
  duration: number
  sync: boolean // can playback start here
  inMdat: boolean // its bytes lie inside the mdat that follows the moof
}
export type Fragment = { sequence: number; moof: Node; mdat: Box | null; samples: Sample[] }
export type Movie = { top: Box[]; timescales: Record<number, number>; fragments: Fragment[]; error: string | null; errorAt: number }

const NON_SYNC = 0x10000 // bit 16 of a sample's flags: sample_is_non_sync_sample

// Everything a player needs from an init segment and the media segments after it (or from one file holding both).
// ponytail: handles one data offset per trun and the default-base-is-moof layout (and an explicit base offset); the old
// "base is the end of the previous traf's data" rule for several trafs without that flag is not followed.
export function readMovie(b: Uint8Array): Movie {
  const t = readTree(b)
  const movie: Movie = { top: t.nodes, timescales: {}, fragments: [], error: t.error, errorAt: t.errorAt }
  try {
    const trexes: Record<number, ReturnType<typeof readTrex>> = {}
    // Like the lesson's listing, look for trak and trex boxes wherever the walk found them, not only inside a moov.
    const boxes = flat(t.nodes).map((x) => x.node)
    for (const trak of boxes.filter((n) => n.type === "trak")) {
      const tkhd = child(trak, "tkhd")
      const mdhd = child(child(trak, "mdia"), "mdhd")
      if (!tkhd || !mdhd) continue
      const h = fields(b, tkhd, 4)
      const idAt = h.at + (h.version === 1 ? 16 : 8)
      if (idAt + 4 > tkhd.end) bad("tkhd: too short for a track id")
      movie.timescales[u32(b, idAt)] = readMdhd(b, mdhd).timescale
    }
    for (const x of boxes.filter((n) => n.type === "trex")) {
      const r = readTrex(b, x)
      trexes[r.trackId] = r
    }
    for (let i = 0; i < t.nodes.length; i++) {
      const moof = t.nodes[i]
      if (moof.type !== "moof") continue
      const next = t.nodes[i + 1]
      const mdat = next && next.type === "mdat" ? next : null
      const frag: Fragment = { sequence: readMfhd(b, child(moof, "mfhd") ?? bad("a box is missing")), moof, mdat, samples: [] }
      for (const traf of moof.children.filter((c) => c.type === "traf")) {
        const tfhd = readTfhd(b, child(traf, "tfhd") ?? bad("a box is missing"))
        const tfdt = child(traf, "tfdt")
        const def = trexes[tfhd.trackId]
        let time = tfdt ? readTfdt(b, tfdt) : 0
        let cursor = tfhd.baseOffset ?? moof.start
        let index = 0
        for (const tr of traf.children.filter((c) => c.type === "trun")) {
          const run = readTrun(b, tr)
          if (run.dataOffset !== undefined) cursor = (tfhd.baseOffset ?? moof.start) + run.dataOffset
          run.samples.forEach((s, k) => {
            const size = s.size ?? tfhd.size ?? def?.size ?? bad("sample without a size")
            const duration = s.duration ?? tfhd.duration ?? def?.duration ?? bad("sample without a duration")
            const flags = s.flags ?? (k === 0 ? run.firstFlags : undefined) ?? tfhd.sampleFlags ?? def?.flags ?? 0
            if (cursor < 0 || cursor + size > b.length) bad("data offset outside the file")
            frag.samples.push({
              track: tfhd.trackId, index, offset: cursor, size, dts: time, duration, sync: !(flags & NON_SYNC),
              inMdat: !!mdat && cursor >= mdat.start + mdat.header && cursor + size <= mdat.end,
            })
            cursor += size
            time += duration
            index++
          })
        }
      }
      movie.fragments.push(frag)
    }
  } catch (e) {
    if (!(e instanceof Mp4Error)) throw e
    movie.error = movie.error ?? e.message
  }
  return movie
}

// The sample table of a plain (not fragmented) MP4: where each sample is, how big, how long. stbl is the node of that box.
export type Table = { sizes: number[]; durations: number[]; offsets: number[] }
export function readSampleTable(b: Uint8Array, stbl: Node): Table {
  const pick = (t: string) => child(stbl, t) ?? bad("a box is missing")
  const stsz = fields(b, pick("stsz"), 12)
  const count = u32(b, stsz.at + 4)
  const sizeEnd = pick("stsz").end
  if (count > 1 << 24) bad("too many samples")
  const constant = u32(b, stsz.at)
  if (!constant && count * 4 > sizeEnd - (stsz.at + 8)) bad("sample count too large")
  const sizes = Array.from({ length: count }, (_, i) => (constant || u32(b, stsz.at + 8 + 4 * i)))
  const stts = fields(b, pick("stts"), 8)
  const runs = u32(b, stts.at)
  if (runs * 8 > pick("stts").end - (stts.at + 4)) bad("sample count too large")
  const durations: number[] = []
  for (let r = 0; r < runs && durations.length < count; r++) {
    const n = u32(b, stts.at + 4 + 8 * r)
    const delta = u32(b, stts.at + 8 + 8 * r)
    for (let k = 0; k < n && durations.length < count; k++) durations.push(delta)
  }
  const stsc = fields(b, pick("stsc"), 8)
  const groups = u32(b, stsc.at)
  if (groups * 12 > pick("stsc").end - (stsc.at + 4)) bad("sample count too large")
  const co = child(stbl, "stco") ?? pick("co64")
  const wide = co.type === "co64"
  const cof = fields(b, co, 8)
  const chunks = u32(b, cof.at)
  if (chunks * (wide ? 8 : 4) > co.end - (cof.at + 4)) bad("sample count too large")
  const offsets: number[] = []
  for (let c = 0; c < chunks && offsets.length < count; c++) {
    let per = 0
    for (let g = 0; g < groups; g++) if (u32(b, stsc.at + 4 + 12 * g) <= c + 1) per = u32(b, stsc.at + 8 + 12 * g)
    let at = wide ? u64(b, cof.at + 4 + 8 * c) : u32(b, cof.at + 4 + 4 * c)
    for (let k = 0; k < per && offsets.length < count; k++) {
      offsets.push(at)
      at += sizes[offsets.length - 1]
    }
  }
  return { sizes, durations, offsets }
}

// Why a movie cannot be played, or null. A reader needs a timescale and at least one fragment, as the lesson's listing does.
export const whyNot = (m: Movie) => m.error ?? (m.fragments.length && Object.keys(m.timescales).length ? null : "a box is missing")

// Time in milliseconds for a count of ticks. Keep durations as ticks while adding; convert once at the end.
export const ticksToMs = (ticks: number, timescale: number) => (ticks * 1000) / timescale

// ---- building, for the lesson's toy segment and for tests ----
const cat = (...p: Uint8Array[]) => {
  const out = new Uint8Array(p.reduce((n, x) => n + x.length, 0))
  let o = 0
  for (const x of p) { out.set(x, o); o += x.length }
  return out
}
export const be32 = (n: number) => Uint8Array.of(n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255)
export const be64 = (n: number) => cat(be32(Math.floor(n / 2 ** 32)), be32(n >>> 0))
export const ascii = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0))
export const box = (type: string, ...payload: Uint8Array[]) => {
  const body = cat(...payload)
  return cat(be32(8 + body.length), ascii(type), body)
}
export const fullBox = (type: string, version: number, flags: number, ...payload: Uint8Array[]) =>
  box(type, Uint8Array.of(version, (flags >> 16) & 255, (flags >> 8) & 255, flags & 255), ...payload)
export const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")
export const fromHex = (h: string) => Uint8Array.from(h.match(/../g) ?? [], (x) => parseInt(x, 16))

// The toy file used by the lesson's listing: the boxes a player reads for three frames of "Lighthouse", cut down to
// ftyp, a movie header with only the timescale, one unknown box (free), one fragment with three samples, and their bytes.
export const TOY_TIMESCALE = 90000
export const TOY_SEQUENCE = 4
export const TOY_START = 540000 // 6 seconds, in ticks of 1/90000 s
export const TOY_DURATION = 3000 // 1/30 s
export const TOY_FRAMES = ["I:lamp-off", "P:beam-left", "P:beam-right"]
export function toyFile(): Uint8Array {
  const frames = TOY_FRAMES.map(ascii)
  const ftyp = box("ftyp", ascii("iso5"), be32(0), ascii("iso5"))
  const mdhd = fullBox("mdhd", 0, 0, be32(0), be32(0), be32(TOY_TIMESCALE), be32(0), be32(0x55c40000))
  const tkhd = fullBox("tkhd", 0, 3, be32(0), be32(0), be32(1))
  const moov = box("moov", box("trak", tkhd, box("mdia", mdhd)))
  const free = box("free", ascii("pad!"))
  const tfhd = fullBox("tfhd", 0, TFHD.MOOF_BASE | TFHD.DURATION, be32(1), be32(TOY_DURATION))
  const tfdt = fullBox("tfdt", 1, 0, be64(TOY_START))
  const trunAt = (offset: number) =>
    fullBox("trun", 0, TRUN.DATA_OFFSET | TRUN.SIZE, be32(frames.length), be32(offset), ...frames.map((f) => be32(f.length)))
  const moofAt = (offset: number) => box("moof", fullBox("mfhd", 0, 0, be32(TOY_SEQUENCE)), box("traf", tfhd, tfdt, trunAt(offset)))
  const moofSize = moofAt(0).length
  return cat(ftyp, moov, free, moofAt(moofSize + 8), box("mdat", ...frames))
}

// The seven copies of the toy file that the lesson's listing damages, and what a reader makes of each. Same words as the listing.
const set32 = (d: Uint8Array, at: number, v: number) => { d.set(be32(v), at); return d }
export const DAMAGES: [string, (d: Uint8Array) => Uint8Array][] = [
  ["unchanged", (d) => d],
  ["ftyp size set to 4", (d) => set32(d, 0, 4)],
  ["ftyp size set to 0", (d) => set32(d, 0, 0)],
  ["moov size set to 16 million", (d) => set32(d, 20, 16000000)],
  ["file cut after 21 bytes", (d) => d.slice(0, 21)],
  ["sample count set to 4 billion", (d) => set32(d, 196, 0xffffffff)],
  ["data offset set to 5000", (d) => set32(d, 200, 5000)],
]
export function damaged() {
  return DAMAGES.map(([name, change]) => {
    const d = change(toyFile())
    const t = readTree(d)
    const m = readMovie(d)
    return { name, why: whyNot(m) ?? "ok", seen: flat(t.nodes).length }
  })
}
