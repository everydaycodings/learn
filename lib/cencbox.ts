// Common Encryption ('cenc' scheme, AES-128 in counter mode) boxes, written for teaching: pssh, sinf/tenc, senc, saiz/saio,
// and the sample decryption itself. Block encryption comes from lib/aes.ts. Not constant-time, not for production.
// Box layouts follow what ffmpeg 6.1 writes and reads (libavformat/movenccenc.c, mov.c) and the W3C "cenc" initialization
// data format note; ISO/IEC 23001-7 itself is paywalled and was not opened. See cencbox.check.ts for where each value comes from.
import { encrypt, toHex as hex, type Bytes } from "./aes.ts"

export type { Bytes }

// --- the running example (made up for this course) ---------------------------------------------------------------
export const KID = "7c745cac571cf7d74128e25c83c9a84e"
export const KEY = "8a2f2a112c8b2bb32350df1dc6e93ae1"

export const toHex = hex
export const fromHex = (h: string): Bytes => (h.replace(/[\s-]/g, "").match(/../g) ?? []).map((x) => parseInt(x, 16))
export const ascii = (s: string): Bytes => Array.from(s, (c) => c.charCodeAt(0))
export const text = (b: Bytes): string => String.fromCharCode(...b)
export const u16 = (n: number): Bytes => [(n >>> 8) & 255, n & 255]
export const u32 = (n: number): Bytes => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
const rd16 = (b: Bytes, o: number) => (b[o] << 8) | b[o + 1]
const rd32 = (b: Bytes, o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0

// --- system IDs: DASH-IF content protection identifiers, https://dashif.org/identifiers/content_protection/ -------
export const COMMON_SYSTEM_ID = "1077efec-c0b2-4d02-ace3-3c1e52e2fb4b"
export const SYSTEMS = [
  { id: "common", name: "Clear Key (common)", systemId: COMMON_SYSTEM_ID },
  { id: "widevine", name: "Widevine", systemId: "edef8ba9-79d6-4ace-a3c8-27dcd51d21ed" },
  { id: "playready", name: "PlayReady", systemId: "9a04f079-9840-4286-ab92-e65be0885f95" },
] as const

// --- boxes -------------------------------------------------------------------------------------------------------
export function box(type: string, ...parts: Bytes[]): Bytes {
  const body = parts.flat()
  return [...u32(8 + body.length), ...ascii(type), ...body]
}
export const fullBox = (type: string, version: number, flags: number, ...parts: Bytes[]): Bytes =>
  box(type, [version, (flags >>> 16) & 255, (flags >>> 8) & 255, flags & 255], ...parts)

export type BoxInfo = { type: string; start: number; size: number; payload: number; end: number }

/** The boxes laid end to end in b[start, end). Sizes below 8, past the end, or 0 / 1 (to-the-end and 64-bit sizes, left out here) throw. */
export function readBoxes(b: Bytes, start = 0, end = b.length): BoxInfo[] {
  const out: BoxInfo[] = []
  let o = start
  while (o < end) {
    if (end - o < 8) throw new Error(`${end - o} bytes left, too few for a box header`)
    const size = rd32(b, o)
    if (size < 8) throw new Error(`box at ${o} has size ${size}; sizes 0 and 1 are not supported here`)
    if (o + size > end) throw new Error(`box at ${o} says ${size} bytes but only ${end - o} are left`)
    out.push({ type: text(b.slice(o + 4, o + 8)), start: o, size, payload: o + 8, end: o + size })
    o += size
  }
  return out
}
export const CONTAINERS = ["moov", "trak", "mdia", "minf", "stbl", "moof", "traf", "sinf", "schi", "mvex"]

/** Every box in b, children after their parent, as a flat list with depth. */
export function walkBoxes(b: Bytes, start = 0, end = b.length, depth = 0): (BoxInfo & { depth: number })[] {
  return readBoxes(b, start, end).flatMap((x) => [{ ...x, depth }, ...(CONTAINERS.includes(x.type) ? walkBoxes(b, x.payload, x.end, depth + 1) : [])])
}

// --- pssh: Protection System Specific Header ----------------------------------------------------------------------
export type Pssh = { version: number; systemId: string; kids: string[]; data: Bytes }
const uuidBytes = (s: string) => fromHex(s)
const uuidText = (b: Bytes) => { const h = toHex(b); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}` }

export function buildPssh(p: Pssh): Bytes {
  return fullBox("pssh", p.version, 0, uuidBytes(p.systemId), p.version === 1 ? [...u32(p.kids.length), ...p.kids.flatMap(fromHex)] : [], u32(p.data.length), p.data)
}
/** b is one whole pssh box. */
export function parsePssh(b: Bytes): Pssh {
  const [x] = readBoxes(b)
  if (!x || x.type !== "pssh" || x.end !== b.length) throw new Error("not exactly one pssh box")
  let o = x.payload
  const version = b[o]
  if (version > 1) throw new Error(`pssh version ${version} is not 0 or 1`)
  o += 4
  const systemId = uuidText(b.slice(o, o + 16)); o += 16
  const kids: string[] = []
  if (version === 1) {
    const n = rd32(b, o); o += 4
    if (o + 16 * n + 4 > x.end) throw new Error(`pssh lists ${n} key IDs but the box is too short`)
    for (let i = 0; i < n; i++, o += 16) kids.push(toHex(b.slice(o, o + 16)))
  }
  const size = rd32(b, o); o += 4
  if (o + size !== x.end) throw new Error(`pssh data size is ${size} but ${x.end - o} bytes are left`)
  return { version, systemId, kids, data: b.slice(o, x.end) }
}

// --- sinf: frma, schm, schi/tenc ------------------------------------------------------------------------------------
export type Tenc = { isProtected: number; ivSize: number; kid: string }
export const buildTenc = (t: Tenc): Bytes => fullBox("tenc", 0, 0, [0, 0, t.isProtected, t.ivSize], fromHex(t.kid))
/** b is the tenc payload after the box header. Version 1 (pattern) is left to the next lesson. */
export function parseTenc(b: Bytes): Tenc {
  if (b.length < 24) throw new Error(`tenc is ${b.length} bytes, needs 24`)
  if (b[0] !== 0) throw new Error(`tenc version ${b[0]} (pattern encryption) is not handled here`)
  const ivSize = b[7]
  if (ivSize !== 0 && ivSize !== 8 && ivSize !== 16) throw new Error(`per-sample IV size ${ivSize} is not 0, 8 or 16`)
  return { isProtected: b[6], ivSize, kid: toHex(b.slice(8, 24)) }
}
export const buildSinf = (format: string, t: Tenc, scheme = "cenc"): Bytes =>
  box("sinf", box("frma", ascii(format)), fullBox("schm", 0, 0, ascii(scheme), u32(0x00010000)), box("schi", buildTenc(t)))
export function parseSinf(b: Bytes): { format: string; scheme: string; tenc: Tenc } {
  const [s] = readBoxes(b)
  const kids = readBoxes(b, s.payload, s.end)
  const get = (t: string) => { const k = kids.find((x) => x.type === t); if (!k) throw new Error(`sinf has no ${t}`); return k }
  const frma = get("frma"), schm = get("schm"), schi = get("schi")
  const tenc = readBoxes(b, schi.payload, schi.end).find((x) => x.type === "tenc")
  if (!tenc) throw new Error("schi has no tenc")
  return { format: text(b.slice(frma.payload, frma.end)), scheme: text(b.slice(schm.payload + 4, schm.payload + 8)), tenc: parseTenc(b.slice(tenc.payload, tenc.end)) }
}

// --- senc: per-sample IVs and subsamples ----------------------------------------------------------------------------
export type Subsample = { clear: number; prot: number }
export type SencEntry = { iv: Bytes; subsamples: Subsample[] | null }

export function buildSenc(entries: SencEntry[]): Bytes {
  const withSub = entries.length > 0 && entries[0].subsamples !== null
  const body = entries.flatMap((e) => [...e.iv, ...(e.subsamples ? [...u16(e.subsamples.length), ...e.subsamples.flatMap((s) => [...u16(s.clear), ...u32(s.prot)])] : [])])
  return fullBox("senc", 0, withSub ? 2 : 0, u32(entries.length), body)
}
/**
 * b is one whole senc box. ivSize comes from tenc and sampleSizes from the track's sample list (trun or stsz): senc does not
 * carry either. Every inconsistency throws, with the message the listings print.
 */
export function readSenc(b: Bytes, ivSize: number, sampleSizes: number[]): SencEntry[] {
  const [x] = readBoxes(b)
  if (!x || x.type !== "senc" || x.end !== b.length) throw new Error("not exactly one senc box")
  const withSub = (b[x.payload + 3] & 2) !== 0
  const count = rd32(b, x.payload + 4)
  if (count !== sampleSizes.length) throw new Error(`senc has ${count} entries but the track has ${sampleSizes.length} samples`)
  let o = x.payload + 8
  const need = (n: number, i: number) => { if (o + n > x.end) throw new Error(`sample ${i}: senc ends ${o + n - x.end} bytes too early`) }
  const entries: SencEntry[] = []
  for (let i = 0; i < count; i++) {
    need(ivSize, i)
    const iv = b.slice(o, o + ivSize); o += ivSize
    let subsamples: Subsample[] | null = null
    if (withSub) {
      need(2, i)
      const n = rd16(b, o); o += 2
      need(6 * n, i)
      subsamples = []
      for (let k = 0; k < n; k++, o += 6) subsamples.push({ clear: rd16(b, o), prot: rd32(b, o + 2) })
      const total = subsamples.reduce((a, s) => a + s.clear + s.prot, 0)
      if (total !== sampleSizes[i]) throw new Error(`sample ${i}: subsamples cover ${total} bytes, sample is ${sampleSizes[i]} bytes`)
    }
    entries.push({ iv, subsamples })
  }
  if (o !== x.end) throw new Error(`${x.end - o} bytes left over after ${count} samples (is the IV size ${ivSize} right?)`)
  return entries
}

// --- saiz / saio -----------------------------------------------------------------------------------------------------
/** Sizes of each sample's auxiliary info: what senc takes per entry. */
export const sencEntrySize = (e: SencEntry, ivSize: number) => ivSize + (e.subsamples ? 2 + 6 * e.subsamples.length : 0)
export function buildSaiz(entries: SencEntry[], ivSize: number): Bytes {
  const sizes = entries.map((e) => sencEntrySize(e, ivSize))
  return fullBox("saiz", 0, 0, [0], u32(sizes.length), sizes)
}
export const buildSaio = (offset: number): Bytes => fullBox("saio", 0, 0, u32(1), u32(offset))
export function parseSaiz(b: Bytes): number[] {
  const [x] = readBoxes(b)
  const def = b[x.payload + 4], n = rd32(b, x.payload + 5)
  return def ? Array(n).fill(def) : Array.from(b.slice(x.payload + 9, x.payload + 9 + n))
}
export const parseSaio = (b: Bytes): number => rd32(b, readBoxes(b)[0].payload + 8)

// --- AES-CTR, the 'cenc' scheme ---------------------------------------------------------------------------------------
/** The 16-byte block that AES encrypts to make keystream block n: the IV (8 or 16 bytes), zero-padded to 16, plus n in the low 64 bits (or all 128 for a 16-byte IV). */
export function counterBlock(iv: Bytes, n: number): Bytes {
  const c = [...iv, ...Array(16 - iv.length).fill(0)]
  const low = iv.length === 16 ? 0 : 8
  let carry = n
  for (let i = 15; i >= low && carry > 0; i--) { const v = c[i] + (carry % 256); c[i] = v & 255; carry = Math.floor(carry / 256) + (v >> 8) }
  return c
}
const keyBytes = (key: string | Bytes) => (typeof key === "string" ? fromHex(key) : key)
/** Keystream bytes from position `from`, `length` of them: AES(key, counter block) for each 16-byte block. */
export function keystream(key: string | Bytes, iv: Bytes, from: number, length: number): Bytes {
  const k = keyBytes(key), out: Bytes = []
  for (let n = Math.floor(from / 16); out.length < length + (from % 16); n++) out.push(...encrypt(counterBlock(iv, n), k))
  return out.slice(from % 16, from % 16 + length)
}
/** The ranges [start, end) of a sample that are encrypted. No subsamples means the whole sample. */
export function protectedRanges(size: number, subsamples: Subsample[] | null): [number, number][] {
  if (!subsamples) return [[0, size]]
  const out: [number, number][] = []
  let o = 0
  for (const s of subsamples) { out.push([o + s.clear, o + s.clear + s.prot]); o += s.clear + s.prot }
  return out
}
/** Where subsample k's protected bytes start in the keystream, as [block, byte in block]: the protected bytes before it, counted straight through. */
export function keystreamStart(subsamples: Subsample[], k: number): [number, number] {
  const before = subsamples.slice(0, k).reduce((a, s) => a + s.prot, 0)
  return [Math.floor(before / 16), before % 16]
}
/** Encrypt or decrypt one sample (counter mode is its own inverse). The keystream runs on across the protected ranges. */
export function cencSample(sample: Bytes, key: string | Bytes, e: SencEntry): Bytes {
  const ranges = protectedRanges(sample.length, e.subsamples)
  const total = ranges.reduce((a, [s, t]) => a + t - s, 0)
  const ks = keystream(key, e.iv, 0, total)
  const out = sample.slice()
  let used = 0
  for (const [s, t] of ranges) for (let i = s; i < t; i++) out[i] ^= ks[used++]
  return out
}
/** The wrong way, kept for the lab: the counter restarts at zero in every subsample. */
export function cencSampleRestart(sample: Bytes, key: string | Bytes, e: SencEntry): Bytes {
  const out = sample.slice()
  for (const [s, t] of protectedRanges(sample.length, e.subsamples)) { const ks = keystream(key, e.iv, 0, t - s); for (let i = s; i < t; i++) out[i] ^= ks[i - s] }
  return out
}

// --- the toy film: three samples of two NAL units each ------------------------------------------------------------------
// A NAL unit is a 4-byte length, one header byte, then the payload. Only the payload is protected. The "payloads" are plain
// text so that a decrypted sample can be read. They stand in for compressed video.
export const FRAMES: { header: number; words: string }[][] = [
  [{ header: 0x65, words: "the lamp turns slowly" }, { header: 0x41, words: "one flash every 10s" }],
  [{ header: 0x41, words: "keeper climbs 92 steps" }, { header: 0x41, words: "gulls leave the rock" }],
  [{ header: 0x41, words: "fog rolls in from sea" }, { header: 0x41, words: "the horn sounds twice" }],
]
export const IV0 = "9f3b7a1c52d0e468"
/** Each sample gets the previous IV plus one. ffmpeg does the same; the standard only asks that IVs never repeat under one key. */
export const ivFor = (i: number): Bytes => { const b = fromHex(IV0); let c = i; for (let k = 7; k >= 0 && c > 0; k--) { const v = b[k] + c; b[k] = v & 255; c = v >> 8 } return b }

export function clearSample(nals: { header: number; words: string }[]): { bytes: Bytes; subsamples: Subsample[] } {
  const bytes: Bytes = [], subsamples: Subsample[] = []
  for (const n of nals) {
    const body = ascii(n.words)
    bytes.push(...u32(1 + body.length), n.header, ...body)
    subsamples.push({ clear: 5, prot: body.length })
  }
  return { bytes, subsamples }
}
export const CLEAR = FRAMES.map(clearSample)
export const ENTRIES: SencEntry[] = CLEAR.map((s, i) => ({ iv: ivFor(i), subsamples: s.subsamples }))
export const ENCRYPTED = CLEAR.map((s, i) => cencSample(s.bytes, KEY, ENTRIES[i]))
export const SIZES = CLEAR.map((s) => s.bytes.length)

export const PSSH_COMMON = buildPssh({ version: 1, systemId: COMMON_SYSTEM_ID, kids: [KID], data: [] })
/** An opaque data blob for a made-up system: the lesson never builds a real vendor's payload. */
export const TOY_SYSTEM_ID = "5e1f0a7c-3d42-4b9e-8c11-2a6f90d4b7e3"
export const PSSH_TOY = buildPssh({ version: 0, systemId: TOY_SYSTEM_ID, kids: [], data: ascii("toy:lighthouse") })
export const TENC: Tenc = { isProtected: 1, ivSize: 8, kid: KID }
export const SINF = buildSinf("avc1", TENC)
export const SENC = buildSenc(ENTRIES)

/** A media segment: moof (mfhd, traf: tfhd, tfdt, trun, saiz, saio, senc) then mdat, offsets worked out in two passes. */
export function buildFragment(samples: Bytes[], entries: SencEntry[], ivSize: number): { bytes: Bytes; sencStart: number; mdatStart: number } {
  const mk = (dataOffset: number, saioOffset: number) => {
    const trun = fullBox("trun", 0, 0x000201, u32(samples.length), u32(dataOffset), samples.flatMap((s) => u32(s.length)))
    const traf = box("traf", fullBox("tfhd", 0, 0x020000, u32(1)), fullBox("tfdt", 0, 0, u32(0)), trun, buildSaiz(entries, ivSize), buildSaio(saioOffset), buildSenc(entries))
    return box("moof", fullBox("mfhd", 0, 0, u32(1)), traf)
  }
  const size = mk(0, 0).length
  const probe = mk(size + 8, 0)
  const trafInfo = walkBoxes(probe).find((x) => x.type === "senc")!
  const saioOffset = trafInfo.payload + 8 // the first IV: after version, flags and the entry count; measured from the start of the moof
  const moof = mk(size + 8, saioOffset)
  const mdat = box("mdat", samples.flat())
  return { bytes: [...moof, ...mdat], sencStart: trafInfo.start, mdatStart: moof.length }
}
export const FRAGMENT = buildFragment(ENCRYPTED, ENTRIES, 8)

/** Pull the samples of a media segment back out with trun, then decrypt with senc: what a player does before decoding. */
export function decryptFragment(file: Bytes, key: string | Bytes, ivSize: number): Bytes[] {
  const all = walkBoxes(file)
  const trun = all.find((x) => x.type === "trun"), senc = all.find((x) => x.type === "senc"), moof = all.find((x) => x.type === "moof")
  if (!trun || !senc || !moof) throw new Error("no moof with trun and senc")
  const n = rd32(file, trun.payload + 4), dataOffset = rd32(file, trun.payload + 8)
  const sizes = Array.from({ length: n }, (_, i) => rd32(file, trun.payload + 12 + 4 * i))
  const entries = readSenc(file.slice(senc.start, senc.end), ivSize, sizes)
  let o = moof.start + dataOffset
  return sizes.map((s, i) => { const part = file.slice(o, o + s); o += s; return cencSample(part, key, entries[i]) })
}

// --- the labs' malformed senc boxes ---------------------------------------------------------------------------------------
export type Fault = { id: string; label: string; senc: Bytes; ivSize: number; sizes: number[] }
const bad = (entries: SencEntry[]) => buildSenc(entries)
export const FAULTS: Fault[] = [
  { id: "good", label: "A correct senc", senc: SENC, ivSize: 8, sizes: SIZES },
  { id: "sizes", label: "Subsample sizes that do not add up", senc: bad(ENTRIES.map((e, i) => (i === 1 ? { ...e, subsamples: [{ clear: 5, prot: 21 }, { clear: 5, prot: 18 }] } : e))), ivSize: 8, sizes: SIZES },
  { id: "iv", label: "tenc says 16-byte IVs, senc holds 8-byte ones", senc: SENC, ivSize: 16, sizes: SIZES },
  { id: "count", label: "Two entries for three samples", senc: bad(ENTRIES.slice(0, 2)), ivSize: 8, sizes: SIZES },
  { id: "cut", label: "Cut off in the middle of an entry", senc: (() => { const s = SENC.slice(0, SENC.length - 7); s.splice(0, 4, ...u32(s.length)); return s })(), ivSize: 8, sizes: SIZES },
]
export function tryRead(f: Fault): string {
  try { readSenc(f.senc, f.ivSize, f.sizes); return "ok" } catch (e) { return (e as Error).message }
}
