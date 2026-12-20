// Checks lib/random.ts: HMAC-DRBG against NIST CAVP (HMAC_DRBG.rsp, SHA-256, no reseed, COUNT 0), then the toy generator, the counting and the bias.
import assert from "node:assert/strict"
import {
  CAVP, TINY, WIDE, MAX_BYTES_PER_REQUEST, bitsNeeded, byteCounts, crackToken, dieBiased, dieFair, drbgGenerate, drbgInstantiate, drbgReseed, entropyBits,
  fromHex, generateBlock, lcgNext, lcgPeriod, lcgRun, rejectLimit, toHex, tokenText, toyToken, yearsToSearch,
} from "../random.ts"

// NIST CAVP: instantiate, generate 128 bytes twice, the second output is the listed one.
let st = drbgInstantiate(fromHex(CAVP.entropy), fromHex(CAVP.nonce))
st = drbgGenerate(st, 128).state
const second = drbgGenerate(st, 128)
assert.equal(toHex(second.out), CAVP.returned, "CAVP HMAC_DRBG SHA-256 count 0")
assert.equal(second.state.counter, 3)
assert.notDeepEqual(second.state.k, st.k, "the key is replaced")
assert.notDeepEqual(second.state.v, st.v, "the value is replaced")
assert.throws(() => drbgGenerate(st, MAX_BYTES_PER_REQUEST + 1))
assert.equal(MAX_BYTES_PER_REQUEST, 65536)

// one block and the replaced state (the exercise) equals generate for 32 bytes
const s0 = drbgInstantiate(fromHex(CAVP.entropy), fromHex(CAVP.nonce))
const g = generateBlock(s0.k, s0.v), g2 = drbgGenerate(s0, 32)
assert.deepEqual(g.out, g2.out); assert.deepEqual(g.k, g2.state.k); assert.deepEqual(g.v, g2.state.v)

// same seed, same output; one different seed byte, different output; reseeding changes what follows
const alt = fromHex(CAVP.entropy); alt[0] ^= 1
assert.notDeepEqual(drbgGenerate(drbgInstantiate(alt, fromHex(CAVP.nonce)), 32).out, g2.out)
assert.deepEqual(drbgGenerate(drbgInstantiate(fromHex(CAVP.entropy), fromHex(CAVP.nonce)), 32).out, g2.out)
const rs = drbgReseed(s0, [1, 2, 3])
assert.notDeepEqual(drbgGenerate(rs, 32).out, g2.out)
assert.equal(rs.counter, 1)

// the toy generator
assert.deepEqual(lcgRun(42, 8), [89, 76, 3, 70, 77, 24, 11, 38])
assert.equal(lcgNext(89), (21 * 89 + 7) % 100)
for (let seed = 0; seed < 100; seed++) assert.equal(lcgPeriod(seed), 100, "the toy visits all 100 states: " + seed)
assert.ok(WIDE.a * (WIDE.m - 1) + WIDE.c < Number.MAX_SAFE_INTEGER, "products stay exact")
assert.equal(TINY.m, 100)
// one output reveals the state, so the rest follows
assert.deepEqual(lcgRun(89, 3), lcgRun(42, 4).slice(1))

// the clock-seeded token is found by trying seeds
const T0 = 1797000000
for (const ago of [0, 1, 1234, 3599]) {
  const tok = toyToken(T0 - ago)
  const r = crackToken(tok, T0, 3600)
  assert.equal(toyToken(r.seed!), tok)
  assert.ok(r.tries <= ago + 1, "never more tries than the true age")
}
assert.equal(crackToken("000000", T0, 0).seed, null)
assert.equal(toyToken(T0).length, 6)

// counting
assert.equal(86400, 24 * 60 * 60)
assert.equal(bitsNeeded(86400), 17)
assert.equal(bitsNeeded(65536), 16)
assert.equal(bitsNeeded(65537), 17)
assert.equal(bitsNeeded(1), 0)
assert.ok(Math.abs(entropyBits(86400) - 16.3987) < 1e-3)
assert.ok(yearsToSearch(128, 1e12) > 1e19 && yearsToSearch(128, 1e12) < 1.1e19)

// modulo bias
assert.deepEqual(byteCounts(6), [43, 43, 43, 43, 42, 42])
assert.deepEqual(byteCounts(10), [26, 26, 26, 26, 26, 26, 25, 25, 25, 25])
assert.equal(rejectLimit(6), 252)
assert.equal(rejectLimit(10), 250)
assert.equal(rejectLimit(8), 256)
const fair = new Array<number>(6).fill(0)
for (let b = 0; b < rejectLimit(6); b++) fair[b % 6]++
assert.deepEqual(fair, [42, 42, 42, 42, 42, 42])
assert.equal(dieBiased(0), 1); assert.equal(dieBiased(255), 4)
assert.deepEqual(dieFair([255, 253, 7, 9]), { roll: 2, used: 3 })
assert.equal(dieFair([252, 255]), null)
assert.equal(tokenText([0, 15, 255]), "rst_000fff")
console.log("random: ok")
