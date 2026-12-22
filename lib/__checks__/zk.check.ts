// Run: node lib/__checks__/zk.check.ts
// Vectors:
//  - RFC 3526 section 3 (opened 2026-12-22): group 14 has p = 2^2048 - 2^1984 - 1 + 2^64 * (floor(2^1918 pi) + 124476) and generator 2.
//    The check below computes pi itself (Machin's formula) and compares, then tests that p and q = (p - 1) / 2 are prime and that g^q = 1.
//  - RFC 8235 section 2.2 (opened 2026-12-22): the check V = g^r * A^c mod p. That RFC writes r = v - a*c, this lesson writes s = r + c*x; the
//    algebra is the same with the sign of c flipped, and is checked here by running both.
// Everything else is checked by trying it: every challenge, every transcript, every refusal.
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import {
  C, MESSAGE, P2048_HEX, R, REAL, TOY, X, bruteForceLog, challenge, cheaterSurvives, commit, extract, forgeWeak, honestTranscripts, inSubgroup, inverse, isProbablePrime,
  mod, powMod, powers, prove, publicKey, randomScalar, respond, simulate, simulatedTranscripts, tripleKey, verify, verifyProof, verifyWeak,
} from "../zk.ts"

// --- RFC 3526 group 14 ---
function piScaled(bits: number): bigint {
  const S = BigInt(bits + 64)
  const atanInv = (x: bigint) => {
    let t = (1n << S) / x
    let sum = t
    const x2 = x * x
    for (let k = 3n; t > 0n; k += 2n) {
      t /= x2
      sum += ((k - 1n) / 2n) % 2n === 0n ? t / k : -(t / k)
    }
    return sum
  }
  return (4n * (4n * atanInv(5n) - atanInv(239n))) >> 64n
}
const p = REAL.p
assert.equal(p, 2n ** 2048n - 2n ** 1984n - 1n + 2n ** 64n * (piScaled(1918) + 124476n))
assert.equal(P2048_HEX.length, 512)
assert.equal(createHash("sha256").update(P2048_HEX).digest("hex"), "e71e1291b2af378f8506df9d265b38d687f70a0585053c26b30d1e312df84c09")
assert.ok(isProbablePrime(REAL.p) && isProbablePrime(REAL.q))
assert.equal(p % 8n, 7n) // so 2 is a square and has order q, not 2q
assert.equal(powMod(REAL.g, REAL.q, p), 1n)
assert.notEqual(powMod(REAL.g, 2n, p), 1n)
assert.equal(REAL.q.toString().length, 617)
assert.equal(REAL.q.toString(2).length, 2047)

// --- the toy group ---
assert.ok(isProbablePrime(TOY.p) && isProbablePrime(TOY.q) && (TOY.p - 1n) % TOY.q === 0n)
assert.equal(powMod(TOY.g, TOY.q, TOY.p), 1n)
assert.deepEqual(powers(TOY), [1n, 4n, 16n, 18n, 3n, 12n, 2n, 8n, 9n, 13n, 6n])
assert.equal(new Set(powers(TOY)).size, 11) // 4 has order 11, so no power repeats before 11
const Y = publicKey(TOY, X)
assert.equal(Y, 8n)
assert.equal(bruteForceLog(TOY, Y), X)
const t = commit(TOY, R)
const s = respond(TOY, R, C, X)
assert.deepEqual([t, s], [12n, 4n])
assert.equal(powMod(TOY.g, s, TOY.p), 3n)
assert.equal((t * powMod(Y, C, TOY.p)) % TOY.p, 3n)
assert.ok(verify(TOY, Y, t, C, s).ok)

// completeness: every r and every c passes
for (let r = 0n; r < 11n; r++) for (let c = 0n; c < 11n; c++) assert.ok(verify(TOY, Y, commit(TOY, r), c, respond(TOY, r, c, X)).ok)
// the RFC 8235 form: r' = v - a*c, check V = g^r' * A^c
for (let v = 0n; v < 11n; v++) for (let c = 0n; c < 11n; c++) assert.equal(commit(TOY, v), (powMod(TOY.g, mod(v - X * c, 11n), 23n) * powMod(Y, c, 23n)) % 23n)

// soundness: with t fixed, exactly one response survives each challenge, and a response fixed beforehand survives one challenge
for (let c0 = 0n; c0 < 11n; c0++) for (let s0 = 0n; s0 < 11n; s0++) {
  const tc = simulate(TOY, Y, c0, s0)
  assert.deepEqual(cheaterSurvives(TOY, Y, tc, s0), [c0])
}
// special soundness and the nonce-reuse leak: same r, two challenges
const s8 = respond(TOY, R, 8n, X)
assert.equal(s8, 6n)
assert.equal(extract(TOY, C, s, 8n, s8), X)
for (let r = 0n; r < 11n; r++) for (let c1 = 0n; c1 < 11n; c1++) for (let c2 = 0n; c2 < 11n; c2++) {
  if (c1 !== c2) assert.equal(extract(TOY, c1, respond(TOY, r, c1, X), c2, respond(TOY, r, c2, X)), X)
}
// different r: the same formula gives a wrong number
assert.equal(extract(TOY, C, s, 8n, respond(TOY, 2n, 8n, X)), 2n)
// c1 = c2 gives nothing: no inverse exists (0 has none)
assert.equal(inverse(0n, 11n), 0n)

// zero knowledge: the simulator makes exactly the transcripts an honest prover makes, the same 121, each once
const honest = honestTranscripts(TOY, X).map(tripleKey)
const faked = simulatedTranscripts(TOY, Y).map(tripleKey)
assert.equal(new Set(honest).size, 121)
assert.deepEqual([...new Set(honest)].sort(), [...new Set(faked)].sort())
assert.ok(honestTranscripts(TOY, X).every(([a, c, b]) => verify(TOY, Y, a, c, b).ok))

// the verifier refuses what is out of range (empty, negative, zero, oversized)
assert.ok(!verify(TOY, Y, t, C, s + 11n).ok) // s plus q would verify in the equation, so the range check matters
assert.equal(powMod(TOY.g, s + 11n, 23n), powMod(TOY.g, s, 23n))
assert.ok(!verify(TOY, Y, t, C, -1n).ok)
assert.ok(!verify(TOY, Y, t, 11n, s).ok)
assert.ok(!verify(TOY, Y, 0n, C, s).ok)
assert.ok(!verify(TOY, Y, 5n, C, s).ok) // 5 is not in the subgroup of 11
assert.ok(!verify(TOY, 1n, 1n, 0n, 0n).ok) // y = 1 would let anyone prove it
assert.ok(verify(TOY, 1n, 1n, 0n, 0n).reason.includes("public key"))
assert.ok(!inSubgroup(TOY, 0n) && !inSubgroup(TOY, 23n) && inSubgroup(TOY, 8n))

// Fiat-Shamir in the toy group: the lesson's message
assert.equal(challenge(TOY, Y, t, MESSAGE), 8n)
const pr = prove(TOY, X, MESSAGE, R)
assert.deepEqual(pr, { t: 12n, s: 6n })
assert.ok(verifyProof(TOY, Y, pr, MESSAGE).ok)
const hv = BigInt("0x" + createHash("sha256").update(Buffer.from([0, 0, 0, 1, 4, 0, 0, 0, 1, 12, 0, 0, 0, 1, 8, 0, 0, 0, 5, ...Buffer.from("hello")])).digest("hex"))
assert.equal(hv % 11n, 8n)
// a different message gives a different challenge, so the same proof fails (for most messages: count the exceptions)
let same = 0
for (let i = 0; i < 100; i++) if (verifyProof(TOY, Y, pr, "msg " + i).ok) same++
assert.ok(same < 25) // about 1 in 11 by luck
// the same r on two messages leaks the key
const pa = prove(TOY, X, "pay alice", R)
const pb = prove(TOY, X, "pay bob", R)
const ca = challenge(TOY, Y, pa.t, "pay alice")
const cb = challenge(TOY, Y, pb.t, "pay bob")
if (ca !== cb) assert.equal(extract(TOY, ca, pa.s, cb, pb.s), X)

// a weak challenge (message only) lets anyone forge without the secret
for (let s0 = 0n; s0 < 11n; s0++) {
  const forged = forgeWeak(TOY, Y, "send money", s0)
  assert.ok(verifyWeak(TOY, Y, forged, "send money").ok)
}

// --- the real group: everything above, once ---
const x = randomScalar(REAL)
assert.ok(x >= 1n && x < REAL.q)
const y = publicKey(REAL, x)
assert.ok(inSubgroup(REAL, y))
const r = randomScalar(REAL)
const proof = prove(REAL, x, "login", r)
assert.ok(verifyProof(REAL, y, proof, "login").ok)
assert.ok(!verifyProof(REAL, y, proof, "logout").ok)
assert.ok(!verifyProof(REAL, y, { ...proof, s: proof.s + REAL.q }, "login").ok)
assert.ok(!verifyProof(REAL, y, { ...proof, s: proof.s + 1n }, "login").ok)
assert.ok(!verifyProof(REAL, publicKey(REAL, x + 1n), proof, "login").ok)
const proof2 = prove(REAL, x, "logout", r)
assert.equal(extract(REAL, challenge(REAL, y, proof.t, "login"), proof.s, challenge(REAL, y, proof2.t, "logout"), proof2.s), x)
const proof3 = prove(REAL, x, "logout", randomScalar(REAL))
assert.notEqual(extract(REAL, challenge(REAL, y, proof.t, "login"), proof.s, challenge(REAL, y, proof3.t, "logout"), proof3.s), x)
// randomScalar: range at the extremes of its input, and no fixed value
assert.equal(randomScalar(REAL, (b) => b.fill(0)), 1n)
assert.equal(randomScalar(REAL, (b) => b.fill(255)) < REAL.q, true)
assert.notEqual(randomScalar(REAL), randomScalar(REAL))
console.log("zk: ok")
