// Checks lib/homo.ts. There is no standard test vector for Paillier, so the checks are the definitions themselves:
// Paillier (EUROCRYPT 1999) section 7 gives decryption as L(c^lam mod n^2) / L(g^lam mod n^2) mod n and the additive identities.
import assert from "node:assert/strict"
import { generatePrimeSync } from "node:crypto"
import * as h from "../homo.ts"

const k = h.KEY
assert.deepEqual([k.n, k.n2, k.lam, k.mu], [35n, 1225n, 12n, 3n])

// Every message and every allowed r: decrypting an encryption gives the message, and the paper's general formula agrees with ours.
const g = k.n + 1n
const denom = h.modinv(h.L(h.powmod(g, k.lam, k.n2), k.n), k.n)
const rs = Array.from({ length: 34 }, (_, i) => BigInt(i + 1)).filter((r) => h.gcd(r, k.n) === 1n)
assert.equal(rs.length, 24)
for (let m = 0n; m < 35n; m++) for (const r of rs) {
  const c = h.encrypt(k, m, r)
  assert.equal(h.decrypt(k, c), m)
  assert.equal((h.L(h.powmod(c, k.lam, k.n2), k.n) * denom) % k.n, m)
}
// Additive identities for every pair of messages and a sample of r (mod n wraps).
for (let a = 0n; a < 35n; a++) for (let b = 0n; b < 35n; b++) {
  const s = h.addC(k, h.encrypt(k, a, 4n), h.encrypt(k, b, 3n))
  assert.equal(h.decrypt(k, s), (a + b) % 35n)
  assert.equal(h.decrypt(k, h.scaleC(k, h.encrypt(k, a, 2n), b)), (a * b) % 35n)
}
// The running example.
const c1 = h.encrypt(k, h.VOTE_A, h.R_A), c2 = h.encrypt(k, h.VOTE_B, h.R_B)
assert.deepEqual([c1, c2, h.addC(k, c1, c2)], [429n, 712n, 423n])
assert.equal(h.decrypt(k, 423n), 21n)
assert.equal(h.decrypt(k, h.scaleC(k, c1, 2n)), 24n)
assert.equal(h.decrypt(k, h.addC(k, c1, h.encrypt(k, 5n, 2n))), 17n) // an attacker adds 5 and nobody can tell
assert.notEqual(h.encrypt(k, 12n, 4n), h.encrypt(k, 12n, 6n)) // same message, different r, different ciphertext
assert.throws(() => h.encrypt(k, 1n, 5n)) // r with a factor of n
assert.throws(() => h.paillierKey(5n, 11n)) // 5 divides 11 - 1

// Claims used in the prose. (1 + a n)(1 + b n) leaves 1 + (a + b) n; a bad r shows a factor of n; the same r twice leaks the difference.
assert.equal(((1n + 12n * 35n) * (1n + 9n * 35n)) % 1225n, 1n + 21n * 35n)
const bad = ((1n + 12n * 35n) * h.powmod(5n, 35n, 1225n)) % 1225n
assert.equal(h.gcd(bad, 35n), 5n)
const same = (h.encrypt(k, 12n, 4n) * h.modinv(h.encrypt(k, 9n, 4n), 1225n)) % 1225n
assert.deepEqual([h.encrypt(k, 9n, 4n), same, h.L(same, 35n)], [709n, 106n, 3n])
assert.equal(h.powmod(h.encrypt(k, 12n, 4n), 2n, 1225n), 291n)
assert.equal(h.decrypt(k, h.addC(k, h.encrypt(k, 20n, 2n), h.encrypt(k, 20n, 3n))), 5n)

// Textbook RSA: Enc(a) * Enc(b) = Enc(a * b), deterministic, and mauling doubles the hidden number.
const R = h.RSA
assert.deepEqual([R.n, R.e, R.d], [55n, 3n, 27n])
for (let a = 0n; a < 55n; a++) {
  assert.equal(h.rsaDec(R, h.rsaEnc(R, a)), a)
  for (let b = 0n; b < 55n; b++) assert.equal(h.rsaDec(R, (h.rsaEnc(R, a) * h.rsaEnc(R, b)) % R.n), (a * b) % R.n)
}
assert.deepEqual([h.rsaEnc(R, 3n), h.rsaEnc(R, 4n), h.rsaEnc(R, 12n), h.rsaEnc(R, 2n)], [27n, 9n, 23n, 8n])
assert.equal((27n * 9n) % 55n, 23n)
assert.equal(h.rsaDec(R, (27n * 8n) % 55n), 6n) // Enc(3) times Enc(2) opens to 6

// Real size: 2048-bit n from two 1024-bit primes made by node:crypto (OpenSSL).
const prime = () => generatePrimeSync(1024, { bigint: true }) as bigint
let p = prime(), q = prime()
while (p === q || (p * q).toString(2).length !== 2048) { p = prime(); q = prime() }
const big = h.paillierKey(p, q)
const x = h.encrypt(big, 123456n, 987654321987654321n), y = h.encrypt(big, 654321n, 123456789123456789n)
assert.equal(h.decrypt(big, h.addC(big, x, y)), 777777n)
assert.equal(big.n.toString(2).length, 2048)
assert.ok(big.n2.toString(2).length >= 4095)

// The toy noisy scheme: every fresh ciphertext decrypts, noise stays within its bound, and addition adds the noise.
const rng = h.mulberry32(1)
const s = h.lweSecret(rng)
for (let i = 0; i < 200; i++) {
  const bit = (i & 1) as 0 | 1
  const c = h.lweEncrypt(s, bit, rng)
  assert.equal(h.lweDecrypt(s, c), bit)
  assert.ok(Math.abs(h.lweNoise(s, c, bit)) <= h.LWE.bound)
}
const u = h.lweEncrypt(s, 1, rng), v = h.lweEncrypt(s, 1, rng)
assert.equal(h.lweNoise(s, h.lweAdd(u, v), 0), h.lweNoise(s, u, 1) + h.lweNoise(s, v, 1))
const run = h.lweAddRun(200)
assert.equal(run.firstWrong, 70)
assert.equal(run.noise.slice(0, 3).join(), "-83,-167,-117")
assert.ok(run.noise.slice(0, 69).every((e) => Math.abs(e) < h.LWE_LIMIT))
assert.ok(Math.abs(run.noise[69]) > h.LWE_LIMIT)

// The budget model.
const model = h.budgetRun(["mul", "mul", "mul", "mul", "mul"])
assert.deepEqual([model.bits.join(), model.failedAt], ["10,30,50,70,90,110", 5])
assert.equal(h.budgetRun(["mul", "mul", "mul", "mul", "boot", "mul", "mul", "mul", "mul", "boot"]).failedAt, null)
console.log("homo: ok")
