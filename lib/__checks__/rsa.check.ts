// Run: node lib/__checks__/rsa.check.ts
// Vectors: Wikipedia/Rivest-Shamir-Adleman worked example (p=61, q=53, e=17 gives d=2753, 65 -> 2790),
// the lesson's own example worked by hand, and Python's pow(a, -1, m) for the inverses.
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { EXAMPLE, bigPrimeBelow, bigToText, crack, cubeRoot, cubeRootAttack, decryptWord, demoKey, egcd, encryptWord, euclidRows, fixedLetters, gcd, isPrime, isPrimeBig, makeKeys, modInverse, modPow, modPowBig, pickE, powSteps, problem, textToBig } from "../rsa.ts"

// the classic textbook key (Rivest, Shamir, Adleman 1978 style example)
const k = makeKeys(61, 53, 17)!
assert.deepEqual([k.n, k.phi, k.d], [3233, 3120, 2753])
assert.equal(modPow(65, 17, 3233), 2790)
assert.equal(modPow(2790, 2753, 3233), 65)

// our running example
const r = makeKeys(EXAMPLE.p, EXAMPLE.q)!
assert.deepEqual(r, { p: 5, q: 11, n: 55, phi: 40, e: 3, d: 27 })
assert.equal(pickE(5, 11), 3)
const word = encryptWord(EXAMPLE.word, r.n, r.e)
assert.equal(decryptWord(word, r.n, r.d), EXAMPLE.word)

// gcd, extended Euclid, modular inverse
assert.equal(gcd(40, 3), 1)
assert.equal(gcd(54, 24), 6)
const [g, x, y] = egcd(3, 40)
assert.equal(g, 1)
assert.equal(3 * x + 40 * y, 1)
assert.equal(modInverse(3, 40), 27)
assert.equal(modInverse(4, 40), null)
assert.deepEqual(euclidRows(40, 3).map((row) => row.r), [1, 0])

// modPow and powSteps against BigInt and Python
for (const [b, e, m] of [[7, 560, 561], [2, 90, 13], [123456, 654321, 99999989], [3, 0, 7], [5, 3, 1]] as const) {
  assert.equal(modPow(b, e, m), Number(modPowBig(BigInt(b), BigInt(e), BigInt(m))))
  assert.equal(powSteps(b, e, m).at(-1)!.result, modPow(b, e, m))
  assert.equal(String(modPow(b, e, m)), execFileSync("python3", ["-I", "-c", `print(pow(${b},${e},${m}))`], { encoding: "utf8" }).trim())
}
for (const [a, m] of [[3, 40], [17, 3120], [65537, 99999989 - 1]] as const) {
  const want = execFileSync("python3", ["-I", "-c", `print(pow(${a},-1,${m}))`], { encoding: "utf8" }).trim()
  assert.equal(String(modInverse(a, m)), want)
}

// validation
assert.equal(isPrime(97), true)
assert.equal(isPrime(91), false)
assert.ok(problem(5, 5))
assert.ok(problem(2, 3)) // n = 6 < 27
assert.ok(problem(4, 11))
assert.equal(problem(5, 11), null)

// fixed letters, and breaking n
assert.ok(fixedLetters(55, 3).every((c) => modPow(c.charCodeAt(0) - 64, 3, 55) === c.charCodeAt(0) - 64))
const c = crack(55)!
assert.deepEqual([c.p, c.q, c.keys.d], [5, 11, 27])
assert.equal(crack(97), null)

// the real-size attacks
assert.ok(isPrimeBig(2n ** 61n - 1n)) // a Mersenne prime
assert.ok(!isPrimeBig(2n ** 61n + 1n))
assert.equal(cubeRoot(27n), 3n)
assert.equal(cubeRoot(26n), 2n)
assert.equal(bigToText(textToBig("hi")), "hi")
const dk = demoKey()
assert.equal(dk.n, dk.p * dk.q)
const atk = cubeRootAttack("hello")
assert.equal(atk.recovered, "hello")
assert.equal(atk.wrapped, false)
assert.equal(cubeRootAttack("a message that is far too long for a tiny exponent").recovered, null)
// multiplying ciphertexts: E(a)·E(b) = E(a·b) mod n
assert.equal((modPow(2, 3, 55) * modPow(3, 3, 55)) % 55, modPow(6, 3, 55))
// the reasons the lesson gives, tested:
// powers of a number that shares no factor with n return to 1 after phi steps (8^40 = 1 mod 55)
for (let m = 1; m < 55; m++) if (gcd(m, 55) === 1) assert.equal(modPow(m, 40, 55), 1)
// ...and unlocking returns every number below n, also those sharing a factor with n (11 and 22 here)
for (let m = 0; m < 55; m++) assert.equal(modPow(modPow(m, 3, 55), 27, 55), m)
// 3 x 27 = 1 + 2 x 40
assert.equal(3 * 27, 1 + 2 * 40)
// a message under 2^682 never wraps with e = 3 at 2048 bits, one of 2^683 may
assert.ok((2n ** 682n) ** 3n < 2n ** 2047n)
// each extra digit in the primes multiplies the trial-division work by about 10
const w = [3, 4, 5, 6].map((d) => { const p = bigPrimeBelow(d); let q = p - 1; while (!isPrime(q)) q--; return crack(p * q)!.steps })
for (let i = 1; i < w.length; i++) assert.ok(w[i] / w[i - 1] > 9 && w[i] / w[i - 1] < 11)
assert.equal(String(2n ** 2048n).length, 617)
console.log("rsa ok")
