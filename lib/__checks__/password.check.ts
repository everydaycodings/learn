// Run: node lib/__checks__/password.check.ts
// PBKDF2 and scrypt are checked against RFC 7914 section 11 and 12 test vectors and against node:crypto. SHA-1 against FIPS 180 "abc". Everything the lesson prints is pinned here.
import assert from "node:assert/strict"
import { createHash, pbkdf2Sync, scryptSync, timingSafeEqual } from "node:crypto"
import {
  ALPHABETS, BLOCKLIST, GPU, USERS, avgSeconds, bcryptSees, checkPolicy, fromHex, fromText, guessNumber, guessesPerSecond, humanTime, kAnon, loginMs, loginTime,
  gpuAdvantage, needsRehash, parseScrypt, pbkdf2, pbkdf2Block, roMix, roMixLean, sameBytes, scrypt, scryptRecord, searchSpace, sha1, toHex,
} from "../password.ts"

const t = fromText
// RFC 7914 section 11: PBKDF2-HMAC-SHA-256 ("passwd", "salt", c = 1, dkLen = 64)
assert.equal(toHex(pbkdf2(t("passwd"), t("salt"), 1, 64)), "55ac046e56e3089fec1691c22544b605f94185216dde0465e68b9d57c20dacbc49ca9cccf179b645991664b39d77ef317c71b845b1e30bd509112041d3a19783")
// and against the platform, around block boundaries and with long and empty inputs
for (const [pw, salt, c, n] of [["hunter2", "salt", 1, 32], ["hunter2", "salt", 2, 32], ["hunter2", "salt", 7, 33], ["x".repeat(100), "s", 3, 64], ["", "", 2, 20], ["Password", "NaCl", 100, 70]] as const)
  assert.equal(toHex(pbkdf2(t(pw), t(salt), c, n)), pbkdf2Sync(pw, salt, c, n, "sha256").toString("hex"), `${pw.slice(0, 8)} ${c} ${n}`)
// the block is the XOR of every U; the first U is HMAC(password, salt + 00000001)
const tr = pbkdf2Block(t("hunter2"), fromHex(USERS[0].salt), 4, 1, 4)
assert.equal(tr.us.length, 4)
assert.equal(toHex(tr.block), toHex(tr.us.reduce((a, u) => a.map((x, i) => x ^ u[i]))))

// RFC 7914 section 12: scrypt
assert.equal(toHex(scrypt([], [], 16, 1, 1, 64)), "77d6576238657b203b19ca42c18a0497f16b4844e3074ae8dfdffa3fede21442fcd0069ded0948f8326a753a0fc81f17e8d3e0fb2e0d3628cf35e20c38d18906")
assert.equal(toHex(scrypt(t("password"), t("NaCl"), 1024, 8, 16, 64)), "fdbabe1c9d3472007856e7190d01e9fe7c6ad7cbc8237830e77376634b3731622eaf30d92e22a3886ff109279d9830dac727afb94a83ee6d8360cbdfa2cc0640")
assert.equal(toHex(scrypt(t("pleaseletmein"), t("SodiumChloride"), 16384, 8, 1, 64)), "7023bdcb3afd7348461c06cd81fd38ebfda8fbba904f8e3ea9b543f6545da1f2d5432955613f0fcf62d49705242a9af9e61e85dc0d651e40dfcf017b45575887")
assert.equal(toHex(scrypt(t("hunter2"), fromHex(USERS[0].salt), 1024, 8, 1, 32)), scryptSync("hunter2", Buffer.from(USERS[0].salt, "hex"), 32, { N: 1024, r: 8, p: 1 }).toString("hex"))

// the memory figure: N = 16, r = 1 (the first RFC vector), real reads, and a lean attacker who gets the same answer for more time and less memory
const B = pbkdf2(t(""), t(""), 1, 128)
const full = roMix(B, 16, 1)
console.log("reads for N=16:", full.reads.join(" "))
assert.equal(full.table.length, 16)
assert.equal(full.reads.length, 16)
for (const k of [1, 2, 4, 8, 16]) {
  const lean = roMixLean(B, 16, 1, k)
  assert.equal(toHex(lean.out), toHex(full.out), `keep every ${k}th`)
  assert.equal(lean.stored, 16 / k)
  console.log(`keep every ${k}: stored ${lean.stored} of 16, BlockMix calls ${lean.calls} (full ${32})`)
}
assert.equal(roMixLean(B, 16, 1, 1).calls, 32)

// asking for 64 bytes costs two blocks, and the first 32 bytes are the same as asking for 32: an attacker can test a guess with block 1 only
assert.equal(toHex(pbkdf2(t("hunter2"), fromHex(USERS[0].salt), 3, 64)).slice(0, 64), toHex(pbkdf2(t("hunter2"), fromHex(USERS[0].salt), 3, 32)))

// SHA-1: FIPS 180 "abc", and the platform on more lengths
assert.equal(toHex(sha1(t("abc"))), "a9993e364706816aba3e25717850c26c9cd0d89d")
for (const n of [0, 1, 55, 56, 63, 64, 65, 200]) assert.equal(toHex(sha1(t("a".repeat(n)))), createHash("sha1").update("a".repeat(n)).digest("hex"))
// Pwned Passwords documents "password" as 5BAA6 + 1E4C9B93F3F0682250B6CF8331B7EE68FD8
assert.deepEqual(kAnon("password"), { prefix: "5BAA6", suffix: "1E4C9B93F3F0682250B6CF8331B7EE68FD8" })

// guess rates: the 4090 benchmark figures, and the scaling
assert.equal(guessesPerSecond("sha256", 1), 21_975_500_000)
assert.equal(Math.round(guessesPerSecond("pbkdf2", 600_000)), 14776)
assert.equal(guessesPerSecond("pbkdf2", 1000), GPU.pbkdf2)
assert.equal(guessesPerSecond("bcrypt", 5), 184_000)
assert.equal(guessesPerSecond("bcrypt", 10), 5750)
assert.equal(guessesPerSecond("scrypt", 14), GPU.scrypt)
assert.equal(Math.round(guessesPerSecond("scrypt", 17)), 891)
assert.equal(guessesPerSecond("sha256", 1, 100), 2_197_550_000_000)
assert.ok(Math.abs(loginMs("pbkdf2", 600_000) - 130.93) < 1e-9)
assert.equal(loginMs("bcrypt", 10), 84.79)
assert.equal(loginMs("bcrypt", 15), 2709.66)
assert.equal(loginMs("scrypt", 17), 428.51)
console.log("gpu advantage", (["sha256", "pbkdf2", "bcrypt", "scrypt"] as const).map((k) => `${k} ${Math.round(gpuAdvantage(k))}`).join(", "))

// times
assert.equal(avgSeconds(10, 4, 1000), 5)
assert.equal(searchSpace(26, 8), 208_827_064_576)
assert.equal(searchSpace(10, 4), 10_000)
assert.equal(ALPHABETS.map((a) => a.size).join(), "10,26,52,62,94")
assert.equal(humanTime(0.4), "under a second")
assert.equal(humanTime(59), "59 seconds")
assert.equal(humanTime(3600 * 36), "1.5 days")
assert.equal(humanTime(365 * 86400 * 2_000_000), "2 million years")
assert.equal(humanTime(1e30), "more than 10^22 years")

// records and rehash on login
const rec = scryptRecord({ ln: 12, r: 8, p: 1 }, [1, 2], [255])
assert.equal(rec, "$scrypt$ln=12,r=8,p=1$0102$ff")
assert.deepEqual(parseScrypt(rec), { params: { ln: 12, r: 8, p: 1 }, salt: [1, 2], hash: [255] })
assert.equal(parseScrypt("$scrypt$ln=x"), null)
assert.ok(needsRehash(rec, { ln: 14, r: 8, p: 1 }))
assert.ok(!needsRehash(rec, { ln: 12, r: 8, p: 1 }))
assert.ok(!needsRehash(rec, { ln: 10, r: 8, p: 1 }))
assert.ok(needsRehash("$s256$00$00", { ln: 12, r: 8, p: 1 }))

// constant-time compare agrees with the platform on equal and unequal inputs, and on lengths
for (const [a, b] of [[[1, 2, 3], [1, 2, 3]], [[1, 2, 3], [1, 2, 4]], [[1, 2, 3], [1, 2]], [[1, 2], [1, 2, 0]], [[], []]] as number[][][])
  assert.equal(sameBytes(a, b), a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b)))

// bcrypt only reads 72 bytes: measured with glibc crypt() $2b$ (the lesson says so). Here the helper keeps the first 72.
assert.equal(bcryptSees("a".repeat(80)).length, 72)
assert.equal(bcryptSees("é".repeat(40)).length, 72) // 40 characters, 80 bytes: cut in the middle of a character

// policy (NIST SP 800-63B-4 3.1.1.2): length counts code points, no composition rules, a blocklist
assert.equal(checkPolicy("correct horse battery"), "ok")
assert.equal(checkPolicy("Tr0ub4dor&3"), "too short: 11 of at least 15 characters")
assert.equal(checkPolicy("aaaaaaaaaaaaaaa"), "ok") // fifteen of the same letter passes: a length rule alone is not strength, the blocklist is what catches known passwords
assert.equal(checkPolicy("correct horse battery staple"), "on the blocklist of known passwords")
assert.equal(checkPolicy("ééééééééééééééé"), "ok") // 15 code points, 30 bytes
assert.ok(BLOCKLIST.includes("dragon"))

// login timing
assert.equal(loginTime(true, false, 100), 100.3)
assert.equal(loginTime(false, false, 100), 0.3)
assert.equal(loginTime(false, true, 100), 100.3)

// the running example's guess numbers, from the salting lesson
assert.equal(guessNumber("dragon"), 5)
assert.equal(guessNumber("hunter2"), 17)
assert.equal(guessNumber("2580"), 2605)
console.log("password lib ok")
