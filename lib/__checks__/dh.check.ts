// Run: node lib/__checks__/dh.check.ts
// The toy numbers are worked out in the test below. The real-world ones come from published vectors:
//   X25519: RFC 7748 section 6.1 (Alice and Bob), run through node:crypto (OpenSSL).
//   HKDF-SHA-256: RFC 5869 appendix A.1 (test case 1), run through node:crypto.
//   Small-order points: the eight points whose X25519 output is all zero, in the encodings libsodium and RFC 7748 section 7 describe.
import assert from "node:assert/strict"
import { createPrivateKey, createPublicKey, diffieHellman, hkdfSync } from "node:crypto"
import { EXAMPLE, crackRow, discreteLog, generators, isGenerator, isGeneratorFast, mitm, modPow, order, powSteps, powerTable, publicValue, sharedSecret, smallestGenerator, validPublic } from "../dh.ts"

const { p, g, a, b } = EXAMPLE
assert.equal(publicValue(g, a, p), 8)
assert.equal(publicValue(g, b, p), 19)
assert.equal(sharedSecret(8, b, p), 2)
assert.equal(sharedSecret(19, a, p), 2)
assert.equal(modPow(5, 6, 23), 15625 % 23)
assert.equal(modPow(7, 27, 55), 28) // the same value the RSA lesson uses
assert.equal(modPow(9, 0, 55), 1)
assert.equal(powSteps(5, 15, 23).at(-1)!.result, 19)
assert.equal(powSteps(5, 15, 23).length, 4)
assert.deepEqual(powerTable(5, 23), [5, 2, 10, 4, 20, 8, 17, 16, 11, 9, 22, 18, 21, 13, 19, 3, 15, 6, 7, 12, 14, 1])
assert.equal(powerTable(5, 23)[a - 1], 8)
assert.equal(order(5, 23), 22)
assert.equal(order(2, 23), 11)
assert.equal(order(22, 23), 2)
assert.equal(order(1, 23), 1)
assert.deepEqual(generators(23), [5, 7, 10, 11, 14, 15, 17, 19, 20, 21])
assert.ok(isGenerator(5, 23) && !isGenerator(2, 23))
for (const q of [11, 13, 23, 101, 251, 1021]) for (let h = 1; h < q; h++) assert.equal(isGeneratorFast(h, q), isGenerator(h, q), `${h} mod ${q}`)
assert.equal(smallestGenerator(23), 5)
assert.deepEqual(discreteLog(5, 8, 23), { x: 6, steps: 6 })
assert.deepEqual(discreteLog(5, 19, 23), { x: 15, steps: 15 })
assert.equal(discreteLog(4, 5, 23).x, null) // 5 is not a power of 4 on this clock: 4 only reaches 11 of the 22 numbers
assert.ok(validPublic(8, 23) && !validPublic(0, 23) && !validPublic(1, 23) && !validPublic(22, 23) && !validPublic(23, 23))
// a bad generator gives away the secret: with g = 22 (that is, minus one) the public value is only ever 1 or 22
assert.deepEqual([...new Set(Array.from({ length: 22 }, (_, k) => publicValue(22, k + 1, 23)))].sort((x, y) => x - y), [1, 22])
// every secret gives a shared value that both sides agree on, for every pair of secrets on the clock
for (let x = 1; x < p; x++) for (let y = 1; y < p; y++) assert.equal(sharedSecret(publicValue(g, x, p), y, p), sharedSecret(publicValue(g, y, p), x, p))
// the man in the middle
const m = mitm(23, 5, 6, 15, 9)
assert.deepEqual(m, { A: 8, B: 19, M: 11, aliceKey: 9, bobKey: 10, malloryWithAlice: 9, malloryWithBob: 10, fooled: true })
assert.notEqual(m.aliceKey, m.bobKey)
// brute force: the steps double for every extra bit, and always find the secret
const rows = [8, 10, 12, 14, 16].map(crackRow)
assert.ok(rows.every((r) => r.found && r.steps === r.a))
assert.ok(rows[4].steps > 200 * rows[0].steps)

// X25519, RFC 7748 section 6.1
const b64 = (h: string) => Buffer.from(h, "hex").toString("base64url")
// x must be the public key that belongs to d: newer Node versions check it
const priv = (d: string, x: string) => createPrivateKey({ key: { kty: "OKP", crv: "X25519", d: b64(d), x: b64(x) }, format: "jwk" })
const pub = (x: string) => createPublicKey({ key: { kty: "OKP", crv: "X25519", x: b64(x) }, format: "jwk" })
const hex = (x: Buffer) => x.toString("hex")
const aPriv = "77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a"
const bPriv = "5dab087e624a8a4b79e17f8b83800ee66f3bb1292618b6fd1c2f8b27ff88e0eb"
const aPub = "8520f0098930a754748b7ddcb43ef75a0dbf3a0d26381af4eba4a98eaa9b4e6a"
const bPub = "de9edb7d7b7dc1b4d35b61c2ece435373f8343c85b78674dadfc7e146f882b4f"
const K = "4a5d9d5ba4ce2de1728e3bf480350f25e07e21c947d19e3376f09b3c1e161742"
assert.equal(hex(diffieHellman({ privateKey: priv(aPriv, aPub), publicKey: pub(bPub) })), K)
assert.equal(hex(diffieHellman({ privateKey: priv(bPriv, bPub), publicKey: pub(aPub) })), K)
// small-order points: the library refuses them (OpenSSL reports an all-zero output as a failure)
const LOW = [
  "00".repeat(32),
  "01" + "00".repeat(31),
  "e0eb7a7c3b41b8ae1656e3faf19fc46ada098deb9c32b1fd866205165f49b800",
  "5f9c95bca3508c24b1d0b1559c83ef5b04445cc4581c8e86d8224eddd09f1157",
  "ecff" + "ff".repeat(29) + "7f",
  "edff" + "ff".repeat(29) + "7f",
  "eeff" + "ff".repeat(29) + "7f",
]
for (const pt of LOW) assert.throws(() => diffieHellman({ privateKey: priv(aPriv, aPub), publicKey: pub(pt) }), `accepted ${pt}`)
// HKDF-SHA-256, RFC 5869 appendix A.1
const okm = hkdfSync("sha256", Buffer.from("0b".repeat(22), "hex"), Buffer.from("000102030405060708090a0b0c", "hex"), Buffer.from("f0f1f2f3f4f5f6f7f8f9", "hex"), 42)
assert.equal(hex(Buffer.from(okm)), "3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865")
console.log("dh ok")
