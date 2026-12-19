// Run: node lib/__checks__/aes.check.ts  (FIPS-197 Appendix B and C.1)
import assert from "node:assert/strict"
import { EXAMPLE, SBOX, encrypt, encryptVariant, followIndex, expandKey, parseBlock, toHex, trace } from "../aes.ts"

assert.equal(SBOX[0x53], 0xed)
const k = parseBlock(EXAMPLE.key)!
assert.equal(toHex(encrypt(parseBlock(EXAMPLE.plaintext)!, k)), EXAMPLE.ciphertext)
assert.equal(toHex(expandKey(k)[10]), "13111d7fe3944a17f307a78b4d2b30c5")
// Appendix B
const kb = parseBlock("2b7e151628aed2a6abf7158809cf4f3c")!
const t = trace(parseBlock("3243f6a8885a308d313198a2e0370734")!, kb)
assert.equal(toHex(t.find((s) => s.op === "sub-bytes" && s.round === 1)!.state), "d42711aee0bf98f1b8b45de51e415230")
assert.equal(toHex(t.at(-1)!.state), "3925841d02dc09fbdc118597196a0b32")
assert.equal(parseBlock("Two One Nine Two")!.length, 16)
assert.equal(parseBlock("short"), null)
// variants
const pt = parseBlock(EXAMPLE.plaintext)!
assert.deepEqual(encryptVariant(pt, k), encrypt(pt, k))
const flip = pt.slice(); flip[0] ^= 0x80
const noShift = encryptVariant(pt, k, { skipShiftRows: true }), noShift2 = encryptVariant(flip, k, { skipShiftRows: true })
assert.ok(noShift.every((b, i) => i < 4 || b === noShift2[i]))
assert.ok(noShift.some((b, i) => i < 4 && b !== noShift2[i]))
assert.equal(followIndex(0, 5), 0)
assert.equal(followIndex(5, 1), 1)
const E = (x: number[]) => encryptVariant(x, k, { skipSubBytes: true }), a = pt, b = k
assert.deepEqual(E(a.map((v, i) => v ^ b[i])).map((v, i) => v ^ E(a.map(() => 0))[i]), E(a).map((v, i) => v ^ E(b)[i]))
console.log("aes ok")
