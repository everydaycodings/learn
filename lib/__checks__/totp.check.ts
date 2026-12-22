// Run: node lib/__checks__/totp.check.ts
import assert from "node:assert/strict"
import { createHmac, createHash } from "node:crypto"
import {
  ALICE_KEY, ALICE_SECRET, NOW, base32Decode, base32Encode, bruteForce, chanceAfter, counterBytes, fromHex, fromText, hmacSha1, hotp, otpauthUri,
  relay, relayDeadline, sha1, timeStep, toHex, totp, truncate, verify,
} from "../totp.ts"

// SHA-1 and HMAC-SHA-1 against node:crypto, over lengths that cross the block edges (55, 56, 64 bytes) and a key longer than 64.
for (const n of [0, 1, 3, 55, 56, 63, 64, 65, 119, 200]) {
  const m = Array.from({ length: n }, (_, i) => (i * 7 + 3) & 255)
  assert.equal(toHex(sha1(m)), createHash("sha1").update(Buffer.from(m)).digest("hex"), `sha1 ${n}`)
  for (const kl of [1, 20, 64, 100]) {
    const k = Array.from({ length: kl }, (_, i) => (i * 13 + 5) & 255)
    assert.equal(toHex(hmacSha1(k, m)), createHmac("sha1", Buffer.from(k)).update(Buffer.from(m)).digest("hex"), `hmac ${kl}/${n}`)
  }
}
assert.equal(toHex(sha1(fromText("abc"))), "a9993e364706816aba3e25717850c26c9cd0d89d") // FIPS 180-4 / RFC 3174 example

// RFC 4226 Appendix D: key "12345678901234567890", six digits, counters 0 to 9.
const K = fromText("12345678901234567890")
const D = ["755224", "287082", "359152", "969429", "338314", "254676", "287922", "162583", "399871", "520489"]
D.forEach((c, i) => assert.equal(hotp(K, i), c, `RFC 4226 count ${i}`))
// RFC 4226 Appendix D intermediate values: counter 0 HMAC, truncated value, and the section 5.4 worked example.
assert.equal(toHex(hmacSha1(K, counterBytes(0))), "cc93cf18508d94934c64b65d8ba7667fb7cde4b0")
assert.equal(truncate(fromHex("cc93cf18508d94934c64b65d8ba7667fb7cde4b0")).value, 1284755224)
const ex = truncate(fromHex("1f8698690e02ca16618550ef7f19da8e945b555a")) // RFC 4226 section 5.4
assert.deepEqual([ex.offset, ex.value, ex.value % 10 ** 6], [10, 0x50ef7f19, 872921])

// RFC 6238 Appendix B, SHA-1 column (8 digits). Key is the same 20 ASCII bytes. (The SHA-256 and SHA-512 columns use longer keys and are not used here.)
const B: [number, string, number][] = [
  [59, "94287082", 1], [1111111109, "07081804", 37037036], [1111111111, "14050471", 37037037],
  [1234567890, "89005924", 41152263], [2000000000, "69279037", 66666666], [20000000000, "65353130", 666666666],
]
for (const [t, code, step] of B) {
  assert.equal(timeStep(t), step)
  assert.equal(totp(K, t, 8), code, `RFC 6238 t=${t}`)
}
// a code with a leading zero keeps it
assert.equal(totp(K, 1111111109, 8).length, 8)
assert.ok(totp(K, 1111111109, 8).startsWith("0"))
// the counter is 8 bytes and can exceed 32 bits
assert.deepEqual(counterBytes(37037036), [0, 0, 0, 0, 0x02, 0x35, 0x23, 0xec])
assert.deepEqual(counterBytes(2 ** 40 + 5), [0, 0, 1, 0, 0, 0, 0, 5])

// RFC 4648 section 10 test vectors
const V: [string, string][] = [["", ""], ["f", "MY======"], ["fo", "MZXQ===="], ["foo", "MZXW6==="], ["foob", "MZXW6YQ="], ["fooba", "MZXW6YTB"], ["foobar", "MZXW6YTBOI======"]]
for (const [t, e] of V) {
  assert.equal(base32Encode(fromText(t)), e)
  assert.deepEqual(base32Decode(e), fromText(t))
}
assert.deepEqual(base32Decode("mzxw 6ytb-oi"), fromText("foobar")) // spaces, dashes, lower case, no padding
assert.throws(() => base32Decode("MZXW1")) // 1 is not in the alphabet
assert.equal(base32Encode(K, false), "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ")
assert.deepEqual(base32Decode(ALICE_SECRET), ALICE_KEY)

// the running example
assert.equal(timeStep(NOW), 56666666)
assert.equal(NOW - timeStep(NOW) * 30, 20)
const code = totp(ALICE_KEY, NOW)
console.log("alice", ALICE_SECRET, code, otpauthUri())

// verify: window, replay, wrong. Mutation check: window 0 refuses a code from the step before.
const prev = totp(ALICE_KEY, NOW - 30), next = totp(ALICE_KEY, NOW + 30)
assert.equal(verify(ALICE_KEY, code, NOW, -1).result, "accepted")
assert.equal(verify(ALICE_KEY, prev, NOW, -1).result, "accepted")
assert.equal(verify(ALICE_KEY, next, NOW, -1).result, "accepted")
assert.equal(verify(ALICE_KEY, totp(ALICE_KEY, NOW - 60), NOW, -1).result, "wrong")
assert.equal(verify(ALICE_KEY, prev, NOW, -1, 0).result, "wrong")
assert.equal(verify(ALICE_KEY, code, NOW, timeStep(NOW)).result, "replay")
assert.equal(verify(ALICE_KEY, prev, NOW, timeStep(NOW)).result, "replay") // an older code after a newer one was used
assert.equal(verify(ALICE_KEY, "12345", NOW, -1).result, "wrong")
assert.equal(verify(ALICE_KEY, "", NOW, -1).result, "wrong")

// guessing
assert.equal(chanceAfter(1), 3e-6)
assert.equal(chanceAfter(5), 15e-6)
const free = bruteForce(ALICE_KEY, NOW, 0), five = bruteForce(ALICE_KEY, NOW, 5)
assert.ok(free.success && five.locked && !five.success && five.attempts === 5)
console.log("brute", free, five)

// relay: with window 1 it works for a while after; window 0 for less. Deadline found by running verify, then checked at both edges.
const d1 = relayDeadline(1), d0 = relayDeadline(0)
assert.ok(relay("totp", d1, 1).inside && !relay("totp", d1 + 1, 1).inside)
assert.ok(relay("totp", d0, 0).inside && !relay("totp", d0 + 1, 0).inside)
assert.equal(relay("passkey", 0).inside, false)
console.log("relay deadline", d1, d0)
