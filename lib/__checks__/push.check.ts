// Run: node lib/__checks__/push.check.ts
import assert from "node:assert/strict"
import { createHash, createHmac } from "node:crypto"
import {
  ALICE_GUESS, BOMB_MAX, LIMIT32, MOD, NUMBER_BYTES, bomb, canSend, chances, check, fromHex, fromText, guessChance, hashCode, hmacSha256, isExpired, issue,
  newAcct, newLogin, pickNumber, respond, sendPrompt, sha256, toHex, unbiasedCode,
} from "../push.ts"

// SHA-256 against node:crypto over lengths that cross the block edges, and the FIPS 180-4 example "abc".
for (const n of [0, 1, 3, 55, 56, 63, 64, 65, 119, 200]) {
  const m = Array.from({ length: n }, (_, i) => (i * 7 + 3) & 255)
  assert.equal(toHex(sha256(m)), createHash("sha256").update(Buffer.from(m)).digest("hex"), `sha256 ${n}`)
  for (const kl of [1, 32, 64, 100]) {
    const k = Array.from({ length: kl }, (_, i) => (i * 13 + 5) & 255)
    assert.equal(toHex(hmacSha256(k, m)), createHmac("sha256", Buffer.from(k)).update(Buffer.from(m)).digest("hex"), `hmac ${kl}/${n}`)
  }
}
assert.equal(toHex(sha256(fromText("abc"))), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad") // FIPS 180-4 example
// RFC 4231 test cases 1 and 2.
assert.equal(toHex(hmacSha256(Array(20).fill(0x0b), fromText("Hi There"))), "b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7")
assert.equal(toHex(hmacSha256(fromText("Jefe"), fromText("what do ya want for nothing?"))), "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843")

// The bias, by counting. A byte mod 10: 256 = 25 * 10 + 6, so the digits 0 to 5 have 26 inputs and 6 to 9 have 25.
const byByte = Array(10).fill(0)
for (let v = 0; v < 256; v++) byByte[v % 10]++
assert.deepEqual(byByte, [26, 26, 26, 26, 26, 26, 25, 25, 25, 25])
assert.deepEqual([0, 5, 6, 9].map((c) => chances(256, 10, c)), [26, 26, 25, 25])
// Three bytes mod 1,000,000, counted for every one of the 2^24 inputs.
const by24 = new Uint32Array(MOD)
for (let v = 0; v < 2 ** 24; v++) by24[v % MOD]++
assert.deepEqual([by24[0], by24[777215], by24[777216], by24[999999]], [17, 17, 16, 16])
assert.deepEqual([0, 777215, 777216, 999999].map((c) => chances(2 ** 24, MOD, c)), [17, 17, 16, 16])
assert.equal(2 ** 24 % MOD, 777216)
assert.equal(chances(2 ** 32, MOD, 0), 4295)
assert.equal(chances(2 ** 32, MOD, 999999), 4294)
assert.equal(2 ** 32 % MOD, 967296)
// Below LIMIT32 every code has exactly the same number of inputs.
assert.equal(LIMIT32, 4294000000)
assert.equal(chances(LIMIT32, MOD, 0), 4294)
assert.equal(chances(LIMIT32, MOD, 999999), 4294)
assert.equal(chances(2 ** 24, MOD, 0) / chances(2 ** 24, MOD, 999999), 17 / 16) // the favoured codes are 6.25% likelier

assert.equal(unbiasedCode([0, 0, 0, 0]), "000000")
assert.equal(unbiasedCode([0xff, 0xff, 0xff, 0xff]), null)
assert.equal(unbiasedCode([0xff, 0xff, 0xff, 0xff, 42, 92, 145, 7]), "709511") // 0x2a5c9107 = 710,... mod 1,000,000
assert.equal(0x2a5c9107 % MOD, 709511)
assert.equal(unbiasedCode([255, 241, 61, 127]), "999999") // 4293999999 = LIMIT32 - 1 is the last accepted number
assert.equal(0xfff13d7f, LIMIT32 - 1)
assert.equal(unbiasedCode([255, 241, 61, 128]), null) // LIMIT32 itself is thrown away
assert.equal(unbiasedCode([1, 2, 3]), null) // not a whole block
assert.equal(unbiasedCode([]), null)

// Push numbers: bytes 0 to 179 give each number 10 to 99 exactly twice, 180 and up are thrown away.
const nn = new Map<number, number>()
for (let b = 0; b < 256; b++) { const n = pickNumber(b); if (n !== null) nn.set(n, (nn.get(n) ?? 0) + 1) }
assert.equal(nn.size, 90)
assert.ok([...nn.values()].every((c) => c === 2))
assert.equal(pickNumber(179), 99)
assert.equal(pickNumber(180), null)
assert.ok(NUMBER_BYTES.every((b) => pickNumber(b) !== null && pickNumber(b) !== ALICE_GUESS))

// The listing's numbers.
assert.equal(hashCode("alice", "709511").slice(0, 16), "98515eda0b251b1e")
assert.equal(hashCode("alice", "709511"), toHex(hmacSha256(fromHex("9f2c61d0a47be83512c7e0f94a1d6b38e5027fc3b8a94d160e75c2a3f1b08d47"), fromText("alice:709511"))))
assert.notEqual(hashCode("alice", "709511"), hashCode("bob", "709511"))

// Expiry, resend limits and checks.
assert.equal(isExpired(1299, 1300), false)
assert.equal(isExpired(1300, 1300), true)
assert.equal(canSend([], 5), "ok")
assert.equal(canSend([1000], 1029), "too-soon")
assert.equal(canSend([1000], 1030), "ok")
assert.equal(canSend([1000, 1040, 1100], 1200), "limit")
assert.equal(canSend([1000, 1040, 1100], 4600), "ok") // 3600 s after the first send
assert.equal(canSend([1000, 1040, 1100], 4599), "limit")
const B1 = [255, 255, 255, 255, 42, 92, 145, 7]
const a = newAcct("alice")
const s1 = issue(a, 1000, B1)
assert.deepEqual(s1, { result: "sent", code: "709511" })
assert.deepEqual(a.rec, { hash: hashCode("alice", "709511"), expires: 1300, triesLeft: 3, used: false })
assert.equal(issue(a, 1010, B1).result, "too-soon")
const s2 = issue(a, 1040, [17, 200, 3, 99])
const s3 = issue(a, 1100, [5, 5, 5, 5])
assert.deepEqual([s2.code, s3.code], ["320739", "215045"])
assert.equal(issue(a, 1200, B1).result, "limit")
assert.equal(issue(newAcct("x"), 0, [255, 255, 255, 255]).result, "need-more-bytes")
assert.equal(check(a, s1.code!, 1110), "wrong") // replaced by a newer code
assert.equal(check(a, "  ", 1110), "empty")
assert.equal(a.rec!.triesLeft, 2)
assert.equal(check(a, s3.code!, 1111), "accepted")
assert.equal(check(a, s3.code!, 1112), "used")
assert.equal(check(newAcct("x"), "123456", 0), "no-code")
const b = newAcct("alice"); const sb = issue(b, 2000, [17, 200, 3, 99])
assert.deepEqual(["000001", "000002", "000003"].map((t) => check(b, t, 2010)), ["wrong", "wrong", "wrong"])
assert.equal(check(b, sb.code!, 2020), "too-many-tries")
const c = newAcct("alice"); const sc = issue(c, 3000, [17, 200, 3, 99])
assert.equal(check(c, sc.code!, 3299), "accepted")
const d = newAcct("alice"); issue(d, 3000, [17, 200, 3, 99])
assert.equal(check(d, sc.code!, 3300), "expired")
assert.equal(check(d, sc.code!, 9999), "expired")
// the code can be typed with spaces around it
const e = newAcct("alice"); const se = issue(e, 0, [17, 200, 3, 99])
assert.equal(check(e, ` ${se.code} `, 5), "accepted")
// The chance for a blind guesser: 3 tries on each of 3 codes per hour is 9 in 1,000,000.
assert.equal(guessChance(3, 3), 9 / 1e6)

// Push: the same lines as push-verify.
assert.equal(bomb({ matching: false, limit: 0, tapOn: 7, relay: false }).outcome, "in")
assert.equal(bomb({ matching: false, limit: 0, tapOn: 7, relay: false }).seconds, 180)
const m = bomb({ matching: true, limit: 0, tapOn: 7, relay: false })
assert.equal(m.outcome, "out")
assert.equal(m.prompts, BOMB_MAX)
assert.ok(m.lines.some((l) => l.includes("types 42") && l.includes("shows 93")))
const lim3 = bomb({ matching: false, limit: 3, tapOn: 7, relay: false })
assert.deepEqual([lim3.outcome, lim3.prompts], ["blocked", 3])
assert.equal(bomb({ matching: false, limit: 8, tapOn: 7, relay: false }).outcome, "in")
assert.equal(bomb({ matching: true, limit: 0, tapOn: 7, relay: true }).outcome, "in")
assert.equal(bomb({ matching: false, limit: 3, tapOn: 3, relay: false }).outcome, "in") // a limit does not help if alice taps early
assert.equal(bomb({ matching: true, limit: 3, tapOn: 3, relay: false }).outcome, "blocked") // the tap fails, then prompt 4 is not sent
// respond rules
{
  const l = newLogin()
  const p = sendPrompt(l, 0, 37, 0).prompt!
  assert.equal(respond(l, p, "approve", p.number, 61, true), "expired")
  assert.equal(respond(l, p, "approve", p.number, 62, true), "used")
  const q = sendPrompt(l, 100, 37, 0).prompt!
  assert.equal(respond(l, q, "approve", null, 110, false), "approved")
  const r = sendPrompt(l, 120, 37, 0).prompt!
  assert.equal(respond(l, r, "approve", null, 180, true), "wrong-number")
  assert.equal(sendPrompt(l, 190, 200, 0).result, "need-another-byte")
  const t = sendPrompt(l, 200, 37, 0).prompt!
  assert.equal(respond(l, t, "report", null, 205, true), "reported")
  assert.equal(sendPrompt(l, 300, 37, 0).result, "locked")
}
// a prompt answered exactly at the limit second is still fine, one second later it is not
{
  const l = newLogin(); const p = sendPrompt(l, 0, 37, 0).prompt!
  assert.equal(respond(l, p, "approve", p.number, 60, true), "approved")
}
console.log("push: ok")
