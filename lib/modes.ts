// Block cipher modes on top of lib/aes.ts (AES-128): ECB, CBC, CTR and GCM, written for teaching.
// Not constant-time and not for production: use a vetted library (see the "safe" listings).
import { SBOX, SHIFT_FROM, encrypt, expandKey, toHex, xtime, type Bytes } from "./aes.ts"

export type { Bytes }

/** PKCS#7: always adds 1..16 bytes, each equal to the number of bytes added. */
export function pad(b: Bytes): Bytes {
  const n = 16 - (b.length % 16)
  return [...b, ...Array<number>(n).fill(n)]
}

export const blocks = (b: Bytes): Bytes[] => Array.from({ length: Math.ceil(b.length / 16) }, (_, i) => b.slice(16 * i, 16 * i + 16))

export const xor = (a: Bytes, b: Bytes): Bytes => a.slice(0, Math.min(a.length, b.length)).map((x, i) => x ^ b[i])

const INV_SBOX = (() => {
  const inv = new Array<number>(256)
  SBOX.forEach((v, i) => (inv[v] = i))
  return inv
})()
const mul = (a: number, b: number) => {
  let r = 0
  for (; b; b >>= 1, a = xtime(a)) if (b & 1) r ^= a
  return r
}

/** Inverse cipher (FIPS-197 section 5.3): undo the rounds in reverse order. */
export function decryptBlock(ct: Bytes, key: Bytes): Bytes {
  const keys = expandKey(key)
  let s = xor(ct, keys[10])
  for (let r = 9; r >= 0; r--) {
    const t = s.slice()
    SHIFT_FROM.forEach((from, i) => (t[from] = s[i])) // inverse ShiftRows
    s = xor(t.map((b) => INV_SBOX[b]), keys[r])
    if (r > 0) {
      const o = s.slice()
      for (let c = 0; c < 4; c++) {
        const [a0, a1, a2, a3] = s.slice(4 * c, 4 * c + 4)
        o[4 * c] = mul(a0, 14) ^ mul(a1, 11) ^ mul(a2, 13) ^ mul(a3, 9)
        o[4 * c + 1] = mul(a0, 9) ^ mul(a1, 14) ^ mul(a2, 11) ^ mul(a3, 13)
        o[4 * c + 2] = mul(a0, 13) ^ mul(a1, 9) ^ mul(a2, 14) ^ mul(a3, 11)
        o[4 * c + 3] = mul(a0, 11) ^ mul(a1, 13) ^ mul(a2, 9) ^ mul(a3, 14)
      }
      s = o
    }
  }
  return s
}

/** ECB: every block on its own, so equal plaintext blocks give equal ciphertext blocks. Whole blocks only. */
export const ecb = (pt: Bytes, key: Bytes): Bytes => blocks(pt).flatMap((b) => encrypt(b, key))
export const ecbDecrypt = (ct: Bytes, key: Bytes): Bytes => blocks(ct).flatMap((b) => decryptBlock(b, key))

/** CBC: XOR each plaintext block with the previous ciphertext block (the IV for the first). Whole blocks only. */
export function cbc(pt: Bytes, key: Bytes, iv: Bytes): Bytes {
  const out: Bytes = []
  let prev = iv
  for (const b of blocks(pt)) out.push(...(prev = encrypt(xor(b, prev), key)))
  return out
}
export function cbcDecrypt(ct: Bytes, key: Bytes, iv: Bytes): Bytes {
  const out: Bytes = []
  let prev = iv
  for (const b of blocks(ct)) {
    out.push(...xor(decryptBlock(b, key), prev))
    prev = b
  }
  return out
}

/** Nonce (12 bytes) followed by a 32-bit big-endian counter. */
export const counterBlock = (nonce12: Bytes, i: number): Bytes => [...nonce12, (i >>> 24) & 255, (i >>> 16) & 255, (i >>> 8) & 255, i & 255]

/** CTR: XOR the data with encrypted counter blocks. Encrypting and decrypting are the same call; any length. */
export const ctr = (data: Bytes, key: Bytes, nonce12: Bytes, start = 1): Bytes =>
  blocks(data).flatMap((b, i) => xor(b, encrypt(counterBlock(nonce12, start + i), key)))

// GHASH works in GF(2^128) with the bit order of SP 800-38D: the leftmost bit is the x^0 coefficient.
function gmul(x: Bytes, y: Bytes): Bytes {
  let z: Bytes = Array<number>(16).fill(0), v = y
  for (let i = 0; i < 128; i++) {
    if ((x[i >> 3] >> (7 - (i & 7))) & 1) z = xor(z, v)
    const lsb = v[15] & 1
    v = v.map((b, j) => (b >> 1) | (j ? (v[j - 1] & 1) << 7 : 0))
    if (lsb) v[0] ^= 0xe1
  }
  return z
}
const zeroPad = (b: Bytes) => [...b, ...Array<number>((16 - (b.length % 16)) % 16).fill(0)]
const be64 = (bits: number) => [0, 0, 0, 0, (bits / 2 ** 24) & 255, (bits >>> 16) & 255, (bits >>> 8) & 255, bits & 255] // bit counts here stay under 2^32
function ghash(h: Bytes, aad: Bytes, ct: Bytes): Bytes {
  let y: Bytes = Array<number>(16).fill(0)
  for (const b of blocks([...zeroPad(aad), ...zeroPad(ct), ...be64(aad.length * 8), ...be64(ct.length * 8)])) y = gmul(xor(y, b), h)
  return y
}
function tagFor(ct: Bytes, key: Bytes, nonce12: Bytes, aad: Bytes): Bytes {
  const h = encrypt(Array<number>(16).fill(0), key)
  return xor(encrypt(counterBlock(nonce12, 1), key), ghash(h, aad, ct))
}

/** AES-128-GCM with a 96-bit nonce and a full 16-byte tag. The message uses counters from 2; counter 1 masks the tag. */
export function gcm(pt: Bytes, key: Bytes, nonce12: Bytes, aad: Bytes = []): { ct: Bytes; tag: Bytes } {
  const ct = ctr(pt, key, nonce12, 2)
  return { ct, tag: tagFor(ct, key, nonce12, aad) }
}

/** Returns the plaintext, or null when the tag does not match (wrong key, nonce, AAD or altered ciphertext). */
export function gcmOpen(ct: Bytes, tag: Bytes, key: Bytes, nonce12: Bytes, aad: Bytes = []): Bytes | null {
  const want = tagFor(ct, key, nonce12, aad)
  let diff = tag.length ^ want.length
  want.forEach((b, i) => (diff |= b ^ (tag[i] ?? 0)))
  return diff === 0 ? ctr(ct, key, nonce12, 2) : null
}

const seq = (from: number, n: number) => Array.from({ length: n }, (_, i) => from + i)
export const DEMO: { key: Bytes; iv: Bytes; nonce: Bytes; text: string } = {
  key: seq(0x00, 16),
  iv: seq(0x10, 16),
  nonce: seq(0x20, 12),
  text: "PAY 100 TO ALICEPAY 100 TO ALICEPAY 900 TO MALLO",
}

export { toHex }
