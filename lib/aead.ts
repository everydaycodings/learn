// Authenticated encryption for the lesson: the three ways to combine a cipher and a MAC, encrypt-then-MAC with
// what the MAC must cover, AES-GCM pieces (GHASH), a key-commitment collision, and chunked streams.
// Built on lib/modes.ts (AES-128 CTR, CBC, GCM) and lib/hmac.ts (HMAC-SHA-256). Teaching code, not constant-time.
import { DEMO, cbc, cbcDecrypt, counterBlock, ctr, gcm, gcmOpen, pad, xor, type Bytes } from "./modes.ts"
import { encrypt as aesBlock } from "./aes.ts"
import { fromHex, fromText, hmacSha256, sameTag, toHex } from "./hmac.ts"

export type { Bytes }
export { toHex, fromHex, fromText, sameTag, hmacSha256, gcm, gcmOpen, ctr }

// ---- the running example ---------------------------------------------------------------------------------
export const ENC_KEY: Bytes = DEMO.key // 000102...0f, the key of the block modes lesson
export const MAC_KEY: Bytes = fromText("mac-key-4f9a2c") // a second, separate key
export const NONCE: Bytes = DEMO.nonce // 202122...2b
export const IV: Bytes = DEMO.iv // 101112...1f, for the CBC case
export const MESSAGE_TEXT = "PAY 100 TO ALICE" // exactly one AES block
export const MESSAGE: Bytes = fromText(MESSAGE_TEXT)
export const HEADER_TEXT = "v1|row=17"
export const HEADER: Bytes = fromText(HEADER_TEXT)

export const text = (b: Bytes) => b.map((x) => (x >= 32 && x < 127 ? String.fromCharCode(x) : "\u00b7")).join("")
export const be32 = (n: number): Bytes => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
export const be64 = (n: number): Bytes => [...be32(Math.floor(n / 2 ** 32)), ...be32(n >>> 0)] // n below 2^53

/** The attack on encryption alone: change the plaintext at `offset` from `from` to `to` by editing the ciphertext, no key needed. */
export function flipTo(ct: Bytes, offset: number, from: string, to: string): Bytes {
  const a = fromText(from), b = fromText(to)
  return ct.map((v, i) => (i >= offset && i < offset + a.length ? v ^ a[i - offset] ^ b[i - offset] : v))
}

// ---- the four schemes ------------------------------------------------------------------------------------
export type Scheme = "none" | "eam" | "mte" | "etm"
export type Sealed = { header: Bytes; iv: Bytes; ct: Bytes; tag: Bytes }
export type Result = {
  ok: boolean
  reason: "ok" | "bad mac" | "bad padding" | "too short"
  plaintext: Bytes | null // what the receiver now holds, even if it will be thrown away
  decryptedFirst: boolean // true when the receiver had to decrypt and parse before it could check anything
}
/** What the MAC of encrypt-then-MAC covers. FULL is correct. */
export type Cover = { header: boolean; nonce: boolean; lengths: boolean }
export const FULL: Cover = { header: true, nonce: true, lengths: true }

/** The bytes the MAC reads: header, nonce, ciphertext, then both lengths as 8-byte numbers. */
export function macInput(header: Bytes, nonce: Bytes, ct: Bytes, cover: Cover = FULL): Bytes {
  return [
    ...(cover.header ? header : []),
    ...(cover.nonce ? nonce : []),
    ...ct,
    ...(cover.lengths ? [...be64(header.length), ...be64(ct.length)] : []),
  ]
}

export function seal(scheme: Scheme, pt: Bytes = MESSAGE, header: Bytes = HEADER, cover: Cover = FULL): Sealed {
  if (scheme === "none") return { header, iv: NONCE, ct: ctr(pt, ENC_KEY, NONCE), tag: [] }
  if (scheme === "eam") return { header, iv: NONCE, ct: ctr(pt, ENC_KEY, NONCE), tag: hmacSha256(MAC_KEY, pt) } // tag of the plaintext, in the open
  if (scheme === "mte") return { header, iv: IV, ct: cbc(pad([...pt, ...hmacSha256(MAC_KEY, pt)]), ENC_KEY, IV), tag: [] } // tag inside the encryption
  const ct = ctr(pt, ENC_KEY, NONCE)
  return { header, iv: NONCE, ct, tag: hmacSha256(MAC_KEY, macInput(header, NONCE, ct, cover)) }
}

/** Remove PKCS#7 padding, or null when it is not valid. */
function unpad(b: Bytes): Bytes | null {
  const n = b.at(-1) ?? 0
  if (n < 1 || n > 16 || n > b.length) return null
  return b.slice(-n).every((x) => x === n) ? b.slice(0, -n) : null
}

export function open(scheme: Scheme, s: Sealed, cover: Cover = FULL): Result {
  if (scheme === "none") return { ok: true, reason: "ok", plaintext: ctr(s.ct, ENC_KEY, s.iv), decryptedFirst: false }
  if (scheme === "eam") {
    const pt = ctr(s.ct, ENC_KEY, s.iv) // decrypt first: the tag is of the plaintext
    const ok = sameTag(s.tag, hmacSha256(MAC_KEY, pt))
    return { ok, reason: ok ? "ok" : "bad mac", plaintext: pt, decryptedFirst: true }
  }
  if (scheme === "mte") {
    if (s.ct.length === 0 || s.ct.length % 16) return { ok: false, reason: "too short", plaintext: null, decryptedFirst: true }
    const dec = cbcDecrypt(s.ct, ENC_KEY, s.iv)
    const body = unpad(dec)
    if (!body) return { ok: false, reason: "bad padding", plaintext: dec, decryptedFirst: true }
    if (body.length < 32) return { ok: false, reason: "too short", plaintext: body, decryptedFirst: true }
    const pt = body.slice(0, -32)
    const ok = sameTag(body.slice(-32), hmacSha256(MAC_KEY, pt))
    return { ok, reason: ok ? "ok" : "bad mac", plaintext: pt, decryptedFirst: true }
  }
  const ok = sameTag(s.tag, hmacSha256(MAC_KEY, macInput(s.header, s.iv, s.ct, cover)))
  return { ok, reason: ok ? "ok" : "bad mac", plaintext: ok ? ctr(s.ct, ENC_KEY, s.iv) : null, decryptedFirst: false }
}

/** MAC-then-encrypt with CBC leaks through its error messages: 256 guesses at the last byte of the first block. */
export function mteOracle(s: Sealed): { recovered: number; badPadding: number; other: number } {
  const c0 = s.ct.slice(0, 16)
  let badPadding = 0, recovered = -1
  for (let g = 0; g < 256; g++) {
    const iv = s.iv.slice()
    iv[15] = g
    const r = open("mte", { ...s, iv, ct: c0 })
    if (r.reason === "bad padding") badPadding++
    else if (recovered < 0) recovered = g ^ 1 ^ s.iv[15] // padding was a lone 01, so the plaintext byte is g xor 01 xor the real iv byte
  }
  return { recovered, badPadding, other: 256 - badPadding }
}

// ---- header, nonce and length framing ---------------------------------------------------------------------
/** Wire format used by the lab: [header length][header][nonce, 12][ciphertext][tag, 32]. */
export const pack = (s: Sealed): Bytes => [s.header.length, ...s.header, ...s.iv, ...s.ct, ...s.tag]
export function unpack(b: Bytes): Sealed {
  const hl = b[0]
  return { header: b.slice(1, 1 + hl), iv: b.slice(1 + hl, 13 + hl), ct: b.slice(13 + hl, -32), tag: b.slice(-32) }
}
/** The attacker lowers the header length byte by one: the last header byte now reads as the first nonce byte, and so on. */
export const shiftBoundary = (wire: Bytes): Bytes => [wire[0] - 1, ...wire.slice(1)]

// ---- GCM: how the tag is built ------------------------------------------------------------------------------
// GF(2^128) with the bit order of SP 800-38D: the leftmost bit is the x^0 coefficient.
export function gmul(x: Bytes, y: Bytes): Bytes {
  let z: Bytes = Array<number>(16).fill(0), v = y.slice()
  for (let i = 0; i < 128; i++) {
    if ((x[i >> 3] >> (7 - (i & 7))) & 1) z = xor(z, v)
    const lsb = v[15] & 1
    v = v.map((b, j) => (b >> 1) | (j ? (v[j - 1] & 1) << 7 : 0))
    if (lsb) v[0] ^= 0xe1
  }
  return z
}
const ONE: Bytes = [0x80, ...Array<number>(15).fill(0)] // the field element 1
const blocks16 = (b: Bytes): Bytes[] => Array.from({ length: Math.ceil(b.length / 16) }, (_, i) => [...b.slice(16 * i, 16 * i + 16), ...Array<number>(Math.max(0, 16 * i + 16 - b.length)).fill(0)])
/** The final block of GHASH: the bit length of the associated data, then of the ciphertext. */
export const lengthBlock = (aadLen: number, ctLen: number): Bytes => [...be64(aadLen * 8), ...be64(ctLen * 8)]

export function gcmParts(pt: Bytes, key: Bytes, nonce: Bytes, aad: Bytes = []) {
  const h = aesBlock(Array<number>(16).fill(0), key) // the hash key: AES of sixteen zero bytes
  const mask = aesBlock(counterBlock(nonce, 1), key) // AES of the first counter block hides the tag
  const ct = ctr(pt, key, nonce, 2)
  const inputs = [...blocks16(aad), ...blocks16(ct), lengthBlock(aad.length, ct.length)]
  const ys: Bytes[] = []
  let y: Bytes = Array<number>(16).fill(0)
  for (const b of inputs) ys.push((y = gmul(xor(y, b), h)))
  return { h, mask, ct, inputs, ys, ghash: y, tag: xor(mask, y) }
}

// ---- key commitment: one ciphertext, two keys ----------------------------------------------------------------
const powInv = (a: Bytes): Bytes => {
  // a^(2^128 - 2) is the inverse in GF(2^128)
  let r = ONE, s = a
  for (let i = 1; i < 128; i++) r = gmul(r, (s = gmul(s, s)))
  return r
}
/** A 48-byte ciphertext and tag that AES-128-GCM opens under both keys. Block 0 is a chosen message for key A, block 1 for key B. */
export function commitCollision(keyA: Bytes, keyB: Bytes, nonce: Bytes, msgA: Bytes, msgB: Bytes) {
  const hA = aesBlock(Array<number>(16).fill(0), keyA), hB = aesBlock(Array<number>(16).fill(0), keyB)
  const ks = (key: Bytes, i: number) => aesBlock(counterBlock(nonce, i), key)
  const c0 = xor(msgA, ks(keyA, 2)) // under key A this block decrypts to msgA
  const c1 = xor(msgB, ks(keyB, 3)) // under key B this block decrypts to msgB
  const len = lengthBlock(0, 48)
  const pow = (h: Bytes, n: number) => Array.from({ length: n - 1 }).reduce<Bytes>((p) => gmul(p, h), h)
  const sum = (n: number) => xor(pow(hA, n), pow(hB, n))
  const dj = xor(aesBlock(counterBlock(nonce, 1), keyA), aesBlock(counterBlock(nonce, 1), keyB))
  // tags are equal when cx (hA^2 + hB^2) = dj + c0 (hA^4 + hB^4) + c1 (hA^3 + hB^3) + len (hA + hB)
  const rhs = xor(xor(dj, gmul(c0, sum(4))), xor(gmul(c1, sum(3)), gmul(len, sum(1))))
  const cx = gmul(rhs, powInv(sum(2)))
  const ct = [...c0, ...c1, ...cx]
  const tag = xor(aesBlock(counterBlock(nonce, 1), keyA), gcmGhash(hA, ct))
  return { ct, tag }
}
function gcmGhash(h: Bytes, ct: Bytes): Bytes {
  let y: Bytes = Array<number>(16).fill(0)
  for (const b of [...blocks16(ct), lengthBlock(0, ct.length)]) y = gmul(xor(y, b), h)
  return y
}

// ---- chunked streams -----------------------------------------------------------------------------------------
export const PREFIX: Bytes = [0x53, 0x54, 0x52, 0x45, 0x41, 0x4d, 0x31] // "STREAM1", 7 bytes
/** Per-chunk nonce: 7-byte prefix, 4-byte chunk number, 1 byte that is 1 only on the last chunk. */
export const chunkNonce = (prefix: Bytes, index: number, last: boolean): Bytes => [...prefix, ...be32(index), last ? 1 : 0]

/** `nonce` is only used by the naive kind, where each chunk carries its own fresh nonce and knows nothing about its place. */
export type Chunk = { ct: Bytes; tag: Bytes; nonce?: Bytes }
export type StreamKind = "naive" | "stream"
const freshNonce = (i: number): Bytes => [...NONCE.slice(0, 8), 0xa0, 0xa1, 0xa2, i] // stands in for a random nonce per chunk

export function streamSeal(kind: StreamKind, chunks: Bytes[], key: Bytes = ENC_KEY): Chunk[] {
  return chunks.map((c, i) => {
    const nonce = kind === "stream" ? chunkNonce(PREFIX, i, i === chunks.length - 1) : freshNonce(i)
    return { ...gcm(c, key, nonce), ...(kind === "naive" ? { nonce } : {}) }
  })
}
/** Opens in order. Returns the chunks released and the error that stopped it, if any. */
export function streamOpen(kind: StreamKind, sealed: Chunk[], key: Bytes = ENC_KEY): { released: Bytes[]; error: string | null } {
  const released: Bytes[] = []
  for (let i = 0; i < sealed.length; i++) {
    const nonce = kind === "stream" ? chunkNonce(PREFIX, i, i === sealed.length - 1) : sealed[i].nonce!
    const pt = gcmOpen(sealed[i].ct, sealed[i].tag, key, nonce)
    if (!pt) return { released, error: `chunk ${i} rejected` }
    released.push(pt)
  }
  return { released, error: null }
}

// ---- how many messages can one key carry ---------------------------------------------------------------------
/** log2 of the chance that any two of 2^log2n random nonces of `bits` bits are equal (birthday bound, n^2 / 2 / 2^bits). */
export const log2Collision = (log2n: number, bits: number) => 2 * log2n - 1 - bits
