// SHA-256 as specified in FIPS 180-4, written to be read. Bytes are lists of numbers 0..255, words are 32-bit numbers.
// Other lessons import `sha256(msg: number[]): number[]` from here, so keep that signature.

export type Bytes = number[]

export const toHex = (b: Bytes) => b.map((x) => x.toString(16).padStart(2, "0")).join("")
export const word = (x: number) => (x >>> 0).toString(16).padStart(8, "0")
export const fromText = (s: string): Bytes => Array.from(new TextEncoder().encode(s))
export const fromHex = (h: string): Bytes => (h.match(/../g) ?? []).map((x) => parseInt(x, 16))

// --- constants: FIPS 180-4 sections 4.2.2 and 5.3.3 -------------------------------------------------
// K[i] is the first 32 bits of the fractional part of the cube root of the i-th prime, and the start
// value is the same for the square roots of the first 8 primes. BigInt keeps the roots exact.
function primes(n: number): number[] {
  const out: number[] = []
  for (let c = 2; out.length < n; c++) if (out.every((p) => c % p)) out.push(c)
  return out
}
function iroot(n: bigint, k: bigint): bigint {
  let lo = 0n, hi = 1n << 128n
  while (lo < hi) {
    const mid = (lo + hi + 1n) >> 1n
    if (mid ** k <= n) lo = mid
    else hi = mid - 1n
  }
  return lo
}
const fraction = (p: number, k: bigint) => Number(iroot(BigInt(p) << (32n * k), k) & 0xffffffffn)
export const H0: number[] = primes(8).map((p) => fraction(p, 2n))
export const K: number[] = primes(64).map((p) => fraction(p, 3n))

// --- the building blocks ----------------------------------------------------------------------------
export const rotr = (x: number, n: number) => ((x >>> n) | (x << (32 - n))) >>> 0
const shr = (x: number, n: number) => x >>> n
export const sigma0 = (x: number) => (rotr(x, 7) ^ rotr(x, 18) ^ shr(x, 3)) >>> 0 // small sigmas: the schedule
export const sigma1 = (x: number) => (rotr(x, 17) ^ rotr(x, 19) ^ shr(x, 10)) >>> 0
export const Sigma0 = (x: number) => (rotr(x, 2) ^ rotr(x, 13) ^ rotr(x, 22)) >>> 0 // big sigmas: the rounds
export const Sigma1 = (x: number) => (rotr(x, 6) ^ rotr(x, 11) ^ rotr(x, 25)) >>> 0
export const ch = (e: number, f: number, g: number) => ((e & f) ^ (~e & g)) >>> 0 // e chooses between f and g
export const maj = (a: number, b: number, c: number) => ((a & b) ^ (a & c) ^ (b & c)) >>> 0 // majority vote

/** Message, then 0x80, then zeros, then the message length in bits as 8 bytes: a multiple of 64 bytes. */
export function pad(msg: Bytes): Bytes {
  const zeros = (55 - msg.length) & 63 // (length + 1 + zeros) leaves exactly 8 bytes of room in the last block
  const bits = BigInt(msg.length) * 8n
  const len = Array.from({ length: 8 }, (_, i) => Number((bits >> BigInt(8 * (7 - i))) & 0xffn))
  return [...msg, 0x80, ...new Array<number>(zeros).fill(0), ...len]
}

/** A 64-byte block as 16 big-endian words. */
export function blockWords(block: Bytes): number[] {
  return Array.from({ length: 16 }, (_, i) => ((block[4 * i] << 24) | (block[4 * i + 1] << 16) | (block[4 * i + 2] << 8) | block[4 * i + 3]) >>> 0)
}

/** The message schedule: 16 words grow to 64. */
export function schedule(w16: number[]): number[] {
  const w = w16.slice()
  for (let t = 16; t < 64; t++) w.push((sigma1(w[t - 2]) + w[t - 7] + sigma0(w[t - 15]) + w[t - 16]) >>> 0)
  return w
}

export type Vars = number[] // a, b, c, d, e, f, g, h
export type RoundTrace = { t: number; k: number; w: number; t1: number; t2: number; before: Vars; after: Vars }

/** One round: eight variables in, eight out. */
export function round(v: Vars, k: number, w: number): RoundTrace & { t: number } {
  const [a, b, c, d, e, f, g, h] = v
  const t1 = (h + Sigma1(e) + ch(e, f, g) + k + w) >>> 0
  const t2 = (Sigma0(a) + maj(a, b, c)) >>> 0
  return { t: 0, k, w, t1, t2, before: v, after: [(t1 + t2) >>> 0, a, b, c, (d + t1) >>> 0, e, f, g] }
}

/** Mix one 64-byte block into the running value of eight words, and keep every round. */
export function compressTrace(H: number[], block: Bytes) {
  const W = schedule(blockWords(block))
  let v: Vars = H.slice()
  const rounds: RoundTrace[] = []
  for (let t = 0; t < 64; t++) {
    const r = round(v, K[t], W[t])
    rounds.push({ ...r, t })
    v = r.after
  }
  return { W, rounds, out: H.map((x, i) => (x + v[i]) >>> 0) }
}
export const compress = (H: number[], block: Bytes) => compressTrace(H, block).out

/** Continue hashing from a saved running value. `done` is how many bytes that value already covers (a multiple of 64). */
export function hashFrom(H: number[], done: number, tail: Bytes): Bytes {
  // pad() only knows the tail, so write the true total length by padding a message of that size and keeping the end
  const total = done + tail.length
  const padded = [...tail, ...pad(new Array<number>(total).fill(0)).slice(total)]
  let h = H
  for (let i = 0; i < padded.length; i += 64) h = compress(h, padded.slice(i, i + 64))
  return h.flatMap((x) => [x >>> 24, (x >>> 16) & 255, (x >>> 8) & 255, x & 255])
}

/** SHA-256 of a list of bytes: 32 bytes out. */
export const sha256 = (msg: Bytes): Bytes => hashFrom(H0, 0, msg)

/** Everything the stepper shows: padded bytes, and for every block its schedule, rounds and running value. */
export function trace(msg: Bytes) {
  const padded = pad(msg)
  let H = H0.slice()
  const blocks = []
  for (let i = 0; i < padded.length; i += 64) {
    const block = padded.slice(i, i + 64)
    const c = compressTrace(H, block)
    blocks.push({ block, before: H, ...c })
    H = c.out
  }
  return { padded, blocks, digest: H }
}

/** Number of bits that differ between two byte lists of equal length. */
export function bitDiff(a: Bytes, b: Bytes): number {
  let n = 0
  for (let i = 0; i < a.length; i++) for (let x = a[i] ^ b[i]; x; x &= x - 1) n++
  return n
}

/** The bytes SHA-256 appends to a message of `len` bytes before the length field: 0x80 and zeros, then 8 length bytes. */
export const gluePad = (len: number): Bytes => pad(new Array<number>(len).fill(0)).slice(len)

/**
 * Length extension. Knowing only tag = sha256(secret || msg), the length of the secret, msg and the new text,
 * anyone can produce sha256(secret || msg || glue || extra) without the secret.
 */
export function extend(tag: Bytes, secretLen: number, msg: Bytes, extra: Bytes) {
  const glue = gluePad(secretLen + msg.length)
  const state = blockWords(tag.concat(new Array<number>(32).fill(0))).slice(0, 8)
  const forged = hashFrom(state, secretLen + msg.length + glue.length, extra)
  return { message: [...msg, ...glue, ...extra], tag: forged }
}

/** HMAC-SHA-256 (RFC 2104): hash the message inside a pad made from the key, then hash that inside a second pad. */
export function hmac(key: Bytes, msg: Bytes): Bytes {
  const k = key.length > 64 ? sha256(key) : key
  const block = [...k, ...new Array<number>(64 - k.length).fill(0)]
  const inner = sha256([...block.map((x) => x ^ 0x36), ...msg])
  return sha256([...block.map((x) => x ^ 0x5c), ...inner])
}
