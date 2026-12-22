// Timing attacks lesson. Everything here COUNTS steps (one step = one byte pair looked at). Nothing here reads a clock.
// The running example: a 4-character tag, and five fixed guesses against it.

export const SECRET = "K7QZ"
export const GUESSES = ["A7QZ", "KXQZ", "K7XZ", "K7QX", "K7QZ"] // 0, 1, 2, 3 leading characters right, then all 4 right

export const bytes = (s: string): number[] => Array.from(new TextEncoder().encode(s))

export interface Run { equal: boolean; steps: number }

/** The leaky compare: stops at the first byte that differs. Steps = bytes looked at. Different lengths: false before any step. */
export function earlyExit(a: number[], b: number[]): Run {
  if (a.length !== b.length) return { equal: false, steps: 0 }
  let steps = 0
  for (let i = 0; i < a.length; i++) {
    steps++
    if (a[i] !== b[i]) return { equal: false, steps }
  }
  return { equal: true, steps }
}

/** XOR-accumulate: always looks at every byte, with no branch on the data. Equal lengths only. */
export function xorAccumulate(a: number[], b: number[]): Run {
  let diff = 0
  let steps = 0
  for (let i = 0; i < a.length; i++) { diff |= a[i] ^ b[i]; steps++ }
  return { equal: diff === 0, steps }
}

/** Length check first, then the constant-time compare. The length is allowed to be public. */
export function verify(secret: number[], guess: number[]): Run {
  if (secret.length !== guess.length) return { equal: false, steps: 0 }
  return xorAccumulate(secret, guess)
}

/** Leading bytes that agree: the number the early-exit compare gives away through its step count. */
export function matchingPrefix(a: number[], b: number[]): number {
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i++
  return i
}

/** Branch-free choice between two bytes: a when flag is 1, b when flag is 0. */
export function select(flag: number, a: number, b: number): number {
  const mask = (0 - flag) & 255
  return b ^ ((a ^ b) & mask)
}

export type Variant = "early" | "noisy" | "xor" | "platform"
export const VARIANTS: { id: Variant; name: string; blurb: string }[] = [
  { id: "early", name: "Early exit", blurb: "Stops at the first byte that differs." },
  { id: "noisy", name: "Early exit plus random delay", blurb: "Same loop, with a random pause added to every call." },
  { id: "xor", name: "XOR-accumulate", blurb: "Looks at every byte and ORs the differences together." },
  { id: "platform", name: "Platform tool", blurb: "hmac.compare_digest, CRYPTO_memcmp, subtle, timingSafeEqual or openssl::memcmp::eq." },
]

/** Steps each variant does for one guess. The noisy one has the early-exit average: the pause moves times, not the average step count. */
export function stepsFor(v: Variant, guess: string): number {
  const a = bytes(SECRET), b = bytes(guess)
  return v === "early" || v === "noisy" ? earlyExit(a, b).steps : xorAccumulate(a, b).steps
}

/** How many different step counts a watcher can tell apart across the five guesses. */
export function distinctSteps(v: Variant): number {
  return new Set(GUESSES.map((g) => stepsFor(v, g))).size
}

/** Search sizes for a tag of `len` characters from an alphabet of `alphabet` symbols (len and alphabet small enough for 2^53). */
export function searchSizes(alphabet: number, len: number): { whole: number; byPosition: number } {
  return { whole: alphabet ** len, byPosition: alphabet * len }
}

/** Averaging: n measurements cut the noise to noise / sqrt(n). To see a gap of `gap` between two averages, need noise / sqrt(n) <= gap / 2. */
export function samplesNeeded(noise: number, gap: number): number {
  return Math.ceil((2 * noise / gap) ** 2)
}
