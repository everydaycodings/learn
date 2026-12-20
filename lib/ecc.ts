// Elliptic curves over a prime field, with BigInt. Every number in the elliptic-curves lesson comes from here.
// A curve is y² = x³ + a·x + b (mod p). A point is {x, y}, or null for the point at infinity (the "zero" of the group).
// Checked in lib/__checks__/ecc.check.ts against RFC 5903 (P-256) and by brute force on the tiny curve.

export type Point = { x: bigint; y: bigint } | null
export type Curve = { name: string; p: bigint; a: bigint; b: bigint; g: { x: bigint; y: bigint }; n: bigint }

/** The running example: y² = x³ + 2x + 2 over the clock of 17. Its 18 points plus infinity form a group of prime order 19. */
export const TINY: Curve = { name: "tiny", p: 17n, a: 2n, b: 2n, g: { x: 5n, y: 1n }, n: 19n }

/** NIST P-256 (secp256r1, prime256v1). Parameters as in RFC 5903 section 5 and FIPS 186-4 D.1.2.3. */
export const P256: Curve = {
  name: "P-256",
  p: 0xffffffff00000001000000000000000000000000ffffffffffffffffffffffffn,
  a: -3n,
  b: 0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604bn,
  g: {
    x: 0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296n,
    y: 0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5n,
  },
  n: 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n,
}

export const mod = (a: bigint, m: bigint) => ((a % m) + m) % m

/** Modular inverse by the extended Euclidean algorithm: the x with a·x ≡ 1 (mod m). Throws when none exists. */
export function inv(a: bigint, m: bigint): bigint {
  let [r0, r1, s0, s1] = [m, mod(a, m), 0n, 1n]
  while (r1 !== 0n) {
    const q = r0 / r1
    ;[r0, r1] = [r1, r0 - q * r1]
    ;[s0, s1] = [s1, s0 - q * s1]
  }
  if (r0 !== 1n) throw new Error("no inverse")
  return mod(s0, m)
}

/** Is P on the curve? Infinity counts as on it. Real code must run this on every point it receives. */
export function onCurve(c: Curve, P: Point): boolean {
  if (!P) return true
  if (P.x < 0n || P.x >= c.p || P.y < 0n || P.y >= c.p) return false
  return mod(P.y * P.y - (P.x ** 3n + c.a * P.x + c.b), c.p) === 0n
}

export const same = (P: Point, Q: Point) => (P === null || Q === null ? P === Q : P.x === Q.x && P.y === Q.y)
export const neg = (c: Curve, P: Point): Point => (P && P.y !== 0n ? { x: P.x, y: c.p - P.y } : P)

/** The slope of the line through P and Q (the tangent when they are equal), mod p. Null when the line is vertical. */
export function slope(c: Curve, P: NonNullable<Point>, Q: NonNullable<Point>): bigint | null {
  if (P.x === Q.x) return P.y === Q.y && P.y !== 0n ? mod((3n * P.x * P.x + c.a) * inv(2n * P.y, c.p), c.p) : null
  return mod((Q.y - P.y) * inv(Q.x - P.x, c.p), c.p)
}

/** P + Q: draw the line through both, find the third crossing, reflect it in the x-axis. */
export function add(c: Curve, P: Point, Q: Point): Point {
  if (!P) return Q
  if (!Q) return P
  const m = slope(c, P, Q)
  if (m === null) return null // a vertical line: P + (−P) = infinity
  const x = mod(m * m - P.x - Q.x, c.p)
  return { x, y: mod(m * (P.x - x) - P.y, c.p) }
}

/** k·P by double-and-add, scanning the bits of k from the top. A negative k gives (−k)·(−P). */
export function mul(c: Curve, k: bigint, P: Point): Point {
  if (k < 0n) return mul(c, -k, neg(c, P))
  let R: Point = null
  for (const bit of k.toString(2)) {
    R = add(c, R, R)
    if (bit === "1") R = add(c, R, P)
  }
  return R
}

/** The same k·P by the Montgomery ladder: one double and one add for every bit, whatever the bit is. Its work does not depend on k's bits. */
export function mulLadder(c: Curve, k: bigint, P: Point): Point {
  let [R0, R1]: [Point, Point] = [null, P]
  for (const bit of k.toString(2)) {
    if (bit === "1") [R0, R1] = [add(c, R0, R1), add(c, R1, R1)]
    else [R0, R1] = [add(c, R0, R0), add(c, R0, R1)]
  }
  return R0
}

export type Hop = { bit: "0" | "1"; op: "double" | "double+add"; from: Point; to: Point }
/** The steps of double-and-add for k·P, for the stepper: after every bit, the running total. */
export function mulSteps(c: Curve, k: bigint, P: Point): Hop[] {
  const hops: Hop[] = []
  let R: Point = null
  for (const bit of k.toString(2) as unknown as Iterable<"0" | "1">) {
    const from = R
    R = add(c, R, R)
    if (bit === "1") R = add(c, R, P)
    hops.push({ bit, op: bit === "1" ? "double+add" : "double", from, to: R })
  }
  return hops
}

/** Every point of a small curve, infinity first, then by x. Only for tiny curves. */
export function points(c: Curve): Point[] {
  const out: Point[] = [null]
  for (let x = 0n; x < c.p; x++) {
    const r = mod(x ** 3n + c.a * x + c.b, c.p)
    for (let y = 0n; y < c.p; y++) if (mod(y * y, c.p) === r) out.push({ x, y })
  }
  return out
}

/** The smallest k > 0 with k·P = infinity, by walking. Only for tiny curves. */
export function orderOf(c: Curve, P: Point): number {
  let R = P
  let k = 1
  while (R) { R = add(c, R, P); k++ }
  return k
}

/** The attacker's job on a tiny curve: find k with k·G = Q by hopping from G one step at a time. `hops` is how many additions it took. */
export function dlog(c: Curve, Q: Point, G: Point = c.g): { k: number; hops: number } {
  let R = G
  for (let k = 1; ; k++) {
    if (same(R, Q)) return { k, hops: k - 1 }
    R = add(c, R, G)
    if (k > Number(c.n)) throw new Error("Q is not a multiple of G")
  }
}

/** The same curve with another b. The addition formulas never use b, so a program that skips onCurve happily computes on the wrong curve. */
export const withB = (c: Curve, b: bigint): Curve => ({ ...c, b })

// ---- Encoding (SEC 1): 04 || x || y, 32 bytes each for P-256 ----
export const toHex = (v: bigint, bytes: number) => v.toString(16).padStart(bytes * 2, "0")
export const fromHex = (s: string) => BigInt("0x" + s.replace(/\s+/g, ""))
export const encodePoint = (c: Curve, P: NonNullable<Point>) => {
  const n = Math.ceil(c.p.toString(2).length / 8)
  return "04" + toHex(P.x, n) + toHex(P.y, n)
}

// ---- The smooth picture: the same curve over the real numbers (floats). It is a drawing aid, never used for keys. ----
export type RealPoint = { x: number; y: number }
/** Real y values on y² = x³ + ax + b at x: none, one (y = 0) or two (+ and −). */
export function realYs(a: number, b: number, x: number): number[] {
  const r = x * x * x + a * x + b
  return r < 0 ? [] : r === 0 ? [0] : [Math.sqrt(r), -Math.sqrt(r)]
}
/** P + Q over the reals. `third` is the point where the line meets the curve again, before reflecting. Null when the line is vertical. */
export function realAdd(a: number, P: RealPoint, Q: RealPoint): { sum: RealPoint; third: RealPoint; m: number } | null {
  if (P.x === Q.x && (P.y !== Q.y || P.y === 0)) return null
  const m = P.x === Q.x ? (3 * P.x * P.x + a) / (2 * P.y) : (Q.y - P.y) / (Q.x - P.x)
  const x = m * m - P.x - Q.x
  const y = m * (P.x - x) - P.y
  return { sum: { x, y }, third: { x, y: -y }, m }
}

// ---- Invalid-curve attack on the tiny curve ----
// The victim multiplies whatever point it is sent by its secret d and shows the result, without calling onCurve.
// Each query is a point of small order on the same curve with another b. The answer tells the attacker d mod that order.
export const ATTACK = [{ b: 1n, order: 3 }, { b: 1n, order: 4 }, { b: 0n, order: 5 }]

/** The first point of exactly this order on y² = x³ + ax + b'. */
export function pointOfOrder(c: Curve, b: bigint, order: number): NonNullable<Point> {
  const w = withB(c, b)
  const P = points(w).find((Q) => Q && orderOf(w, Q) === order)
  if (!P) throw new Error("no such point")
  return P
}

/** One round: the attacker sends Q, the victim answers d·Q, and the attacker finds r with r·Q = answer. That r is d mod order. */
export function attackRound(c: Curve, d: bigint, q: { b: bigint; order: number }) {
  const Q = pointOfOrder(c, q.b, q.order)
  const answer = mul(c, d, Q) // the victim never checks that Q is on the curve
  let r = 0
  while (!same(mul(c, BigInt(r), Q), answer)) r++
  return { Q, answer, r, order: q.order }
}

/** Chinese remainder for coprime moduli: the one number below their product with these remainders. */
export function crt(rs: number[], ms: number[]): number {
  const M = ms.reduce((a, b) => a * b, 1)
  for (let x = 0; x < M; x++) if (rs.every((r, i) => x % ms[i] === r)) return x
  throw new Error("no solution")
}
