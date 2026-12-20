// Hybrid encryption for the lesson: a toy key capsule on the clock of 23 (the numbers of the Diffie-Hellman lesson),
// a chunked package sealed with AES-128-GCM, and HPKE base mode (RFC 9180) with X25519, HKDF-SHA256 and AES-128-GCM or ChaCha20-Poly1305.
// Built on lib/dh.ts, lib/kdf.ts, lib/modes.ts and lib/chacha.ts. Teaching code, not constant-time. Bytes are lists of numbers 0..255.
import { modPow } from "./dh.ts"
import { extract, expand, hkdf, hmacSha256, fromText, fromHex, toHex, type Bytes } from "./kdf.ts"
import { gcm, gcmOpen } from "./modes.ts"
import * as chacha from "./chacha.ts"

export { fromText, fromHex, toHex, hkdf }
export type { Bytes }

// ---- the running example -------------------------------------------------------------------------------
export const TOY = { p: 23, g: 5 }
export const BOB = { sk: 15, pk: 19 } // Bob's private number and the public one he publishes: 5^15 mod 23
export const ALICE_E = 6 // Alice's throwaway private number: her enc is 5^6 mod 23 = 8
export const FILE_TEXT = "Beauty is truth, truth beauty" // 29 bytes: also the plaintext of RFC 9180 appendix A
export const CHUNK_SIZE = 10
export const HEADER_TEXT = "keats.txt"
export const LABEL_TEXT = "toy-hybrid v1"
export const FILE: Bytes = fromText(FILE_TEXT)
export const HEADER: Bytes = fromText(HEADER_TEXT)
export const LABEL: Bytes = fromText(LABEL_TEXT)
export const chunksOf = (data: Bytes, size = CHUNK_SIZE): Bytes[] => Array.from({ length: Math.max(1, Math.ceil(data.length / size)) }, (_, i) => data.slice(i * size, (i + 1) * size))
export const be32 = (n: number): Bytes => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
export const text = (b: Bytes) => b.map((x) => (x >= 32 && x < 127 ? String.fromCharCode(x) : "\u00b7")).join("")

// ---- the toy capsule -----------------------------------------------------------------------------------
/** Alice's side: a throwaway number e gives the public `enc`, and Bob's public key raised to e gives the shared number. */
export const encap = (pkR: number, e: number, p = TOY.p, g = TOY.g) => ({ enc: modPow(g, e, p), shared: modPow(pkR, e, p) })
/** A value is acceptable when it is 2 to p-2 (as in the Diffie-Hellman lesson), so 0, 1 and p-1 never give a fixed secret. */
export const validPublic = (v: number, p = TOY.p) => Number.isInteger(v) && v >= 2 && v <= p - 2
/** Bob's side: enc raised to his private number, or null for a value he must refuse. enc is used as given: 31 is not reduced to 8. */
export const decap = (enc: number, sk: number, p = TOY.p): number | null => (validPublic(enc, p) ? modPow(enc, sk, p) : null)

export type Bind = { enc: boolean; pk: boolean }
export const BOTH: Bind = { enc: true, pk: true }
/** The 16-byte AES key: HKDF-SHA-256 over the shared number, with the label, enc and Bob's public key as info. `bind` switches parts off for the lab. */
export const deriveKey = (shared: number, enc: number, pkR: number, bind: Bind = BOTH): Bytes =>
  hkdf([shared], [], [...LABEL, ...(bind.enc ? [enc] : []), ...(bind.pk ? [pkR] : [])], 16)

/** 12 bytes: seven zeros, the chunk number in four bytes, then 1 for the last chunk and 0 for the others. Safe only because the key is new for every package. */
export const counterNonce = (index: number, last: boolean): Bytes => [0, 0, 0, 0, 0, 0, 0, ...be32(index), last ? 1 : 0]

export type Package = { enc: number; chunks: Bytes[] } // each chunk is ciphertext followed by the 16-byte tag
export const sealChunk = (key: Bytes, index: number, last: boolean, aad: Bytes, pt: Bytes): Bytes => {
  const { ct, tag } = gcm(pt, key, counterNonce(index, last), aad)
  return [...ct, ...tag]
}
export const openChunk = (key: Bytes, index: number, last: boolean, aad: Bytes, blob: Bytes): Bytes | null =>
  blob.length < 16 ? null : gcmOpen(blob.slice(0, -16), blob.slice(-16), key, counterNonce(index, last), aad)

/** Alice: capsule, key, then every chunk with its number and last mark. */
export function sealFile(pkR: number, e: number, plain: Bytes[], aad: Bytes = HEADER, bind: Bind = BOTH, markLast = true): Package {
  const { enc, shared } = encap(pkR, e)
  const key = deriveKey(shared, enc, pkR, bind)
  return { enc, chunks: plain.map((c, i) => sealChunk(key, i, markLast && i === plain.length - 1, aad, c)) }
}
export type Opened = { plain: Bytes[] | null; verdict: string; each: boolean[] }
/** Bob: nothing is released unless the capsule is valid and every chunk verifies, the last one as the last. `enc` may be a different spelling of the same number. */
export function openFile(sk: number, pkR: number, pkg: Package, aad: Bytes = HEADER, bind: Bind = BOTH, markLast = true): Opened {
  const shared = decap(pkg.enc, sk)
  if (shared === null) return { plain: null, verdict: "refused: the public value is not allowed", each: [] }
  const key = deriveKey(shared, pkg.enc, pkR, bind)
  const outs = pkg.chunks.map((c, i) => openChunk(key, i, markLast && i === pkg.chunks.length - 1, aad, c))
  const each = outs.map((o) => o !== null)
  if (!pkg.chunks.length) return { plain: null, verdict: "refused: no chunks", each }
  if (each.some((x) => !x)) return { plain: null, verdict: `refused: chunk ${each.indexOf(false) + 1} failed its check`, each }
  return { plain: outs as Bytes[], verdict: "opened", each }
}

// ---- the stand-in AEAD of the exercises: an HMAC-SHA-256 stream plus an HMAC tag (the listing uses AES-GCM) ----
const ks = (key: Bytes, nonce: Bytes, i: number) => hmacSha256(key, [...fromText("ks"), ...nonce, ...be32(i)])
const toyTag = (key: Bytes, nonce: Bytes, aad: Bytes, ct: Bytes) => hmacSha256(key, [...fromText("tag"), ...nonce, ...be32(aad.length), ...aad, ...ct]).slice(0, 16)
export const toySeal = (key: Bytes, nonce: Bytes, aad: Bytes, pt: Bytes): Bytes => {
  const ct = pt.map((b, i) => b ^ ks(key, nonce, Math.floor(i / 32))[i % 32])
  return [...ct, ...toyTag(key, nonce, aad, ct)]
}
export const toyOpen = (key: Bytes, nonce: Bytes, aad: Bytes, blob: Bytes): Bytes | null => {
  if (blob.length < 16) return null
  const ct = blob.slice(0, -16), tag = blob.slice(-16), want = toyTag(key, nonce, aad, ct)
  let diff = 0
  want.forEach((b, i) => (diff |= b ^ tag[i]))
  return diff === 0 ? ct.map((b, i) => b ^ ks(key, nonce, Math.floor(i / 32))[i % 32]) : null
}

// ---- sizes -------------------------------------------------------------------------------------------
/** RFC 8017 section 7.1.1: RSA-OAEP carries at most k - 2*hLen - 2 bytes, k being the modulus length in bytes. */
export const oaepMax = (modulusBytes: number, hashBytes: number) => modulusBytes - 2 * hashBytes - 2
export const TAG = 16
/** What goes on the wire for a file of `size` bytes: the sealed key and the locked file. */
export const packageSizes = (size: number, way: "rsa" | "dh") => ({ sealedKey: way === "rsa" ? 256 : 32, locked: size + TAG })
export const rsaBlocksNeeded = (size: number) => Math.max(1, Math.ceil(size / oaepMax(256, 32)))

// ---- X25519 (RFC 7748 section 5) ---------------------------------------------------------------------------
const P25519 = 2n ** 255n - 19n
const mod = (a: bigint) => ((a % P25519) + P25519) % P25519
const inv = (a: bigint) => { let r = 1n, b = mod(a), e = P25519 - 2n; while (e > 0n) { if (e & 1n) r = mod(r * b); b = mod(b * b); e >>= 1n } return r }
const le = (b: Bytes) => b.reduce((n, x, i) => n | (BigInt(x) << BigInt(8 * i)), 0n)
const unle = (n: bigint, len: number): Bytes => Array.from({ length: len }, (_, i) => Number((n >> BigInt(8 * i)) & 255n))
/** Scalar k times the point with u-coordinate u, both 32 bytes. The top bit of u is ignored, which is exactly what makes enc malleable. */
export function x25519(k: Bytes, u: Bytes): Bytes {
  const kk = k.slice(); kk[0] &= 248; kk[31] &= 127; kk[31] |= 64
  const kn = le(kk), x1 = le(u.map((v, i) => (i === 31 ? v & 127 : v)))
  let x2 = 1n, z2 = 0n, x3 = x1, z3 = 1n, swap = 0n
  for (let t = 254; t >= 0; t--) {
    const bit = (kn >> BigInt(t)) & 1n
    if (swap ^ bit) { [x2, x3] = [x3, x2]; [z2, z3] = [z3, z2] }
    swap = bit
    const A = mod(x2 + z2), AA = mod(A * A), B = mod(x2 - z2), BB = mod(B * B), E = mod(AA - BB)
    const C = mod(x3 + z3), D = mod(x3 - z3), DA = mod(D * A), CB = mod(C * B)
    x3 = mod((DA + CB) ** 2n); z3 = mod(x1 * mod((DA - CB) ** 2n))
    x2 = mod(AA * BB); z2 = mod(E * (AA + 121665n * E))
  }
  if (swap) { [x2, x3] = [x3, x2]; [z2, z3] = [z3, z2] }
  return unle(mod(x2 * inv(z2)), 32)
}
export const BASE: Bytes = [9, ...new Array<number>(31).fill(0)]
export const x25519Public = (sk: Bytes) => x25519(sk, BASE)

// ---- HPKE base mode, RFC 9180 ----------------------------------------------------------------------------
export const AEADS = { gcm: { id: 1, nk: 16, name: "AES-128-GCM" }, chacha: { id: 3, nk: 32, name: "ChaCha20Poly1305" } } as const
export type AeadName = keyof typeof AEADS
const i2osp = (n: number, len: number): Bytes => Array.from({ length: len }, (_, i) => Math.floor(n / 2 ** (8 * (len - 1 - i))) & 255)
const KEM_SUITE: Bytes = [...fromText("KEM"), ...i2osp(0x20, 2)]
const hpkeSuite = (a: AeadName): Bytes => [...fromText("HPKE"), ...i2osp(0x20, 2), ...i2osp(1, 2), ...i2osp(AEADS[a].id, 2)]
const labeledExtract = (suite: Bytes, salt: Bytes, label: string, ikm: Bytes) => extract(salt, [...fromText("HPKE-v1"), ...suite, ...fromText(label), ...ikm])
const labeledExpand = (suite: Bytes, prk: Bytes, label: string, info: Bytes, len: number) => expand(prk, [...i2osp(len, 2), ...fromText("HPKE-v1"), ...suite, ...fromText(label), ...info], len)

export const isAllZero = (b: Bytes) => b.every((x) => x === 0)
/** DHKEM(X25519, HKDF-SHA256) Encap with a chosen ephemeral private key. Throws when the Diffie-Hellman result is all zeros (RFC 9180 section 7.1.4). */
export function dhkemEncap(skE: Bytes, pkR: Bytes) {
  const dh = x25519(skE, pkR)
  if (isAllZero(dh)) throw new Error("all-zero Diffie-Hellman result")
  const enc = x25519Public(skE)
  const eae = labeledExtract(KEM_SUITE, [], "eae_prk", dh)
  return { enc, dh, sharedSecret: labeledExpand(KEM_SUITE, eae, "shared_secret", [...enc, ...pkR], 32) }
}
export function dhkemDecap(enc: Bytes, skR: Bytes): Bytes {
  const dh = x25519(skR, enc)
  if (isAllZero(dh)) throw new Error("all-zero Diffie-Hellman result")
  const eae = labeledExtract(KEM_SUITE, [], "eae_prk", dh)
  return labeledExpand(KEM_SUITE, eae, "shared_secret", [...enc, ...x25519Public(skR)], 32)
}
export type Context = { suite: Bytes; ksContext: Bytes; secret: Bytes; key: Bytes; baseNonce: Bytes; exporterSecret: Bytes; aead: AeadName }
/** KeySchedule in base mode: mode 0, no pre-shared key. */
export function keySchedule(sharedSecret: Bytes, info: Bytes, aead: AeadName = "gcm"): Context {
  const suite = hpkeSuite(aead)
  const pskIdHash = labeledExtract(suite, [], "psk_id_hash", [])
  const infoHash = labeledExtract(suite, [], "info_hash", info)
  const ksContext = [0, ...pskIdHash, ...infoHash]
  const secret = labeledExtract(suite, sharedSecret, "secret", [])
  return {
    suite, ksContext, secret, aead,
    key: labeledExpand(suite, secret, "key", ksContext, AEADS[aead].nk),
    baseNonce: labeledExpand(suite, secret, "base_nonce", ksContext, 12),
    exporterSecret: labeledExpand(suite, secret, "exp", ksContext, 32),
  }
}
/** base_nonce XOR the sequence number as 12 big-endian bytes (RFC 9180 section 5.2). */
export const hpkeNonce = (baseNonce: Bytes, seq: number): Bytes => baseNonce.map((b, i) => b ^ (i >= 4 ? i2osp(seq, 8)[i - 4] : 0))
export function hpkeSeal(ctx: Context, seq: number, aad: Bytes, pt: Bytes): Bytes {
  const nonce = hpkeNonce(ctx.baseNonce, seq)
  if (ctx.aead === "gcm") { const { ct, tag } = gcm(pt, ctx.key, nonce, aad); return [...ct, ...tag] }
  const { ciphertext, tag } = chacha.seal(ctx.key, nonce, aad, pt)
  return [...ciphertext, ...tag]
}
export function hpkeOpen(ctx: Context, seq: number, aad: Bytes, blob: Bytes): Bytes | null {
  const nonce = hpkeNonce(ctx.baseNonce, seq), ct = blob.slice(0, -16), tag = blob.slice(-16)
  return ctx.aead === "gcm" ? gcmOpen(ct, tag, ctx.key, nonce, aad) : chacha.open(ctx.key, nonce, aad, ct, tag)
}

/** RFC 9180 appendix A.1.1 and A.2.1, base mode, X25519 / HKDF-SHA256. */
export const RFC = {
  info: "4f6465206f6e2061204772656369616e2055726e",
  skEm: "52c4a758a802cd8b936eceea314432798d5baf2d7e9235dc084ab1b9cfa2f736",
  pkEm: "37fda3567bdbd628e88668c3c8d7e97d1d1253b6d4ea6d44c150f741f1bf4431",
  skRm: "4612c550263fc8ad58375df3f557aac531d26850903e55a9f23f21d8534e8ac8",
  pkRm: "3948cfe0ad1ddb695d780e59077195da6c56506b027329794ab02bca80815c4d",
  pt: "4265617574792069732074727574682c20747275746820626561757479",
} as const
