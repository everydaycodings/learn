// Run: node lib/__checks__/apikey.check.ts
// CRC-32 is checked against the standard check value for "123456789", 0xCBF43926 (the CRC catalogue, https://reveng.sourceforge.io/crc-catalogue/all.htm, entry CRC-32/ISO-HDLC),
// and against Node's own zlib.crc32. SHA-256 is checked against FIPS 180-4 / NIST's example for "abc", and against node:crypto. The rest pins this lesson's own numbers.
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { crc32 as zcrc } from "node:zlib"
import { KeyStore, accepted, crc32, crcHex, forgeFromRow, hashSecret, hex, makeKey, parseKey, pretend, sameText, scan, scanBare, yearsToTry } from "../apikey.ts"

// --- checksum ---
assert.equal(crc32("123456789"), 0xcbf43926)
assert.equal(crc32(""), 0)
for (const s of ["exa_live_a1b2c3d4", "hello", "\u00e9"]) assert.equal(crc32(s), zcrc(s))
assert.equal(crcHex("a"), "e8b7be43")

// --- hash ---
assert.equal(hashSecret("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
assert.equal(hashSecret("x".repeat(40)), createHash("sha256").update("x".repeat(40)).digest("hex"))

// --- making and reading ---
const p1 = pretend(1)
assert.equal(p1.id.length, 4)
assert.equal(p1.secret.length, 20)
const KEY = makeKey("live", p1.id, p1.secret)
console.log("KEY", KEY, KEY.length)
assert.equal(KEY.length, 67) // 3 + 1 + 4 + 1 + 8 + 1 + 40 + 1 + 8
const got = parseKey(KEY)
assert.ok(got.ok)
if (got.ok) {
  assert.equal(got.env, "live")
  assert.equal(got.id, hex(p1.id))
  assert.equal(got.secret, hex(p1.secret))
  assert.equal(got.check, crcHex(KEY.slice(0, KEY.lastIndexOf("_"))))
}
assert.deepEqual(parseKey(""), { ok: false, why: "empty" })
assert.deepEqual(parseKey(null), { ok: false, why: "empty" })
assert.deepEqual(parseKey(5), { ok: false, why: "shape" })
for (const bad of ["x", KEY.slice(1), KEY + "0", KEY.toUpperCase(), KEY.replace("live", "prod"), KEY.replace(/_/g, "-"), "constructor", "exa_live_" + "0".repeat(8) + "_" + "0".repeat(40)]) assert.equal(parseKey(bad).ok, false, bad)
// one changed character in any hex position breaks the checksum (CRC-32 catches every single-character change)
for (let i = 0; i < KEY.length; i++) {
  if (KEY[i] === "_" || i < 9) continue
  const c = KEY[i] === "0" ? "1" : "0"
  const typo = KEY.slice(0, i) + c + KEY.slice(i + 1)
  assert.deepEqual(parseKey(typo), { ok: false, why: "checksum" }, `position ${i}`)
}
// the env is covered by the checksum: live to test fails the checksum
assert.deepEqual(parseKey(KEY.replace("live", "test")), { ok: false, why: "checksum" })
// two neighbouring characters swapped: CRC-32 catches every change inside a burst of 32 bits (4 characters), so every swap of different characters fails
let swaps = 0
for (let i = 9; i < KEY.length - 1; i++) {
  if (KEY[i] === KEY[i + 1] || KEY[i] === "_" || KEY[i + 1] === "_") continue
  const s = KEY.slice(0, i) + KEY[i + 1] + KEY[i] + KEY.slice(i + 2)
  assert.deepEqual(parseKey(s), { ok: false, why: "checksum" }, `swap ${i}`)
  swaps++
}
assert.ok(swaps > 40)

// --- the store ---
{
  const s = new KeyStore()
  const key = s.issue("billing-report", "live", p1.id, p1.secret, ["invoices:read"], 0)
  assert.equal(key, KEY)
  const row = [...s.rows.values()][0]
  assert.equal(row.hash, hashSecret(hex(p1.secret)))
  assert.equal(JSON.stringify([...s.rows.values()]).includes(hex(p1.secret)), false) // the secret is nowhere in the store
  assert.equal(JSON.stringify([...s.rows.values()]).includes(key), false)
  assert.deepEqual(s.verify(key, 10, "invoices:read"), { ok: true, why: "ok", label: "billing-report", scopes: ["invoices:read"] })
  assert.equal(row.lastUsed, 10)
  assert.equal(s.verify(key, 11, "invoices:write").why, "scope")
  assert.equal(row.lastUsed, 10) // a refused request does not count as a use
  assert.equal(s.verify("", 11).why, "empty")
  assert.equal(s.verify("exa_live_", 11).why, "shape")
  const l0 = s.lookups
  assert.equal(s.verify(KEY.slice(0, -1) + (KEY.endsWith("0") ? "1" : "0"), 12).why, "checksum")
  assert.equal(s.lookups, l0) // a typo never reaches the table
  const other = makeKey("live", pretend(2).id, pretend(2).secret)
  assert.equal(s.verify(other, 12).why, "unknown")
  const wrong = makeKey("live", p1.id, pretend(2).secret) // right id, wrong secret, valid checksum
  assert.equal(s.verify(wrong, 12).why, "wrong")
  assert.equal(s.verify(forgeFromRow(row), 12).why, "wrong") // the hash typed as a key does not work
  assert.equal(parseKey(forgeFromRow(row)).ok, true) // ... though its checksum fits: a checksum is not a defence
  s.expireAt(row.id, 100)
  assert.equal(s.verify(key, 99).ok, true)
  assert.equal(s.verify(key, 100).why, "expired")
  s.expireAt(row.id, 1000)
  assert.equal(s.revoke(row.id), true)
  assert.equal(s.verify(key, 20).why, "revoked")
  assert.equal(s.verify(wrong, 20).why, "wrong") // a wrong secret is not told that the key is revoked
  assert.equal(s.revoke("00000000"), false)
}

// --- sameText ---
assert.equal(sameText("abc", "abc"), true)
assert.equal(sameText("abc", "abd"), false)
assert.equal(sameText("abc", "ab"), false)
assert.equal(sameText("", ""), true)

// --- rotation ---
{
  const ks = [{ id: "old", from: 0, until: null as number | null, revoked: false }]
  assert.deepEqual(accepted(ks, 50), ["old"])
  ks.push({ id: "new", from: 100, until: null, revoked: false })
  assert.deepEqual(accepted(ks, 99), ["old"])
  assert.deepEqual(accepted(ks, 100), ["old", "new"]) // overlap
  ks[0].until = 200
  assert.deepEqual(accepted(ks, 199), ["old", "new"])
  assert.deepEqual(accepted(ks, 200), ["new"])
  ks[1].revoked = true
  assert.deepEqual(accepted(ks, 150), ["old"])
  assert.deepEqual(accepted([], 0), [])
}

// --- scanning ---
{
  const file = `API_URL = "https://api.example.com"\nAPI_KEY = "${KEY}"\n# built from commit 9fceb02d0ae598e95dc970b74767f19372d61af8\n`
  const hits = scan(file)
  assert.deepEqual(hits, [{ line: 2, match: KEY, valid: true }])
  const typo = KEY.slice(0, -1) + (KEY.endsWith("0") ? "1" : "0")
  assert.equal(scan(typo)[0].valid, false)
  assert.equal(scan(`export ${hex(p1.secret)}`).length, 0) // no prefix: the scanner does not see it
  const bare = scanBare(`k = "${hex(p1.secret)}"\n# commit 9fceb02d0ae598e95dc970b74767f19372d61af8\n`)
  assert.equal(bare.length, 2) // the key and the commit id look the same
  assert.equal(hex(p1.secret).length, 40)
  assert.equal(scanBare(file).length, 1) // only the commit id; the prefixed key's secret is glued to underscores
}

// --- guessing ---
assert.equal(yearsToTry(160, 1e12).toExponential(1), "4.6e+28")
assert.ok(yearsToTry(24, 1e9) < 1e-6) // a 6-hex-character secret falls in about 17 milliseconds
console.log("years 2^160 @1e12/s", yearsToTry(160, 1e12), " 2^24 @1e9/s seconds", 2 ** 24 / 1e9, " 2^160", 2 ** 160)
console.log("ok")
