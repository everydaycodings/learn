// HKDF (RFC 5869) with HMAC-SHA-256, built on lib/hmac.ts. Bytes are lists of numbers 0..255.
import { hmacSha256, fromText, fromHex, toHex, bitDiff, type Bytes } from "./hmac.ts"

export { fromText, fromHex, toHex, bitDiff, hmacSha256 }
export type { Bytes }

export const HASH_LEN = 32 // SHA-256 makes 32 bytes
export const MAX_LEN = 255 * HASH_LEN // 8160: the counter in Expand is one byte, and 0 is not used

/** How many HMAC calls Expand makes for `length` bytes, or -1 when HKDF refuses (over 255 blocks). */
export const blocksNeeded = (length: number): number => (length > MAX_LEN ? -1 : Math.ceil(length / HASH_LEN))

/** Extract: PRK = HMAC(salt, secret). No salt means 32 zero bytes (RFC 5869 section 2.2). */
export const extract = (salt: Bytes, secret: Bytes): Bytes => hmacSha256(salt.length ? salt : new Array<number>(HASH_LEN).fill(0), secret)

/** Expand, with every block: T(i) = HMAC(PRK, T(i-1) + info + [i]). */
export function expandTrace(prk: Bytes, info: Bytes, length: number) {
  if (length < 0 || length > MAX_LEN) throw new RangeError(`HKDF cannot make ${length} bytes: the limit is ${MAX_LEN}`)
  const blocks: { counter: number; input: Bytes; out: Bytes }[] = []
  let t: Bytes = []
  for (let i = 1; i <= blocksNeeded(length); i++) {
    const input = [...t, ...info, i]
    t = hmacSha256(prk, input)
    blocks.push({ counter: i, input, out: t })
  }
  return { blocks, okm: blocks.flatMap((b) => b.out).slice(0, length) }
}
export const expand = (prk: Bytes, info: Bytes, length: number): Bytes => expandTrace(prk, info, length).okm

/** HKDF in one call: extract, then expand. */
export const hkdf = (secret: Bytes, salt: Bytes, info: Bytes, length: number): Bytes => expand(extract(salt, secret), info, length)

// --- the running example: used by every figure, exercise and listing ---------------------------------
export const SECRET_HEX = "9f2e7c41d0b86a35e1f4083c7a95d2b64c81e07fa3592d6bb0c4178e3a5f9d02"
export const SECRET: Bytes = fromHex(SECRET_HEX) // the 32 bytes two sides agreed on
export const SALT_TEXT = "salt-8e31c2a7d4"
export const SALT: Bytes = fromText(SALT_TEXT)
export const LABELS = {
  c2s: "example v1 client to server key",
  s2c: "example v1 server to client key",
  nonce: "example v1 nonce base",
}
export const LENGTHS = { c2s: 32, s2c: 32, nonce: 12 }
export type Job = keyof typeof LABELS

/** Two direction keys and a nonce base from one secret: one Expand per label. */
export function sessionKeys(secret: Bytes = SECRET, salt: Bytes = SALT, labels: Record<Job, string> = LABELS) {
  const prk = extract(salt, secret)
  return {
    prk,
    c2s: expand(prk, fromText(labels.c2s), LENGTHS.c2s),
    s2c: expand(prk, fromText(labels.s2c), LENGTHS.s2c),
    nonce: expand(prk, fromText(labels.nonce), LENGTHS.nonce),
  }
}

/** A fresh key for one file: the main key, a random salt stored with the file, and a fixed label. */
export const FILE_LABEL = "file key v1"
export const fileKey = (mainKey: Bytes, fileSalt: Bytes): Bytes => hkdf(mainKey, fileSalt, fromText(FILE_LABEL), 32)
export const MAIN_KEY: Bytes = fromHex("c3a1f07d52e9b68410dc9a2f7be3145d8e60a9c7f2b4351d0e8a6c93b7f2d541")
export const FILE_SALTS = { a: fromHex("1d4be07a93c52f68a0e1b7d34c9f5028"), b: fromHex("e8f25a0c71b39d46c2a8e5f01b7d3694") }

// --- joining a label to data -------------------------------------------------------------------------
/** The tempting way: label and data written one after the other. ("mail", "box7") and ("mailbox", "7") give the same bytes. */
export const joinPlain = (label: string, data: string): Bytes => fromText(label + data)
/** The safe way: each part starts with its length, so no two pairs give the same bytes (parts under 256 bytes). */
export const joinLen = (label: string, data: string): Bytes => {
  const [l, d] = [fromText(label), fromText(data)]
  if (l.length > 255 || d.length > 255) throw new RangeError("a part is longer than 255 bytes")
  return [l.length, ...l, d.length, ...d]
}
