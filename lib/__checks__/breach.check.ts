// Run: node lib/__checks__/breach.check.ts
// SHA-1 is checked against the vectors in FIPS 180-4 (and RFC 3174 section 7.3): "abc", the 448-bit message, and one million "a",
// plus node:crypto on lengths around the block edges. The range logic is checked on fixed text. No network.
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import {
  CORPUS_SIZE, PAD_MIN, PAD_SPAN, PREFIX_LEN, SAMPLE, action, bodyBytes, bucketCount, bucketize, contextWords, corpusWord, countIn, isBreached, localHit,
  normalize, padRows, paddedLength, fitSet, bucketsOf, corpusHashes, parseRange, perBucket, REAL_CORPUS, rowsToBody, sampleBody, sampleRows, screen, sha1Bytes, sha1Hex, sizeSet, splitHash,
} from "../breach.ts"

const hex = (b: Uint8Array) => Buffer.from(b).toString("hex").toUpperCase()

// --- published vectors ----------------------------------------------------------------------------------------------
// FIPS 180-4 / RFC 3174 section 7.3: SHA-1("abc"), the 448-bit message, one million "a".
assert.equal(sha1Hex("abc"), "A9993E364706816ABA3E25717850C26C9CD0D89D")
assert.equal(sha1Hex("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq"), "84983E441C3BD26EBAAE4AA1F95129E5E54670F1")
assert.equal(hex(sha1Bytes(new Uint8Array(1_000_000).fill(97))), "34AA973CD4C4DAA4F61EEB2BDBAD27316534016F")
// Empty input (the well-known value, also what node:crypto gives).
assert.equal(sha1Hex(""), "DA39A3EE5E6B4B0D3255BFEF95601890AFD80709")
// The value the Pwned Passwords documentation and many write-ups give for "password": prefix 5BAA6.
assert.equal(sha1Hex("password"), "5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8")
// Against node:crypto at every length around the 55/56 and 63/64 byte edges.
for (const n of [0, 1, 54, 55, 56, 57, 63, 64, 65, 119, 120, 128, 1000]) {
  const b = new Uint8Array(n).map((_, i) => (i * 7 + 3) & 255)
  assert.equal(hex(sha1Bytes(b)), createHash("sha1").update(b).digest("hex").toUpperCase(), `length ${n}`)
}
// UTF-8: the hash is of the bytes, so an accent matters.
assert.equal(sha1Hex("é"), createHash("sha1").update(Buffer.from("é", "utf8")).digest("hex").toUpperCase())
assert.notEqual(sha1Hex("é"), sha1Hex("e\u0301")) // one letter, or e plus a floating accent: different hashes unless normalised
assert.equal(sha1Hex(normalize("e\u0301")), sha1Hex("é"))

// --- split ----------------------------------------------------------------------------------------------------------
const h = sha1Hex("password")
assert.deepEqual(splitHash(h), { prefix: "5BAA6", suffix: "1E4C9B93F3F0682250B6CF8331B7EE68FD8" })
assert.equal(splitHash(h.toLowerCase()).prefix, "5BAA6")
assert.equal(PREFIX_LEN, 5)
assert.equal(splitHash(h).suffix.length, 35)
assert.equal(bucketCount(5), 1_048_576)
assert.equal(bucketCount(4), 65_536)
assert.equal(bucketCount(6), 16_777_216)
assert.equal(Math.round(perBucket(REAL_CORPUS, 5)), 763)

// --- the reply ------------------------------------------------------------------------------------------------------
const body = sampleBody("5BAA6")
assert.equal(parseRange(body).length, 8)
assert.equal(countIn(body, "1E4C9B93F3F0682250B6CF8331B7EE68FD8"), 9_800_000)
assert.equal(countIn(body, "1e4c9b93f3f0682250b6cf8331b7ee68fd8"), 9_800_000) // a suffix in lower case still matches
assert.equal(countIn(body, "0".repeat(35)), 0)
assert.ok(isBreached("password", body))
assert.ok(!isBreached("violet-teapot-marsh-47", body))
// CRLF, LF, blank lines, junk lines, a repeated suffix, a count of 0 (padding): all handled
const messy = "\r\n" + `${"A".repeat(35)}:5\r\n${"B".repeat(35)}:0\nnot a line\n${"A".repeat(35)}:9\n${"C".repeat(34)}:3\n${"D".repeat(35)}:x\n`
assert.deepEqual(parseRange(messy).map((r) => [r.suffix[0], r.count]), [["A", 5], ["B", 0]])
assert.equal(countIn(messy, "B".repeat(35)), 0)
assert.ok(!isBreached("x", messy)) // padding never matches, and an unknown password is not in it
assert.deepEqual(parseRange(""), [])
// min count
assert.ok(!isBreached("password", body, 10_000_000))
assert.ok(isBreached("password", body, 9_800_000))

// --- the sample service ----------------------------------------------------------------------------------------------
assert.equal(sampleRows("5BAA6").length, 8) // seven neighbours and "password"
assert.equal(sampleRows("5BAA6").filter((r) => r.count === 9_800_000).length, 1)
assert.equal(sampleBody("5BAA6"), sampleBody("5baa6")) // fixed, and the prefix is not case-sensitive
assert.equal(sampleRows("00000").length, 7) // no known password has this prefix
assert.deepEqual(SAMPLE.map((s) => sha1Hex(s.password).slice(0, 5)), ["5BAA6", "7C4A8", "B1B37", "B7A87", "EE8D8", "ABF7A", "E7D32", "486C9"])
// padding: rows with count 0, a length between 800 and 1,000, and the real rows survive
const real = sampleRows("5BAA6")
const padded = padRows(real, "q1")
assert.ok(padded.length >= PAD_MIN && padded.length <= PAD_MIN + PAD_SPAN)
assert.equal(padded.length, paddedLength("q1"))
assert.equal(padded.filter((r) => r.count > 0).length, real.length)
assert.ok(isBreached("password", rowsToBody(padded)))
assert.ok(!isBreached("violet-teapot-marsh-47", rowsToBody(padded)))
assert.notEqual(paddedLength("q1"), paddedLength("q2")) // another query, another length
assert.ok(bodyBytes(padded) > bodyBytes(real))

// --- deciding ---------------------------------------------------------------------------------------------------------
assert.equal(action("signup", 5), "refuse: choose another")
assert.equal(action("login", 5), "sign in, then ask for a new password")
assert.equal(action("signup", 0), "accept")
assert.equal(action("login", 0), "sign in")
assert.equal(action("signup", null), "accept, check again later")
assert.equal(action("login", null), "sign in")
assert.equal(action("signup", null, true), "refuse for now: check unavailable")

// --- the local list and the whole screen -------------------------------------------------------------------------------
assert.equal(localHit("Password123!"), "local list: password")
assert.equal(localHit("PASSWORD"), "local list: password")
assert.equal(localHit("violet-teapot-marsh-47"), "")
assert.equal(localHit("alice2024", contextWords("alice", "example")), "local list: alice")
assert.equal(localHit("example", contextWords("alice", "example")), "local list: example")
const ctx = contextWords("alice", "example")
const reply = sampleBody(splitHash(sha1Hex("correct horse battery staple")).prefix)
assert.deepEqual(screen("violet-teapot-marsh-47", ctx, sampleBody(splitHash(sha1Hex("violet-teapot-marsh-47")).prefix)), { verdict: "accept", why: "not in the reply" })
assert.equal(screen("correct horse battery staple", ctx, reply).verdict, "refuse: choose another")
assert.equal(screen("password", ctx, sampleBody("5BAA6")).why, "too short: 8 of at least 15")
assert.equal(screen("Password1234567", ctx, null).why, "local list: password") // the local list still works when the service is down
assert.equal(screen("violet-teapot-marsh-47", ctx, null).verdict, "accept, check again later")
assert.equal(screen("violet-teapot-marsh-47", ctx, null, true).verdict, "refuse for now: check unavailable")
assert.equal(screen("x".repeat(129), ctx, null).why, "too long: 129 of at most 128")
// the screen counts characters after NFC: 14 characters typed with a floating accent are still 14
assert.equal(screen("e\u0301".repeat(14), ctx, null).why, "too short: 14 of at least 15")

// --- the practice corpus (a scale model: 200,000 made-up passwords against 3-character prefixes) ---------------------------------------
const b3 = bucketize(CORPUS_SIZE, 3)
assert.equal(b3.size, 4096) // every one of the 16^3 buckets is used
let total = 0
for (const rows of b3.values()) total += rows.length
assert.equal(total, CORPUS_SIZE)
const key = splitHash(sha1Hex(corpusWord(12345)), 3).prefix
assert.ok(b3.get(key)!.length > 10)
assert.ok(sizeSet(b3, bodyBytes(b3.get(key)!)) >= 1)
assert.equal(fitSet(b3, bodyBytes(b3.get(key)!), false), sizeSet(b3, bodyBytes(b3.get(key)!)))
// the same buckets from a hash list, and a size that needs padding to hide: no bucket has 800 rows at 3 characters
assert.deepEqual([...bucketsOf(corpusHashes(1000), 3).keys()].length <= 1000, true)
assert.equal(Math.max(...[...b3.values()].map((r) => r.length)) < PAD_MIN, true)
const target = bodyBytes(padRows(b3.get(key)!, "q1", 3))
assert.equal(fitSet(b3, target, true), 4096) // a padded reply fits every bucket: the size says nothing
assert.ok(fitSet(b3, bodyBytes(b3.get(key)!), false) < 40) // an unpadded one narrows 4,096 buckets to a few
console.log("breach.check: ok")
