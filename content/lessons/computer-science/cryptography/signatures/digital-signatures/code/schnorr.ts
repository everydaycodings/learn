// A Schnorr signature from scratch on the tiny curve y^2 = x^3 + 2x + 2 (mod 17), whose generator G = (5, 1) has order 19. Run with: node schnorr.ts
import { createHash } from "node:crypto"

type Point = [number, number] | null // @note A point is [x, y]. null stands for the point at infinity, the zero of this arithmetic.
const P = 17, A = 2, N = 19 // @note The clock of 17 hours, the 2 in the curve's equation, and the order: 19 hops from G bring you back to zero.
const G: Point = [5, 1]
const md = (a: number, m: number) => ((a % m) + m) % m // @note JavaScript keeps the minus sign on a negative remainder, so add m and take it again.
const sha256 = (data: number[]) => [...createHash("sha256").update(Uint8Array.from(data)).digest()]
const bytesOf = (text: string) => [...new TextEncoder().encode(text)]

// @step curve
function inverse(a: number, m: number): number {
  for (let x = 1; x < m; x++) if (md(a * x, m) === 1) return x // @note Try every number until one multiplies with a to give 1 on the clock. Fine for 17 and 19, hopeless for 256 bits.
  throw new Error("no inverse")
}

function add(p: Point, q: Point): Point {
  if (p === null) return q
  if (q === null) return p
  const [x1, y1] = p, [x2, y2] = q
  if (x1 === x2 && md(y1 + y2, P) === 0) return null
  const slope = x1 === x2 && y1 === y2 ? md((3 * x1 * x1 + A) * inverse(md(2 * y1, P), P), P) : md((y2 - y1) * inverse(md(x2 - x1, P), P), P)
  const x3 = md(slope * slope - x1 - x2, P)
  return [x3, md(slope * (x1 - x3) - y1, P)]
}

function multiply(k: number, p: Point): Point {
  let result: Point = null
  for (const bit of k.toString(2)) { // @note Double and add, from the top bit of k. This is the multiplication of the elliptic-curves lesson.
    result = add(result, result)
    if (bit === "1") result = add(result, p)
  }
  return result
}
// @end

// @step challenge
function fold(digest: number[], m: number): number {
  let acc = 0
  for (const byte of digest) acc = (acc * 256 + byte) % m // @note Reads the 32 hash bytes as one big number and keeps it on a clock of m. Every language can do this loop.
  return acc
}

function challenge(R: [number, number], Q: [number, number], message: string): number {
  const data = [...R, ...Q, ...bytesOf(message)] // @note The hash covers three things: the commitment R, the public key Q and the message.
  return fold(sha256(data), N) // @note The result is a number from 0 to 18: the challenge e.
}
// @end

// @step sign
function sign(d: number, message: string) {
  const k = fold(sha256([d, ...bytesOf(message)]), N - 1) + 1 // @note The nonce k, from 1 to 18. It comes from the key and the message, so the same message always gets the same k. It must never repeat for different messages.
  const R = multiply(k, G)! // @note Commit: R = k times G. R can be shown to everyone, because nobody can count the hops back to k.
  const e = challenge(R, multiply(d, G)!, message) // @note Challenge: a hash nobody can steer, because it needs R, and R is fixed already.
  const s = (k + e * d) % N // @note Respond: k plus e times the private key, on a clock of 19. Without d, nobody can make this.
  return { k, R, e, s }
}
// @end

// @step verify
function verify(Q: [number, number], message: string, R: Point, s: number): boolean {
  if (R === null || s < 0 || s >= N) return false // @note Refuse a signature that is out of range before computing anything.
  const e = challenge(R, Q, message) // @note The verifier recomputes the challenge from what it received. It uses no secret.
  return show(multiply(s, G)) === show(add(R, multiply(e, Q))) // @note s times G is (k + e*d) times G, which is R + e times Q. Both sides are points anyone can compute.
}
// @end

const show = (p: Point) => (p === null ? "infinity" : `(${p[0]}, ${p[1]})`)

// @step demo
const d = 9 // @note The private key. Tiny on purpose: the whole group has 19 points.
const Q = multiply(d, G)!
const message = "pay Bob 5"
const { k, R, e, s } = sign(d, message)
console.log("public key  Q = 9G =", show(Q))
console.log("nonce       k =", k)
console.log("commit      R = kG =", show(R))
console.log("challenge   e =", e)
console.log("response    s =", s)
console.log("check       sG =", show(multiply(s, G)), " R + eQ =", show(add(R, multiply(e, Q))))
const py = (b: boolean) => (b ? "True" : "False")
console.log("genuine message :", py(verify(Q, message, R, s)))
console.log("changed message :", py(verify(Q, "pay Bob 50", R, s))) // @note One more character gives another challenge, and the equation no longer holds.
console.log("changed s       :", py(verify(Q, message, R, s + 1)))
console.log("wrong key       :", py(verify(multiply(4, G)!, message, R, s)))
// @end
