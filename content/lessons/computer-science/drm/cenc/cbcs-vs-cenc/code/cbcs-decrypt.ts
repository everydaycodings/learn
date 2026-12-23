// Decrypt one 'cbcs' sample: AES-128-CBC on a pattern of blocks, the chain restarting at the constant IV in every subsample.
import { createDecipheriv } from "node:crypto"

const KEY = Buffer.from("8a2f2a112c8b2bb32350df1dc6e93ae1", "hex") // the content key, from the license in a real player
const IV = Buffer.from("6c0e4b9d27a5f1830be2d4c7a951368f", "hex") // the constant IV, 16 bytes, from the tenc box
const SUBSAMPLES: [number, number][] = [[5, 21], [5, 19]] // [clear bytes, protected bytes], from senc
const PATTERN: [number, number] = [1, 9] // [crypt_byte_block, skip_byte_block], from tenc
const SAMPLE = Buffer.from("00000016656c3738cd7dce2cbef657d4bcfbf0051b6c6f776c7900000014416bf64328192a760e60925cde3061a71d313073", "hex")

// @step runs
function runs(size: number, crypt: number, skip: number): [number, number][] {
  const blocks = Math.floor(size / 16) // @note Only whole 16-byte blocks count. A partial block at the end is never encrypted.
  if (skip === 0) return blocks ? [[0, blocks * 16]] : []
  const out: [number, number][] = []
  for (let b = 0; b < blocks; b += crypt + skip) out.push([b * 16, Math.min(b + crypt, blocks) * 16]) // @note Encrypt crypt blocks, step over skip blocks, and repeat. 1 and 9 means block 0, block 10, block 20 and so on.
  return out
}
// @end

// @step check
function check(size: number, subsamples: [number, number][], pattern: [number, number], iv: Buffer): string {
  if (iv.length !== 16) return `IV is ${iv.length} bytes, CBC needs 16`
  if (pattern[0] === 0 && pattern[1] === 0 && subsamples.length) return "pattern 0:0 with subsamples is ambiguous: ffmpeg refuses it and Chromium encrypts every block" // @note Implementations disagree about 0:0 for video, so a reader that refuses it never guesses wrong.
  const total = subsamples.reduce((a, [c, p]) => a + c + p, 0)
  return total !== size ? `subsamples cover ${total} bytes, sample is ${size} bytes` : ""
}
// @end

// @step decrypt
function decrypt(sample: Buffer, subsamples: [number, number][], pattern: [number, number], iv: Buffer, neverRestart = false): Buffer {
  const problem = check(sample.length, subsamples, pattern, iv)
  if (problem) throw new Error(problem)
  const out = Buffer.from(sample)
  let o = 0
  let prev = iv
  for (const [clear, protectedLen] of subsamples) {
    o += clear // @note The clear bytes are skipped: copied as they are.
    const spans = runs(protectedLen, ...pattern).map(([a, b]) => [o + a, o + b] as [number, number])
    const data = Buffer.concat(spans.map(([a, b]) => sample.subarray(a, b))) // @note The encrypted blocks of this subsample, side by side. The clear blocks between them are left out of the chain.
    if (!neverRestart) prev = iv // @note The chain starts again at the IV for every subsample. This is the line the mistake leaves out.
    const d = createDecipheriv("aes-128-cbc", KEY, prev)
    d.setAutoPadding(false)
    const plain = Buffer.concat([d.update(data), d.final()]) // @note One CBC decryption over all the encrypted blocks of the subsample: each block is chained to the one before it.
    let u = 0
    for (const [a, b] of spans) { plain.copy(out, a, u, u + b - a); u += b - a }
    if (data.length) prev = data.subarray(data.length - 16) // @note The last ciphertext block is what the next link would be chained to, if the chain went on.
    o += protectedLen
  }
  return out
}
// @end

// @step show
function refused(...args: Parameters<typeof decrypt>): string {
  try { decrypt(...args); return "accepted" } catch (e) { return `refused: ${(e as Error).message}` }
}

const clear = decrypt(SAMPLE, SUBSAMPLES, PATTERN, IV)
console.log("constant IV", IV.toString("hex"))
let off = 0
SUBSAMPLES.forEach(([c, p], k) => {
  const [a, b] = runs(p, ...PATTERN)[0]
  console.log(`subsample ${k}: encrypted ${off + c + a}-${off + c + b}, clear after it ${off + c + b}-${off + c + p}`)
  off += c + p
})
console.log("nal 0:", clear.toString("latin1", 5, 26))
console.log("nal 1:", clear.toString("latin1", 31, 50))
console.log(`readable without the key: "${SAMPLE.toString("latin1", 21, 26)}" and "${SAMPLE.toString("latin1", 47, 50)}"`)
console.log("chain not restarted, nal 1:", decrypt(SAMPLE, SUBSAMPLES, PATTERN, IV, true).toString("hex", 31, 50))
console.log("8-byte IV:", refused(SAMPLE, SUBSAMPLES, PATTERN, IV.subarray(0, 8)))
console.log("pattern 0:0 for video:", refused(SAMPLE, SUBSAMPLES, [0, 0], IV))
console.log("subsamples add up to 49:", refused(SAMPLE, [[5, 21], [5, 18]], PATTERN, IV))
for (const size of [21, 15]) {
  const done = runs(size, ...PATTERN).reduce((a, [s, e]) => a + e - s, 0)
  console.log(`protected size ${size}: ${done} bytes decrypted, ${size - done} left clear`)
}
// @end
