// Shamir's secret sharing byte by byte over GF(256), splitting a 32-byte key, with checks that catch a wrong share.
// Node built-ins only. Real splits use crypto.getRandomValues (the operating system). testRandom is labelled test numbers, so the output is fixed.
import { createHash } from "node:crypto"

type Share = { k: number; x: number; y: number[] }
type Random = (n: number) => number[]

// @step field
function gfMul(a: number, b: number): number {
  let r = 0
  for (let i = 0; i < 8; i++) {
    if (b & 1) r ^= a  // @note Adding in this field is XOR, so adding a shifted copy of a is an XOR.
    const top = a & 0x80
    a = (a << 1) & 0xff
    if (top) a ^= 0x1b  // @note The top bit fell off: reduce by x^8 + x^4 + x^3 + x + 1, the same field as AES.
    b >>= 1
  }
  return r
}

function gfInv(a: number): number {
  if (a === 0) throw new Error("zero has no inverse")
  let r = 1, b = a
  for (const e of [0, 1, 1, 1, 1, 1, 1, 1]) { if (e) r = gfMul(r, b); b = gfMul(b, b) }  // @note 254 is 11111110 in binary, read from the right: square and multiply gives a^254, and a^255 = 1 for every nonzero a.
  return r
}

function evaluate(coefs: number[], x: number): number {
  let y = 0
  for (const c of [...coefs].reverse()) y = gfMul(y, x) ^ c
  return y
}
// @end

// @step split
function split(secret: number[], k: number, n: number, random: Random): Share[] {
  if (secret.length === 0) throw new Error("empty secret")
  if (k < 2) throw new Error("threshold below 2")
  if (k > n) throw new Error("threshold above shares")
  if (n > 255) throw new Error("more than 255 shares")
  const coefs = Array.from({ length: k - 1 }, () => random(secret.length))  // @note One fresh random byte per secret byte for each power of x. Zero is allowed: forcing a nonzero top coefficient would rule out one possible secret.
  return Array.from({ length: n }, (_, i) => ({ k, x: i + 1, y: secret.map((s, b) => evaluate([s, ...coefs.map((c) => c[b])], i + 1)) }))  // @note Every byte of the key gets its own polynomial. Share x holds each polynomial's value at x.
}
// @end

// @step combine
function combine(shares: Share[]): number[] {
  if (shares.length === 0) throw new Error("no shares")
  const { k, y: first } = shares[0]
  if (shares.length < k) throw new Error("too few shares")
  if (shares.some((s) => s.k !== k)) throw new Error("shares disagree about the threshold")
  if (first.length === 0 || shares.some((s) => s.y.length !== first.length)) throw new Error("shares differ in length")
  const xs = shares.map((s) => s.x)
  if (xs.includes(0)) throw new Error("x is zero")
  if (new Set(xs).size !== xs.length) throw new Error("duplicate x")
  const weights = xs.map((xi, i) => {
    let num = 1, den = 1
    xs.forEach((xj, j) => {
      if (i !== j) {
        num = gfMul(num, xj)
        den = gfMul(den, xj ^ xi)  // @note Subtracting is XOR in this field, so x_j - x_i is x_j ^ x_i.
      }
    })
    return gfMul(num, gfInv(den))  // @note The same weights as the prime version, now with GF(256) arithmetic.
  })
  return first.map((_, b) => shares.reduce((acc, s, i) => acc ^ gfMul(s.y[b], weights[i]), 0))
}
// @end

// @step check
const sha = (parts: number[]) => createHash("sha256").update(Uint8Array.from(parts)).digest("hex")
const text = (s: string) => Array.from(Buffer.from(s))

function commit(s: Share): string {
  return sha([...text("share"), s.k, s.x, ...s.y])  // @note A public hash of one share. It names the threshold and the position, so a share cannot be moved.
}

function keyCheck(key: number[]): string {
  return sha([...text("key"), ...key])  // @note A hash of the rebuilt key. Safe to publish only because the key is 32 random bytes: nobody can search for it.
}

function firstBad(shares: Share[], commits: Record<number, string>): number {
  return shares.find((s) => commits[s.x] !== commit(s))?.x ?? 0  // @note Compare each share with the commitment published for its position.
}
// @end

const attempt = (f: () => unknown) => { try { return String(f()) } catch (e) { return `refused (${(e as Error).message})` } }
const hex = (b: number[]) => b.map((v) => v.toString(16).padStart(2, "0")).join("")
const groupsOf = (items: Share[], k: number): Share[][] => (k === 0 ? [[]] : items.flatMap((it, i) => groupsOf(items.slice(i + 1), k - 1).map((r) => [it, ...r])))

function testRandom(): Random {  // TEST ONLY and not random: 29, 102, 175 ... so every language prints the same shares
  let used = 0
  return (n) => Array.from({ length: n }, () => ((used++ * 73 + 29) & 255))
}
const osRandom: Random = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)))

// @step demo
const key = Array.from({ length: 32 }, (_, i) => (i * 37 + 11) & 255)  // a labelled test key, not a real one
const shares = split(key, 3, 5, testRandom())
const commits: Record<number, string> = Object.fromEntries(shares.map((s) => [s.x, commit(s)]))
console.log("key (test only)  :", hex(key))
for (const s of shares) console.log(`share ${s.x}          :`, hex([s.k, s.x, ...s.y]))
for (const s of shares) console.log(`commitment ${s.x}     :`, commits[s.x].slice(0, 16) + "...")
console.log("key check        :", keyCheck(key).slice(0, 16) + "...")
for (const pick of [[0, 2, 4], [1, 3, 4]]) {
  const got = combine(pick.map((i) => shares[i]))
  console.log("shares", pick.map((i) => i + 1).join(" "), "    :", "rebuilt, key check", keyCheck(got) === keyCheck(key) ? "ok" : "FAILED")
}
const good = groupsOf(shares, 3).filter((g) => hex(combine(g)) === hex(key)).length
console.log(`all 10 groups    : ${good} of 10 rebuild the key`)
console.log("two shares       :", attempt(() => combine(shares.slice(0, 2))))
const bent = [...shares]
bent[3] = { ...shares[3], y: shares[3].y.map((b, i) => (i === 7 ? b ^ 1 : b)) }
console.log("share 4 changed  :", `share ${firstBad(bent, commits)} does not match its commitment`)
console.log("  no commitments :", keyCheck(combine([bent[3], shares[0], shares[1]])) !== keyCheck(key) ? "key check fails" : "key check passes")
console.log("empty key        :", attempt(() => split([], 3, 5, testRandom())))
console.log("threshold 6 of 5 :", attempt(() => split(key, 6, 5, testRandom())))
console.log("threshold 1      :", attempt(() => split(key, 1, 5, testRandom())))
console.log("duplicate x      :", attempt(() => combine([shares[0], shares[1], shares[1]])))
console.log("x = 0            :", attempt(() => combine([shares[0], shares[1], { k: 3, x: 0, y: key }])))
console.log("two lengths      :", attempt(() => combine([shares[0], shares[1], { k: 3, x: 3, y: key.slice(0, 5) }])))
const fresh = split(key, 3, 5, osRandom)
const again = split(key, 3, 5, osRandom)
const same = (a: Share[], b: Share[]) => JSON.stringify(a) === JSON.stringify(b)
console.log("random split     : rebuilt", hex(combine(fresh.slice(1, 4))) === hex(key) ? "yes" : "no", "| same shares as above:", same(fresh, shares) ? "yes" : "no", "| two splits equal:", same(fresh, again) ? "yes" : "no")
// @end
