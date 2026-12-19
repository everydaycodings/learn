// Run: node lib/__checks__/modes.check.ts  (NIST SP 800-38A F.1/F.2/F.5, GCM spec test cases 2-4, node:crypto cross-check)
import assert from "node:assert/strict"
import { createCipheriv, createDecipheriv } from "node:crypto"
import { DEMO, cbc, cbcDecrypt, ctr, decryptBlock, ecb, ecbDecrypt, gcm, gcmOpen, pad, toHex } from "../modes.ts"

const b = (hex: string) => Array.from(Buffer.from(hex, "hex"))
const key = b("2b7e151628aed2a6abf7158809cf4f3c")
const pt = b("6bc1bee22e409f96e93d7e117393172aae2d8a571e03ac9c9eb76fac45af8e5130c81c46a35ce411e5fbc1191a0a52eff69f2445df4f9b17ad2b417be66c3710")

const ECB = "3ad77bb40d7a3660a89ecaf32466ef97f5d3d58503b9699de785895a96fdbaaf43b1cd7f598ece23881b00e3ed0306887b0c785e27e8ad3f8223207104725dd4"
assert.equal(toHex(ecb(pt, key)), ECB)
assert.deepEqual(ecbDecrypt(b(ECB), key), pt)
const iv = b("000102030405060708090a0b0c0d0e0f")
const CBC = "7649abac8119b246cee98e9b12e9197d5086cb9b507219ee95db113a917678b273bed6b8e3c1743b7116e69e222295163ff1caa1681fac09120eca307586e1a7"
assert.equal(toHex(cbc(pt, key, iv)), CBC)
assert.deepEqual(cbcDecrypt(b(CBC), key, iv), pt)
assert.deepEqual(decryptBlock(b("3ad77bb40d7a3660a89ecaf32466ef97"), key), pt.slice(0, 16))
// F.5.1 uses a 16-byte initial counter block f0f1...ff: nonce f0..fb, counter fcfdfeff
const CTR = "874d6191b620e3261bef6864990db6ce9806f66b7970fdff8617187bb9fffdff5ae4df3edbd5d35e5b4f09020db03eab1e031dda2fbe03d1792170a0f3009cee"
assert.equal(toHex(ctr(pt, key, b("f0f1f2f3f4f5f6f7f8f9fafb"), 0xfcfdfeff)), CTR)
assert.deepEqual(ctr(b(CTR), key, b("f0f1f2f3f4f5f6f7f8f9fafb"), 0xfcfdfeff), pt)
assert.equal(pad(b("aabb")).length, 16)
assert.equal(pad(Array(16).fill(1)).length, 32)

// GCM spec (McGrew & Viega) test cases 1-4
const k0 = Array(16).fill(0), n0 = Array(12).fill(0)
let r = gcm([], k0, n0)
assert.equal(toHex(r.tag), "58e2fccefa7e3061367f1d57a4e7455a")
r = gcm(Array(16).fill(0), k0, n0)
assert.equal(toHex(r.ct), "0388dace60b6a392f328c2b971b2fe78")
assert.equal(toHex(r.tag), "ab6e47d42cec13bdf53a67b21257bddf")
const k3 = b("feffe9928665731c6d6a8f9467308308"), n3 = b("cafebabefacedbaddecaf888")
const p3 = b("d9313225f88406e5a55909c5aff5269a86a7a9531534f7da2e4c303d8a318a721c3c0c95956809532fcf0e2449a6b525b16aedf5aa0de657ba637b391aafd255")
r = gcm(p3, k3, n3)
assert.equal(toHex(r.ct), "42831ec2217774244b7221b784d0d49ce3aa212f2c02a4e035c17e2329aca12e21d514b25466931c7d8f6a5aac84aa051ba30b396a0aac973d58e091473f5985")
assert.equal(toHex(r.tag), "4d5c2af327cd64a62cf35abd2ba6fab4")
const p4 = p3.slice(0, 60), a4 = b("feedfacedeadbeeffeedfacedeadbeefabaddad2")
r = gcm(p4, k3, n3, a4)
assert.equal(toHex(r.ct), "42831ec2217774244b7221b784d0d49ce3aa212f2c02a4e035c17e2329aca12e21d514b25466931c7d8f6a5aac84aa051ba30b396a0aac973d58e091")
assert.equal(toHex(r.tag), "5bc94fbc3221a5db94fae95ae7121a47")
assert.deepEqual(gcmOpen(r.ct, r.tag, k3, n3, a4), p4)

// tamper, wrong AAD, wrong tag length all give null
const bad = r.ct.slice(); bad[0] ^= 1
assert.equal(gcmOpen(bad, r.tag, k3, n3, a4), null)
assert.equal(gcmOpen(r.ct, r.tag, k3, n3, a4.slice(1)), null)
assert.equal(gcmOpen(r.ct, r.tag.slice(0, 8), k3, n3, a4), null)

// DEMO against node:crypto
const dk = Buffer.from(DEMO.key), dt = Buffer.from(DEMO.text)
assert.equal(dt.length, 48)
const node = (alg: string, ivb: Buffer | null) => { const c = createCipheriv(alg, dk, ivb); c.setAutoPadding(false); return Buffer.concat([c.update(dt), c.final()]).toString("hex") }
const hx = (x: number[]) => toHex(x)
assert.equal(hx(ecb(Array.from(dt), DEMO.key)), node("aes-128-ecb", null))
assert.equal(hx(cbc(Array.from(dt), DEMO.key, DEMO.iv)), node("aes-128-cbc", Buffer.from(DEMO.iv)))
assert.equal(hx(ctr(Array.from(dt), DEMO.key, DEMO.nonce)), node("aes-128-ctr", Buffer.from([...DEMO.nonce, 0, 0, 0, 1])))
assert.equal(hx(ecb(Array.from(dt), DEMO.key)).slice(0, 32), hx(ecb(Array.from(dt), DEMO.key)).slice(32, 64)) // the ECB tell
const g = gcm(Array.from(dt), DEMO.key, DEMO.nonce)
const c = createCipheriv("aes-128-gcm", dk, Buffer.from(DEMO.nonce))
assert.equal(hx(g.ct), Buffer.concat([c.update(dt), c.final()]).toString("hex"))
assert.equal(hx(g.tag), c.getAuthTag().toString("hex"))
const d = createDecipheriv("aes-128-gcm", dk, Buffer.from(DEMO.nonce)); d.setAuthTag(Buffer.from(g.tag))
assert.equal(Buffer.concat([d.update(Buffer.from(g.ct)), d.final()]).toString(), DEMO.text)
console.log("modes ok")
