// Encrypt-then-MAC from two parts: AES-128-CTR for secrecy, HMAC-SHA-256 for the seal. Uses node:crypto.
import { createCipheriv, createHmac, timingSafeEqual } from "node:crypto"

// @step key
const ENC_KEY = Buffer.from(Array.from({ length: 16 }, (_, i) => i)) // @note The encryption key. In real code it comes from a key store, and it is random.
const MAC_KEY = Buffer.from("mac-key-4f9a2c") // @note A second, separate key for the seal. Never use one key for both jobs.
// @end

function ctr(data: Buffer, nonce: Buffer): Buffer {
  const iv = Buffer.concat([nonce, Buffer.from([0, 0, 0, 1])]) // @note CTR starts from the 12-byte nonce followed by a 4-byte counter that starts at 1.
  const c = createCipheriv("aes-128-ctr", ENC_KEY, iv)
  return Buffer.concat([c.update(data), c.final()]) // @note XOR with the keystream. Encrypting and decrypting are the same call.
}

// @step cover
const be64 = (n: number) => { const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(n)); return b }
function tagFor(header: Buffer, nonce: Buffer, ct: Buffer): Buffer {
  const input = Buffer.concat([header, nonce, ct, be64(header.length), be64(ct.length)]) // @note Everything the receiver will act on: the header, the nonce, the ciphertext and both lengths.
  return createHmac("sha256", MAC_KEY).update(input).digest()
}
// @end

// @step seal
function seal(header: Buffer, nonce: Buffer, plaintext: Buffer) {
  const ct = ctr(plaintext, nonce) // @note Encrypt first.
  return { ct, tag: tagFor(header, nonce, ct) } // @note Then seal what was sent, not what was meant. The tag is over the ciphertext.
}
// @end

// @step open
function open(header: Buffer, nonce: Buffer, ct: Buffer, tag: Buffer): Buffer {
  const want = tagFor(header, nonce, ct)
  if (tag.length !== want.length || !timingSafeEqual(want, tag)) throw new Error("rejected") // @note Check the seal first, with a comparison that takes the same time wherever the two differ.
  return ctr(ct, nonce) // @note Only now is it safe to decrypt. A forged message never reaches the cipher.
}
// @end

const header = Buffer.from("v1|row=17")
const nonce = Buffer.from(Array.from({ length: 12 }, (_, i) => 0x20 + i)) // @note Fixed here so the output can be checked. In real code it is fresh for every message.
const { ct, tag } = seal(header, nonce, Buffer.from("PAY 100 TO ALICE"))
console.log("header     :", header.toString())
console.log("nonce      :", nonce.toString("hex"))
console.log("ciphertext :", ct.toString("hex"))
console.log("tag        :", tag.toString("hex"))
console.log("opened     :", open(header, nonce, ct, tag).toString())

// @step tamper
const edited = Buffer.from(ct)
edited[0] ^= 1 // @note Flip one bit of the ciphertext.
for (const [label, h, c] of [["edited ciphertext", header, edited], ["edited header    ", Buffer.from("v1|row=42"), ct]] as const) { // @note A flipped bit, and a different header over the same ciphertext. Both are covered by the tag.
  try {
    open(h, nonce, c, tag)
  } catch {
    console.log(label, ": rejected")
  }
}
// @end
