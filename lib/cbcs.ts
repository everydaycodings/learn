// The 'cbcs' scheme of Common Encryption: AES-128 in CBC mode, applied as a pattern (crypt_byte_block blocks encrypted, then
// skip_byte_block blocks left clear) inside each subsample, with the CBC chain restarting at the IV at the start of each subsample.
// Written for teaching, on top of lib/cencbox.ts (boxes) and lib/modes.ts (AES-CBC). Not constant-time, not for production.
// Sources of each rule are named in cbcs.check.ts: ffmpeg 6.1 libavformat/mov.c (read from source and run), Chromium's
// media/cdm/cbcs_decryptor.cc (which quotes ISO/IEC 23001-7:2016 sections 9.6.1 and 10.4.2), Apple's HLS Sample Encryption note.
// ISO/IEC 23001-7 itself is paywalled and was not opened.
import { cbc, cbcDecrypt } from "./modes.ts"
import { CLEAR, KEY, KID, box, fromHex, fullBox, ascii, toHex, u32, FRAMES, type Bytes, type Subsample, type SencEntry, readSenc, walkBoxes, buildFragment, text } from "./cencbox.ts"

export { KEY, KID, CLEAR, FRAMES, ascii, toHex, fromHex, text, type Bytes, type Subsample }

/** The constant IV of the running example (16 bytes, made up). One IV for every sample in the track: it lives in tenc, not in senc. */
export const CONST_IV = fromHex("6c0e4b9d27a5f1830be2d4c7a951368f")

export type Pattern = { crypt: number; skip: number }
export const VIDEO_PATTERN: Pattern = { crypt: 1, skip: 9 }
/** The pattern byte of tenc version 1: crypt in the high 4 bits, skip in the low 4 bits. */
export const patternByte = (p: Pattern): number => (p.crypt << 4) | p.skip
export const patternOf = (b: number): Pattern => ({ crypt: b >> 4, skip: b & 15 })

// --- tenc version 1 ---------------------------------------------------------------------------------------------------
export type Tenc1 = { crypt: number; skip: number; isProtected: number; ivSize: number; kid: string; constantIv: Bytes | null }
export function buildTenc1(t: Tenc1): Bytes {
  const constant = t.isProtected === 1 && t.ivSize === 0
  return fullBox("tenc", 1, 0, [0, patternByte(t), t.isProtected, t.ivSize], fromHex(t.kid), constant ? [t.constantIv!.length, ...t.constantIv!] : [])
}
/** b is the tenc payload after the 8-byte box header. Every inconsistency throws. */
export function parseTenc1(b: Bytes): Tenc1 {
  if (b.length < 24) throw new Error(`tenc is ${b.length} bytes, needs at least 24`)
  const version = b[0]
  if (version > 1) throw new Error(`tenc version ${version} is not 0 or 1`)
  if (version === 0 && b[5] !== 0) throw new Error("tenc version 0 has a pattern byte; patterns need version 1")
  const ivSize = b[7]
  if (ivSize !== 0 && ivSize !== 8 && ivSize !== 16) throw new Error(`per-sample IV size ${ivSize} is not 0, 8 or 16`)
  const { crypt, skip } = patternOf(b[5])
  const t: Tenc1 = { crypt, skip, isProtected: b[6], ivSize, kid: toHex(b.slice(8, 24)), constantIv: null }
  const rest = b.slice(24)
  if (t.isProtected === 1 && ivSize === 0) {
    if (rest.length < 1) throw new Error("per-sample IV size is 0 but there is no constant IV size")
    const n = rest[0]
    if (n !== 8 && n !== 16) throw new Error(`constant IV size ${n} is not 8 or 16`)
    if (rest.length !== 1 + n) throw new Error(`constant IV size is ${n} but ${rest.length - 1} IV bytes follow`)
    t.constantIv = rest.slice(1)
  } else if (rest.length > 0) throw new Error(`${rest.length} unexpected bytes after the key ID`)
  return t
}
export const TENC1: Tenc1 = { ...VIDEO_PATTERN, isProtected: 1, ivSize: 0, kid: KID, constantIv: CONST_IV }

// --- the pattern -------------------------------------------------------------------------------------------------------
/**
 * The encrypted runs [start, end) inside one protected range of `size` bytes. Only whole 16-byte blocks are ever encrypted: a
 * partial block at the end stays clear, and a last run shorter than crypt blocks is encrypted for the whole blocks it has.
 * Pattern 0:0 means no pattern: every whole block (this is how Chromium reads ISO/IEC 23001-7 9.6.1; ffmpeg refuses 0:0
 * when there are subsamples, and so does `checkCbcs` below).
 */
export function cbcsRuns(size: number, p: Pattern): [number, number][] {
  if (!Number.isInteger(size) || size < 0) throw new Error(`protected size ${size} is not a size`)
  const { crypt, skip } = p
  if (crypt < 0 || crypt > 15 || skip < 0 || skip > 15 || !Number.isInteger(crypt) || !Number.isInteger(skip)) throw new Error(`pattern ${crypt}:${skip} does not fit in 4 bits each`)
  const total = Math.floor(size / 16)
  if (skip === 0) return total ? [[0, total * 16]] : [] // 0:0 and any crypt:0 are the same thing: every whole block
  if (crypt === 0) throw new Error(`pattern 0:${skip} would encrypt nothing`)
  const runs: [number, number][] = []
  for (let blk = 0; blk < total; blk += crypt + skip) runs.push([blk * 16, Math.min(blk + crypt, total) * 16])
  return runs
}
/** One entry per 16-byte block of a protected range: true when that block is encrypted. A partial block at the end is not a block. */
export const blockMap = (size: number, p: Pattern): boolean[] => {
  const m = new Array<boolean>(Math.floor(size / 16)).fill(false)
  for (const [s, e] of cbcsRuns(size, p)) for (let i = s / 16; i < e / 16; i++) m[i] = true
  return m
}

// --- one sample ---------------------------------------------------------------------------------------------------------
/** "restart-per-subsample" is cbcs. The other two are mistakes kept for the lab. */
export type Chain = "per-subsample" | "never-restart" | "per-run"

/** Why a sample cannot be processed, or null. Called before any decryption. */
export function checkCbcs(size: number, subsamples: Subsample[] | null, p: Pattern, iv: Bytes): string | null {
  if (iv.length !== 16) return `IV is ${iv.length} bytes, CBC needs 16`
  if (p.crypt === 0 && p.skip === 0 && subsamples) return "pattern 0:0 with subsamples is ambiguous: ffmpeg refuses it and Chromium encrypts every block"
  if (p.crypt === 0 && p.skip > 0) return `pattern 0:${p.skip} would encrypt nothing`
  if (subsamples) {
    const total = subsamples.reduce((a, s) => a + s.clear + s.prot, 0)
    if (total !== size) return `subsamples cover ${total} bytes, sample is ${size} bytes`
  }
  return null
}

/** Encrypt or decrypt one sample. The CBC chain restarts at `iv` for each subsample and runs on across that subsample's encrypted runs. */
export function cbcsSample(sample: Bytes, key: string | Bytes, iv: Bytes, subsamples: Subsample[] | null, p: Pattern, dir: "encrypt" | "decrypt", chain: Chain = "per-subsample"): Bytes {
  const problem = checkCbcs(sample.length, subsamples, p, iv)
  if (problem) throw new Error(problem)
  const k = typeof key === "string" ? fromHex(key) : key
  const out = sample.slice()
  const run = (data: Bytes, at: Bytes) => (dir === "encrypt" ? cbc(data, k, at) : cbcDecrypt(data, k, at))
  let prev = iv
  let o = 0
  for (const s of subsamples ?? [{ clear: 0, prot: sample.length }]) {
    o += s.clear
    const runs = cbcsRuns(s.prot, p).map(([a, b]) => [o + a, o + b] as [number, number])
    if (chain !== "never-restart") prev = iv
    if (chain === "per-run") {
      for (const [a, b] of runs) out.splice(a, b - a, ...run(sample.slice(a, b), iv))
    } else {
      const data = runs.flatMap(([a, b]) => sample.slice(a, b))
      const done = run(data, prev)
      let u = 0
      for (const [a, b] of runs) { out.splice(a, b - a, ...done.slice(u, u + b - a)); u += b - a }
      // the next link in the chain is the last ciphertext block, which is what `data` is when decrypting and `done` when encrypting
      if (data.length) prev = dir === "encrypt" ? done.slice(-16) : data.slice(-16)
    }
    o += s.prot
  }
  return out
}

// --- the running example, now as cbcs -------------------------------------------------------------------------------------
export const ENTRIES: SencEntry[] = CLEAR.map((s) => ({ iv: [], subsamples: s.subsamples }))
export const ENCRYPTED = CLEAR.map((s, i) => cbcsSample(s.bytes, KEY, CONST_IV, ENTRIES[i].subsamples, VIDEO_PATTERN, "encrypt"))
export const SIZES = CLEAR.map((s) => s.bytes.length)
export const SINF = box("sinf", box("frma", ascii("avc1")), fullBox("schm", 0, 0, ascii("cbcs"), u32(0x00010000)), box("schi", buildTenc1(TENC1)))
/** A media segment of the three samples. There are no IVs in senc, only subsamples: the IV is the constant one in tenc. */
export const FRAGMENT = buildFragment(ENCRYPTED, ENTRIES, 0)

/** Pull the samples out of a media segment with trun, then decrypt with senc and the tenc values: what a player does before decoding. */
export function decryptFragment(file: Bytes, key: string | Bytes, tenc: Tenc1): Bytes[] {
  const all = walkBoxes(file)
  const trun = all.find((x) => x.type === "trun"), senc = all.find((x) => x.type === "senc"), moof = all.find((x) => x.type === "moof")
  if (!trun || !senc || !moof) throw new Error("no moof with trun and senc")
  const u = (o: number) => ((file[o] << 24) | (file[o + 1] << 16) | (file[o + 2] << 8) | file[o + 3]) >>> 0
  const n = u(trun.payload + 4), dataOffset = u(trun.payload + 8)
  const sizes = Array.from({ length: n }, (_, i) => u(trun.payload + 12 + 4 * i))
  const entries = readSenc(file.slice(senc.start, senc.end), tenc.ivSize, sizes)
  let o = moof.start + dataOffset
  return sizes.map((s, i) => {
    const part = file.slice(o, o + s); o += s
    return cbcsSample(part, key, tenc.ivSize ? entries[i].iv : tenc.constantIv!, entries[i].subsamples, tenc, "decrypt")
  })
}

// --- the long NAL unit for the pattern lab ---------------------------------------------------------------------------------
/** A slice-like NAL unit: 4-byte length, 1 header byte, then 407 payload bytes (25 whole blocks and 7 bytes) of readable text. */
export const LONG = (() => {
  const words = FRAMES.flat().map((f) => f.words).join(" ") + " "
  const body = ascii(words.repeat(Math.ceil(407 / words.length)).slice(0, 407))
  return { header: 0x65, body, bytes: [...u32(1 + body.length), 0x65, ...body], subsamples: [{ clear: 5, prot: body.length }] as Subsample[] }
})()

/** A sample of two NAL units for the labs: 407 and 215 payload bytes of readable text, each with 5 clear bytes in front. */
export const LAB = (() => {
  const words = FRAMES.flat().map((f) => f.words).join(" ") + " "
  const body = (n: number, from: number) => ascii((words.repeat(10)).slice(from, from + n))
  const nals = [body(407, 0), body(215, 40)]
  return { nals, bytes: nals.flatMap((b) => [...u32(1 + b.length), 0x41, ...b]), subsamples: nals.map((b) => ({ clear: 5, prot: b.length })) as Subsample[] }
})()
export const LAB_ENCRYPTED = cbcsSample(LAB.bytes, KEY, CONST_IV, LAB.subsamples, VIDEO_PATTERN, "encrypt")
