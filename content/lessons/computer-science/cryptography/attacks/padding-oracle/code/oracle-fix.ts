// A receiver that checks the tag before it decrypts or looks at padding, and has one error. Uses node:crypto.
import { createCipheriv, createDecipheriv, createHmac, timingSafeEqual } from "node:crypto"

// @step keys
const ENC_KEY = Buffer.from(Array.from({ length: 16 }, (_, i) => i)) // @note The encryption key. In real code it comes from a key store, and it is random.
const MAC_KEY = Buffer.from("mac-key-4f9a2c") // @note A second, separate key for the tag.
const IV = Buffer.from(Array.from({ length: 16 }, (_, i) => 16 + i)) // @note Fixed here so the output can be checked. In real code the IV is fresh and random for every message.
// @end

function aesCbc(data: Buffer, iv: Buffer, encrypt: boolean, pad = true): Buffer {
  const c = encrypt ? createCipheriv("aes-128-cbc", ENC_KEY, iv) : createDecipheriv("aes-128-cbc", ENC_KEY, iv)
  c.setAutoPadding(pad)
  return Buffer.concat([c.update(data), c.final()])
}

// @step tag
function tagFor(iv: Buffer, ct: Buffer): Buffer {
  return createHmac("sha256", MAC_KEY).update(Buffer.concat([iv, ct])).digest() // @note The tag covers the IV and the ciphertext, which are exactly the bytes the receiver is about to act on.
}
// @end

// @step seal
function sealRaw(ready: Buffer): Buffer {
  const ct = aesCbc(ready, IV, true, false) // @note Encrypt first. The input is already a whole number of blocks.
  return Buffer.concat([IV, ct, tagFor(IV, ct)]) // @note Then tag what is sent. The wire is the IV, the ciphertext, then the 32-byte tag.
}

function seal(message: Buffer): Buffer {
  const n = 16 - (message.length % 16) // @note PKCS#7: add N bytes that each have the value N, so the length is a whole number of 16-byte blocks.
  return sealRaw(Buffer.concat([message, Buffer.alloc(n, n)]))
}
// @end

// @step open
function openSealed(wire: Buffer): Buffer {
  const fail = () => new Error("invalid message")
  if (wire.length < 64 || (wire.length - 48) % 16 !== 0) throw fail() // @note The shortest valid wire is IV 16 + one block 16 + tag 32. Anything else is refused before any cipher runs.
  const iv = wire.subarray(0, 16)
  const ct = wire.subarray(16, wire.length - 32)
  const tag = wire.subarray(wire.length - 32)
  if (!timingSafeEqual(tagFor(iv, ct), tag)) throw fail() // @note The tag is checked first, with a comparison that takes the same time wherever the two differ.
  try {
    return aesCbc(ct, iv, false) // @note Only a message that passed the tag reaches the cipher and the padding check.
  } catch {
    throw fail() // @note Even bad padding gives the same words. The reason belongs in a private server log, never in the reply.
  }
}
// @end

const wire = seal(Buffer.from("PAY 100 TO BOB"))
console.log("ciphertext :", wire.subarray(16, wire.length - 32).toString("hex"))
console.log("tag        :", wire.subarray(wire.length - 32).toString("hex"))
console.log("opened     :", openSealed(wire).toString())

// @step cases
const flip = (b: Buffer, i: number) => { const c = Buffer.from(b); c[i] ^= 1; return c }
const cases: [string, Buffer][] = [
  ["bit flipped in the ciphertext", flip(wire, 16)], // @note Damage the ciphertext.
  ["bit flipped in the iv        ", flip(wire, 15)], // @note Damage the IV. This is the byte that would turn the padding invalid if the tag did not cover it.
  ["tag cut short                ", wire.subarray(0, wire.length - 1)],
  ["empty input                  ", Buffer.alloc(0)],
  ["not whole blocks             ", Buffer.concat([wire.subarray(0, wire.length - 32), Buffer.from("x"), wire.subarray(wire.length - 32)])],
  ["zero blocks, valid tag       ", Buffer.concat([IV, tagFor(IV, Buffer.alloc(0))])], // @note Nothing to decrypt. The length rule refuses it, and a valid tag does not change that.
  ["bad padding, valid tag       ", sealRaw(Buffer.concat([Buffer.from("PAY 100 TO BOB"), Buffer.alloc(2)]))], // @note A sender who tags a message with broken padding. It still gets the one error.
]
for (const [label, w] of cases) {
  try {
    openSealed(w)
    console.log(label, ": opened")
  } catch (e) {
    console.log(label, ":", (e as Error).message)
  }
}
// @end
