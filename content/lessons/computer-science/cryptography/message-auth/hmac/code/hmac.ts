// HMAC-SHA-256 from scratch, on top of Node's own SHA-256.
import { createHash } from "node:crypto"

const sha256 = (data: Uint8Array) => new Uint8Array(createHash("sha256").update(data).digest())
const concat = (a: Uint8Array, b: Uint8Array) => Uint8Array.from([...a, ...b])
const hex = (b: Uint8Array) => Buffer.from(b).toString("hex")
const BLOCK = 64 // SHA-256 reads its input 64 bytes at a time

// @step key
function keyBlock(key: Uint8Array): Uint8Array {
  if (key.length > BLOCK) key = sha256(key) // @note A key longer than one block is hashed down to 32 bytes first.
  const block = new Uint8Array(BLOCK) // @note A new array is filled with zero bytes.
  block.set(key) // @note The key goes at the front, and the zeros after it fill the block to exactly 64 bytes.
  return block
}
// @end

// @step pads
const IPAD = 0x36, OPAD = 0x5c // @note Two fixed bytes from the standard. They make the inner and outer keys differ.
const xorWith = (block: Uint8Array, pad: number) => block.map((b) => b ^ pad) // @note XOR every byte of the 64-byte key block with one pad byte.
// @end

function hmacSha256(key: Uint8Array, msg: Uint8Array): Uint8Array {
  const block = keyBlock(key)
  // @step inner
  const inner = sha256(concat(xorWith(block, IPAD), msg)) // @note First pass: hash (key XOR ipad) followed by the message.
  // @end
  // @step outer
  return sha256(concat(xorWith(block, OPAD), inner)) // @note Second pass: hash (key XOR opad) followed by the first result. This is the tag.
  // @end
}

// @step verify
function verify(key: Uint8Array, msg: Uint8Array, tag: Uint8Array): boolean {
  const expected = hmacSha256(key, msg) // @note The receiver makes the tag again from the message it received.
  let diff = expected.length ^ tag.length
  for (let i = 0; i < expected.length; i++) diff |= expected[i] ^ (tag[i] ?? 0) // @note Collect every difference instead of stopping at the first, so the time does not reveal where they differ.
  return diff === 0
}
// @end

// @step demo
const key = new TextEncoder().encode("key-4f9a2c")
const msg = new TextEncoder().encode("pay=100&to=alice")
const tag = hmacSha256(key, msg)
console.log("tag      :", hex(tag))
const rfc = hex(hmacSha256(new TextEncoder().encode("Jefe"), new TextEncoder().encode("what do ya want for nothing?"))) // @note RFC 4231 test case 2.
console.log("rfc 4231 :", rfc === "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843" ? "ok" : "WRONG")
console.log("genuine  :", verify(key, msg, tag) ? "accepted" : "rejected")
console.log("changed  :", verify(key, new TextEncoder().encode("pay=900&to=alice"), tag) ? "accepted" : "rejected") // @note One character differs, so the tag no longer fits.
// @end
