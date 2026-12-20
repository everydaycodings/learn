// Password hashing, written to be read: PBKDF2 from scratch on HMAC-SHA-256, scrypt from scratch (so the fill-then-read idea can be shown
// with real numbers), the guess-rate model behind every "time to crack" figure, and the small rules around a login.
// Bytes are lists of numbers 0..255. SHA-256 comes from lib/sha256.ts and HMAC from lib/hmac.ts.
import { fromHex, fromText, sha256, toHex, type Bytes } from "./sha256.ts"
import { hmacSha256 } from "./hmac.ts"
import { DICTIONARY, GUESSES, USERS, guessNumber, pin } from "./salt.ts"

export type { Bytes }
export { fromHex, fromText, toHex, sha256, hmacSha256, DICTIONARY, GUESSES, USERS, guessNumber, pin }

const be32 = (n: number): Bytes => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
const xorInto = (a: Bytes, b: Bytes): Bytes => a.map((x, i) => x ^ b[i])

// --- PBKDF2 (RFC 8018 section 5.2) ----------------------------------------------------------------------
/** One block of PBKDF2: U1 = HMAC(password, salt + block number), U2 = HMAC(password, U1) and so on, and the block is every U XORed together. */
export function pbkdf2Block(password: Bytes, salt: Bytes, iterations: number, block: number, keep = 0) {
  let u = hmacSha256(password, [...salt, ...be32(block)])
  let t = u
  const us: Bytes[] = keep > 0 ? [u] : []
  for (let i = 2; i <= iterations; i++) {
    u = hmacSha256(password, u)
    t = xorInto(t, u)
    if (i <= keep) us.push(u)
  }
  return { block: t, us }
}

/** PBKDF2-HMAC-SHA-256: dkLen bytes, in blocks of 32. */
export function pbkdf2(password: Bytes, salt: Bytes, iterations: number, dkLen: number): Bytes {
  const out: Bytes = []
  for (let b = 1; out.length < dkLen; b++) out.push(...pbkdf2Block(password, salt, iterations, b).block)
  return out.slice(0, dkLen)
}

// --- scrypt (RFC 7914) ------------------------------------------------------------------------------------
const rotl = (a: number, b: number) => ((a << b) | (a >>> (32 - b))) >>> 0
const words = (b: Bytes): number[] => Array.from({ length: b.length / 4 }, (_, i) => (b[4 * i] | (b[4 * i + 1] << 8) | (b[4 * i + 2] << 16) | (b[4 * i + 3] << 24)) >>> 0)
const unwords = (w: number[]): Bytes => w.flatMap((x) => [x & 255, (x >>> 8) & 255, (x >>> 16) & 255, (x >>> 24) & 255])

/** Salsa20/8 core: 16 words in, 16 words out. */
export function salsa8(b: number[]): number[] {
  const x = b.slice()
  for (let i = 0; i < 8; i += 2) {
    x[4] ^= rotl((x[0] + x[12]) >>> 0, 7); x[8] ^= rotl((x[4] + x[0]) >>> 0, 9); x[12] ^= rotl((x[8] + x[4]) >>> 0, 13); x[0] ^= rotl((x[12] + x[8]) >>> 0, 18)
    x[9] ^= rotl((x[5] + x[1]) >>> 0, 7); x[13] ^= rotl((x[9] + x[5]) >>> 0, 9); x[1] ^= rotl((x[13] + x[9]) >>> 0, 13); x[5] ^= rotl((x[1] + x[13]) >>> 0, 18)
    x[14] ^= rotl((x[10] + x[6]) >>> 0, 7); x[2] ^= rotl((x[14] + x[10]) >>> 0, 9); x[6] ^= rotl((x[2] + x[14]) >>> 0, 13); x[10] ^= rotl((x[6] + x[2]) >>> 0, 18)
    x[3] ^= rotl((x[15] + x[11]) >>> 0, 7); x[7] ^= rotl((x[3] + x[15]) >>> 0, 9); x[11] ^= rotl((x[7] + x[3]) >>> 0, 13); x[15] ^= rotl((x[11] + x[7]) >>> 0, 18)
    x[1] ^= rotl((x[0] + x[3]) >>> 0, 7); x[2] ^= rotl((x[1] + x[0]) >>> 0, 9); x[3] ^= rotl((x[2] + x[1]) >>> 0, 13); x[0] ^= rotl((x[3] + x[2]) >>> 0, 18)
    x[6] ^= rotl((x[5] + x[4]) >>> 0, 7); x[7] ^= rotl((x[6] + x[5]) >>> 0, 9); x[4] ^= rotl((x[7] + x[6]) >>> 0, 13); x[5] ^= rotl((x[4] + x[7]) >>> 0, 18)
    x[11] ^= rotl((x[10] + x[9]) >>> 0, 7); x[8] ^= rotl((x[11] + x[10]) >>> 0, 9); x[9] ^= rotl((x[8] + x[11]) >>> 0, 13); x[10] ^= rotl((x[9] + x[8]) >>> 0, 18)
    x[12] ^= rotl((x[15] + x[14]) >>> 0, 7); x[13] ^= rotl((x[12] + x[15]) >>> 0, 9); x[14] ^= rotl((x[13] + x[12]) >>> 0, 13); x[15] ^= rotl((x[14] + x[13]) >>> 0, 18)
  }
  return b.map((v, i) => (v + x[i]) >>> 0)
}

/** BlockMix: 2r chunks of 16 words each; every chunk is mixed with the one before it. */
export function blockMix(b: number[], r: number): number[] {
  let x = b.slice((2 * r - 1) * 16)
  const y: number[][] = []
  for (let i = 0; i < 2 * r; i++) {
    x = salsa8(x.map((v, j) => v ^ b[i * 16 + j]))
    y.push(x)
  }
  return [...Array.from({ length: r }, (_, i) => y[2 * i]).flat(), ...Array.from({ length: r }, (_, i) => y[2 * i + 1]).flat()]
}

/** The index the next read goes to: the first word of the last chunk, modulo N. */
const integerify = (x: number[], r: number, n: number) => x[(2 * r - 1) * 16] % n

/** ROMix: fill a table of N blocks, then read N times at places the data itself chooses. Returns the result and everything the figures need. */
export function roMix(block: Bytes, n: number, r: number) {
  let x = words(block)
  const v: number[][] = []
  for (let i = 0; i < n; i++) { v.push(x); x = blockMix(x, r) }
  const reads: number[] = []
  for (let i = 0; i < n; i++) {
    const j = integerify(x, r, n)
    reads.push(j)
    x = blockMix(x.map((w, k) => w ^ v[j][k]), r)
  }
  return { out: unwords(x), reads, table: v, firstWord: v.map((b) => b[0]) }
}

/** The same ROMix for an attacker who keeps only every `keepEvery`-th table row and recomputes the rest. Counts the BlockMix calls it spends. */
export function roMixLean(block: Bytes, n: number, r: number, keepEvery: number) {
  let x = words(block)
  let calls = 0
  const kept = new Map<number, number[]>()
  for (let i = 0; i < n; i++) { if (i % keepEvery === 0) kept.set(i, x); x = blockMix(x, r); calls++ }
  for (let i = 0; i < n; i++) {
    const j = integerify(x, r, n)
    let y = kept.get(j - (j % keepEvery))!
    for (let s = 0; s < j % keepEvery; s++) { y = blockMix(y, r); calls++ }
    x = blockMix(x.map((w, k) => w ^ y[k]), r)
    calls++
  }
  return { out: unwords(x), calls, stored: kept.size }
}

/** scrypt(password, salt, N, r, p, dkLen). N is a power of two. */
export function scrypt(password: Bytes, salt: Bytes, n: number, r: number, p: number, dkLen: number): Bytes {
  const b = pbkdf2(password, salt, 1, p * 128 * r)
  const mixed: Bytes = []
  for (let i = 0; i < p; i++) mixed.push(...roMix(b.slice(i * 128 * r, (i + 1) * 128 * r), n, r).out)
  return pbkdf2(password, mixed, 1, dkLen)
}

/** Memory scrypt needs for one hash: N blocks of 128*r bytes. */
export const scryptBytes = (n: number, r: number) => n * 128 * r

// --- guesses per second: the model behind every "time to crack" ------------------------------------------------
// Source: hashcat v6.2.6 benchmark on one NVIDIA GeForce RTX 4090, stock clocks, by Chick3nman
// https://gist.github.com/Chick3nman/32e662a5bb63bc4f51b847bb422222fd
//   SHA2-256 (mode 1400) 21,975.5 MH/s | PBKDF2-HMAC-SHA256 (10900) 8,865.7 kH/s | bcrypt (3200, 32 iterations = cost 5) 184.0 kH/s | scrypt (8900) 7,126 H/s
// Assumptions, stated in the lesson: PBKDF2 benchmark is 1,000 iterations; scrypt benchmark is N = 16,384, r = 8, p = 1; other costs scale as 1/cost.
export type Kind = "sha256" | "pbkdf2" | "bcrypt" | "scrypt"
export const GPU = { name: "one NVIDIA RTX 4090", sha256: 21_975_500_000, pbkdf2: 8_865_700, pbkdf2Iter: 1000, bcrypt: 184_000, bcryptCost: 5, scrypt: 7126, scryptN: 16384 }

/** Cost units: sha256 has none; pbkdf2 is iterations; bcrypt is the work factor (2^cost rounds); scrypt is log2 of N (r = 8). */
export function guessesPerSecond(kind: Kind, cost: number, cards = 1): number {
  const one =
    kind === "sha256" ? GPU.sha256
    : kind === "pbkdf2" ? (GPU.pbkdf2 * GPU.pbkdf2Iter) / cost
    : kind === "bcrypt" ? GPU.bcrypt * 2 ** (GPU.bcryptCost - cost)
    : (GPU.scrypt * GPU.scryptN) / 2 ** cost
  return one * cards
}

// Time for one login on a server core, measured: Node 24 crypto.pbkdf2Sync and crypto.scryptSync (r = 8, p = 1), and glibc libcrypt ($2b$) for bcrypt.
// Fastest of several runs on one core of an Intel Core i5-12450H, on a machine shared with other jobs, December 2026. Your server will differ: measure it.
export const SERVER = {
  cpu: "one core of an Intel Core i5-12450H",
  sha256Ms: 0.002,
  pbkdf2MsPerIter: 130.93 / 600_000,
  bcryptMs: { 4: 1.76, 5: 2.85, 6: 5.48, 7: 10.77, 8: 21.35, 9: 42.51, 10: 84.79, 11: 169.35, 12: 338.55, 13: 677.42, 14: 1354.83 } as Record<number, number>,
  scryptMs: { 10: 2.72, 11: 5.39, 12: 10.8, 13: 22.26, 14: 45.11, 15: 106.38, 16: 213.01, 17: 428.51, 18: 865.63, 19: 1745.06, 20: 3508.63 } as Record<number, number>,
}

export function loginMs(kind: Kind, cost: number): number {
  return kind === "sha256" ? SERVER.sha256Ms
    : kind === "pbkdf2" ? SERVER.pbkdf2MsPerIter * cost
    : kind === "bcrypt" ? (SERVER.bcryptMs[cost] ?? SERVER.bcryptMs[14] * 2 ** (cost - 14))
    : SERVER.scryptMs[cost]
}

/** At the settings of the benchmark: how many times faster one graphics card is than one server core. */
export function gpuAdvantage(kind: Kind): number {
  const cost = { sha256: 1, pbkdf2: GPU.pbkdf2Iter, bcrypt: GPU.bcryptCost, scrypt: Math.log2(GPU.scryptN) }[kind]
  return guessesPerSecond(kind, cost) / (1000 / loginMs(kind, cost))
}

export const KINDS: { id: Kind; label: string; cost: { min: number; max: number; def: number; step: number; unit: string; log?: boolean } }[] = [
  { id: "sha256", label: "SHA-256, one pass (fast)", cost: { min: 1, max: 1, def: 1, step: 1, unit: "no cost setting" } },
  { id: "pbkdf2", label: "PBKDF2-HMAC-SHA-256", cost: { min: 1000, max: 2_000_000, def: 600_000, step: 1000, unit: "iterations" } },
  { id: "bcrypt", label: "bcrypt", cost: { min: 4, max: 16, def: 10, step: 1, unit: "work factor" } },
  { id: "scrypt", label: "scrypt (r = 8)", cost: { min: 10, max: 20, def: 17, step: 1, unit: "log2 of N" } },
]

export const ALPHABETS = [
  { id: "digits", label: "digits only", size: 10 },
  { id: "lower", label: "lowercase letters", size: 26 },
  { id: "mixed", label: "upper and lowercase letters", size: 52 },
  { id: "alnum", label: "letters and digits", size: 62 },
  { id: "all", label: "letters, digits and symbols", size: 94 },
] as const

/** Guesses to try every password of this alphabet size and length. */
export const searchSpace = (alphabet: number, length: number) => alphabet ** length

/** On average the attacker finds a random password after trying half of them. */
export const avgSeconds = (alphabet: number, length: number, rate: number) => searchSpace(alphabet, length) / 2 / rate

/** "3 seconds", "4 days", "2 million years". Plain words, rounded; very large numbers use powers of ten. */
export function humanTime(s: number): string {
  if (s < 1) return "under a second"
  const plural = (n: number, u: string) => `${n} ${u}${n === 1 ? "" : "s"}`
  const round = (v: number) => (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10)
  if (s < 60) return plural(round(s), "second")
  if (s < 3600) return plural(round(s / 60), "minute")
  if (s < 86400) return plural(round(s / 3600), "hour")
  if (s < 365 * 86400) return plural(round(s / 86400), "day")
  const y = s / (365 * 86400)
  if (y >= 1e12) return `more than 10^${Math.floor(Math.log10(y))} years`
  if (y >= 1e9) return `${Math.round(y / 1e9).toLocaleString("en-US")} billion years`
  if (y >= 1e6) return `${Math.round(y / 1e6).toLocaleString("en-US")} million years`
  return plural(round(y), "year")
}

/** How many logins per second a server with this many cores can verify, when each costs ms of one core. */
export const loginsPerSecond = (cores: number, ms: number) => (cores * 1000) / ms

// --- records and rehash on login -----------------------------------------------------------------------------------
// "$scrypt$ln=14,r=8,p=1$<salt hex>$<hash hex>": the scheme, its cost settings, the salt, the hash. (Real PHC strings use base64; hex keeps it readable.)
export type Params = { ln: number; r: number; p: number }
export const scryptRecord = (pr: Params, salt: Bytes, hash: Bytes) => `$scrypt$ln=${pr.ln},r=${pr.r},p=${pr.p}$${toHex(salt)}$${toHex(hash)}`

export function parseScrypt(rec: string): { params: Params; salt: Bytes; hash: Bytes } | null {
  const m = /^\$scrypt\$ln=(\d+),r=(\d+),p=(\d+)\$([0-9a-f]+)\$([0-9a-f]+)$/.exec(rec)
  return m ? { params: { ln: +m[1], r: +m[2], p: +m[3] }, salt: fromHex(m[4]), hash: fromHex(m[5]) } : null
}

/** True when a record was made with cheaper settings than the ones wanted now (or with another scheme). */
export function needsRehash(rec: string, want: Params): boolean {
  const p = parseScrypt(rec)
  return !p || p.params.ln < want.ln || p.params.r !== want.r || p.params.p !== want.p
}

/** Compare without stopping at the first difference. (In JavaScript this is for teaching: use crypto.timingSafeEqual in production.) */
export function sameBytes(a: Bytes, b: Bytes): boolean {
  let d = a.length ^ b.length
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a[i] ?? 0) ^ (b[i] ?? 0)
  return d === 0
}

// --- bcrypt's 72-byte limit ---------------------------------------------------------------------------------------------
export const BCRYPT_LIMIT = 72
/** The bytes of the password bcrypt actually reads. */
export const bcryptSees = (password: string): Bytes => fromText(password).slice(0, BCRYPT_LIMIT)

// --- SHA-1, only for the breached-password check (Pwned Passwords is keyed by SHA-1) ---------------------------------------
export function sha1(msg: Bytes): Bytes {
  const bytes = [...msg, 0x80]
  while (bytes.length % 64 !== 56) bytes.push(0)
  const bits = msg.length * 8
  bytes.push(0, 0, 0, 0, ...be32(bits))
  const h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0]
  for (let o = 0; o < bytes.length; o += 64) {
    const w: number[] = []
    for (let t = 0; t < 80; t++) w.push(t < 16 ? ((bytes[o + 4 * t] << 24) | (bytes[o + 4 * t + 1] << 16) | (bytes[o + 4 * t + 2] << 8) | bytes[o + 4 * t + 3]) >>> 0 : rotl(w[t - 3] ^ w[t - 8] ^ w[t - 14] ^ w[t - 16], 1))
    let [a, b, c, d, e] = h
    for (let t = 0; t < 80; t++) {
      const [f, k] = t < 20 ? [(b & c) | (~b & d), 0x5a827999] : t < 40 ? [b ^ c ^ d, 0x6ed9eba1] : t < 60 ? [(b & c) | (b & d) | (c & d), 0x8f1bbcdc] : [b ^ c ^ d, 0xca62c1d6]
      const tmp = (rotl(a, 5) + (f >>> 0) + e + k + w[t]) >>> 0
      e = d; d = c; c = rotl(b, 30); b = a; a = tmp
    }
    h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0; h[2] = (h[2] + c) >>> 0; h[3] = (h[3] + d) >>> 0; h[4] = (h[4] + e) >>> 0
  }
  return h.flatMap(be32)
}

/** What the Pwned Passwords range API wants: the first 5 hex characters of the SHA-1, in capitals. The rest stays on your machine. */
export function kAnon(password: string): { prefix: string; suffix: string } {
  const hex = toHex(sha1(fromText(password))).toUpperCase()
  return { prefix: hex.slice(0, 5), suffix: hex.slice(5) }
}
export const PREFIXES = 16 ** 5

// --- password policy, as in NIST SP 800-63B-4 section 3.1.1.2 ------------------------------------------------------------------
/** A small blocklist for the lesson: the 24 common passwords from the salting lesson, and a few more. A real one is a breach list. */
export const BLOCKLIST = [...DICTIONARY, "password1", "qwerty123", "letmein1", "correct horse battery staple"]
export const MIN_SINGLE = 15
export const MIN_MULTI = 8

export type Policy = { minLength: number; blocklist: string[] }
/** "ok", or the reason a password is refused. Length counts Unicode code points. No composition rules, as the standard requires. */
export function checkPolicy(password: string, p: Policy = { minLength: MIN_SINGLE, blocklist: BLOCKLIST }): string {
  const n = [...password].length
  if (n < p.minLength) return `too short: ${n} of at least ${p.minLength} characters`
  if (p.blocklist.includes(password.normalize("NFC").toLowerCase())) return "on the blocklist of known passwords"
  return "ok"
}

// --- who exists? login timing -------------------------------------------------------------------------------------------------
/** Milliseconds a login takes when the site skips the hash for a name it does not know (naive), or hashes a dummy anyway (safe). */
export function loginTime(known: boolean, dummy: boolean, hashMs: number, lookupMs = 0.3) {
  return lookupMs + (known || dummy ? hashMs : 0)
}
