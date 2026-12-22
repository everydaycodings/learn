// Compare a secret tag with a guess: the leaky way, the hand-written constant-time way, and the platform's tool. Prints step counts and results, never times.
// Node built-ins only.
import { timingSafeEqual } from "node:crypto"

const SECRET = Buffer.from("K7QZ")
const GUESSES = ["A7QZ", "KXQZ", "K7XZ", "K7QX", "K7QZ"].map((g) => Buffer.from(g))

// @step early-exit
function earlyExit(a: Buffer, b: Buffer): [boolean, number] {
  let steps = 0
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    steps++
    if (a[i] !== b[i]) return [false, steps] // @note This branch depends on the secret: the loop ends as soon as a byte is wrong, so the work done tells how many leading bytes matched.
  }
  return [a.length === b.length, steps]
}
// @end

// @step xor-accumulate
function xorAccumulate(a: Buffer, b: Buffer): [boolean, number] {
  let diff = a.length ^ b.length // @note Start from the length difference, so a tag that is a prefix of the other cannot pass.
  let steps = 0
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    diff |= a[i] ^ b[i] // @note XOR is 0 only when the bytes match. OR keeps any difference. There is no branch on the data and every byte is visited.
    steps++
  }
  return [diff === 0, steps]
}
// @end

// @step platform
function platformEqual(a: Buffer, b: Buffer): boolean {
  return timingSafeEqual(a, b) // @note Node's tool for exactly this job. It throws when the lengths differ, so check them first.
}
// @end

// @step verify
function verify(secret: Buffer, guess: Buffer): boolean {
  if (secret.length !== guess.length) return false // @note The length of a tag is public (it is fixed by the algorithm), so returning early here leaks nothing new.
  return platformEqual(secret, guess)
}
// @end

const show = (label: string, pairs: [Buffer, string | number][]) =>
  console.log(label.padEnd(22) + ": " + pairs.map(([g, v]) => `${g.toString()}=${v}`).join(" "))
const yes = (v: boolean) => (v ? "yes" : "no")

show("early-exit steps", GUESSES.map((g) => [g, earlyExit(SECRET, g)[1]]))
show("xor-accumulate steps", GUESSES.map((g) => [g, xorAccumulate(SECRET, g)[1]]))
show("xor-accumulate result", GUESSES.map((g) => [g, yes(xorAccumulate(SECRET, g)[0])]))
show("platform result", GUESSES.map((g) => [g, yes(platformEqual(SECRET, g))]))
show("verify, other lengths", ["K7Q", "K7QZ0", "K7QZ"].map((g) => [Buffer.from(g), yes(verify(SECRET, Buffer.from(g)))]))
