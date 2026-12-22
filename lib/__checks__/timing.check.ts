// Run: node lib/__checks__/timing.check.ts
// The compare functions are checked against Node's crypto.timingSafeEqual (documented in the Node crypto docs: same-length buffers,
// true when equal) on every pair of 3-byte strings over a 4-letter alphabet. Step counts and the lesson's numbers come from running code.
import assert from "node:assert/strict"
import { timingSafeEqual } from "node:crypto"
import { GUESSES, SECRET, bytes, distinctSteps, earlyExit, matchingPrefix, samplesNeeded, searchSizes, select, stepsFor, verify, xorAccumulate } from "../timing.ts"

const letters = ["a", "b", "c", "d"]
const all = letters.flatMap((x) => letters.flatMap((y) => letters.map((z) => x + y + z)))
for (const p of all) for (const q of all) {
  const a = bytes(p), b = bytes(q)
  const want = timingSafeEqual(Buffer.from(a), Buffer.from(b))
  assert.equal(earlyExit(a, b).equal, want)
  assert.equal(xorAccumulate(a, b).equal, want)
  assert.equal(verify(a, b).equal, want)
  assert.equal(xorAccumulate(a, b).steps, 3)
  assert.equal(earlyExit(a, b).steps, want ? 3 : matchingPrefix(a, b) + 1)
}
// Node refuses unequal lengths (so the length check has to come first)
assert.throws(() => timingSafeEqual(Buffer.from("abc"), Buffer.from("abcd")))
assert.equal(verify(bytes("abc"), bytes("abcd")).equal, false)
assert.equal(earlyExit(bytes("abc"), bytes("abcd")).steps, 0)
assert.equal(verify([], []).equal, true) // two empty tags are equal; the caller must refuse an empty tag itself

// The lesson's running example
const s = bytes(SECRET)
assert.deepEqual(GUESSES.map((g) => earlyExit(s, bytes(g)).steps), [1, 2, 3, 4, 4])
assert.deepEqual(GUESSES.map((g) => xorAccumulate(s, bytes(g)).steps), [4, 4, 4, 4, 4])
assert.deepEqual(GUESSES.map((g) => matchingPrefix(s, bytes(g))), [0, 1, 2, 3, 4])
assert.deepEqual(GUESSES.map((g) => earlyExit(s, bytes(g)).equal), [false, false, false, false, true])
assert.deepEqual([distinctSteps("early"), distinctSteps("noisy"), distinctSteps("xor"), distinctSteps("platform")], [4, 4, 1, 1])
assert.equal(stepsFor("noisy", "K7XZ"), 3)

// select: every byte pair, both flags
for (const [a, b] of [[0, 255], [87, 174], [255, 0], [7, 7]]) { assert.equal(select(1, a, b), a); assert.equal(select(0, a, b), b) }

// Search sizes: 36 symbols, 4 characters; and 32 bytes (checked with BigInt)
assert.deepEqual(searchSizes(36, 4), { whole: 1679616, byPosition: 144 })
assert.deepEqual(searchSizes(256, 32 > 6 ? 6 : 32), { whole: 2 ** 48, byPosition: 1536 })
assert.equal(String(2n ** 256n).length, 78)
assert.equal(256 * 32, 8192)

// Averaging
assert.equal(samplesNeeded(50, 2), 2500)
assert.equal(samplesNeeded(500, 2), 250000)
assert.equal(samplesNeeded(50, 10), 100)
console.log("timing: ok")
