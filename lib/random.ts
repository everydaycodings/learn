// Random numbers: a toy generator to break, the counting behind "how many guesses", modulo bias, and HMAC-DRBG (NIST SP 800-90A Rev. 1, 10.1.2).
// Every number in the secure-random lesson comes from here. Built on lib/hmac.ts. For learning only: never use it as a real generator.
import { hmacSha256, toHex, fromHex, fromText, type Bytes } from "./hmac.ts"

export { toHex, fromHex, fromText }
export type { Bytes }

// ---- the toy generator: next = (a * state + c) mod m -------------------------------------------------
export type Lcg = { a: number; c: number; m: number }
/** Small enough to follow by hand. a-1 is a multiple of 2, 5 and 4 and c shares no factor with 100, so it visits all 100 states before repeating (Hull-Dobell). */
export const TINY: Lcg = { a: 21, c: 7, m: 100 }
/** The same recurrence with bigger constants (a, c from Numerical Recipes). a * state stays below 2^53, so plain numbers are exact. */
export const WIDE: Lcg = { a: 1664525, c: 1013904223, m: 2 ** 32 }

export const lcgNext = (state: number, p: Lcg = TINY) => (p.a * state + p.c) % p.m
/** The first n outputs after the seed. For the toy, the output is the state itself. */
export function lcgRun(seed: number, n: number, p: Lcg = TINY): number[] {
  const out: number[] = []
  let s = seed
  for (let i = 0; i < n; i++) out.push((s = lcgNext(s, p)))
  return out
}
/** How many steps until the state comes back to the seed. */
export function lcgPeriod(seed: number, p: Lcg = TINY): number {
  let s = lcgNext(seed, p), n = 1
  while (s !== seed) { s = lcgNext(s, p); n++ }
  return n
}

// The running example: a 6-digit reset token made from the toy generator.
export const TOKEN_DIGITS = 6
export const TOKEN_SPACE = 10 ** TOKEN_DIGITS
/** The toy server: seed the wide generator with the clock (seconds), take its first output, keep six digits. */
export const toyToken = (seconds: number) => String(lcgNext(seconds, WIDE) % TOKEN_SPACE).padStart(TOKEN_DIGITS, "0")
/** The attacker: try every second from `newest` going back, until a seed gives the token. tries counts the seeds tried. */
export function crackToken(token: string, newest: number, window: number): { seed: number | null; tries: number } {
  for (let i = 0; i < window; i++) if (toyToken(newest - i) === token) return { seed: newest - i, tries: i + 1 }
  return { seed: null, tries: window }
}

// ---- counting guesses -----------------------------------------------------------------------------
export const SECONDS_PER_DAY = 24 * 60 * 60
/** Smallest b with 2^b >= n: how many bits it takes to name one of n equally likely choices. */
export function bitsNeeded(n: number): number {
  let b = 0, p = 1
  while (p < n) { p *= 2; b++ }
  return b
}
/** The exact entropy, in bits, of a uniform choice among n things. */
export const entropyBits = (n: number) => Math.log2(n)
/** Years to try every value of a `bits`-bit secret at `perSecond` guesses a second. */
export const yearsToSearch = (bits: number, perSecond: number) => 2 ** bits / perSecond / (365.25 * SECONDS_PER_DAY)

// ---- modulo bias ----------------------------------------------------------------------------------
/** How many of the 256 byte values give each answer 0..m-1 when you take byte mod m. */
export function byteCounts(m: number): number[] {
  const c = new Array<number>(m).fill(0)
  for (let b = 0; b < 256; b++) c[b % m]++
  return c
}
/** Bytes at or above this are thrown away so that every answer has the same number of byte values. */
export const rejectLimit = (m: number) => 256 - (256 % m)
/** Biased die: one byte, mod 6. */
export const dieBiased = (byte: number) => (byte % 6) + 1
/** Unbiased die by rejection: first byte below 252, then mod 6. Returns the roll and how many bytes it read, or null if the bytes ran out. */
export function dieFair(bytes: Bytes): { roll: number; used: number } | null {
  for (let i = 0; i < bytes.length; i++) if (bytes[i] < rejectLimit(6)) return { roll: (bytes[i] % 6) + 1, used: i + 1 }
  return null
}

// ---- token formatting -----------------------------------------------------------------------------
export const tokenText = (bytes: Bytes) => "rst_" + toHex(bytes)

// ---- HMAC-DRBG with SHA-256 (SP 800-90A Rev. 1, section 10.1.2) ---------------------------------
export type Drbg = { k: Bytes; v: Bytes; counter: number }
const cat = (...parts: Bytes[]): Bytes => parts.flat()
const hm = hmacSha256

/** HMAC_DRBG_Update: mixes data into the key K and the value V. With no data it only replaces them. */
export function drbgUpdate(k: Bytes, v: Bytes, data: Bytes = []): { k: Bytes; v: Bytes } {
  k = hm(k, cat(v, [0x00], data))
  v = hm(k, v)
  if (data.length === 0) return { k, v }
  k = hm(k, cat(v, [0x01], data))
  v = hm(k, v)
  return { k, v }
}
/** Instantiate: K is 32 zero bytes, V is 32 bytes of 01, then everything secret is mixed in. */
export function drbgInstantiate(entropy: Bytes, nonce: Bytes, personal: Bytes = []): Drbg {
  const { k, v } = drbgUpdate(new Array(32).fill(0), new Array(32).fill(1), cat(entropy, nonce, personal))
  return { k, v, counter: 1 }
}
export function drbgReseed(s: Drbg, entropy: Bytes, additional: Bytes = []): Drbg {
  const { k, v } = drbgUpdate(s.k, s.v, cat(entropy, additional))
  return { k, v, counter: 1 }
}
export const MAX_BYTES_PER_REQUEST = 2 ** 19 / 8 // Table 2: 2^19 bits
export const RESEED_INTERVAL = 2 ** 48 // Table 2: requests between reseeds
/** Generate n bytes. Output is chained HMAC(K, V) blocks, then K and V are replaced so the old ones are gone. */
export function drbgGenerate(s: Drbg, n: number, additional: Bytes = []): { out: Bytes; state: Drbg } {
  if (n > MAX_BYTES_PER_REQUEST) throw new Error("request too large")
  if (s.counter > RESEED_INTERVAL) throw new Error("reseed required")
  let { k, v } = additional.length ? drbgUpdate(s.k, s.v, additional) : s
  const out: Bytes = []
  while (out.length < n) { v = hm(k, v); out.push(...v) }
  ;({ k, v } = drbgUpdate(k, v, additional))
  return { out: out.slice(0, n), state: { k, v, counter: s.counter + 1 } }
}
/** The exercise: one block of output and the replaced state. Same as generate for up to 32 bytes with no extra input. */
export function generateBlock(k: Bytes, v: Bytes): { out: Bytes; k: Bytes; v: Bytes } {
  const out = hm(k, v)
  const next = drbgUpdate(k, out)
  return { out, k: next.k, v: next.v }
}

/** NIST CAVP HMAC_DRBG.rsp, [SHA-256] [PredictionResistance = False] [EntropyInputLen = 256] [NonceLen = 128] [PersonalizationStringLen = 0] [AdditionalInputLen = 0] [ReturnedBitsLen = 1024], COUNT = 0 (drbgvectors_no_reseed.zip). Instantiate, generate twice, the second output is the one the file lists. */
export const CAVP = {
  entropy: "ca851911349384bffe89de1cbdc46e6831e44d34a4fb935ee285dd14b71a7488",
  nonce: "659ba96c601dc69fc902940805ec0ca8",
  returned: "e528e9abf2dece54d47c7e75e5fe302149f817ea9fb4bee6f4199697d04d5b89d54fbb978a15b5c443c9ec21036d2460b6f73ebad0dc2aba6e624abf07745bc107694bb7547bb0995f70de25d6b29e2d3011bb19d27676c07162c8b5ccde0668961df86803482cb37ed6d5c0bb8d50cf1f50d476aa0458bdaba806f48be9dcb8",
}
