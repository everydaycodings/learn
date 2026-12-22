// Run: node lib/__checks__/qkd.check.ts
// The simulation is classical. Checked: the random generator against Marsaglia's xorshift32 (seed 1 gives 270369, derivable by hand),
// the 25% error by listing every case, and the lesson's own numbers pinned.
import assert from "node:assert/strict"
import { LIMIT_PERMILLE, PHOTONS, SEED, countErrors, decide, exactErrorWithEve, interceptResend, measure, permille, photons, rng, run, send, sift } from "../qkd.ts"

// Marsaglia, "Xorshift RNGs", J. Stat. Softw. 8(14), 2003: x ^= x<<13; x ^= x>>17; x ^= x<<5. From seed 1: 1 ^ 8192 = 8193, unchanged by >>17, then 8193 ^ 262176 = 270369.
assert.equal(rng(1)(), 270369)

// measurement rules
for (const b of [0, 1] as const) for (const f of [0, 1] as const) {
  assert.equal(measure(1, 0, 0, f), 1) // same basis: always the bit
  assert.equal(measure(0, 1, 1, f), 0)
  assert.equal(measure(1, 0, 1, f), f) // other basis: the coin
  assert.equal(b === 0 || b === 1, true)
}
// Eve in the right basis changes nothing
assert.equal(interceptResend(1, 0, 0, 0, 0, 0), 1)
// Eve in the wrong basis, Bob right basis: Bob gets Eve's coin result
assert.equal(interceptResend(1, 0, 1, 0, 0, 1), 1) // Eve flips 0, resends 0 in x; Bob in +, coin 1
assert.equal(interceptResend(1, 0, 1, 0, 0, 0), 0)

// the exact error: 4 of 16 cases wrong, a quarter
assert.deepEqual(exactErrorWithEve(), { wrong: 4, cases: 16 })

// sift, errors, decide
assert.deepEqual(sift([1, 0, 1, 1], [0, 1, 0, 1], [0, 0, 0, 1]), [1, 1, 1])
assert.equal(countErrors([1, 0, 1], [1, 1, 1]), 1)
assert.equal(permille(1, 3), 333)
assert.equal(decide(11, 100, LIMIT_PERMILLE), "keep")
assert.equal(decide(12, 100, LIMIT_PERMILLE), "abort")
assert.equal(decide(0, 0, LIMIT_PERMILLE), "abort")

// the same photons with and without Eve (six draws per photon, always)
const ps = photons(SEED, PHOTONS)
assert.equal(ps.length, PHOTONS)
const clean = run(SEED, PHOTONS, 0)
const full = run(SEED, PHOTONS, 100)
assert.equal(clean.errors, 0)
assert.equal(clean.kept, full.kept)
assert.deepEqual(clean.aKey, full.aKey)
for (const p of ps.slice(0, 50)) assert.equal(send(p, false).eve, null)

// pinned numbers for the lesson
assert.equal(clean.kept, 988)
assert.equal(full.errors, 249)
assert.equal(permille(full.errors, full.kept), 252)
assert.equal(full.eveRight, 505)
assert.equal(full.eveSeen, 988)
const third = run(SEED, PHOTONS, 30)
assert.equal(permille(third.errors, third.kept), 92)
assert.equal(third.eveRight, 147)
assert.ok(permille(run(SEED, PHOTONS, 40).errors, 988) > LIMIT_PERMILLE)
// the first sample of 200 kept bits, with and without Eve
const sample = (r: typeof full) => r.aKey.slice(0, 200).filter((b, i) => b !== r.bKey[i]).length
assert.equal(sample(clean), 0)
assert.equal(sample(full), 49)
console.log("ok")
