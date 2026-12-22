// Numbers for the "Computing on locked data" lesson: Paillier, textbook RSA and a toy noisy scheme, all on bigint.
// Nothing here is for real use: the tiny keys are teaching sizes. Real-size keys are checked in homo.check.ts.

export const P = 5n
export const Q = 7n
export const VOTE_A = 12n // the running example: two numbers added without opening them
export const VOTE_B = 9n
export const R_A = 4n // random numbers for the example (a real r is secret and fresh each time)
export const R_B = 3n

export function gcd(a: bigint, b: bigint): bigint { while (b) [a, b] = [b, a % b]; return a }
export function lcm(a: bigint, b: bigint): bigint { return (a / gcd(a, b)) * b }

export function powmod(base: bigint, exp: bigint, mod: bigint): bigint {
  let r = 1n
  base %= mod
  while (exp > 0n) { if (exp & 1n) r = (r * base) % mod; base = (base * base) % mod; exp >>= 1n }
  return r
}

export function modinv(a: bigint, m: bigint): bigint {
  let [r0, r1, t0, t1] = [m, ((a % m) + m) % m, 0n, 1n]
  while (r1) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [t0, t1] = [t1, t0 - q * t1] }
  if (r0 !== 1n) throw new Error("no inverse")
  return ((t0 % m) + m) % m
}

// ---- Paillier, with g = n + 1 -------------------------------------------------------------
export type PaillierKey = { n: bigint; n2: bigint; lam: bigint; mu: bigint }

export function paillierKey(p: bigint, q: bigint): PaillierKey {
  const n = p * q
  const lam = lcm(p - 1n, q - 1n)
  if (gcd(n, (p - 1n) * (q - 1n)) !== 1n) throw new Error("p and q do not fit")
  return { n, n2: n * n, lam, mu: modinv(lam, n) } // with g = n + 1, L(g^lam mod n^2) = lam, so mu = lam^-1 mod n
}

/** L(x) = (x - 1) / n: the step that turns 1 + m*n back into m. */
export const L = (x: bigint, n: bigint) => (x - 1n) / n

/** Enc(m, r) = (1 + m n) * r^n mod n^2. r must share no factor with n. */
export function encrypt(k: PaillierKey, m: bigint, r: bigint): bigint {
  if (gcd(r, k.n) !== 1n) throw new Error("r shares a factor with n")
  return (((1n + m * k.n) % k.n2) * powmod(r, k.n, k.n2)) % k.n2
}
export function decrypt(k: PaillierKey, c: bigint): bigint { return (L(powmod(c, k.lam, k.n2), k.n) * k.mu) % k.n }
/** Multiplying two ciphertexts adds their messages (mod n). */
export const addC = (k: PaillierKey, c1: bigint, c2: bigint) => (c1 * c2) % k.n2
/** Raising a ciphertext to a plain number k multiplies its message by k (mod n). */
export const scaleC = (k: PaillierKey, c: bigint, by: bigint) => powmod(c, by, k.n2)

export const KEY = paillierKey(P, Q)

// ---- Textbook RSA, the contrast -------------------------------------------------------------
export type RsaKey = { n: bigint; e: bigint; d: bigint }
export function rsaKey(p: bigint, q: bigint, e: bigint): RsaKey { return { n: p * q, e, d: modinv(e, (p - 1n) * (q - 1n)) } }
export const rsaEnc = (k: RsaKey, m: bigint) => powmod(m, k.e, k.n)
export const rsaDec = (k: RsaKey, c: bigint) => powmod(c, k.d, k.n)
export const RSA = rsaKey(5n, 11n, 3n) // n = 55

// ---- A toy noisy scheme (learning with errors), one bit at a time ---------------------------
// Small on purpose so you can watch noise grow. Not secure: 8 numbers in the secret, noise up to 200.
export const LWE = { dim: 8, q: 4096, bound: 200 }

/** A small, fixed random-number generator, so every page load shows the same run. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

export type LweCt = { a: number[]; b: number }
const mod = (x: number) => ((x % LWE.q) + LWE.q) % LWE.q
const centre = (x: number) => { const v = mod(x); return v > LWE.q / 2 ? v - LWE.q : v }

export function lweSecret(rng: () => number): number[] { return Array.from({ length: LWE.dim }, () => Math.floor(rng() * 2)) }
export function lweEncrypt(secret: number[], bit: 0 | 1, rng: () => number): LweCt {
  const a = Array.from({ length: LWE.dim }, () => Math.floor(rng() * LWE.q))
  const e = Math.floor(rng() * (2 * LWE.bound + 1)) - LWE.bound
  return { a, b: mod(a.reduce((s, x, i) => s + x * secret[i], 0) + e + bit * (LWE.q / 2)) }
}
export const lweAdd = (x: LweCt, y: LweCt): LweCt => ({ a: x.a.map((v, i) => mod(v + y.a[i])), b: mod(x.b + y.b) })
/** The left-over: what is in the ciphertext besides the bit. Decryption works while this stays under q/4 in size. */
export function lweNoise(secret: number[], c: LweCt, bit: number): number {
  return centre(c.b - c.a.reduce((s, x, i) => s + x * secret[i], 0) - bit * (LWE.q / 2))
}
export function lweDecrypt(secret: number[], c: LweCt): 0 | 1 {
  const v = centre(c.b - c.a.reduce((s, x, i) => s + x * secret[i], 0))
  return Math.abs(v) > LWE.q / 4 ? 1 : 0
}
export const LWE_LIMIT = LWE.q / 4

/** Add k fresh encryptions of the bit 1 one after another. Returns the noise after each addition and the first k that decrypts wrongly (or null). */
export function lweAddRun(k: number, seed = 7): { noise: number[]; firstWrong: number | null } {
  const rng = mulberry32(seed)
  const s = lweSecret(rng)
  let acc = lweEncrypt(s, 1, rng)
  let bit = 1
  const noise = [lweNoise(s, acc, bit)]
  let firstWrong: number | null = null
  for (let i = 2; i <= k; i++) {
    acc = lweAdd(acc, lweEncrypt(s, 1, rng))
    bit ^= 1
    noise.push(lweNoise(s, acc, bit))
    if (firstWrong === null && lweDecrypt(s, acc) !== bit) firstWrong = i
  }
  return { noise, firstWrong }
}

// ---- Noise budget model (illustrative numbers, not a real parameter set) ---------------------
export const BUDGET = { limit: 100, fresh: 10, perAdd: 1, perMul: 20, afterBootstrap: 10 }
export type BudgetOp = "add" | "mul" | "boot"
/** Bits of noise after a list of operations; stops counting once it passes the limit. */
export function budgetRun(ops: BudgetOp[]): { bits: number[]; failedAt: number | null } {
  let b = BUDGET.fresh
  const bits = [b]
  let failedAt: number | null = null
  ops.forEach((op, i) => {
    b = op === "add" ? b + BUDGET.perAdd : op === "mul" ? b + BUDGET.perMul : BUDGET.afterBootstrap
    bits.push(b)
    if (failedAt === null && b > BUDGET.limit) failedAt = i + 1
  })
  return { bits, failedAt }
}

// ---- Sizes ------------------------------------------------------------------------------------
/** A Paillier ciphertext lives mod n^2, so it is twice as long as n. */
export const ciphertextBits = (nBits: number) => 2 * nBits
