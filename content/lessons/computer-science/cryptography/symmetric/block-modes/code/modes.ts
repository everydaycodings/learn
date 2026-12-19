// ECB, CBC and CTR written by hand on top of ONE AES block call, using node:crypto.
import { createCipheriv } from "node:crypto"

const KEY = Buffer.from(Array.from({ length: 16 }, (_, i) => i))
const IV = Buffer.from(Array.from({ length: 16 }, (_, i) => 0x10 + i))
const NONCE = Buffer.from(Array.from({ length: 12 }, (_, i) => 0x20 + i))
const TEXT = Buffer.from("PAY 100 TO ALICEPAY 100 TO ALICEPAY 900 TO MALLO") // 48 bytes: three blocks

// @step block
function block(b: Buffer): Buffer {
  // ECB with a single block is just "AES on 16 bytes". The library does the rounds, we do the mode.
  const enc = createCipheriv("aes-128-ecb", KEY, null) // @note Never use this mode for more than one block. We only borrow it as the raw cipher.
  enc.setAutoPadding(false) // @note Without this Node appends a padding block.
  return Buffer.concat([enc.update(b), enc.final()])
}
// @end

const xor = (a: Buffer, b: Buffer) => Buffer.from(a.map((x, i) => x ^ b[i])) // @note map runs over a, so a partial last block stays short.

const chunks = (d: Buffer) => Array.from({ length: Math.ceil(d.length / 16) }, (_, i) => d.subarray(16 * i, 16 * i + 16))

// @step ecb
const ecb = (d: Buffer) => Buffer.concat(chunks(d).map(block)) // @note Every block is encrypted alone, so equal plaintext blocks give equal ciphertext blocks.
// @end

// @step cbc
function cbc(d: Buffer, iv: Buffer) {
  let prev = iv
  const out = chunks(d).map((b) => (prev = block(xor(b, prev)))) // @note Mix in the previous ciphertext block first. This chaining hides repeats.
  return Buffer.concat(out) // @note Whole blocks only. Real data needs padding (PKCS#7), and CBC alone does not detect tampering.
}
// @end

// @step ctr
function ctr(d: Buffer, nonce: Buffer) {
  const out = chunks(d).map((b, i) => {
    const counter = Buffer.concat([nonce, Buffer.alloc(4)]) // @note 12-byte nonce plus a 32-bit counter. The counter starts at 1.
    counter.writeUInt32BE(i + 1, 12)
    return xor(b, block(counter)) // @note We encrypt the counter, not the data, and XOR the result in. No padding, any length.
  })
  return Buffer.concat(out)
}
// @end

// @step main
console.log("ecb", ecb(TEXT).toString("hex")) // @note The first two 16-byte groups are identical, because the first two plaintext blocks are.
console.log("cbc", cbc(TEXT, IV).toString("hex"))
console.log("ctr", ctr(TEXT, NONCE).toString("hex"))
// @end
