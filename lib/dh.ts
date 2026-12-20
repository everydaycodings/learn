// Diffie–Hellman on a small clock, written for teaching. Every number the lesson shows comes from here.
// Products can pass 2^53 for a large p, so modPow uses BigInt. The brute-force loop keeps p below 2^31.

/** The running example: clock of 23 hours, base 5, Alice's secret 6, Bob's secret 15. The shared secret is 2. */
export const EXAMPLE = { p: 23, g: 5, a: 6, b: 15 }

export function modPow(base: number, exp: number, m: number): number {
  let result = 1n % BigInt(m), b = BigInt(base) % BigInt(m), e = BigInt(exp)
  const M = BigInt(m)
  while (e > 0n) {
    if (e & 1n) result = (result * b) % M
    b = (b * b) % M
    e >>= 1n
  }
  return Number(result)
}

export type PowStep = { bit: number; square: number; multiplied: boolean; result: number }
/** Square and multiply from the lowest binary digit of exp up. `square` is base^(2^i) mod m, `result` the answer so far. */
export function powSteps(base: number, exp: number, m: number): PowStep[] {
  const mul = (x: number, y: number) => Number((BigInt(x) * BigInt(y)) % BigInt(m))
  const steps: PowStep[] = []
  let result = 1 % m, sq = base % m
  for (const bit of exp.toString(2).split("").reverse().map(Number)) {
    if (bit === 1) result = mul(result, sq)
    steps.push({ bit, square: sq, multiplied: bit === 1, result })
    sq = mul(sq, sq)
  }
  return steps
}

/** What a person sends: g to the power of their secret, on the clock of p. */
export const publicValue = (g: number, secret: number, p: number) => modPow(g, secret, p)
/** What a person computes from the other's public value and their own secret. */
export const sharedSecret = (theirPublic: number, mySecret: number, p: number) => modPow(theirPublic, mySecret, p)

/** g^1, g^2, ..., g^(p-1), each on the clock of p. */
export function powerTable(g: number, p: number): number[] {
  const out: number[] = []
  let x = 1
  for (let k = 1; k < p; k++) {
    x = (x * g) % p
    out.push(x)
  }
  return out
}

/** How many steps until g^k comes back to 1. */
export function order(g: number, p: number): number {
  let x = g % p, k = 1
  while (x !== 1) {
    x = (x * g) % p
    k++
  }
  return k
}

/** True when the powers of g visit every number from 1 to p - 1 (p prime, 1 <= g < p). */
export const isGenerator = (g: number, p: number) => order(g, p) === p - 1

export function isPrime(n: number): boolean {
  if (n < 2) return false
  if (n % 2 === 0) return n === 2
  for (let i = 3; i * i <= n; i += 2) if (n % i === 0) return false
  return true
}
export const primeBelow = (limit: number): number => { let n = limit - 1; while (!isPrime(n)) n--; return n }

/** Same answer as isGenerator, but fast for a big p: g generates when g^((p-1)/f) is not 1 for every prime factor f of p - 1. */
export function isGeneratorFast(g: number, p: number): boolean {
  let rest = p - 1
  const factors: number[] = []
  for (let f = 2; f * f <= rest; f++) if (rest % f === 0) { factors.push(f); while (rest % f === 0) rest /= f }
  if (rest > 1) factors.push(rest)
  return factors.every((f) => modPow(g, (p - 1) / f, p) !== 1)
}
/** The smallest g from 2 up that generates, or null. */
export function smallestGenerator(p: number): number | null {
  for (let g = 2; g < p; g++) if (isGeneratorFast(g, p)) return g
  return null
}
export const generators = (p: number) => Array.from({ length: p - 1 }, (_, k) => k + 1).filter((g) => isGenerator(g, p))

/** The discrete logarithm by brute force: the smallest x >= 1 with g^x = target, or null. `steps` is how many powers were tried. */
export function discreteLog(g: number, target: number, p: number): { x: number | null; steps: number } {
  let x = 1, steps = 0
  for (let k = 1; k < p; k++) {
    x = (x * g) % p
    steps++
    if (x === target) return { x: k, steps }
  }
  return { x: null, steps }
}

/** A public value is acceptable when it is a number from 2 to p - 2. 0, 1 and p - 1 force a tiny shared secret. */
export const validPublic = (v: number, p: number) => Number.isInteger(v) && v >= 2 && v <= p - 2

export type Mitm = { A: number; B: number; M: number; aliceKey: number; bobKey: number; malloryWithAlice: number; malloryWithBob: number; fooled: boolean }
/** Mallory (secret m) swaps both public values for her own, so Alice and Bob each agree a key with her, not with each other. */
export function mitm(p: number, g: number, a: number, b: number, m: number): Mitm {
  const A = publicValue(g, a, p), B = publicValue(g, b, p), M = publicValue(g, m, p)
  const aliceKey = sharedSecret(M, a, p), bobKey = sharedSecret(M, b, p)
  const malloryWithAlice = sharedSecret(A, m, p), malloryWithBob = sharedSecret(B, m, p)
  return { A, B, M, aliceKey, bobKey, malloryWithAlice, malloryWithBob, fooled: aliceKey === malloryWithAlice && bobKey === malloryWithBob }
}

export type CrackRow = { bits: number; p: number; g: number; a: number; steps: number; found: boolean }
/** Brute-force a typical secret (half way round) for the largest prime below 2^bits, with the smallest generator. bits up to 30. */
export function crackRow(bits: number): CrackRow {
  const p = primeBelow(2 ** bits)
  const g = smallestGenerator(p)!
  const a = Math.floor(p / 2)
  const A = publicValue(g, a, p)
  const { x, steps } = discreteLog(g, A, p)
  return { bits, p, g, a, steps, found: x === a }
}
