// Run: node lib/__checks__/otp.check.ts
// Published facts used: XOR truth table and A xor A = 0; the ASCII codes of capital letters (RFC 20, 0x41 to 0x5a).
// Shannon, "Communication Theory of Secrecy Systems" (1949), Theorem 6 and the keys-at-least-messages argument, is checked by counting below.
import assert from "node:assert/strict"
import { ANY_BYTE, candidates, EXAMPLE, LOWER, PAD, PadBook, REUSE, WEAK_ANY, WEAK_LOWER, crib, decrypt, encrypt, keyFor, leak, repeat, show, tamper, text, toHex, weaken, xor } from "../otp.ts"

// XOR truth table, and XOR undoes itself
assert.deepEqual([[0, 0], [0, 1], [1, 0], [1, 1]].map(([a, b]) => a ^ b), [0, 1, 1, 0])
for (let a = 0; a < 256; a++) for (const k of [0, 1, 0x5a, 0xff]) assert.equal((a ^ k) ^ k, a)
assert.equal(text("A")[0], 0x41); assert.equal(text("Z")[0], 0x5a)

// the running example
const CIPHER = "dd7a8516f023"
const m = text(EXAMPLE.message), other = text(EXAMPLE.other), c = encrypt(m, EXAMPLE.pad)!
assert.equal(toHex(c), CIPHER)
assert.equal(show(decrypt(c, EXAMPLE.pad)!), "ATTACK")
// one ciphertext, any message: the key for DEFEND opens it to DEFEND, and exactly one key per message
const k2 = keyFor(c, other)
assert.equal(show(decrypt(c, k2)!), "DEFEND")
assert.notDeepEqual(k2, EXAMPLE.pad)
// bit level: for each ciphertext bit, half the (message, key) pairs give it, both message bits are possible
for (const cb of [0, 1]) { const pairs = [0, 1].flatMap((mb) => [0, 1].map((kb) => [mb, kb])).filter(([mb, kb]) => (mb ^ kb) === cb); assert.equal(pairs.length, 2); assert.deepEqual(pairs.map(([mb]) => mb).sort(), [0, 1]) }
// counting: for a 1-byte message, every ciphertext byte is reached from every message by exactly one key
for (let cb = 0; cb < 256; cb++) assert.equal(new Set(Array.from({ length: 256 }, (_, mb) => mb ^ cb)).size, 256)
// brute force on 2 bytes: every one of the 65536 keys gives a different message, so every message appears once
const c2 = [c[0], c[1]]; const seen = new Set<number>()
for (let k = 0; k < 65536; k++) seen.add(((c2[0] ^ (k >> 8)) << 8) | (c2[1] ^ (k & 255)))
assert.equal(seen.size, 65536)
// refusing a short key
assert.equal(encrypt(m, [1, 2, 3]), null)
assert.deepEqual(encrypt([1, 2], [3, 3, 9]), [2, 1])

// pad book
const book = new PadBook(PAD.slice(0, 12)), peer = new PadBook(PAD.slice(0, 12))
const s1 = book.seal(m)!
assert.equal(s1.offset, 0); assert.equal(toHex(s1.cipher), toHex(c))
assert.equal(show(peer.open(0, s1.cipher)!), "ATTACK")
assert.equal(peer.open(0, s1.cipher), null) // the receiver also refuses a repeat
const s2 = book.seal(other)!
assert.equal(s2.offset, 6); assert.equal(show(peer.open(6, s2.cipher)!), "DEFEND")
assert.equal(book.left, 0); assert.equal(book.seal([1]), null)
assert.equal(new PadBook(PAD.slice(0, 8)).take(5, 4), null) // past the end
assert.equal(new PadBook(PAD.slice(0, 8)).take(-1, 2), null)
const b3 = new PadBook(PAD.slice(0, 8)); b3.take(2, 3); assert.equal(b3.take(4, 2), null) // overlap
assert.equal(b3.take(0, 2) !== null, true)

// reuse: the pad cancels
const r1 = encrypt(text(REUSE.m1), REUSE.pad)!, r2 = encrypt(text(REUSE.m2), REUSE.pad)!
assert.equal(text(REUSE.m1).length, 16); assert.equal(text(REUSE.m2).length, 16)
assert.deepEqual(leak(r1, r2), xor(text(REUSE.m1), text(REUSE.m2)))
assert.equal(show(crib(leak(r1, r2), text(" THE "), 7)), "HE PA")
assert.equal(show(crib(leak(r1, r2), text(" THE "), 7).map((x) => x)), "HE PA")
assert.equal(show(crib(leak(r1, r2), text("BRING"), 0)), "MEET ")

// tampering without the pad
const forged = tamper(c, m, other)
assert.equal(show(decrypt(forged, EXAMPLE.pad)!), "DEFEND")
const flip = c.slice(); flip[5] ^= 1
assert.equal(show(decrypt(flip, EXAMPLE.pad)!), "ATTACJ")
assert.equal(show(decrypt(c.map((x, i) => (i === 5 ? x ^ 3 : x)), EXAMPLE.pad)!), "ATTACH")

// weaken: the message is locked with a short key that repeats. A full pad leaves every capital-letter message possible,
// a one-byte key leaves exactly one, and a lowercase-only key rules out almost all of them.
const ct = (key: number[]) => encrypt(m, repeat(key, 6))!
assert.deepEqual(weaken(ct(WEAK_ANY), 6, ANY_BYTE), { possible: 256 ** 6, readable: 26 ** 6 })
assert.equal(256 ** 6, 281474976710656)
const brute = (n: number, alpha: number[], key: number[]) => {
  const cc = ct(key); let hit = 0; const tot = alpha.length ** n
  for (let k = 0; k < tot; k++) { let r = k; const kb: number[] = []; for (let j = 0; j < n; j++) { kb.push(alpha[r % alpha.length]); r = Math.floor(r / alpha.length) } if (xor(cc, repeat(kb, 6)).every((x) => x >= 65 && x <= 90)) hit++ }
  return hit
}
const rows: string[] = []
for (const [name, alpha, full] of [["any", ANY_BYTE, WEAK_ANY], ["lower", LOWER, WEAK_LOWER]] as const)
  for (const n of [1, 2, 3, 6]) {
    const key = full.slice(0, n), w = weaken(ct(key), n, alpha)
    assert.equal(w.possible, alpha.length ** n)
    assert.ok(w.readable >= 1)
    if (alpha.length ** n <= 70000) assert.equal(brute(n, alpha, key), w.readable)
    rows.push(`${name} ${n}: possible ${w.possible} readable ${w.readable}`)
  }
const cand = candidates(ct(WEAK_ANY.slice(0, 1)), 1, ANY_BYTE, 50)
assert.equal(cand.length, 14); assert.ok(cand.includes("ATTACK"))
console.log(cand.join(" "))
console.log(rows.join("\n"))
console.log("otp: ok")
