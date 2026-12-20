// Elliptic-curve points from scratch on the tiny curve y^2 = x^3 + 2x + 2 (mod 17). Run with: node ecc.ts
type Point = [number, number] | null // @note A point is [x, y]. null stands for the point at infinity.
const P = 17, A = 2 // @note The clock has 17 hours (the prime p), and A is the "2x" in the curve's equation. The curve's constant b = 2 is never needed to add points.
const G: Point = [5, 1] // @note The starting point. Everyone knows it.
const md = (a: number) => ((a % P) + P) % P // @note JavaScript keeps the minus sign on a negative remainder, so add P and take it again to land on the clock.

// @step inverse
function inverse(a: number): number {
  for (let x = 1; x < P; x++) if (md(a * x) === 1) return x // @note Try every number on the clock until one multiplies with a to give 1. Fine for 17, hopeless for a 256-bit prime.
  throw new Error("no inverse")
}
// @end

// @step add
function add(p: Point, q: Point): Point {
  if (p === null) return q // @note Infinity is the zero of this arithmetic: adding it changes nothing.
  if (q === null) return p
  const [x1, y1] = p, [x2, y2] = q
  if (x1 === x2 && md(y1 + y2) === 0) return null // @note A vertical line meets the curve nowhere else, so P + (-P) is the point at infinity.
  const slope = x1 === x2 && y1 === y2
    ? md((3 * x1 * x1 + A) * inverse(md(2 * y1))) // @note Adding a point to itself uses the tangent line. Its slope comes from the curve's equation.
    : md((y2 - y1) * inverse(md(x2 - x1))) // @note The slope of the line through two points: rise over run, with the division done as a modular inverse.
  const x3 = md(slope * slope - x1 - x2) // @note The line crosses the curve a third time at this x.
  const y3 = md(slope * (x1 - x3) - y1) // @note This is the reflection of the third crossing in the x-axis, folded into one formula.
  return [x3, y3]
}
// @end

// @step multiply
function multiply(k: number, p: Point): Point {
  let result: Point = null // @note Start at the zero of the group.
  for (const bit of k.toString(2)) { // @note Walk the bits of k from the top. Each step doubles what we have, which is shifting the number left.
    result = add(result, result)
    if (bit === "1") result = add(result, p) // @note A 1 bit also adds the point once. About 2 additions per bit, so a 256-bit k needs under 512 of them, not 2^256.
  }
  return result
}
// @end

const show = (p: Point) => (p === null ? "infinity" : `(${p[0]}, ${p[1]})`)
const same = (p: Point, q: Point) => show(p) === show(q)

// @step demo
console.log("2G =", show(multiply(2, G)))
console.log("13G =", show(multiply(13, G)))
console.log("19G =", show(multiply(19, G))) // @note 19 hops bring us back to infinity: the group has 19 points.
const alice = 5, bob = 3 // @note The private keys. Tiny on purpose, so a computer can find them from the public points.
const alicePub = multiply(alice, G), bobPub = multiply(bob, G) // @note A public key is the generator hopped private-key times.
console.log("Alice 5G =", show(alicePub))
console.log("Bob 3G =", show(bobPub))
console.log("shared =", show(multiply(alice, bobPub))) // @note Alice hops Bob's public point 5 times. Bob would hop Alice's 3 times and land on the same point, 15G.
console.log("same   =", same(multiply(alice, bobPub), multiply(bob, alicePub)) ? "True" : "False")
// @end
