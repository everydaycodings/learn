// Checks lib/ecc.ts. Run: node lib/__checks__/ecc.check.ts
// Vectors: RFC 5903 section 8.1 (P-256 Diffie-Hellman test, https://www.rfc-editor.org/rfc/rfc5903) and brute force on the tiny curve.
import assert from "node:assert/strict"
import { ATTACK, P256, TINY, add, attackRound, crt, dlog, encodePoint, fromHex, inv, mod, mul, mulLadder, mulSteps, neg, onCurve, orderOf, points, realAdd, same, toHex } from "../ecc.ts"

// ---- tiny curve ----
const ps = points(TINY)
assert.equal(ps.length, 19, "18 affine points plus infinity")
assert.ok(ps.every((P) => onCurve(TINY, P)))
assert.ok(onCurve(TINY, TINY.g))
assert.equal(orderOf(TINY, TINY.g), 19)
assert.equal(mul(TINY, 19n, TINY.g), null)
assert.deepEqual(mul(TINY, 2n, TINY.g), { x: 6n, y: 3n })
assert.deepEqual(mul(TINY, 3n, TINY.g), { x: 10n, y: 6n })
assert.deepEqual(neg(TINY, TINY.g), { x: 5n, y: 16n })
assert.equal(add(TINY, TINY.g, neg(TINY, TINY.g)), null)
// group laws over every pair
for (const P of ps) {
  assert.ok(same(add(TINY, P, null), P))
  for (const Q of ps) {
    const S = add(TINY, P, Q)
    assert.ok(onCurve(TINY, S))
    assert.ok(same(S, add(TINY, Q, P)))
  }
}
// associativity on a sample
for (const P of ps.slice(0, 8)) for (const Q of ps.slice(3, 11)) for (const R of ps.slice(5, 14)) assert.ok(same(add(TINY, add(TINY, P, Q), R), add(TINY, P, add(TINY, Q, R))))
// multiplication: double-and-add, the ladder and repeated addition agree for every k
let walk = null as ReturnType<typeof add>
for (let k = 0n; k <= 40n; k++) {
  assert.ok(same(mul(TINY, k, TINY.g), walk), `k=${k}`)
  assert.ok(same(mulLadder(TINY, k, TINY.g), walk), `ladder k=${k}`)
  walk = add(TINY, walk, TINY.g)
}
assert.deepEqual(mulSteps(TINY, 13n, TINY.g).at(-1)!.to, mul(TINY, 13n, TINY.g))
assert.equal(mulSteps(TINY, 13n, TINY.g).length, 4)
assert.deepEqual(dlog(TINY, mul(TINY, 11n, TINY.g)), { k: 11, hops: 10 })
assert.equal(inv(5n, 17n) * 5n % 17n, 1n)
assert.equal(mod(-3n, 17n), 14n)

// ---- invalid-curve attack recovers every secret ----
for (let d = 1n; d < 19n; d++) {
  const rounds = ATTACK.map((q) => attackRound(TINY, d, q))
  assert.equal(crt(rounds.map((r) => r.r), rounds.map((r) => r.order)), Number(d), `d=${d}`)
}

// ---- smooth picture ----
const r = realAdd(-3, { x: 0, y: 1 }, { x: 0, y: 1 })
assert.ok(r) // doubling on y² = x³ − 3x + 1 at (0, 1): slope = −3/2
assert.equal(r.m, -1.5)
assert.ok(Math.abs(r.sum.y ** 2 - (r.sum.x ** 3 - 3 * r.sum.x + 1)) < 1e-9)

// ---- P-256 against RFC 5903 section 8.1 ----
const h = (s: string) => toHex(fromHex(s), 32)
const i = fromHex("C88F01F5 10D9AC3F 70A292DA A2316DE5 44E9AAB8 AFE84049 C62A9C57 862D1433")
const rr = fromHex("C6EF9C5D 78AE012A 011164AC B397CE20 88685D8F 06BF9BE0 B283AB46 476BEE53")
assert.ok(onCurve(P256, P256.g))
assert.equal(mul(P256, P256.n, P256.g), null, "n·G is infinity")
const gi = mul(P256, i, P256.g)!
assert.equal(toHex(gi.x, 32), h("DAD0B653 94221CF9 B051E1FE CA5787D0 98DFE637 FC90B9EF 945D0C37 72581180"))
assert.equal(toHex(gi.y, 32), h("5271A046 1CDB8252 D61F1C45 6FA3E59A B1F45B33 ACCF5F58 389E0577 B8990BB3"))
const gr = mul(P256, rr, P256.g)!
assert.equal(toHex(gr.x, 32), h("D12DFB52 89C8D4F8 1208B702 70398C34 2296970A 0BCCB74C 736FC755 4494BF63"))
assert.equal(toHex(gr.y, 32), h("56FBF3CA 366CC23E 8157854C 13C58D6A AC23F046 ADA30F83 53E74F33 039872AB"))
const shared = h("D6840F6B 42F6EDAF D13116E0 E1256520 2FEF8E9E CE7DCE03 812464D0 4B9442DE")
assert.equal(toHex(mul(P256, rr, gi)!.x, 32), shared)
assert.equal(toHex(mul(P256, i, gr)!.x, 32), shared)
assert.equal(toHex(mulLadder(P256, i, P256.g)!.x, 32), toHex(gi.x, 32))
assert.ok(encodePoint(P256, gi).startsWith("04dad0b653") && encodePoint(P256, gi).length === 130)
assert.ok(!onCurve(P256, { x: gi.x, y: gi.y + 1n }))

console.log("ecc ok")
