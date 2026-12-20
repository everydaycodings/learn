// Run: node lib/__checks__/merkle.check.ts
// SHA-256 itself is checked in sha256.check (FIPS 180-4 vectors). Here the tree is checked against the Certificate Transparency
// project's published test data, and the lesson's own numbers are pinned.
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import {
  ATTACKS, EMPTY_ROOT, FILES, LEAVES, LEVELS, MORE_FILES, ROOT, bitcoinMutated, bitcoinRoot, consistencyProof, cost, fromHex, fromText, labRun, leafHash, leafHashes,
  levels, maxProofLength, nodeHash, proof, proofLength, rootOf, short, split, toHex, treeOf, verifyConsistency, verifyInclusion, verifySides, verifyTrace, world,
} from "../merkle.ts"

const node = (b: Buffer) => createHash("sha256").update(b).digest("hex")
const hex = (h: string) => Array.from(Buffer.from(h, "hex"))

// --- published vectors -------------------------------------------------------------------------------------
// Source: google/certificate-transparency, cpp/merkletree/merkle_tree_test.cc (kInputs, kSHA256Roots, kSHA256Paths, kSHA256Proofs),
// opened at https://raw.githubusercontent.com/google/certificate-transparency/master/cpp/merkletree/merkle_tree_test.cc
// Hash functions from transparency-dev/merkle, rfc6962/rfc6962_test.go (empty root, empty leaf, "L123456", "N123" + "N456").
assert.equal(EMPTY_ROOT, "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855")
assert.equal(leafHash([]), "6e340b9cffb37a989ca544e6bb780a2c78901d3fb33738768511a30617afa01d")
assert.equal(leafHash(fromText("L123456")), "395aa064aa4c29f7010acfe3f25db9485bbd4b91897b6ad7ad547639252b4d56")
const n123 = toHex(fromText("N123")) // nodeHash takes hex, so the 4-byte test strings are written as hex first
assert.equal(nodeHash(n123, toHex(fromText("N456"))), "aa217fe888e47007fa15edab33c2b492a722cb106c64667fc2b044444de66bbb")

const CT_INPUTS = ["", "00", "10", "2021", "3031", "40414243", "5051525354555657", "606162636465666768696a6b6c6d6e6f"]
const CT_ROOTS = [
  "6e340b9cffb37a989ca544e6bb780a2c78901d3fb33738768511a30617afa01d",
  "fac54203e7cc696cf0dfcb42c92a1d9dbaf70ad9e621f4bd8d98662f00e3c125",
  "aeb6bcfe274b70a14fb067a5e5578264db0fa9b51af5e0ba159158f329e06e77",
  "d37ee418976dd95753c1c73862b9398fa2a2cf9b4ff0fdfe8b30cd95209614b7",
  "4e3bbb1f7b478dcfe71fb631631519a3bca12c9aefca1612bfce4c13a86264d4",
  "76e67dadbcdf1e10e1b74ddc608abd2f98dfb16fbce75277b5232a127f2087ef",
  "ddb89be403809e325750d3d263cd78929c2942b7942a34b77e122c9594a74c8c",
  "5dc9da79a70659a9ad559cb701ded9a2ab9d823aad2f4960cfe370eff4604328",
]
const ctLeaves = CT_INPUTS.map((h) => leafHash(hex(h)))
CT_ROOTS.forEach((want, i) => assert.equal(rootOf(ctLeaves.slice(0, i + 1)), want, `root of the first ${i + 1} CT leaves`))
// the same roots from the level-by-level version the exercises use
CT_ROOTS.forEach((want, i) => assert.equal(levels(ctLeaves.slice(0, i + 1)).at(-1)![0], want))

// The C++ test counts leaves from 1: "leaf 1" is index 0 here.
const path = (leaf1: number, n: number) => proof(leaf1 - 1, ctLeaves.slice(0, n)).map((s) => s.hash)
assert.deepEqual(path(1, 1), [])
assert.deepEqual(path(1, 8), [
  "96a296d224f285c67bee93c30f8a309157f0daa35dc5b87e410b78630a09cfc7",
  "5f083f0a1a33ca076a95279832580db3e0ef4584bdff1f54c8a360f50de3031e",
  "6b47aaf29ee3c2af9af889bc1fb9254dabd31177f16232dd6aab035ca39bf6e4",
])
assert.deepEqual(path(6, 8), [
  "bc1a0643b12e4d2d7c77918f44e0f4f79a838b6cf9ec5b5c283e1f4d88599e6b",
  "ca854ea128ed050b41b35ffc1b87b8eb2bde461e9e3b5596ece6b9d5975a0ae0",
  "d37ee418976dd95753c1c73862b9398fa2a2cf9b4ff0fdfe8b30cd95209614b7",
])
assert.deepEqual(path(3, 3), ["fac54203e7cc696cf0dfcb42c92a1d9dbaf70ad9e621f4bd8d98662f00e3c125"])
assert.deepEqual(path(2, 5), [
  "6e340b9cffb37a989ca544e6bb780a2c78901d3fb33738768511a30617afa01d",
  "5f083f0a1a33ca076a95279832580db3e0ef4584bdff1f54c8a360f50de3031e",
  "bc1a0643b12e4d2d7c77918f44e0f4f79a838b6cf9ec5b5c283e1f4d88599e6b",
])
const cons = (m: number, n: number) => consistencyProof(m, ctLeaves.slice(0, n))
assert.deepEqual(cons(1, 8), [
  "96a296d224f285c67bee93c30f8a309157f0daa35dc5b87e410b78630a09cfc7",
  "5f083f0a1a33ca076a95279832580db3e0ef4584bdff1f54c8a360f50de3031e",
  "6b47aaf29ee3c2af9af889bc1fb9254dabd31177f16232dd6aab035ca39bf6e4",
])
assert.deepEqual(cons(6, 8), [
  "0ebc5d3437fbe2db158b9f126a1d118e308181031d0a949f8dededebc558ef6a",
  "ca854ea128ed050b41b35ffc1b87b8eb2bde461e9e3b5596ece6b9d5975a0ae0",
  "d37ee418976dd95753c1c73862b9398fa2a2cf9b4ff0fdfe8b30cd95209614b7",
])
assert.deepEqual(cons(2, 5), [
  "5f083f0a1a33ca076a95279832580db3e0ef4584bdff1f54c8a360f50de3031e",
  "bc1a0643b12e4d2d7c77918f44e0f4f79a838b6cf9ec5b5c283e1f4d88599e6b",
])
assert.deepEqual(cons(1, 1), consistencyProof(1, ctLeaves.slice(0, 1)))
assert.equal(cons(1, 1).length, 0)
// and the verifier accepts each of them, with the roots from the same table
assert.ok(verifyConsistency(1, 8, CT_ROOTS[0], CT_ROOTS[7], cons(1, 8)))
assert.ok(verifyConsistency(6, 8, CT_ROOTS[5], CT_ROOTS[7], cons(6, 8)))
assert.ok(verifyConsistency(2, 5, CT_ROOTS[1], CT_ROOTS[4], cons(2, 5)))

// --- the tree is the same however it is built, for every size ----------------------------------------------
const many = Array.from({ length: 70 }, (_, i) => leafHash(fromText(`entry ${i}`)))
for (let n = 1; n <= 70; n++) {
  const hs = many.slice(0, n)
  const root = rootOf(hs)
  assert.equal(levels(hs).at(-1)![0], root, `carrying the odd hash up equals the RFC split, n=${n}`)
  for (let m = 0; m < n; m++) {
    const steps = proof(m, hs)
    assert.equal(steps.length, proofLength(m, n))
    assert.ok(steps.length <= maxProofLength(n))
    assert.ok(verifySides(hs[m], steps, root), `sides ${m}/${n}`)
    assert.ok(verifyInclusion(m, n, hs[m], steps.map((s) => s.hash), root), `rfc ${m}/${n}`)
    // a proof with a hash added or removed is refused by the RFC verifier, which knows the size
    assert.ok(!verifyInclusion(m, n, hs[m], [...steps.map((s) => s.hash), leafHash(fromText("fake"))], root))
    if (steps.length) assert.ok(!verifyInclusion(m, n, hs[m], steps.slice(1).map((s) => s.hash), root))
    assert.ok(!verifyInclusion(-1, n, hs[n - 1], proof(n - 1, hs).map((s) => s.hash), root), "a negative position is refused")
    if (n > 1) assert.ok(!verifyInclusion(m, n, leafHash(fromText("fake")), steps.map((s) => s.hash), root))
  }
  assert.ok(!verifyInclusion(n, n, hs[0], proof(0, hs).map((s) => s.hash), root)) // index at or past the end
  for (let m = 1; m < n; m++) {
    const cp = consistencyProof(m, hs)
    assert.ok(cp.length <= maxProofLength(n) + 1)
    assert.ok(verifyConsistency(m, n, rootOf(hs.slice(0, m)), root, cp), `consistency ${m}->${n}`)
    assert.ok(!verifyConsistency(m, n, rootOf(hs.slice(0, m)), leafHash(fromText("fake")), cp))
    assert.ok(!verifyConsistency(m, n, leafHash(fromText("fake")), root, cp))
  }
}
assert.ok(!verifyConsistency(3, 3, many[0], many[0], []))

// --- the running example ---------------------------------------------------------------------------------
assert.equal(FILES.length, 8)
assert.equal(LEAVES[2], node(Buffer.concat([Buffer.from([0]), Buffer.from("charlie")])))
assert.equal(LEVELS[1][0], node(Buffer.concat([Buffer.from([1]), Buffer.from(LEAVES[0], "hex"), Buffer.from(LEAVES[1], "hex")])))
assert.deepEqual(LEVELS.map((l) => l.length), [8, 4, 2, 1])
assert.equal(ROOT, rootOf(LEAVES))
// 15 hashes are shown as 6 characters each, and no two of them start the same
const all = LEVELS.flat()
assert.equal(new Set(all.map(short)).size, 15)
const proofC = proof(2, LEAVES)
assert.deepEqual(proofC.map((s) => s.side), ["right", "left", "right"])
assert.deepEqual(proofC.map((s) => s.hash), [LEAVES[3], LEVELS[1][0], LEVELS[2][1]])
assert.deepEqual(verifyTrace(LEAVES[2], proofC), [LEAVES[2], LEVELS[1][1], LEVELS[2][0], ROOT])

// --- sizes -----------------------------------------------------------------------------------------------
assert.deepEqual([8, 1000, 1_000_000, 1_000_000_000].map(maxProofLength), [3, 10, 20, 30])
assert.equal(cost(1_000_000).proofBytes, 640)
assert.equal(cost(1_000_000).listBytes, 32_000_000)
assert.equal(cost(1_000_000_000).proofBytes, 960)
assert.equal(2 ** 29 < 1_000_000_000 && 1_000_000_000 <= 2 ** 30, true)
assert.equal(proofLength(0, 1000), 10) // the longest ones
assert.equal(proofLength(999, 1000), 8) // the last leaf of 1,000 sits higher in the tree

// --- an odd number of leaves -------------------------------------------------------------------------------
assert.deepEqual([2, 3, 4, 5, 8, 9].map(split), [1, 2, 2, 4, 4, 8])
const [a, b, c] = LEAVES
// RFC 9162: [a,b,c] and [a,b,c,c] are different lists with different roots
assert.notEqual(rootOf([a, b, c]), rootOf([a, b, c, c]))
// Bitcoin pairs the last hash with itself, so the two lists have one root (CVE-2012-2459)
assert.equal(bitcoinRoot([a, b, c]), bitcoinRoot([a, b, c, c]))
assert.ok(!bitcoinMutated([a, b, c]) && bitcoinMutated([a, b, c, c]))
// the same on six and eight, as in Bitcoin Core's own comment: [1,2,3,4,5,6] and [1,2,3,4,5,6,5,6]
assert.equal(bitcoinRoot(LEAVES.slice(0, 6)), bitcoinRoot([...LEAVES.slice(0, 6), LEAVES[4], LEAVES[5]]))
assert.ok(bitcoinMutated([...LEAVES.slice(0, 6), LEAVES[4], LEAVES[5]]))
assert.notEqual(rootOf(LEAVES.slice(0, 6)), rootOf([...LEAVES.slice(0, 6), LEAVES[4], LEAVES[5]]))

// --- without the tag bytes -----------------------------------------------------------------------------------
const plain = world(false)
const tagged = world(true)
assert.equal(tagged.root, ROOT)
assert.notEqual(plain.root, ROOT)
// the two children of an inner node, written one after the other, hash to that node: a 64-byte "file" that is really an inner node
const twoHashes = [...fromHex(plain.levels[1][0]), ...fromHex(plain.levels[1][1])]
assert.equal(twoHashes.length, 64)
assert.equal(leafHash(twoHashes, false), plain.levels[2][0])
assert.notEqual(leafHash(twoHashes, true), tagged.levels[2][0])

// --- the lab: which check stops which attack --------------------------------------------------------------------
const cfgs = [false, true].flatMap((prefix) => [false, true].flatMap((exact) => [false, true].map((trusted) => ({ prefix, exact, trusted }))))
const stopped = (id: string) => cfgs.filter((c) => !labRun(c, id as never).accepted)
// with every check on, nothing gets through; with none on, everything does
for (const t of ATTACKS) {
  assert.ok(labRun({ prefix: true, exact: true, trusted: true }, t.id).accepted === false, t.id)
  assert.ok(labRun({ prefix: false, exact: false, trusted: false }, t.id).accepted === true, t.id)
}
const only = (prefix: boolean, exact: boolean, trusted: boolean) => ATTACKS.filter((t) => !labRun({ prefix, exact, trusted }, t.id).accepted).map((t) => t.id)
assert.deepEqual(only(true, false, false), ["fakeFile"]) // tag bytes stop the fake file and nothing else
assert.deepEqual(only(false, true, false), ["fakeFile", "nodeAsLeaf", "wrongIndex"]) // an exact proof length from the index and size stops three
assert.deepEqual(only(false, false, true), ["ownRoot"]) // a root from a trusted place stops one
assert.equal(stopped("ownRoot").every((c) => c.trusted), true)
assert.equal(stopped("nodeAsLeaf").every((c) => c.exact), true)
assert.equal(stopped("wrongIndex").every((c) => c.exact), true)
assert.equal(stopped("fakeFile").every((c) => c.prefix || c.exact), true)

// --- a log that grows --------------------------------------------------------------------------------------------
const eleven = leafHashes([...FILES, ...MORE_FILES].map((f) => f.text))
assert.deepEqual(eleven.slice(0, 8), LEAVES)
const head8 = rootOf(eleven.slice(0, 8))
const head11 = rootOf(eleven)
assert.equal(head8, ROOT)
assert.ok(verifyConsistency(8, 11, head8, head11, consistencyProof(8, eleven)))
// a log that quietly changed c.txt cannot show consistency with the head it signed earlier
const rewritten = [...eleven]
rewritten[2] = leafHash(fromText("charlie!"))
assert.ok(!verifyConsistency(8, 11, head8, rootOf(rewritten), consistencyProof(8, rewritten)))
assert.ok(verifyInclusion(10, 11, eleven[10], proof(10, eleven).map((s) => s.hash), head11))
assert.equal(proofLength(10, 11), 2)
assert.equal(consistencyProof(8, eleven).length, 1)

// the root does not commit to the size: the left-most leaf of 3 has the same proof shape in a tree of 4, so a size sent beside the root can lie
const three = many.slice(0, 3)
const p0 = proof(0, three).map((s) => s.hash)
assert.ok(verifyInclusion(0, 3, three[0], p0, rootOf(three)) && verifyInclusion(0, 4, three[0], p0, rootOf(three)))
assert.ok(!verifyInclusion(2, 4, three[2], proof(2, three).map((s) => s.hash), rootOf(three))) // but not for every leaf

// a leaf that is guessable can be confirmed from its sibling hash in a proof, unless a salt is added
assert.equal(proofC[0].hash, leafHash(fromText("delta")))
assert.notEqual(proofC[0].hash, leafHash([...fromText("salt:"), ...fromText("delta")]))

// the drawing's tree is the same tree
const t8 = treeOf(LEAVES)
assert.equal(t8.hash, ROOT)
assert.equal(t8.height, 3)
assert.equal(treeOf(LEAVES.slice(0, 5)).hash, rootOf(LEAVES.slice(0, 5)))
assert.equal(treeOf(LEAVES.slice(0, 5)).kids![1].height, 0) // the fifth leaf hangs straight off the root
assert.equal(treeOf([a, b, c], "duplicate").hash, bitcoinRoot([a, b, c]))
assert.equal(treeOf([a, b, c, c], "duplicate").hash, bitcoinRoot([a, b, c]))
assert.equal(treeOf([a, b, c], "duplicate").kids![1].kids![1].copy, true)
// every hash that the lesson prints in six characters is distinct within its own figure
for (const hs of [eleven, [...LEVELS.flat()], [a, b, c], [a, b, c, c]]) assert.equal(new Set(hs.map(short)).size, new Set(hs).size)

console.log("merkle ok")
