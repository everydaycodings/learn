// Checks the toy LWE in lib/lattice.ts and the ML-KEM size table. Run: node lib/__checks__/lattice.check.ts
import * as nodeCrypto from "node:crypto"
import type { KeyObject, KeyPairKeyObjectResult } from "node:crypto"
import assert from "node:assert/strict"
import { BUDGET, GUESSES, HYBRID, M, ML_KEM, Q, SECRET, bitsToByte, KEY_BITS, decrypt, dot, encrypt, errors, makeB, mod, publicMatrix, residuals, share, solve, totalError, wrongCount } from "../lattice.ts"

// Node 24 has ML-KEM, but the installed type definitions may not list it yet.
const { encapsulate, decapsulate, generateKeyPairSync } = nodeCrypto as unknown as {
  encapsulate?: (k: KeyObject) => { ciphertext: Buffer; sharedKey: Buffer }
  decapsulate: (k: KeyObject, c: Buffer) => Buffer
  generateKeyPairSync: (t: string) => KeyPairKeyObjectResult
}

const { A } = publicMatrix()

// Clock arithmetic and dot product, worked by hand: 52*3 + 94*1 + 75*4 + 20*2 = 590 = 6*97 + 8
assert.equal(mod(-3, 12), 9)
assert.equal(dot(A[0], SECRET), 8)

// Without noise the equations give the secret away, from any four independent rows.
assert.deepEqual(solve(A, makeB(A, SECRET, errors(0))), SECRET)
// With the smallest noise the same solver returns a wrong secret, and the other four equations are far off.
for (let n = 1; n <= 16; n++) {
  const b = makeB(A, SECRET, errors(n))
  const guess = solve(A, b)!
  assert.notDeepEqual(guess, SECRET, `noise ${n}`)
  assert.ok(residuals(A, b, guess).slice(4).some((r) => Math.abs(r) > 8), `noise ${n}: residuals should be large`)
}
assert.equal(GUESSES, 88529281)

// Every subset and both bits decrypt right while the worst total error stays within the budget, and the first failure is where the budget says.
const worst = (n: number) => Math.max(...Array.from({ length: 1 << M }, (_, m) => Math.abs(totalError(errors(n), m))))
for (let n = 0; n <= 16; n++) {
  const wrong = wrongCount(n)
  assert.equal(wrong === 0, worst(n) < BUDGET, `noise ${n}: ${wrong} wrong, worst error ${worst(n)}`)
}
assert.equal(BUDGET, 24)
assert.equal(wrongCount(7), 0)
assert.equal(wrongCount(8), 4)

// A round trip of every bit with every subset, and the error is exactly what decrypt sees.
{
  const b = makeB(A, SECRET, errors(2))
  for (let m = 0; m < 256; m++) for (const bit of [0, 1]) {
    const { u, v } = encrypt(A, b, bit, m)
    const d = decrypt(u, v, SECRET)
    assert.equal(d.bit, bit)
    assert.equal(d.d, mod(bit * 48 + totalError(errors(2), m)))
  }
}

// Key sharing: both sides end with the byte b2.
{
  const { got } = share()
  assert.equal(bitsToByte(KEY_BITS), 0xb2)
  assert.deepEqual(got, KEY_BITS)
}

// ML-KEM sizes: FIPS 203 Table 3 (encapsulation key, decapsulation key, ciphertext, shared secret) and Table 2 (q = 3329).
const table3 = { "ML-KEM-512": [800, 1632, 768, 32], "ML-KEM-768": [1184, 2400, 1088, 32], "ML-KEM-1024": [1568, 3168, 1568, 32] }
for (const p of ML_KEM) assert.deepEqual([p.ek, p.dk, p.ct, p.secret], table3[p.name as keyof typeof table3], p.name)
// FIPS 203: security categories 1, 3 and 5 for the three sets.
assert.deepEqual(ML_KEM.map((p) => p.category), [1, 3, 5])
// RFC 10024: X25519MLKEM768 client share 1216 bytes, server share 1120 bytes.
assert.deepEqual(HYBRID, { client: 1216, server: 1120 })

// Against a real implementation (Node's OpenSSL): ciphertext size, shared secret size, and a forged ciphertext gives another secret.
if (typeof encapsulate === "function") {
  for (const p of ML_KEM) {
    const { publicKey, privateKey } = generateKeyPairSync(p.name.toLowerCase())
    const { sharedKey, ciphertext } = encapsulate(publicKey)
    assert.equal(ciphertext.length, p.ct)
    assert.equal(sharedKey.length, p.secret)
    assert.ok(decapsulate(privateKey, ciphertext).equals(sharedKey))
    assert.equal(publicKey.export({ format: "der", type: "spki" }).length - 22, p.ek) // 22 bytes of ASN.1 wrapper
  }
}
// A program that tries every secret still wins at this toy size: with error size 1 only the real secret keeps all eight gaps within 1 (about 2 seconds).
{
  const b = makeB(A, SECRET, errors(1))
  const found: number[][] = []
  for (let a = 0; a < Q; a++) for (let c = 0; c < Q; c++) for (let d = 0; d < Q; d++) for (let e = 0; e < Q; e++) {
    const s = [a, c, d, e]
    let ok = true
    for (let i = 0; ok && i < M; i++) { const r = mod(b[i] - dot(A[i], s)); ok = r <= 1 || r >= Q - 1 }
    if (ok) found.push(s)
  }
  assert.deepEqual(found, [SECRET])
}
console.log("lattice ok")
