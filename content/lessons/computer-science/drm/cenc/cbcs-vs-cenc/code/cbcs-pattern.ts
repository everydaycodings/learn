// Read a version 1 tenc box and work out which blocks of a protected range the 'cbcs' pattern encrypts.
const TENC = Buffer.from("0000003174656e6301000000001901007c745cac571cf7d74128e25c83c9a84e106c0e4b9d27a5f1830be2d4c7a951368f", "hex")

// @step parse
function parseTenc(b: Buffer) { // b is the payload, after the 8-byte box header
  if (b.length < 24) throw new Error(`tenc is ${b.length} bytes, needs at least 24`)
  if (b[0] > 1) throw new Error(`tenc version ${b[0]} is not 0 or 1`)
  const crypt = b[5] >> 4, skip = b[5] & 15 // @note Version 1 keeps the pattern in one byte: crypt_byte_block in the high 4 bits, skip_byte_block in the low 4 bits. 0x19 is 1 and 9.
  const protectedFlag = b[6], ivSize = b[7], kid = b.toString("hex", 8, 24), rest = b.subarray(24)
  if (![0, 8, 16].includes(ivSize)) throw new Error(`per-sample IV size ${ivSize} is not 0, 8 or 16`)
  let constant: string | null = null
  if (protectedFlag === 1 && ivSize === 0) { // @note No IV per sample: one constant IV for the whole track follows the key ID, with its own size byte.
    if (rest.length === 0) throw new Error("per-sample IV size is 0 but there is no constant IV size")
    if (rest[0] !== 8 && rest[0] !== 16) throw new Error(`constant IV size ${rest[0]} is not 8 or 16`)
    if (rest.length !== 1 + rest[0]) throw new Error(`constant IV size is ${rest[0]} but ${rest.length - 1} IV bytes follow`)
    constant = rest.toString("hex", 1)
  }
  return { crypt, skip, protectedFlag, ivSize, kid, constant }
}
// @end

// @step runs
function runs(size: number, crypt: number, skip: number): [number, number][] {
  if (crypt === 0 && skip > 0) throw new Error(`pattern ${crypt}:${skip} would encrypt nothing`)
  const blocks = Math.floor(size / 16) // @note Only whole 16-byte blocks are encrypted. The partial block at the end, size % 16 bytes, stays clear.
  if (skip === 0) return blocks ? [[0, blocks * 16]] : [] // @note A pattern with no skip, such as 0:0 or 10:0, encrypts every whole block.
  const out: [number, number][] = []
  for (let b = 0; b < blocks; b += crypt + skip) out.push([b * 16, Math.min(b + crypt, blocks) * 16])
  return out
}
// @end

// @step show
function describe(size: number, crypt: number, skip: number, note = "") {
  const spans = runs(size, crypt, skip).map(([a, b]) => `${a}-${b}`).join(" ") || "nothing"
  console.log(`${size} bytes at ${crypt}:${skip}${note}: encrypt ${spans}, partial block at the end: ${size % 16} bytes`)
}

const payload = TENC.subarray(8)
const t = parseTenc(payload)
console.log(`tenc version 1, pattern ${t.crypt}:${t.skip}, protected ${t.protectedFlag}, per-sample IV size ${t.ivSize}`)
console.log("  key ID", t.kid)
console.log("  constant IV", t.constant)
describe(407, t.crypt, t.skip)
describe(176, 2, 3)
describe(165, 0, 0, ", no subsamples")
describe(21, t.crypt, t.skip)
describe(15, t.crypt, t.skip)
try { runs(100, 0, 9) } catch (e) { console.log("pattern 0:9: refused:", (e as Error).message) }
const cases: [string, Buffer][] = [
  ["no constant IV", payload.subarray(0, 24)],
  ["constant IV size 12", Buffer.concat([payload.subarray(0, 24), Buffer.from([12]), payload.subarray(25, 37)])],
  ["constant IV cut short", payload.subarray(0, 30)],
  ["version 2", Buffer.concat([Buffer.from([2]), payload.subarray(1)])],
]
for (const [name, bad] of cases) {
  try { parseTenc(bad) } catch (e) { console.log(`${name}: refused: ${(e as Error).message}`) }
}
// @end
