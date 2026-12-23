// Package and lock three tiny samples: the boxes a packager writes (tenc, pssh) and one media segment (moof with senc, saiz, saio, then mdat).
import { createCipheriv } from "node:crypto"

const KID = "7c745cac571cf7d74128e25c83c9a84e" // made up for this course
const KEY = "8a2f2a112c8b2bb32350df1dc6e93ae1"
const IV0 = 0x9f3b7a1c52d0e468n // the first sample's IV; every sample after it gets one more
const COMMON_SYSTEM_ID = "1077efec c0b24d02 ace33c1e 52e2fb4b".replace(/ /g, "") // the system ID for "any player"
const SAMPLES = ["the lamp turns slowly", "one flash every 10s", "keeper climbs 92 steps"].map((s) => Buffer.from(s))

// @step boxes
const u32 = (n: number) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b }
const box = (type: string, ...parts: Buffer[]) => {
  const body = Buffer.concat(parts)
  return Buffer.concat([u32(8 + body.length), Buffer.from(type), body]) // @note A box is a 32-bit size (header included), a 4-letter type, then the body.
}
const fullBox = (type: string, version: number, flags: number, ...parts: Buffer[]) =>
  box(type, Buffer.from([version, flags >> 16, (flags >> 8) & 255, flags & 255]), ...parts) // @note Most boxes begin with one byte of version and three bytes of flags.
// @end

// @step iv
const ivFor = (i: number) => {
  const b = Buffer.alloc(8)
  b.writeBigUInt64BE((IV0 + BigInt(i)) & 0xffffffffffffffffn) // @note One more for each sample. The rule is only that no IV repeats under one key.
  return b
}
// @end

// @step encrypt
function lock(sample: Buffer, iv: Buffer): Buffer {
  const counter = Buffer.concat([iv, Buffer.alloc(8)]) // @note The 16-byte counter block: the 8-byte IV, then an 8-byte block counter that starts at 0 for every sample.
  const c = createCipheriv("aes-128-ctr", Buffer.from(KEY, "hex"), counter)
  return Buffer.concat([c.update(sample), c.final()]) // @note Counter mode makes a keystream and XORs it in: same length out as in, and the same call unlocks it.
}
// @end

// @step protection
const tenc = fullBox("tenc", 0, 0, Buffer.from([0, 0, 1, 8]), Buffer.from(KID, "hex")) // @note is_protected 1, per-sample IV size 8, then the key ID. A player reads the key ID from here.
const pssh = fullBox("pssh", 1, 0, Buffer.from(COMMON_SYSTEM_ID, "hex"), u32(1), Buffer.from(KID, "hex"), u32(0)) // @note Version 1 lists key IDs itself. System ID, one key ID, no system data: enough for Clear Key.
// @end

// @step segment
function segment(locked: Buffer[], ivs: Buffer[]) {
  const make = (dataOffset: number, ivOffset: number) => {
    const trun = fullBox("trun", 0, 0x701, u32(locked.length), u32(dataOffset), ...locked.flatMap((s, i) => [u32(1000), u32(s.length), u32(i === 0 ? 0x02000000 : 0x01010000)])) // @note Per sample: duration, size, flags (the first is a keyframe).
    const saiz = fullBox("saiz", 0, 0, Buffer.from([0]), u32(ivs.length), Buffer.from(ivs.map((iv) => iv.length)))
    const saio = fullBox("saio", 0, 0, u32(1), u32(ivOffset))
    const senc = fullBox("senc", 0, 0, u32(ivs.length), ...ivs) // @note Sample auxiliary info: here only the 8-byte IV of each sample.
    const traf = box("traf", fullBox("tfhd", 0, 0x020000, u32(1)), fullBox("tfdt", 0, 0, u32(0)), trun, saiz, saio, senc)
    return { moof: box("moof", fullBox("mfhd", 0, 0, u32(1)), traf), saiz, saio, senc, trun }
  }
  const size = make(0, 0).moof.length // @note The moof's size does not depend on the offsets, so measure it first, then fill them in.
  const probe = make(size + 8, 0)
  const ivStart = size - probe.senc.length + 16 // the first IV sits after senc's header, version and count: 8 + 4 + 4 bytes
  const done = make(size + 8, ivStart) // @note trun's data offset counts from the start of the moof to the first byte after the mdat header. saio counts from the start of the moof to the first IV.
  return { ...done, dataOffset: size + 8, ivOffset: ivStart, mdat: box("mdat", ...locked) }
}
// @end

// @step show
const ivs = SAMPLES.map((_, i) => ivFor(i))
const locked = SAMPLES.map((s, i) => lock(s, ivs[i]))
const seg = segment(locked, ivs)
console.log(`tenc ${tenc.length}: ${tenc.toString("hex")}`)
console.log(`pssh ${pssh.length}: ${pssh.toString("hex")}`)
SAMPLES.forEach((s, i) => console.log(`sample ${i}: iv ${ivs[i].toString("hex")} clear "${s}" locked ${locked[i].toString("hex")}`))
for (const [name, b] of [["trun", seg.trun], ["saiz", seg.saiz], ["saio", seg.saio], ["senc", seg.senc], ["mdat", seg.mdat]] as [string, Buffer][]) console.log(`${name} ${b.length}: ${b.toString("hex")}`)
console.log(`segment ${seg.moof.length + seg.mdat.length} bytes: moof ${seg.moof.length}, mdat ${seg.mdat.length}`)
console.log(`trun data offset ${seg.dataOffset} = moof ${seg.moof.length} + 8; saio offset ${seg.ivOffset} points at ${seg.moof.subarray(seg.ivOffset, seg.ivOffset + 8).toString("hex")}`)
console.log(`unlocked: ${locked.map((s, i) => lock(s, ivs[i]).toString()).join(" | ")}`) // @note The same function with the same IV gives the clear text back.
// @end
