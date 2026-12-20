// Checks lib/kdf.ts against RFC 5869 appendix A (SHA-256 test cases 1 to 3) and node:crypto's HKDF, then the claims the lesson makes.
import assert from "node:assert/strict"
import { createHmac, hkdfSync } from "node:crypto"
import {
  FILE_SALTS, LABELS, MAIN_KEY, MAX_LEN, SALT, SECRET, blocksNeeded, expand, expandTrace, extract, fileKey, fromHex, fromText, hkdf,
  joinLen, joinPlain, sessionKeys, toHex, bitDiff,
} from "../kdf.ts"

const hex = fromHex
const rep = (b: number, n: number) => new Array<number>(n).fill(b)
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i)

// RFC 5869 appendix A: [ikm, salt, info, L, PRK, OKM]
const cases: [number[], number[], number[], number, string, string][] = [
  [rep(0x0b, 22), hex("000102030405060708090a0b0c"), hex("f0f1f2f3f4f5f6f7f8f9"), 42,
    "077709362c2e32df0ddc3f0dc47bba6390b6c73bb50f9c3122ec844ad7c2b3e5", "3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865"],
  [range(0x00, 0x4f), range(0x60, 0xaf), range(0xb0, 0xff), 82,
    "06a6b88c5853361a06104c9ceb35b45cef760014904671014a193f40c15fc244",
    "b11e398dc80327a1c8e7f78c596a49344f012eda2d4efad8a050cc4c19afa97c59045a99cac7827271cb41c65e590e09da3275600c2f09b8367793a9aca3db71cc30c58179ec3e87c14c01d5c1f3434f1d87"],
  [rep(0x0b, 22), [], [], 42,
    "19ef24a32c717b167f33a91d6f648bdf96596776afdb6377ac434c1c293ccb04", "8da4e775a563c18f715f802a063c5a31b8a11f5c5ee1879ec3454e5f3c738d2d9d201395faa4b61a96c8"],
]
cases.forEach(([ikm, salt, info, L, prk, okm], i) => {
  assert.equal(toHex(extract(salt, ikm)), prk, `rfc5869 case ${i + 1} PRK`)
  assert.equal(toHex(hkdf(ikm, salt, info, L)), okm, `rfc5869 case ${i + 1} OKM`)
})

// the platform agrees, at lengths around every block edge and at the limit
const node = (ikm: number[], salt: number[], info: number[], L: number) => Buffer.from(hkdfSync("sha256", Buffer.from(ikm), Buffer.from(salt), Buffer.from(info), L)).toString("hex")
for (const L of [1, 31, 32, 33, 64, 65, 100, 8159, 8160]) {
  assert.equal(toHex(hkdf(SECRET, SALT, fromText("x"), L)), node(SECRET, SALT, fromText("x"), L), `length ${L}`)
}
assert.equal(toHex(hkdf(SECRET, [], [], 42)), node(SECRET, [], [], 42), "no salt, no info")
assert.throws(() => hkdf(SECRET, SALT, [], MAX_LEN + 1), RangeError)
assert.equal(MAX_LEN, 8160)
assert.deepEqual([0, 1, 32, 33, 8160, 8161].map(blocksNeeded), [0, 1, 1, 2, 255, -1])

// Extract is one HMAC. No salt is the same as 32 zero bytes, and HMAC pads a short key with zeros, so a salt that differs only by trailing zero bytes gives the same PRK.
assert.equal(toHex(extract(SALT, SECRET)), createHmac("sha256", Buffer.from(SALT)).update(Buffer.from(SECRET)).digest("hex"))
assert.equal(toHex(extract([], SECRET)), toHex(extract(rep(0, 32), SECRET)))
assert.equal(toHex(extract([...SALT, 0], SECRET)), toHex(extract(SALT, SECRET)))
assert.notEqual(toHex(extract([...SALT, 1], SECRET)), toHex(extract(SALT, SECRET)))

// Expand: each block feeds the next, a short output is the start of a longer one, and the last block is cut.
const prk = extract(SALT, SECRET)
const tr = expandTrace(prk, fromText("x"), 70)
assert.equal(tr.blocks.length, 3)
assert.deepEqual(tr.blocks[1].input, [...tr.blocks[0].out, ...fromText("x"), 2])
assert.deepEqual(tr.blocks[0].input, [...fromText("x"), 1])
assert.equal(tr.okm.length, 70)
assert.deepEqual(expand(prk, fromText("x"), 16), expand(prk, fromText("x"), 32).slice(0, 16), "16 bytes are the first half of 32")
assert.deepEqual(expand(prk, fromText("x"), 32), expand(prk, fromText("x"), 70).slice(0, 32))
assert.notDeepEqual(expand(prk, fromText("x"), 32), expand(prk, fromText("y"), 32))

// the running example
const k = sessionKeys()
assert.equal(SECRET.length, 32)
assert.equal(toHex(k.prk), "2f28524127d96a420b724da068215fe8009b195c3ddc1db1c6b5c7d0486a191b")
assert.equal(toHex(k.c2s), "20b37be953069924be4e297b292600a412af54d6d4f1423ec261cc418be33889")
assert.equal(toHex(k.s2c), "ae07c27d54bba4a8e66e8e773cdf00e62dca3ff27cf5d13c85e60a8047b53b13")
assert.equal(toHex(k.nonce), "0e642530b5f54082b348cd50")
assert.equal(toHex(k.c2s), node(SECRET, SALT, fromText(LABELS.c2s), 32))
assert.equal(toHex(k.nonce), node(SECRET, SALT, fromText(LABELS.nonce), 12))
assert.equal(new Set([toHex(k.c2s), toHex(k.s2c), toHex(k.nonce.concat(k.nonce).slice(0, 32))]).size, 3)

// one flipped bit of the secret changes every key; counts used in the lesson
const flipped = SECRET.slice(); flipped[0] ^= 1
const f = sessionKeys(flipped)
assert.deepEqual([bitDiff(k.prk, f.prk), bitDiff(k.c2s, f.c2s), bitDiff(k.s2c, f.s2c), bitDiff(k.nonce, f.nonce)], [135, 123, 124, 42])
// a different salt changes every key too
const g = sessionKeys(SECRET, fromText("salt-other"))
assert.ok(g.c2s.some((x, i) => x !== k.c2s[i]) && g.s2c.some((x, i) => x !== k.s2c[i]))
// a different label changes only its own key
const h = sessionKeys(SECRET, SALT, { ...LABELS, c2s: "example v2 client to server key" })
assert.notEqual(toHex(h.c2s), toHex(k.c2s))
assert.equal(toHex(h.s2c), toHex(k.s2c))
assert.equal(toHex(h.nonce), toHex(k.nonce))

// joining a label and data: the plain join collides, the length-prefixed join does not
assert.deepEqual(joinPlain("mail", "box7"), joinPlain("mailbox", "7"))
assert.equal(toHex(joinPlain("mail", "box7")), "6d61696c626f7837")
assert.notDeepEqual(joinLen("mail", "box7"), joinLen("mailbox", "7"))
assert.equal(toHex(hkdf(SECRET, SALT, joinPlain("mail", "box7"), 32)), toHex(hkdf(SECRET, SALT, joinPlain("mailbox", "7"), 32)))
assert.notEqual(toHex(hkdf(SECRET, SALT, joinLen("mail", "box7"), 32)), toHex(hkdf(SECRET, SALT, joinLen("mailbox", "7"), 32)))
// no two pairs of short parts collide when joined with lengths: all splits of one string
const word = "abcdefgh"
const seen = new Set<string>()
for (let i = 0; i <= word.length; i++) seen.add(toHex(joinLen(word.slice(0, i), word.slice(i))))
assert.equal(seen.size, word.length + 1)

// per-file keys: same main key, different salts, different keys; same salt, same key
assert.equal(toHex(fileKey(MAIN_KEY, FILE_SALTS.a)), "11ce62cbec25fbacc85f37acde567a9ca9f8792d8380ba11ee1eea70c8801bb8")
assert.equal(toHex(fileKey(MAIN_KEY, FILE_SALTS.b)), "690d381e994843fda77941fda5fd6f0a9e08b3b74e523401fd3a95d3008e5e57")
assert.equal(MAIN_KEY.length, 32)
console.log("kdf: ok")
