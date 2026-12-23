// Decrypt one 'cenc' sample: AES-128 counter mode, with the counter running on across the sample's protected ranges.
import { createCipheriv } from "node:crypto"

const KEY = Buffer.from("8a2f2a112c8b2bb32350df1dc6e93ae1", "hex") // the content key, from the license in a real player
const IV = Buffer.from("9f3b7a1c52d0e468", "hex") // 8 bytes, from this sample's entry in senc
const SUBSAMPLES: [number, number][] = [[5, 21], [5, 19]] // [clear bytes, protected bytes], from the same entry
const SAMPLE = Buffer.from("0000001665a7c00401097b20ae4a92f8906549b7007e71dab6190000001441ad89eedef6c6e8aea1a2a868b6f7da09fdca50", "hex")

// @step counter
function counterBlock(iv: Buffer): Buffer {
  return Buffer.concat([iv, Buffer.alloc(8)]) // @note The IV fills the first 8 bytes. The last 8 are the block counter, which starts at 0 for every sample.
}
// @end

// @step decrypt
function decrypt(sample: Buffer, subsamples: [number, number][], restart = false): Buffer {
  const newStream = () => createCipheriv("aes-128-ctr", KEY, counterBlock(IV)) // @note CTR mode: encrypting and decrypting are the same XOR with the keystream.
  let stream = newStream()
  const out = Buffer.from(sample)
  let o = 0
  for (const [clear, protectedLen] of subsamples) {
    o += clear // @note Clear bytes are skipped: copied as they are, and they use up no keystream.
    if (restart) stream = newStream() // @note The mistake: starting the counter over inside one sample.
    stream.update(sample.subarray(o, o + protectedLen)).copy(out, o)
    o += protectedLen
  }
  return out
}
// @end

// @step show
console.log("counter block", counterBlock(IV).toString("hex"))
let before = 0
SUBSAMPLES.forEach(([, protectedLen], k) => {
  console.log(`subsample ${k}: keystream starts at block ${Math.floor(before / 16)}, byte ${before % 16}`) // @note Bytes before it count straight through, so it starts mid-block when they are not a multiple of 16.
  before += protectedLen
})
const good = decrypt(SAMPLE, SUBSAMPLES)
const wrong = decrypt(SAMPLE, SUBSAMPLES, true)
let o = 0
SUBSAMPLES.forEach(([clear, protectedLen], k) => {
  console.log(`nal ${k}:`, good.toString("latin1", o + clear, o + clear + protectedLen))
  o += clear + protectedLen
})
console.log("restarted counter, nal 1:", wrong.subarray(o - SUBSAMPLES[1][1]).toString("hex"))
// @end
