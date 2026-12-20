// Textbook RSA, written for teaching. Small numbers use BigInt only where a product could pass 2^53.
// Every number the RSA lesson shows comes from here.

export type Keys = { p: number; q: number; n: number; phi: number; e: number; d: number }

/** The running example: p = 5, q = 11, n = 55, phi = 40, e = 3, d = 27. */
export const EXAMPLE = { p: 5, q: 11, word: "HELLO" }

export const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))

export type EuclidRow = { a: number; b: number; q: number; r: number }
/** The rows of Euclid's algorithm: a = q·b + r, repeated until r is 0. The last b is the gcd. */
export function euclidRows(a: number, b: number): EuclidRow[] {
  const rows: EuclidRow[] = []
  while (b !== 0) {
    const q = Math.floor(a / b), r = a % b
    rows.push({ a, b, q, r })
    ;[a, b] = [b, r]
  }
  return rows
}

/** Extended Euclid: returns [g, x, y] with a·x + b·y = g = gcd(a, b). */
export function egcd(a: number, b: number): [number, number, number] {
  if (b === 0) return [a, 1, 0]
  const [g, x, y] = egcd(b, a % b)
  return [g, y, x - Math.floor(a / b) * y]
}

/** The d with a·d ≡ 1 (mod m), or null when a and m share a factor. */
export function modInverse(a: number, m: number): number | null {
  const [g, x] = egcd(((a % m) + m) % m, m)
  return g === 1 ? ((x % m) + m) % m : null
}

/** base^exp mod m by repeated squaring. Safe for any m below 2^53 because it uses BigInt. */
export function modPow(base: number, exp: number, m: number): number {
  return Number(modPowBig(BigInt(base), BigInt(exp), BigInt(m)))
}
export function modPowBig(base: bigint, exp: bigint, m: bigint): bigint {
  let result = 1n % m
  base %= m
  while (exp > 0n) {
    if (exp & 1n) result = (result * base) % m
    base = (base * base) % m
    exp >>= 1n
  }
  return result
}

export type PowStep = { bit: number; square: number; multiplied: boolean; result: number }
/** Square and multiply, from the lowest bit of exp up. `square` is base^(2^i) mod m, `result` is the answer so far. */
export function powSteps(base: number, exp: number, m: number): PowStep[] {
  const mulmod = (x: number, y: number) => Number((BigInt(x) * BigInt(y)) % BigInt(m))
  const steps: PowStep[] = []
  let result = 1 % m, sq = base % m
  for (const bit of exp.toString(2).split("").reverse().map(Number)) {
    if (bit === 1) result = mulmod(result, sq)
    steps.push({ bit, square: sq, multiplied: bit === 1, result })
    sq = mulmod(sq, sq)
  }
  return steps
}

export function isPrime(n: number): boolean {
  if (n < 2) return false
  if (n % 2 === 0) return n === 2
  for (let i = 3; i * i <= n; i += 2) if (n % i === 0) return false
  return true
}
export const primesBelow = (limit: number, from = 2) => Array.from({ length: Math.max(0, limit - from) }, (_, k) => k + from).filter(isPrime)

/** Why a pair of primes cannot be used, or null if it can. The smallest n worth using is 27, so every letter A to Z (1 to 26) fits. */
export function problem(p: number, q: number): string | null {
  if (!isPrime(p) || !isPrime(q)) return "Both numbers must be prime."
  if (p === q) return "The two primes must differ, or n is a perfect square and easy to split."
  if (p * q < 27) return `n = ${p * q} is too small: the letters go up to 26, so n must be at least 27.`
  if (!pickE(p, q)) return "No public exponent fits these two primes."
  return null
}

/** The smallest odd e from 3 up that shares no factor with phi. With p = 5, q = 11 this is 3. */
export function pickE(p: number, q: number): number | null {
  const phi = (p - 1) * (q - 1)
  for (let e = 3; e < phi; e += 2) if (gcd(e, phi) === 1) return e
  return null
}

export function makeKeys(p: number, q: number, e = pickE(p, q)): Keys | null {
  if (e === null || problem(p, q)) return null
  const phi = (p - 1) * (q - 1)
  const d = modInverse(e, phi)
  return d === null ? null : { p, q, n: p * q, phi, e, d }
}

export const letterNumber = (c: string) => c.toUpperCase().charCodeAt(0) - 64 // A=1 .. Z=26
export const numberLetter = (n: number) => String.fromCharCode(64 + n)
export const clean = (s: string) => s.toUpperCase().replace(/[^A-Z]/g, "")

export const encryptNumber = (m: number, n: number, e: number) => modPow(m, e, n)
export const encryptWord = (word: string, n: number, e: number) => clean(word).split("").map((c) => encryptNumber(letterNumber(c), n, e))
export const decryptWord = (nums: number[], n: number, d: number) => nums.map((c) => numberLetter(modPow(c, d, n))).join("")

/** Letters 1..26 that encrypt to themselves under (n, e). Their ciphertext gives the letter away. */
export const fixedLetters = (n: number, e: number) => Array.from({ length: 26 }, (_, k) => k + 1).filter((m) => m < n && modPow(m, e, n) === m).map(numberLetter)

export type Cracked = { p: number; q: number; steps: number; keys: Keys }
/** Trial division: try 2, 3, 5, 7, ... until one divides n. `steps` is how many divisors were tried. Then the private key follows. */
export function crack(n: number, e?: number): Cracked | null {
  let steps = 0
  for (let f = 2; f * f <= n; f += f === 2 ? 1 : 2) {
    steps++
    if (n % f === 0) {
      const keys = makeKeys(f, n / f, e)
      return keys && { p: f, q: n / f, steps, keys }
    }
  }
  return null
}

/** Largest prime below 10^digits, for the lab: two of these multiplied are the hardest n of that size for trial division. */
export function bigPrimeBelow(digits: number): number {
  let x = 10 ** digits - 1
  while (!isPrime(x)) x--
  return x
}

// ---- Real sizes, for the textbook attacks (BigInt) ----
const MR_BASES = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n]
/** Miller-Rabin with the first twelve primes as witnesses: exact for every n below 3.3·10^24. */
export function isPrimeBig(n: bigint): boolean {
  if (n < 2n) return false
  for (const b of MR_BASES) if (n % b === 0n) return n === b
  let d = n - 1n, s = 0
  while ((d & 1n) === 0n) { d >>= 1n; s++ }
  return MR_BASES.every((a) => {
    let x = modPowBig(a, d, n)
    if (x === 1n || x === n - 1n) return true
    for (let i = 1; i < s; i++) { x = (x * x) % n; if (x === n - 1n) return true }
    return false
  })
}
export function nextPrimeBig(from: bigint): bigint {
  let n = from | 1n
  while (!isPrimeBig(n)) n += 2n
  return n
}
/** Integer cube root, rounded down. */
export function cubeRoot(x: bigint): bigint {
  let lo = 0n, hi = 1n
  while (hi ** 3n <= x) hi <<= 1n
  while (lo < hi - 1n) { const mid = (lo + hi) >> 1n; if (mid ** 3n <= x) lo = mid; else hi = mid }
  return lo
}
export const textToBig = (s: string) => BigInt("0x" + Array.from(new TextEncoder().encode(s), (b) => b.toString(16).padStart(2, "0")).join(""))
export const bigToText = (n: bigint) => {
  const h = n.toString(16)
  return new TextDecoder().decode(Uint8Array.from((h.length % 2 ? "0" + h : h).match(/../g) ?? [], (x) => parseInt(x, 16)))
}

/** A fixed demo key of about 128 bits, built from two primes found by search so nothing is pasted. e = 3. */
export function demoKey() {
  const p = nextPrimeBig(2n ** 63n + 12345n), q = nextPrimeBig(2n ** 63n + 98765n)
  return { p, q, n: p * q, e: 3n, phi: (p - 1n) * (q - 1n) }
}

/** The cube-root attack on textbook RSA with e = 3: when m^3 is smaller than n, nothing wraps around, so c is just m^3. */
export function cubeRootAttack(message: string) {
  const { n, e } = demoKey()
  const m = textToBig(message)
  const c = modPowBig(m, e, n)
  const root = cubeRoot(c)
  return { n, m, c, wrapped: m ** 3n >= n, recovered: root ** 3n === c ? bigToText(root) : null }
}
