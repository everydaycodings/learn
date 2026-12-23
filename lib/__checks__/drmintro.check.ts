// Run: node lib/__checks__/drmintro.check.ts
// AES itself is checked in aes.check (FIPS-197). Here: counter mode against NIST SP 800-38A F.5.1, key wrap against RFC 3394
// section 4.1, both again against Node's OpenSSL, and then the toy license loop the lesson shows.
import assert from "node:assert/strict"
import { createCipheriv, createDecipheriv } from "node:crypto"
import {
  CONTENT_KEY, DEVICES, FILM, FILM_CT, IV, KEY_ID, RENTAL_ENDS, SCENARIOS, attempt, cdmOpen, ctrBlock, ctrCrypt, ctrFrom, decryptFilm, fromHex, fromText,
  issue, payload, printable, reuseDemo, run, toHex, unwrap, wrap,
} from "../drmintro.ts"

// --- counter mode: NIST SP 800-38A, F.5.1 CTR-AES128.Encrypt (key, initial counter block, four plaintext and ciphertext blocks)
// Opened at https://csrc.nist.gov/pubs/sp/800/38/a/final
const nistKey = fromHex("2b7e151628aed2a6abf7158809cf4f3c")
const nistCounter = fromHex("f0f1f2f3f4f5f6f7f8f9fafbfcfdfeff")
const nistPlain = fromHex("6bc1bee22e409f96e93d7e117393172aae2d8a571e03ac9c9eb76fac45af8e5130c81c46a35ce411e5fbc1191a0a52eff69f2445df4f9b17ad2b417be66c3710")
const nistCipher = "874d6191b620e3261bef6864990db6ce9806f66b7970fdff8617187bb9fffdff5ae4df3edbd5d35e5b4f09020db03eab1e031dda2fbe03d1792170a0f3009cee"
assert.equal(toHex(ctrFrom(nistKey, nistCounter, nistPlain)), nistCipher)
assert.equal(toHex(ctrFrom(nistKey, nistCounter, fromHex(nistCipher))), toHex(nistPlain), "decrypting is the same call")
// The CENC-style counter block is 8 bytes of IV and an 8-byte counter, so it must agree with Node's CTR given that 16-byte start.
const key = fromHex(CONTENT_KEY)
for (const len of [0, 1, 15, 16, 17, 33, 100]) {
  const data = Array.from({ length: len }, (_, i) => (i * 37 + 5) & 255)
  const c = createCipheriv("aes-128-ctr", Buffer.from(key), Buffer.from(ctrBlock(fromHex(IV), 0)))
  assert.equal(toHex(ctrCrypt(key, fromHex(IV), data)), Buffer.concat([c.update(Buffer.from(data)), c.final()]).toString("hex"), "ctr length " + len)
}
assert.equal(toHex(ctrBlock([1, 2, 3, 4, 5, 6, 7, 8], 258)), "0102030405060708" + "0000000000000102")

// --- key wrap: RFC 3394 section 4.1 (128-bit KEK wrapping 128 bits of key data). Opened at https://www.rfc-editor.org/rfc/rfc3394
const kek = fromHex("000102030405060708090a0b0c0d0e0f")
const rfcData = fromHex("00112233445566778899aabbccddeeff")
assert.equal(toHex(wrap(kek, rfcData)), "1fa68b0a8112b447aef34bd8fb5a7b829d3e862371d2cfe5")
assert.equal(toHex(unwrap(kek, fromHex("1fa68b0a8112b447aef34bd8fb5a7b829d3e862371d2cfe5"))!), "00112233445566778899aabbccddeeff")
// ... and against OpenSSL for the 24-byte payload the toy actually wraps (three blocks, so the loop runs over n = 3).
const pay = payload(CONTENT_KEY, RENTAL_ENDS)
assert.equal(pay.length, 24)
const w = createCipheriv("id-aes128-wrap", Buffer.from(fromHex(DEVICES["alice-phone"])), Buffer.from("A6A6A6A6A6A6A6A6", "hex"))
const nodeWrapped = Buffer.concat([w.update(Buffer.from(pay)), w.final()]).toString("hex")
assert.equal(toHex(wrap(fromHex(DEVICES["alice-phone"]), pay)), nodeWrapped)
assert.equal(nodeWrapped.length / 2, 32)
const u = createDecipheriv("id-aes128-wrap", Buffer.from(fromHex(DEVICES["alice-phone"])), Buffer.from("A6A6A6A6A6A6A6A6", "hex"))
assert.equal(Buffer.concat([u.update(Buffer.from(nodeWrapped, "hex")), u.final()]).toString("hex"), toHex(pay))

// --- the unwrap check refuses everything that is not exactly a wrap under this key (empty, short, ragged, edited, wrong key)
const good = wrap(fromHex(DEVICES["alice-phone"]), pay)
assert.equal(unwrap(fromHex(DEVICES["bob-tv"]), good), null, "wrong key")
for (let i = 0; i < good.length; i++) for (const bit of [1, 128]) {
  const bad = good.slice(); bad[i] ^= bit
  assert.equal(unwrap(fromHex(DEVICES["alice-phone"]), bad), null, `edited byte ${i}`)
}
assert.equal(unwrap(kek, []), null)
assert.equal(unwrap(kek, new Array(8).fill(0xa6)), null, "eight bytes must not unwrap to nothing")
assert.equal(unwrap(kek, good.slice(0, 31)), null)
assert.equal(unwrap(kek, good.slice(0, 24)), null)
assert.throws(() => wrap(kek, []))
assert.throws(() => wrap(kek, new Array(12).fill(1)))

// --- the toy loop: pinned numbers the lesson prints
assert.equal(KEY_ID.length, 32)
assert.equal(FILM_CT, "3e34c4e56af5f85c71c5875fcbf2e7239a4edb")
assert.equal(FILM_CT.length / 2, fromText(FILM).length)
assert.equal(toHex(pay), "8a2f2a112c8b2bb32350df1dc6e93ae10000000000000007")
assert.equal(printable(decryptFilm(FILM_CT, CONTENT_KEY)), FILM)
const lic = issue({ user: "alice", device: "alice-phone", keyId: KEY_ID })
assert.ok(lic.ok)
assert.equal(lic.ok && lic.license.wrapped.length / 2, 32)
assert.deepEqual(issue({ user: "mallory", device: "alice-phone", keyId: KEY_ID }), { ok: false, reason: "not entitled: mallory has not paid for this film" })
assert.deepEqual(issue({ user: "alice", device: "old-laptop", keyId: KEY_ID }), { ok: false, reason: "unknown device: old-laptop is not registered" })
assert.equal(issue({ user: "bob", device: "bob-tv", keyId: KEY_ID }).ok, false, "bob has not paid")
assert.equal(issue({ user: "alice", device: "alice-phone", keyId: "00".repeat(16) }).ok, false, "another film")
// an expired license is refused by the CDM, on the last day it is still fine
if (lic.ok) {
  assert.deepEqual(cdmOpen(DEVICES["alice-phone"], lic.license, RENTAL_ENDS), { ok: true, key: CONTENT_KEY })
  assert.equal(cdmOpen(DEVICES["alice-phone"], lic.license, RENTAL_ENDS + 1).ok, false)
  assert.equal(cdmOpen(DEVICES["bob-tv"], lic.license, 1).ok, false)
}
// the five scenarios
const outcome = Object.fromEntries(SCENARIOS.map((s) => [s.id, run(s)]))
assert.equal(outcome.ok.played, FILM)
for (const id of ["stranger", "unknown", "copied", "late"]) assert.equal(outcome[id].played, null, id)
assert.equal(outcome.ok.steps.length, 7)
assert.equal(outcome.stranger.steps.length, 3)
assert.equal(outcome.copied.steps.at(-1)!.text, "The CDM on bob-tv refuses: unwrap failed: this license was not made for this device.")

// --- what each thing in the lab gets
const none = { file: false, license: false, deviceKey: false, camera: false }
assert.equal(attempt(none).got, "nothing")
assert.equal(attempt({ ...none, file: true }).got.includes("Lighthouse"), false)
assert.equal(attempt({ ...none, file: true, license: true }).got, "nothing")
assert.equal(attempt({ ...none, file: true, license: true, deviceKey: true }).got, FILM)
assert.equal(attempt({ ...none, file: true, deviceKey: true }).full, false, "a device key without a license opens nothing")
assert.equal(attempt({ ...none, camera: true }).got, FILM)
assert.equal(attempt({ ...none, license: true, deviceKey: true }).full, false, "no file, no film")
// the same key and IV twice: the keystream cancels and the two clear frames are compared directly
const re = reuseDemo()
assert.equal(re.locked, re.clear)
assert.equal(re.clear, "000000000000000000000000000000000000" + "03")
console.log("drmintro ok")
