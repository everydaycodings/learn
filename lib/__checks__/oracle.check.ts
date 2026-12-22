// Run: node lib/__checks__/oracle.check.ts
// AES-CBC is checked against NIST SP 800-38A F.2.1, and the lesson's two seal functions against node:crypto (OpenSSL).
import assert from "node:assert/strict"
import { createCipheriv, createHmac } from "node:crypto"
import { DAMAGE, IV, KEY, MAC_KEY, MESSAGE, SERVERS, blockTrace, checkPadding, failureReplies, fromText, open, padLength, seal, sealEtM, sealMtE, table, toHex, validChance, worstCase } from "../oracle.ts"

const hex = (h: string) => Array.from(Buffer.from(h, "hex"))
const node = (b: Buffer) => Array.from(b)

// --- published vector: NIST SP 800-38A, F.2.1 CBC-AES128.Encrypt, block 1 (https://csrc.nist.gov/pubs/sp/800/38/a/final)
const nistKey = hex("2b7e151628aed2a6abf7158809cf4f3c")
const nistIv = hex("000102030405060708090a0b0c0d0e0f")
const t = blockTrace(hex("7649abac8119b246cee98e9b12e9197d"), nistIv, nistKey)
assert.equal(toHex(t.p), "6bc1bee22e409f96e93d7e117393172a")
assert.equal(toHex(t.d), toHex(hex("6bc1bee22e409f96e93d7e117393172a").map((b, i) => b ^ nistIv[i])))

// --- padding (RFC 5652 section 6.3): always 1 to 16 bytes, even for a whole block
assert.deepEqual([0, 1, 14, 15, 16, 17].map(padLength), [16, 15, 2, 1, 16, 15])
assert.deepEqual(checkPadding([...Array(14).fill(65), 2, 2]), { ok: true, n: 2 })
assert.equal(checkPadding(Array(16).fill(16)).ok, true)
for (const bad of [[...Array(15).fill(65), 0], [...Array(15).fill(65), 17], [...Array(14).fill(65), 1, 2], [...Array(14).fill(65), 3, 3]]) assert.equal(checkPadding(bad).ok, false)
assert.equal(Math.round(1 / validChance()), 255)
// count by brute force on a smaller model: 2-byte blocks, valid endings are "x 1" (256 of them) and "2 2" (1)
const small = Array.from({ length: 65536 }, (_, i) => [i >> 8, i & 255]).filter((b) => checkPadding(b).ok).length
assert.equal(small, 257)

// --- the two seal functions against OpenSSL
const c = createCipheriv("aes-128-cbc", Buffer.from(KEY), Buffer.from(IV))
const nodeCt = node(Buffer.concat([c.update(Buffer.from(MESSAGE)), c.final()]))
assert.deepEqual(sealEtM().ct, nodeCt)
assert.deepEqual(sealEtM().tag, node(createHmac("sha256", Buffer.from(MAC_KEY)).update(Buffer.from([...IV, ...nodeCt])).digest()))
const mac = createHmac("sha256", Buffer.from(MAC_KEY)).update(Buffer.from(MESSAGE)).digest()
const c2 = createCipheriv("aes-128-cbc", Buffer.from(KEY), Buffer.from(IV))
assert.deepEqual(sealMtE().ct, node(Buffer.concat([c2.update(Buffer.concat([Buffer.from(MESSAGE), mac])), c2.final()])))
assert.equal(MESSAGE.length, 14)
assert.equal(sealMtE().ct.length, 48)
assert.equal(sealEtM().ct.length, 16)

// --- servers: untouched message opens, and what each server says to each damaged message
for (const s of SERVERS) assert.equal(open(s.id, seal(s.id)).reply, "ok")
const rows = table()
const col = (id: string) => rows.map((r) => r.replies[SERVERS.findIndex((s) => s.id === id)].reply)
if (process.env.SHOW) for (const r of rows) console.log(r.damage.id.padEnd(12), r.replies.map((x) => `${x.reply} [${x.steps.join(",")}]`).join(" | "))
assert.deepEqual(failureReplies("etm"), ["invalid message"])
assert.deepEqual(failureReplies("same"), ["invalid message"])
assert.equal(failureReplies("split").length, 3) // bad padding, bad mac, bad length: the leak
assert.deepEqual(col("split"), ["ok", "bad mac", "bad padding", "bad padding", "bad length", "bad length"])
assert.equal(DAMAGE.length, 6)
// the one-message server still does different work: a padding failure stops before the MAC step
const same = rows.map((r) => r.replies[1].steps.join(","))
assert.notEqual(same[1], same[2])
// encrypt-then-MAC never decrypts a damaged message
for (const r of rows.slice(1)) assert.ok(!r.replies[2].steps.includes("decrypt"), r.damage.id)
assert.equal(worstCase(1), 4096)
assert.equal(worstCase(3), 12288)
assert.deepEqual(fromText("A"), [65])
console.log("oracle.check ok")
