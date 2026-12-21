// Checks lib/hashsig.ts. Run: node lib/__checks__/hashsig.check.ts
// SHA-256 itself is checked in sha256.check (FIPS 180-4). Here: the signature schemes, the exact leak counts, and the published sizes.
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import {
  BITS, CLASSIC, HEIGHT, MESSAGE, SEED, SLH_SETS, bitString, buildTree, canForge, chain, checksumDigits, digestBits, forgeSig, forgeableCount, forsForgeLog2, grind, grindLog2,
  heldAt, known, knownCount, lamportKeygen, lamportSign, lamportSizes, lamportVerify, leafOf, newSigner, rootOf, secretOf, signNext, slhParts, toDigits, toHex, treeSigBytes,
  treeSign, treeTrace, treeVerify, wotsCost, wotsDigits, wotsKeygen, wotsLen, wotsSign, wotsVerify, type Signed,
} from "../hashsig.ts"
import { fromText } from "../sha256.ts"
import { leafHash, nodeHash, rootOf as merkleRoot } from "../merkle.ts"

const node = (s: string) => createHash("sha256").update(s).digest("hex")
const hex = (b: number[]) => toHex(b)

// --- derived values use plain SHA-256 ---------------------------------------------------------------------
assert.equal(hex(secretOf("a", 3, 4, 1)), createHash("sha256").update(Buffer.from([97, 3, 4, 1])).digest("hex"))
assert.equal(bitString(digestBits("abc", 16)), "1011101001111000") // SHA-256("abc") starts ba78 (FIPS 180-4 example)
assert.equal(bitString(digestBits(MESSAGE)), "01100101")
assert.equal(node(MESSAGE).slice(0, 2), "65")

// --- Lamport: sign, verify, and what must be refused ----------------------------------------------------------
const key = lamportKeygen()
const bits = digestBits(MESSAGE)
const sig = lamportSign(key.sk, bits)
assert.ok(lamportVerify(key.pk, bits, sig))
assert.equal(sig.length, BITS)
for (let i = 0; i < BITS; i++) assert.equal(hex(sig[i]), hex(key.sk[i][bits[i]]))
assert.ok(!lamportVerify(key.pk, digestBits("PAY BOB 6"), sig)) // digest 01010101 differs from 01100101
assert.ok(!lamportVerify(key.pk, bits, sig.slice(1))) // short signature
assert.ok(!lamportVerify(key.pk, bits, [])) // empty signature
assert.ok(!lamportVerify([], [], [])) // empty everything is not a valid signature
assert.ok(!lamportVerify(key.pk, bits, sig.map((s, i) => (i ? s : [...s, 0])))) // wrong length value
assert.ok(!lamportVerify(key.pk, [...bits.slice(1), 2], sig)) // a "bit" that is not 0 or 1
assert.equal(hex(key.pk[0][0]).slice(0, 6), "43ffff")
// A different seed or a different leaf is a different key.
assert.notEqual(hex(lamportKeygen("other").pk[0][0]), hex(key.pk[0][0]))
assert.notEqual(hex(lamportKeygen(SEED, 1).pk[0][0]), hex(key.pk[0][0]))
// The full-size key: 256 pairs of 32 bytes, signature 8192 bytes, public key 16384 bytes.
const full = lamportKeygen(SEED, 0, 256)
const fb = digestBits(MESSAGE, 256)
assert.ok(lamportVerify(full.pk, fb, lamportSign(full.sk, fb)))
assert.deepEqual(lamportSizes(256), { secrets: 512, secretKey: 16384, publicKey: 16384, signature: 8192 })
assert.equal(lamportSign(full.sk, fb).flat().length, 8192)

// --- exact leak counts -------------------------------------------------------------------------------------------
const second = "PAY EVE 500"
const signed = (m: string): Signed => { const b = digestBits(m); return { message: m, bits: b, sig: lamportSign(key.sk, b) } }
const two = [signed(MESSAGE), signed(second)]
const k2 = known(two)
// 01100101 and 10101111 differ in 4 places: 8 + 4 = 12 secrets known, and 2^4 = 16 digests can be signed.
assert.equal(bitString(digestBits(second)), "10101111")
assert.equal(knownCount(k2), 12)
assert.equal(forgeableCount(k2), 16)
// Brute force over all 256 digests agrees with the formula, for one, two and three signatures.
const all = Array.from({ length: 256 }, (_, v) => Array.from({ length: 8 }, (_, i) => (v >> (7 - i)) & 1))
for (const set of [[MESSAGE], [MESSAGE, second], [MESSAGE, second, "PAY BOB 6"]]) {
  const kn = known(set.map(signed))
  assert.equal(all.filter((b) => canForge(kn, b)).length, forgeableCount(kn))
}
assert.equal(forgeableCount(known([signed(MESSAGE)])), 1) // one signature signs exactly one digest
// Every forged signature really verifies, and the attacker never used the secret key.
const forged = grind("PAY MALLORY 500", k2)!
assert.equal(forged.message, "PAY MALLORY 500 #11")
const fsig = forgeSig(two, digestBits(forged.message))!
assert.ok(lamportVerify(key.pk, digestBits(forged.message), fsig))
assert.equal(forgeSig(two, digestBits("PAY BOB 6")), null) // 01010101 is not covered by two signatures
// One signature: grinding needs a message with the same digest, which takes 99 tries here.
assert.equal(grind("PAY MALLORY 500", known([signed(MESSAGE)]))!.tries, 99)
// Averaged over every pair of 8-bit digests, the signable fraction is (3/4)^8, exactly as grindLog2 says.
let total = 0
for (const a of all) for (const b of all) total += 2 ** a.filter((x, i) => x !== b[i]).length
assert.ok(Math.abs(total / 256 ** 3 - 0.75 ** 8) < 1e-12)
assert.ok(Math.abs(grindLog2(8, 2) - -8 * Math.log2(0.75)) < 1e-12)
assert.equal(Math.round(grindLog2(256, 2)), 106)
assert.equal(grindLog2(256, 1), 256)
assert.equal(Math.round(grindLog2(256, 4)), 24)
assert.ok(grindLog2(256, 8) < 2)

// --- Winternitz chains ---------------------------------------------------------------------------------------------
// RFC 8554 Table 1 (LM-OTS, n = 32): w = 1, 2, 4, 8 bits gives p = 265, 133, 67, 34 chains and signatures of 8516, 4292, 2180, 1124 bytes (4 + 32 (1 + p)).
for (const [lg, p, bytes] of [[1, 265, 8516], [2, 133, 4292], [4, 67, 2180], [8, 34, 1124]]) {
  assert.equal(wotsLen(256, 2 ** lg).len, p)
  assert.equal(4 + 32 * (1 + p), bytes)
}
// RFC 8391 Table (WOTSP-SHA2_256): n = 32, w = 16, len = 67.
assert.deepEqual(wotsLen(256, 16), { len1: 64, len2: 3, len: 67 })
assert.equal(wotsCost(256, 16).signatureBytes, 2144)
assert.equal(wotsCost(256, 16).keygenHashes, 1005)
assert.equal(chain([1, 2, 3], 0).length, 3)
assert.equal(hex(chain(fromText("x"), 2)), createHash("sha256").update(createHash("sha256").update("x").digest()).digest("hex"))
// The toy: 8 bits in base 16 are two digits, 6 and 5, and the checksum is (15 - 6) + (15 - 5) = 19 = 0x13.
assert.deepEqual(toDigits(bits, 16), [6, 5])
assert.deepEqual(checksumDigits([6, 5], 16, 2), [1, 3])
assert.deepEqual(wotsDigits(bits, 16), [6, 5, 1, 3])
const wk = wotsKeygen(SEED, 0, 8, 16)
const wd = wotsDigits(bits, 16)
const wsig = wotsSign(wk, wd)
assert.ok(wotsVerify(wk.pk, wd, wsig, 16))
assert.ok(!wotsVerify(wk.pk, wotsDigits(digestBits("PAY BOB 6"), 16), wsig, 16))
assert.ok(!wotsVerify(wk.pk, wd, [], 16))
// Why the checksum: hashing a revealed value forward claims a bigger digit. Find a message whose plain digits are both at least ours.
const bigger = Array.from({ length: 5000 }, (_, i) => `PAY BOB ${i + 6}`).find((m) => toDigits(digestBits(m), 16).every((d, i) => d >= [6, 5][i]))!
const up = toDigits(digestBits(bigger), 16)
const plainForge = wsig.slice(0, 2).map((s, i) => chain(s, up[i] - [6, 5][i]))
assert.ok(wotsVerify(wk.pk.slice(0, 2), up, plainForge, 16), "without a checksum the forward-hashed signature is accepted")
const withSum = wotsDigits(digestBits(bigger), 16)
const forgedFull = wsig.map((s, i) => (i < 2 ? plainForge[i] : s)) // the checksum digits would have to go backwards
assert.ok(!wotsVerify(wk.pk, withSum, forgedFull, 16), "with a checksum it is refused")

// --- the tree of one-time keys -----------------------------------------------------------------------------------------
const tree = buildTree()
const root = rootOf(tree)
assert.equal(tree.levels.map((l) => l.length).join(), "4,2,1")
assert.equal(hex(root).slice(0, 16), "56308edf5dbc2949")
// It is the same tree as the Merkle lesson's (RFC 9162): the leaves are H(0x00 || data), the pairs H(0x01 || left || right).
assert.equal(hex(tree.levels[0][0]), leafHash(tree.keys[0].pk.flat(2)))
assert.equal(hex(root), merkleRoot(tree.levels[0].map(hex)))
assert.equal(hex(tree.levels[1][0]), nodeHash(hex(tree.levels[0][0]), hex(tree.levels[0][1])))
for (let i = 0; i < 4; i++) {
  const s = treeSign(tree, i, MESSAGE)
  assert.ok(treeVerify(root, HEIGHT, MESSAGE, s), `leaf ${i}`)
  assert.equal(hex(treeTrace(s).at(-1)!), hex(root))
  assert.ok(!treeVerify(root, HEIGHT, "PAY BOB 6", s))
}
const s1 = treeSign(tree, 1, MESSAGE)
assert.ok(!treeVerify(root, HEIGHT, MESSAGE, { ...s1, index: 0 })) // claiming another leaf: wrong side at the first step
assert.ok(!treeVerify(root, HEIGHT, MESSAGE, { ...s1, index: -1 }))
assert.ok(!treeVerify(root, HEIGHT, MESSAGE, { ...s1, index: 4 }))
assert.ok(!treeVerify(root, HEIGHT, MESSAGE, { ...s1, index: 1.5 }))
assert.ok(!treeVerify(root, HEIGHT, MESSAGE, { ...s1, path: [] })) // a path of zero hashes
assert.ok(!treeVerify(root, HEIGHT, MESSAGE, { ...s1, path: s1.path.slice(1) }))
assert.ok(!treeVerify(root, HEIGHT, MESSAGE, { ...s1, path: [...s1.path, s1.path[0]] }))
assert.ok(!treeVerify(root, HEIGHT, MESSAGE, { ...s1, path: [s1.path[0], s1.path[1].map((x, i) => (i ? x : x ^ 1))] }))
assert.ok(!treeVerify(root, HEIGHT, MESSAGE, { ...s1, pk: [] }))
assert.ok(!treeVerify(root, HEIGHT, MESSAGE, { ...s1, sig: [] }))
// A signature from some other key pair does not verify under this root.
assert.ok(!treeVerify(rootOf(buildTree("other")), HEIGHT, MESSAGE, s1))
// A whole one-time key that is not in the tree is refused, even though its own signature is fine.
const rogue = lamportKeygen("mallory", 0)
const rb = digestBits(MESSAGE)
assert.ok(!treeVerify(root, HEIGHT, MESSAGE, { index: 0, sig: lamportSign(rogue.sk, rb), pk: rogue.pk, path: s1.path }))
assert.equal(leafOf(tree.keys[2].pk).length, 32)

// --- the signer's counter, and what a restored backup does ---------------------------------------------------------------
let signer = newSigner(tree)
for (const m of ["PAY BOB 5", "PAY BOB 6", "PAY BOB 7", "PAY BOB 8"]) signer = signNext(signer, m)
assert.deepEqual(signer.issued.map((x) => x.index), [0, 1, 2, 3])
assert.equal(signNext(signer, "one too many").issued.length, 4) // every key is used: no fifth signature
// Restore the counter from a backup taken at the start, and sign something else: leaf 0 is used twice.
let restored = { ...newSigner(tree) }
restored = signNext(restored, MESSAGE)
restored = { ...restored, next: 0 }
restored = signNext(restored, second)
assert.deepEqual(restored.issued.map((x) => x.index), [0, 0])
assert.ok(restored.issued.every((x) => treeVerify(root, HEIGHT, x.message, x.sig))) // both are valid signatures, which is the danger
const held = heldAt(restored, 0)
const kk = known(held)
assert.equal(forgeableCount(kk), 16)
const g = grind("PAY MALLORY 500", kk)!
const fsg = forgeSig(held, digestBits(g.message))!
assert.ok(treeVerify(root, HEIGHT, g.message, { ...restored.issued[0].sig, sig: fsg })) // a signature for a message the owner never signed
// Used once per leaf, no forgery from one signature's secrets alone gets past with a message that differs in a covered bit.
assert.equal(forgeSig(heldAt(signer, 0), digestBits("PAY BOB 6")), null)
// Sizes at full strength: 256-bit digest, 1024 keys.
assert.equal(treeSigBytes(256, 10), 24896)
assert.equal(treeSigBytes(8, 2), 8 * 32 + 16 * 32 + 64)

// --- SLH-DSA sizes -----------------------------------------------------------------------------------------------------------
// Source: FIPS 205 (August 2024), Table 2: n, h, d, h', a, k, lg w, m, security category, pk bytes, sig bytes. The 'name' is shown without SHA2/SHAKE (same sizes).
const TABLE2: [string, number[]][] = [
  ["SLH-DSA-128s", [16, 63, 7, 9, 12, 14, 4, 30, 1, 32, 7856]],
  ["SLH-DSA-128f", [16, 66, 22, 3, 6, 33, 4, 34, 1, 32, 17088]],
  ["SLH-DSA-192s", [24, 63, 7, 9, 14, 17, 4, 39, 3, 48, 16224]],
  ["SLH-DSA-192f", [24, 66, 22, 3, 8, 33, 4, 42, 3, 48, 35664]],
  ["SLH-DSA-256s", [32, 64, 8, 8, 14, 22, 4, 47, 5, 64, 29792]],
  ["SLH-DSA-256f", [32, 68, 17, 4, 9, 35, 4, 49, 5, 64, 49856]],
]
assert.equal(SLH_SETS.length, TABLE2.length)
for (const [p, [name, row]] of SLH_SETS.map((p, i) => [p, TABLE2[i]] as const)) {
  assert.equal(p.name, name)
  assert.deepEqual([p.n, p.h, p.d, p.hPrime, p.a, p.k, p.lgw, p.m, p.category, p.pk, p.sig], row, name)
  const parts = slhParts(p)
  assert.equal(parts.random + parts.fors + parts.hypertree, p.sig)
}
assert.deepEqual(slhParts(SLH_SETS[0]), { random: 16, fors: 14 * 13 * 16, hypertree: (63 + 7 * 35) * 16 })
// WOTS+ in SLH-DSA has len = 2n + 3 chains (w = 16): 35 for n = 16, which is wotsLen(8n, 16) = 32 + 3.
assert.equal(wotsLen(8 * 16, 16).len, 35)
assert.deepEqual(CLASSIC, [{ name: "Ed25519", pk: 32, sig: 64 }, { name: "RSA-2048", pk: 256, sig: 256 }])

// --- FORS: how fast a few-time key wears out -------------------------------------------------------------------------------------
// Exact check on a tiny case: k = 2 trees of 2^2 = 4 leaves, u = 2 signatures that each reveal one random leaf per tree.
{
  const a = 2, kTrees = 2, u = 2, leaves = 4
  let sum = 0, n = 0
  const picks = Array.from({ length: leaves ** kTrees }, (_, v) => [v % leaves, Math.floor(v / leaves)])
  for (const s1 of picks) for (const s2 of picks) {
    let covered = 0
    for (const m of picks) if (m.every((leaf, t) => leaf === s1[t] || leaf === s2[t])) covered++
    sum += covered / picks.length; n++
  }
  assert.ok(Math.abs(Math.log2(sum / n) - forsForgeLog2(a, kTrees, u)) < 1e-9)
}
assert.equal(Math.round(forsForgeLog2(12, 14, 1)), -168)
assert.equal(Math.round(forsForgeLog2(12, 14, 2)), -154)
assert.equal(Math.round(forsForgeLog2(12, 14, 8)), -126)
console.log("hashsig ok")
