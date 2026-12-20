// Checks lib/hmac.ts against RFC 4231 (HMAC-SHA-256 test cases), the second HMAC in lib/sha256.ts and node:crypto.
import assert from "node:assert/strict"
import { hmac } from "../sha256.ts"
import { createHmac } from "node:crypto"
import { hmacSha256, hmacTrace, naiveTag, suffixTag, forgeNaive, sameTag, truncate, toHex, fromHex, fromText, EXAMPLE_KEY, EXAMPLE_MESSAGE, FORGED_SUFFIX_TEXT, sha256 } from "../hmac.ts"

const hex = (s: string) => fromHex(s)
// [name, key, data, expected HMAC-SHA-256], RFC 4231 section 4 (cases 1 to 7; case 5 is truncated to 128 bits)
const cases: [string, number[], number[], string][] = [
  ["rfc4231 case 1", new Array(20).fill(0x0b), fromText("Hi There"), "b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7"],
  ["rfc4231 case 2", fromText("Jefe"), fromText("what do ya want for nothing?"), "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843"],
  ["rfc4231 case 3", new Array(20).fill(0xaa), new Array(50).fill(0xdd), "773ea91e36800e46854db8ebd09181a72959098b3ef8c122d9635514ced565fe"],
  ["rfc4231 case 4", hex("0102030405060708090a0b0c0d0e0f10111213141516171819"), new Array(50).fill(0xcd), "82558a389a443c0ea4cc819899f2083a85f0faa3e578f8077a2e3ff46729665b"],
  ["rfc4231 case 6 (131-byte key)", new Array(131).fill(0xaa), fromText("Test Using Larger Than Block-Size Key - Hash Key First"), "60e431591ee0b67f0d8a26aacbf5b77f8e0bc6213728c5140546040f0ee37f54"],
  ["rfc4231 case 7 (131-byte key, long data)", new Array(131).fill(0xaa), fromText("This is a test using a larger than block-size key and a larger than block-size data. The key needs to be hashed before being used by the HMAC algorithm."), "9b09ffa71b942fcb27635fbcd5b0e944bfdc63644f0713938a7f51535c3a35e2"],
]
for (const [name, k, d, want] of cases) {
  assert.equal(toHex(hmacSha256(k, d)), want, name)
  assert.equal(toHex(hmac(k, d)), want, name + " (sha256.ts)")
}
// case 5: output truncated to 128 bits
assert.equal(toHex(truncate(hmacSha256(new Array(20).fill(0x0c), fromText("Test With Truncation")), 16)), "a3b6167473100ee06e0c796c2955552b", "rfc4231 case 5")

// agree with the platform on the running example and on keys around the block size
for (const n of [0, 1, 63, 64, 65, 200]) {
  const k = Array.from({ length: n }, (_, i) => (i * 7 + 3) & 255)
  assert.equal(toHex(hmacSha256(k, EXAMPLE_MESSAGE)), createHmac("sha256", Buffer.from(k)).update(Buffer.from(EXAMPLE_MESSAGE)).digest("hex"), "key length " + n)
}

// the trace is the algorithm, step by step
const t = hmacTrace(EXAMPLE_KEY, EXAMPLE_MESSAGE)
assert.equal(t.block.length, 64)
assert.deepEqual(t.ipadKey.slice(0, 3), [EXAMPLE_KEY[0] ^ 0x36, EXAMPLE_KEY[1] ^ 0x36, EXAMPLE_KEY[2] ^ 0x36])
assert.equal(t.ipadKey[63], 0x36)
assert.equal(t.opadKey[63], 0x5c)
assert.deepEqual(t.tag, hmacSha256(EXAMPLE_KEY, EXAMPLE_MESSAGE))

// length extension forges the naive seal and cannot forge HMAC
const tag = naiveTag(EXAMPLE_KEY, EXAMPLE_MESSAGE)
const extra = fromText(FORGED_SUFFIX_TEXT)
const f = forgeNaive(tag, EXAMPLE_KEY.length, EXAMPLE_MESSAGE, extra)
assert.deepEqual(f.tag, naiveTag(EXAMPLE_KEY, f.message), "forged naive tag verifies")
assert.notDeepEqual(f.tag, hmacSha256(EXAMPLE_KEY, f.message), "same forged message does not verify under HMAC")
assert.notDeepEqual(suffixTag(EXAMPLE_KEY, EXAMPLE_MESSAGE), tag)

assert.ok(sameTag(tag, tag.slice()) && !sameTag(tag, sha256([1])) && !sameTag(tag, tag.slice(0, 31)))
console.log("hmac.check: ok")
console.log("naive tag ", toHex(tag))
console.log("hmac tag  ", toHex(hmacSha256(EXAMPLE_KEY, EXAMPLE_MESSAGE)))
console.log("forged msg", toHex(f.message), f.message.length)
console.log("forged tag", toHex(f.tag))
console.log("suffix tag", toHex(suffixTag(EXAMPLE_KEY, EXAMPLE_MESSAGE)))
console.log("inner     ", toHex(t.inner))
