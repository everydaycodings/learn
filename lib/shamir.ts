// Shamir's secret sharing, written to be read. Every number in the lesson comes from here.
//   1. over a prime field (the running example: secret 1234, any 3 of 5, prime 2087),
//   2. byte by byte over GF(256) (what real tools do) with checks that catch a wrong share,
//   3. a toy Feldman check, and the small attacks the break-it lab runs.
// Numbers stay below 2^53: the biggest product is 37567 * 37567.
import { fromText, sha256, toHex, type Bytes } from "./sha256.ts"

export { toHex }
export type Share = { x: number; y: number }

// --- the running example ---------------------------------------------------------------------------------
export const P = 2087 // prime, bigger than the secret and than the number of people (Shamir 1979: "bigger than both D and n")
export const SECRET = 1234
export const K = 3
export const N = 5
export const COEFS = [90, 55] // the lesson's fixed "random" numbers: f(x) = 1234 + 90x + 55x^2
export const isPrime = (n: number) => { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true }

export const mod = (a: number, p: number) => ((a % p) + p) % p
export function powMod(a: number, e: number, p: number): number {
  let r = 1, b = mod(a, p)
  for (let n = e; n > 0; n = Math.floor(n / 2)) { if (n % 2) r = (r * b) % p; b = (b * b) % p }
  return r
}
/** Inverse of a on a clock of prime size p: a^(p-2), by Fermat. Zero has none. */
export function inverse(a: number, p: number): number {
  if (mod(a, p) === 0) throw new Error("zero has no inverse")
  return powMod(a, p - 2, p)
}
/** Horner's rule. coefs[0] is the constant term (the secret). */
export const evaluate = (coefs: number[], x: number, p: number) => coefs.reduceRight((acc, c) => (acc * x + c) % p, 0)
/** The same polynomial with ordinary numbers, no wrap. */
export const evaluateInt = (coefs: number[], x: number) => coefs.reduceRight((acc, c) => acc * x + c, 0)

export const LESSON_POLY = [SECRET, ...COEFS]
export const makeShares = (poly: number[], n: number, p: number): Share[] => Array.from({ length: n }, (_, i) => ({ x: i + 1, y: evaluate(poly, i + 1, p) }))
export const SHARES = makeShares(LESSON_POLY, N, P)
export const INT_SHARES = Array.from({ length: N }, (_, i) => ({ x: i + 1, y: evaluateInt(LESSON_POLY, i + 1) }))
export const choose = (n: number, k: number) => { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r }

/** Why a set of shares cannot be combined, or "ok". Order of checks is part of the lesson. */
export function checkShares(shares: Share[], k: number, p: number): string {
  if (!Number.isInteger(k) || k < 2) return "threshold below 2"
  if (shares.length === 0) return "no shares"
  if (shares.length < k) return "too few shares"
  const seen = new Set<number>()
  for (const s of shares) {
    if (!Number.isInteger(s.x) || !Number.isInteger(s.y)) return "not whole numbers"
    if (s.x === 0) return "x is zero"
    if (s.x < 0 || s.x >= p) return "x out of range"
    if (s.y < 0 || s.y >= p) return "y out of range"
    if (seen.has(s.x)) return "duplicate x"
    seen.add(s.x)
  }
  return "ok"
}
/** Lagrange weights for evaluating at 0: w_i = product over j != i of x_j / (x_j - x_i). */
export function weightsAtZero(xs: number[], p: number): number[] {
  return xs.map((xi, i) => {
    let num = 1, den = 1
    xs.forEach((xj, j) => { if (j !== i) { num = (num * xj) % p; den = (den * mod(xj - xi, p)) % p } })
    return (num * inverse(den, p)) % p
  })
}
/** Rebuild the secret from shares. Throws with the reason from checkShares. */
export function combine(shares: Share[], k: number, p: number): number {
  const why = checkShares(shares, k, p)
  if (why !== "ok") throw new Error(why)
  const w = weightsAtZero(shares.map((s) => s.x), p)
  return shares.reduce((acc, s, i) => (acc + s.y * w[i]) % p, 0)
}
/** The same sum with the working shown, for the by-hand figure. */
export function lagrangeRows(shares: Share[], p: number) {
  const w = weightsAtZero(shares.map((s) => s.x), p)
  return shares.map((s, i) => ({ ...s, weight: w[i], term: (s.y * w[i]) % p }))
}
/** Weights as a plain fraction for the by-hand figure: numerator and denominator before the inverse (denominator may be negative). */
export function weightFraction(xs: number[], i: number) {
  let num = 1, den = 1
  xs.forEach((xj, j) => { if (j !== i) { num *= xj; den *= xj - xs[i] } })
  return { num, den }
}
/** Coefficients of the unique polynomial of degree < points.length through the points. */
export function interpolate(points: Share[], p: number): number[] {
  let result = new Array<number>(points.length).fill(0)
  points.forEach((pi, i) => {
    let basis = [1], den = 1
    points.forEach((pj, j) => {
      if (j === i) return
      const next = new Array<number>(basis.length + 1).fill(0)
      basis.forEach((c, d) => { next[d + 1] = (next[d + 1] + c) % p; next[d] = mod(next[d] - pj.x * c, p) })
      basis = next; den = (den * mod(pi.x - pj.x, p)) % p
    })
    const f = (pi.y * inverse(den, p)) % p
    result = result.map((r, d) => (r + f * (basis[d] ?? 0)) % p)
  })
  return result
}
/** Every group of k that could meet. */
export function subsets<T>(items: T[], k: number): T[][] {
  if (k === 0) return [[]]
  return items.flatMap((it, i) => subsets(items.slice(i + 1), k - 1).map((rest) => [it, ...rest]))
}

// --- real randomness ---------------------------------------------------------------------------------------
/** Uniform number in 0..p-1 from the operating system, by rejection so no value is likelier than another. */
export function randomBelow(p: number): number {
  const limit = Math.floor(65536 / p) * p
  const b = new Uint16Array(1)
  for (;;) { crypto.getRandomValues(b); if (b[0] < limit) return b[0] % p }
}
/** Split with fresh OS randomness: the secret plus k-1 random coefficients. */
export function splitRandom(secret: number, k: number, n: number, p: number): Share[] {
  if (!Number.isInteger(secret) || secret < 0 || secret >= p) throw new Error("secret out of range")
  if (!Number.isInteger(k) || !Number.isInteger(n) || k < 2) throw new Error("threshold below 2")
  if (k > n) throw new Error("threshold above shares")
  if (n >= p) throw new Error("too many shares for this prime")
  return makeShares([secret, ...Array.from({ length: k - 1 }, () => randomBelow(p))], n, p)
}

// --- fewer than k shares: every secret fits ------------------------------------------------------------------
/** For a candidate secret, the one polynomial of degree < k through it and the shares we hold. */
export const fitFor = (held: Share[], candidate: number, p: number) => interpolate([{ x: 0, y: candidate }, ...held], p)
/** How many secrets in 0..p-1 are possible given these k-1 shares. Always p. */
export const possibleSecrets = (held: Share[], p: number) => { let n = 0; for (let s = 0; s < p; s++) if (fitFor(held, s, p).length === held.length + 1) n++; return n }

// --- why integers leak: the same split with no wrap ---------------------------------------------------------
/** Secrets still possible after seeing the unwrapped shares at x=1 and x=2, if both coefficients were whole numbers from 0 to p-1. */
export function integerCandidates(y1: number, y2: number, p: number): number[] {
  const out: number[] = []
  for (let s = 0; s < p; s++) {
    for (let a2 = 0; a2 < p; a2++) {
      const a1 = y1 - s - a2
      if (a1 >= 0 && a1 < p && s + 2 * a1 + 4 * a2 === y2) { out.push(s); break }
    }
  }
  return out
}

// --- pitfalls the lab shows ----------------------------------------------------------------------------------
/** One share from each of two splits that reused the coefficients: the difference of the y values is the difference of the secrets. */
export function reuseLeak(s1: number, s2: number, coefs: number[], x: number, p: number) {
  const y1 = evaluate([s1, ...coefs], x, p), y2 = evaluate([s2, ...coefs], x, p)
  return { y1, y2, difference: mod(y1 - y2, p), realDifference: mod(s1 - s2, p) }
}
/** A toy public commitment to a share: SHA-256 of "share", x and y as two bytes each. */
export const toyCommit = (s: Share) => toHex(sha256([...fromText("share"), s.x >> 8, s.x & 255, s.y >> 8, s.y & 255]))
/** An attacker holds k-1 shares and the published commitment to one more. Try every secret. */
export function breakWithCommitment(held: Share[], target: { x: number; commit: string }, p: number) {
  for (let s = 0; s < p; s++) {
    const poly = fitFor(held, s, p)
    if (toyCommit({ x: target.x, y: evaluate(poly, target.x, p) }) === target.commit) return { secret: s, tries: s + 1 }
  }
  return null
}
/** Rebuild from every group of k. The wrong share is the one that is in no group giving the most common answer. */
export function auditShares(shares: Share[], k: number, p: number) {
  const groups = subsets(shares, k).map((g) => ({ xs: g.map((s) => s.x), secret: combine(g, k, p) }))
  const count = new Map<number, number>()
  groups.forEach((g) => count.set(g.secret, (count.get(g.secret) ?? 0) + 1))
  const [best, hits] = [...count.entries()].sort((a, b) => b[1] - a[1])[0]
  const goodXs = new Set(groups.filter((g) => g.secret === best).flatMap((g) => g.xs))
  const bad = shares.filter((s) => !goodXs.has(s.x)).map((s) => s.x)
  return { groups, best, hits, bad }
}

// --- GF(256) -------------------------------------------------------------------------------------------------
/** Multiply two bytes as polynomials, reducing by x^8 + x^4 + x^3 + x + 1 (0x11b), the same field as AES. */
export function gfMul(a: number, b: number): number {
  let r = 0
  for (let i = 0; i < 8; i++) {
    if (b & 1) r ^= a
    const top = a & 0x80
    a = (a << 1) & 0xff
    if (top) a ^= 0x1b
    b >>= 1
  }
  return r
}
/** a^254 is the inverse of a, because a^255 = 1 for every nonzero a. */
export function gfInv(a: number): number {
  if (a === 0) throw new Error("zero has no inverse")
  let r = 1, b = a
  for (let e = 254; e > 0; e >>= 1) { if (e & 1) r = gfMul(r, b); b = gfMul(b, b) }
  return r
}
export const gfEval = (coefs: number[], x: number) => coefs.reduceRight((acc, c) => gfMul(acc, x) ^ c, 0)

export type ByteShare = { k: number; x: number; y: Bytes }
export const TEST_KEY: Bytes = Array.from({ length: 32 }, (_, i) => (i * 37 + 11) & 255)
/** TEST ONLY and not random: the bytes 29, 102, 175 ... Real code uses the operating system's generator. */
export function testRandom(): (n: number) => Bytes {
  let c = 0
  return (n) => Array.from({ length: n }, () => ((c++ * 73 + 29) & 255))
}
export const osRandom = (n: number): Bytes => Array.from(crypto.getRandomValues(new Uint8Array(n)))

/** Split every byte of the secret with its own polynomial. Coefficient j of every byte is drawn before coefficient j+1. */
export function splitBytes(secret: Bytes, k: number, n: number, random: (n: number) => Bytes): ByteShare[] {
  if (secret.length === 0) throw new Error("empty secret")
  if (!Number.isInteger(k) || k < 2) throw new Error("threshold below 2")
  if (k > n) throw new Error("threshold above shares")
  if (n > 255) throw new Error("more than 255 shares")
  const coefs = Array.from({ length: k - 1 }, () => random(secret.length))
  return Array.from({ length: n }, (_, i) => ({ k, x: i + 1, y: secret.map((s, b) => gfEval([s, ...coefs.map((c) => c[b])], i + 1)) }))
}
export function checkByteShares(shares: ByteShare[]): string {
  if (shares.length === 0) return "no shares"
  const { k, y } = shares[0]
  if (shares.length < k) return "too few shares"
  const seen = new Set<number>()
  for (const s of shares) {
    if (s.k !== k) return "shares disagree about the threshold"
    if (s.y.length !== y.length || y.length === 0) return "shares differ in length"
    if (s.x === 0) return "x is zero"
    if (s.x < 1 || s.x > 255) return "x out of range"
    if (seen.has(s.x)) return "duplicate x"
    seen.add(s.x)
  }
  return "ok"
}
export function combineBytes(shares: ByteShare[]): Bytes {
  const why = checkByteShares(shares)
  if (why !== "ok") throw new Error(why)
  const w = shares.map((si, i) => {
    let num = 1, den = 1
    shares.forEach((sj, j) => { if (j !== i) { num = gfMul(num, sj.x); den = gfMul(den, sj.x ^ si.x) } })
    return gfMul(num, gfInv(den))
  })
  return shares[0].y.map((_, b) => shares.reduce((acc, s, i) => acc ^ gfMul(s.y[b], w[i]), 0))
}
/** Public commitment to a share: SHA-256("share", k, x, y). Safe to publish when the secret is a random key. */
export const shareCommit = (s: ByteShare) => toHex(sha256([...fromText("share"), s.k, s.x, ...s.y]))
/** Key check: SHA-256("key", key). */
export const keyCheck = (key: Bytes) => toHex(sha256([...fromText("key"), ...key]))
/** The first share that does not match its published commitment, or 0. */
export const firstBadShare = (shares: ByteShare[], commits: Record<number, string>) => shares.find((s) => commits[s.x] !== shareCommit(s))?.x ?? 0

// --- toy Feldman check ---------------------------------------------------------------------------------------
// Work inside the numbers mod PRIME_BIG that have a power-of-g structure of size P (= 2087): g has order 2087, so exponents live mod 2087.
export const BIG = 37567 // 18 * 2087 + 1, prime
export const G = ((): number => { for (let h = 2; ; h++) { const g = powMod(h, 18, BIG); if (g !== 1) return g } })()
export const feldmanCommitments = (poly: number[]) => poly.map((a) => powMod(G, a, BIG))
/** g^y must equal the product of C_j^(x^j). A dealer who handed out a wrong y is caught. */
export function feldmanCheck(share: Share, commitments: number[]): { left: number; right: number; ok: boolean } {
  const left = powMod(G, share.y, BIG)
  const right = commitments.reduce((acc, c, j) => (acc * powMod(c, share.x ** j, BIG)) % BIG, 1)
  return { left, right, ok: left === right }
}
/** Feldman publishes g^secret, so a small secret falls to a search. Returns the secret and the tries. */
export function feldmanLeak(c0: number) {
  let v = 1
  for (let s = 0; s < P; s++) { if (v === c0) return { secret: s, tries: s + 1 }; v = (v * G) % BIG }
  return null
}
