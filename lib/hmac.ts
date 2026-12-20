// HMAC-SHA-256 (RFC 2104, FIPS 198-1) on top of lib/sha256.ts. Bytes are lists of numbers 0..255.
// Other lessons import `hmacSha256(key, msg)` from here, so keep that signature.
import { sha256, extend, gluePad, toHex, fromText, fromHex, bitDiff, type Bytes } from "./sha256.ts"

export { extend, gluePad, toHex, fromText, fromHex, bitDiff, sha256 }
export type { Bytes }

export const BLOCK = 64 // SHA-256 reads 64 bytes at a time, so keys are padded to 64
export const IPAD = 0x36
export const OPAD = 0x5c

/** The key made exactly 64 bytes long: a long key is hashed first, a short one is padded with zero bytes. */
export function keyBlock(key: Bytes): Bytes {
  const k = key.length > BLOCK ? sha256(key) : key
  return [...k, ...new Array<number>(BLOCK - k.length).fill(0)]
}

/** Every value HMAC computes, in order, for the diagrams. */
export function hmacTrace(key: Bytes, msg: Bytes) {
  const block = keyBlock(key)
  const ipadKey = block.map((x) => x ^ IPAD)
  const opadKey = block.map((x) => x ^ OPAD)
  const inner = sha256([...ipadKey, ...msg])
  const tag = sha256([...opadKey, ...inner])
  return { block, ipadKey, opadKey, inner, tag }
}

/** HMAC-SHA-256: 32 bytes out. */
export const hmacSha256 = (key: Bytes, msg: Bytes): Bytes => hmacTrace(key, msg).tag

/** The broken seal: sha256(key || message). */
export const naiveTag = (key: Bytes, msg: Bytes): Bytes => sha256([...key, ...msg])

/** The other broken seal: sha256(message || key). */
export const suffixTag = (key: Bytes, msg: Bytes): Bytes => sha256([...msg, ...key])

/** Compare two tags without stopping at the first difference. (In JavaScript this is for teaching, not for production.) */
export function sameTag(a: Bytes, b: Bytes): boolean {
  let d = a.length ^ b.length
  for (let i = 0; i < Math.min(a.length, b.length); i++) d |= a[i] ^ b[i]
  return d === 0
}

/** Keep the first n bytes of a tag (RFC 2104 section 5). */
export const truncate = (tag: Bytes, n: number): Bytes => tag.slice(0, n)

// The running example, used by every figure, exercise and listing in the lesson.
export const KEY_TEXT = "key-4f9a2c"
export const MESSAGE_TEXT = "pay=100&to=alice"
export const FORGED_SUFFIX_TEXT = "&to=mallory"
export const EXAMPLE_KEY = fromText(KEY_TEXT)
export const EXAMPLE_MESSAGE = fromText(MESSAGE_TEXT)

/** The forgery against sha256(key || message): needs only the old tag, the key length and the message. */
export function forgeNaive(tag: Bytes, keyLen: number, msg: Bytes, extra: Bytes) {
  return extend(tag, keyLen, msg, extra)
}
