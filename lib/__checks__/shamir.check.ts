// Run: node lib/__checks__/shamir.check.ts
// Vectors:
//  - Wikipedia, "Shamir's secret sharing", worked example (opened 2026-12-21): secret 1234, f(x) = 1234 + 166x + 94x^2, integer shares
//    (1,1494) (2,1942) (3,2578) (4,3402) (5,4414) (6,5614), and the same polynomial mod 1613: (1,1494) (2,329) (3,965) (4,176) (5,1188) (6,775).
//  - FIPS 197 section 4.2: {57} * {83} = {c1} and {57} * {13} = {fe} in GF(2^8).
//  - Shamir 1979, "How to share a secret": the prime must be bigger than the secret and than n; 6 of 11 by locks needs 462 locks and 252 keys each.
// Everything else is checked by trying it: every group, every candidate secret, every refusal.
import assert from "node:assert/strict"
import {
  BIG, COEFS, G, INT_SHARES, K, LESSON_POLY, N, P, SECRET, SHARES, TEST_KEY, auditShares, breakWithCommitment, checkByteShares, checkShares, choose, combine, combineBytes,
  evaluate, evaluateInt, feldmanCheck, feldmanCommitments, feldmanLeak, firstBadShare, fitFor, gfEval, gfInv, gfMul, integerCandidates, interpolate, inverse, isPrime,
  keyCheck, makeShares, osRandom, possibleSecrets, powMod, randomBelow, reuseLeak, shareCommit, splitBytes, splitRandom, subsets, testRandom, toHex, toyCommit, weightFraction, weightsAtZero,
} from "../shamir.ts"

// --- Wikipedia vectors ---
const wiki = [1234, 166, 94]
assert.deepEqual([1, 2, 3, 4, 5, 6].map((x) => evaluateInt(wiki, x)), [1494, 1942, 2578, 3402, 4414, 5614])
assert.deepEqual(makeShares(wiki, 6, 1613).map((s) => s.y), [1494, 329, 965, 176, 1188, 775])
assert.equal(combine([{ x: 2, y: 329 }, { x: 4, y: 176 }, { x: 5, y: 1188 }], 3, 1613), 1234)
// --- FIPS 197 ---
assert.equal(gfMul(0x57, 0x83), 0xc1)
assert.equal(gfMul(0x57, 0x13), 0xfe)
// --- the running example ---
assert.ok(isPrime(P) && P > SECRET && P > N)
assert.equal(P, 2087)
assert.deepEqual(LESSON_POLY, [1234, 90, 55])
assert.deepEqual(SHARES.map((s) => s.y), [1379, 1634, 1999, 387, 972])
assert.deepEqual(INT_SHARES.map((s) => s.y), [1379, 1634, 1999, 2474, 3059])
assert.ok(INT_SHARES.slice(0, 3).every((s) => s.y < P) && INT_SHARES[3].y >= P) // the numbers first wrap at x = 4
assert.equal(choose(5, 3), 10)
assert.equal(choose(4, 2), 6) // groups one person is in
assert.equal(choose(11, 5), 462) // Shamir 1979: 462 locks ...
assert.equal(choose(10, 5), 252) // ... and 252 keys each, for 6 of 11
assert.equal(choose(20, 10), 184756)
assert.equal(choose(19, 9), 92378) // groups one person is in, for 10 of 20
// the XOR example in level 1
assert.equal((0x04d2 ^ 0x9f3a ^ 0x62c1), 0xf929)
assert.equal(0x9f3a ^ 0x62c1 ^ 0xf929, 1234)
assert.equal(0x9f3a ^ 0x62c1, 0xfdfb)
assert.equal(0x9f3a ^ 0x62c1 ^ 0xab12, 0x56e9)
assert.equal(1234, 0x04d2)
// ordinary numbers: a share is never smaller than the secret
assert.ok(INT_SHARES.every((s) => s.y >= SECRET))
// one share (any x) fits every secret, each by exactly P pairs of random numbers
for (const s of [0, 1234, 2086]) { let n = 0; for (let a1 = 0; a1 < P; a1++) { const a2 = (((SHARES[0].y - s - a1) % P) + P) % P; if (evaluate([s, a1, a2], 1, P) === SHARES[0].y) n++ } assert.equal(n, P) }
// Ana's weight is 3: a share that is off by one moves the answer by 3
assert.equal(combine([{ x: 1, y: 1380 }, SHARES[1], SHARES[2]], 3, P), 1237)
// on a clock of 12 only 1, 5, 7 and 11 have an inverse
assert.deepEqual(Array.from({ length: 12 }, (_, a) => a).filter((a) => Array.from({ length: 12 }, (_, b) => b).some((b) => (a * b) % 12 === 1)), [1, 5, 7, 11])
// 0x57 times 0x83 step by step: the running result after each bit of 0x83, low bit first
{ let a = 0x57, b = 0x83, r = 0; const trace: number[] = []; for (let i = 0; i < 8; i++) { if (b & 1) r ^= a; const top = a & 0x80; a = (a << 1) & 255; if (top) a ^= 0x1b; b >>= 1; trace.push(r) } assert.deepEqual(trace, [0x57, 0xf9, 0xf9, 0xf9, 0xf9, 0xf9, 0xf9, 0xc1]) }
assert.equal(gfMul(2, 0x80), 0x1b)
assert.equal(0x57 ^ 0x57, 0)
// every group of 3 (and 4, and 5) rebuilds the secret
for (const k of [3, 4, 5]) for (const g of subsets(SHARES, k)) assert.equal(combine(g, K, P), SECRET)
assert.equal(subsets(SHARES, 3).length, 10)
// by hand
assert.deepEqual(weightsAtZero([1, 2, 3], P), [3, P - 3, 1])
assert.equal((3 * 1379 - 3 * 1634 + 1999) % P, 1234)
assert.deepEqual([0, 1, 2].map((i) => weightFraction([1, 2, 3], i)), [{ num: 6, den: 2 }, { num: 3, den: -1 }, { num: 2, den: 2 }])
assert.deepEqual(weightsAtZero([2, 4, 5], P), [699, 2082, 1394])
assert.deepEqual([0, 1, 2].map((i) => weightFraction([2, 4, 5], i)), [{ num: 20, den: 6 }, { num: 10, den: -2 }, { num: 8, den: 3 }])
for (let a = 1; a < P; a++) assert.equal((a * inverse(a, P)) % P, 1)
assert.throws(() => inverse(0, P))
assert.equal(powMod(3, 0, P), 1)
// two shares: wrong answer if you pretend the threshold is 2, and every secret fits
assert.equal(combine(SHARES.slice(0, 2), 2, P), 1124)
const two = [SHARES[0], SHARES[1]]
assert.equal(possibleSecrets(two, P), P)
for (const s of [0, 1, 500, 1234, 2086]) {
  const f = fitFor(two, s, P)
  assert.equal(f[0], s)
  assert.deepEqual(two.map((h) => evaluate(f, h.x, P)), two.map((h) => h.y))
}
assert.deepEqual(fitFor(two, 1234, P), LESSON_POLY) // the real secret gives back the real polynomial
// exhaustive: of all (secret, a1, a2) giving these two shares, each secret appears exactly once
{
  const seen = new Map<number, number>()
  for (let s = 0; s < P; s++) for (let a1 = 0; a1 < P; a1++) {
    const a2 = (((two[0].y - s - a1) % P) + P) % P
    if (evaluate([s, a1, a2], 2, P) === two[1].y) seen.set(s, (seen.get(s) ?? 0) + 1)
  }
  assert.equal(seen.size, P)
  assert.ok([...seen.values()].every((n) => n === 1))
}
assert.deepEqual(interpolate(SHARES.slice(0, 3), P), LESSON_POLY)
// integers leak
const cand = integerCandidates(INT_SHARES[0].y, INT_SHARES[1].y, P)
assert.equal(cand.length, 86)
assert.ok(cand.includes(SECRET) && cand[0] === 1124 && cand.at(-1) === 1294)
// reuse of the coefficients
assert.deepEqual(reuseLeak(1234, 777, COEFS, 1, P), { y1: 1379, y2: 922, difference: 457, realDifference: 457 })
// published hash of the third share breaks the toy
assert.deepEqual(breakWithCommitment(two, { x: 3, commit: toyCommit(SHARES[2]) }, P), { secret: 1234, tries: 1235 })
assert.equal(breakWithCommitment(two, { x: 3, commit: "00" }, P), null)
// a wrong share, found by trying every group
{
  const bad = SHARES.map((s) => ({ ...s }))
  bad[2].y = (bad[2].y + 1) % P
  const a = auditShares(bad, K, P)
  assert.deepEqual([a.best, a.hits, a.bad, a.groups.length], [1234, 4, [3], 10])
  assert.notEqual(combine(bad.slice(0, 3), K, P), SECRET)
}
// refusals
const ok = SHARES.slice(0, 3)
assert.equal(checkShares(ok, 3, P), "ok")
assert.equal(checkShares([], 3, P), "no shares")
assert.equal(checkShares(ok.slice(0, 2), 3, P), "too few shares")
assert.equal(checkShares(ok, 1, P), "threshold below 2")
assert.equal(checkShares(ok, 0, P), "threshold below 2")
assert.equal(checkShares([ok[0], ok[1], { x: 2, y: 5 }], 3, P), "duplicate x")
assert.equal(checkShares([ok[0], ok[1], { x: 0, y: SECRET }], 3, P), "x is zero")
assert.equal(checkShares([ok[0], ok[1], { x: -3, y: 5 }], 3, P), "x out of range")
assert.equal(checkShares([ok[0], ok[1], { x: P, y: 5 }], 3, P), "x out of range")
assert.equal(checkShares([ok[0], ok[1], { x: 3, y: P }], 3, P), "y out of range")
assert.equal(checkShares([ok[0], ok[1], { x: 3, y: -1 }], 3, P), "y out of range")
assert.equal(checkShares([ok[0], ok[1], { x: 3.5, y: 1 }], 3, P), "not whole numbers")
assert.throws(() => combine([], 3, P), /no shares/)
assert.throws(() => combine([{ x: 0, y: 1234 }, ok[0], ok[1]], 3, P), /x is zero/)
assert.throws(() => splitRandom(SECRET, 6, 5, P), /above/)
assert.throws(() => splitRandom(SECRET, 1, 5, P), /below 2/)
assert.throws(() => splitRandom(SECRET, 0, 5, P), /below 2/)
assert.throws(() => splitRandom(P, 3, 5, P), /range/)
assert.throws(() => splitRandom(-1, 3, 5, P), /range/)
assert.throws(() => splitRandom(0.5, 3, 5, P), /range/)
assert.throws(() => splitRandom(5, 3, P, P), /too many/)
// random split: rebuilds, differs between runs, secret 0 is fine, numbers in range
{
  const a = splitRandom(SECRET, K, N, P), b = splitRandom(SECRET, K, N, P)
  assert.equal(combine(a.slice(1, 4), K, P), SECRET)
  assert.equal(combine(b.slice(2), K, P), SECRET)
  assert.notDeepEqual(a, b) // fails once in 2087^2 runs
  assert.equal(combine(splitRandom(0, K, N, P).slice(0, 3), K, P), 0)
  assert.equal(combine(splitRandom(P - 1, K, N, P).slice(0, 3), K, P), P - 1)
  const seen = new Set<number>()
  for (let i = 0; i < 20000; i++) { const r = randomBelow(P); assert.ok(r >= 0 && r < P); seen.add(r) }
  assert.ok(seen.size > 2000) // almost every value turns up in 20000 draws
}

// --- Feldman toy ---
assert.ok(isPrime(BIG) && (BIG - 1) % P === 0)
assert.notEqual(G, 1)
assert.equal(powMod(G, P, BIG), 1)
{
  const c = feldmanCommitments(LESSON_POLY)
  assert.deepEqual(c, [27338, 15303, 36010])
  for (const s of SHARES) assert.ok(feldmanCheck(s, c).ok)
  assert.equal(feldmanCheck({ x: 3, y: SHARES[2].y + 1 }, c).ok, false)
  assert.deepEqual(feldmanLeak(c[0]), { secret: 1234, tries: 1235 })
}

// --- GF(256) ---
for (let a = 1; a < 256; a++) {
  let brute = 0
  for (let b = 1; b < 256; b++) if (gfMul(a, b) === 1) brute = b // independent: search for the inverse
  assert.equal(gfInv(a), brute)
  for (const b of [1, 2, 3, 0x53, 0xca, 255]) assert.equal(gfMul(a, b), gfMul(b, a))
}
assert.equal(gfMul(0x53, 0xca), 1)
assert.throws(() => gfInv(0))
assert.equal(gfMul(0, 77), 0)
assert.equal(gfEval([5, 3, 2], 0), 5)
{
  const key = TEST_KEY
  const sh = splitBytes(key, 3, 5, testRandom())
  assert.equal(toHex(key), "0b30557a9fc4e90e33587da2c7ec11365b80a5caef14395e83a8cdf2173c6186")
  assert.equal(toHex([sh[0].k, sh[0].x, ...sh[0].y]), "03012bd0359abfe4c92ed3389d82e7cc31d63b60c5eacf34d93e63c8edd237dc0166")
  assert.equal(shareCommit(sh[0]).slice(0, 16), "f982040553fbbbef")
  assert.equal(keyCheck(key).slice(0, 16), "37369a850169692c")
  let groups = 0
  for (const k of [3, 4, 5]) for (const g of subsets(sh, k)) { assert.deepEqual(combineBytes(g), key); groups++ }
  assert.equal(groups, 16)
  // fewer than k: refused, and the arithmetic with k = 2 gives something else
  assert.throws(() => combineBytes(sh.slice(0, 2)), /too few/)
  assert.notDeepEqual(combineBytes(sh.slice(0, 2).map((s) => ({ ...s, k: 2 }))), key)
  // refusals
  assert.throws(() => splitBytes([], 3, 5, testRandom()), /empty/)
  assert.throws(() => splitBytes(key, 6, 5, testRandom()), /above/)
  assert.throws(() => splitBytes(key, 1, 5, testRandom()), /below 2/)
  assert.throws(() => splitBytes(key, 0, 5, testRandom()), /below 2/)
  assert.throws(() => splitBytes(key, 3, 256, testRandom()), /255/)
  assert.equal(checkByteShares([]), "no shares")
  assert.equal(checkByteShares([sh[0], sh[0], sh[1]]), "duplicate x")
  assert.equal(checkByteShares([sh[0], { ...sh[1], x: 0 }, sh[2]]), "x is zero")
  assert.equal(checkByteShares([sh[0], { ...sh[1], x: 256 }, sh[2]]), "x out of range")
  assert.equal(checkByteShares([sh[0], { ...sh[1], y: sh[1].y.slice(1) }, sh[2]]), "shares differ in length")
  assert.equal(checkByteShares([sh[0], { ...sh[1], k: 2 }, sh[2]]), "shares disagree about the threshold")
  assert.equal(checkByteShares([{ ...sh[0], y: [] }, { ...sh[1], y: [] }, { ...sh[2], y: [] }]), "shares differ in length")
  // a wrong or changed share
  const commits = Object.fromEntries(sh.map((s) => [s.x, shareCommit(s)]))
  const bent = sh.map((s) => ({ ...s, y: [...s.y] }))
  bent[3].y[7] ^= 1
  assert.equal(firstBadShare(sh, commits), 0)
  assert.equal(firstBadShare(bent, commits), 4)
  assert.notEqual(keyCheck(combineBytes([bent[3], sh[0], sh[1]])), keyCheck(key))
  assert.equal(keyCheck(combineBytes([sh[3], sh[0], sh[1]])), keyCheck(key))
  // the commitment of a share does not match the same y under another x or another k
  assert.notEqual(shareCommit({ ...sh[0], x: 2 }), shareCommit(sh[0]))
  assert.notEqual(shareCommit({ ...sh[0], k: 4 }), shareCommit(sh[0]))
  // random split: rebuilds, differs
  const r1 = splitBytes(key, 3, 5, osRandom), r2 = splitBytes(key, 3, 5, osRandom)
  assert.deepEqual(combineBytes([r1[4], r1[0], r1[2]]), key)
  assert.notDeepEqual(r1[0].y, r2[0].y)
  assert.deepEqual(combineBytes(splitBytes([0, 0, 0], 2, 3, osRandom).slice(1)), [0, 0, 0])
}
// Forcing the top coefficient to be nonzero would rule out exactly one of the 256 values for each secret byte.
{
  const y1 = gfEval([0x5a, 0x11, 0x22], 1), y2 = gfEval([0x5a, 0x11, 0x22], 2)
  let ruledOut = 0, fits = 0
  for (let s = 0; s < 256; s++) {
    let found = 0, zeroTop = false
    for (let a1 = 0; a1 < 256; a1++) for (let a2 = 0; a2 < 256; a2++) if (gfEval([s, a1, a2], 1) === y1 && gfEval([s, a1, a2], 2) === y2) { found++; zeroTop = a2 === 0 }
    assert.equal(found, 1) // every secret byte fits exactly one polynomial
    fits++
    if (zeroTop) ruledOut++
  }
  assert.deepEqual([fits, ruledOut], [256, 1])
}

console.log("shamir: ok")
