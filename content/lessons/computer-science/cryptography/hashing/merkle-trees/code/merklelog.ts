// An append-only log kept as a Merkle tree: inclusion proofs, consistency proofs, and what the checks refuse. Node built-ins only.
// The tree and both checks follow RFC 9162 section 2.1 (the same tree as RFC 6962). Hashes are written as hex text.
import { createHash } from "node:crypto"

const TEXTS = ["alpha", "bravo", "charlie", "delta", "echo", "foxtrot", "golf", "hotel", "india", "juliet", "kilo"] // a.txt to k.txt

// @step tree
const sha = (...parts: Buffer[]) => createHash("sha256").update(Buffer.concat(parts)).digest("hex")
const hexBytes = (h: string) => Buffer.from(h, "hex")
const leafHash = (data: Buffer) => sha(Buffer.from([0x00]), data) // @note The 00 tag marks a file.
const nodeHash = (l: string, r: string) => sha(Buffer.from([0x01]), hexBytes(l), hexBytes(r)) // @note The 01 tag marks a pair.
const split = (n: number) => { let k = 1; while (k * 2 < n) k *= 2; return k } // @note The largest power of two below n.
const root = (hs: string[]): string => (hs.length === 1 ? hs[0] : nodeHash(root(hs.slice(0, split(hs.length))), root(hs.slice(split(hs.length)))))
// @end

// @step inclusion
function inclusionPath(m: number, hs: string[]): string[] {
  if (hs.length === 1) return []
  const k = split(hs.length)
  return m < k ? [...inclusionPath(m, hs.slice(0, k)), root(hs.slice(k))] : [...inclusionPath(m - k, hs.slice(k)), root(hs.slice(0, k))] // @note Only hashes travel. Which side each one is on is worked out from the index and the size.
}

function verifyInclusion(index: number, size: number, leaf: string, path: string[], trusted: string): boolean {
  if (index < 0 || index >= size) return false // @note A position outside the log is refused before any hashing.
  let fn = index, sn = size - 1, r = leaf // @note fn follows the leaf's position, sn follows the last leaf's. They show the side at each level.
  for (const p of path) {
    if (sn === 0) return false // @note The proof has more hashes than the tree is tall.
    if (fn & 1 || fn === sn) {
      r = nodeHash(p, r) // @note The sibling is on the left. (When fn equals sn, the sibling is a hash of a smaller left part.)
      while (!(fn & 1) && fn !== 0) { fn >>= 1; sn >>= 1 } // @note Skip the levels where this branch had no sibling at all.
    } else r = nodeHash(r, p)
    fn >>= 1; sn >>= 1
  }
  return sn === 0 && r === trusted // @note The proof must use up exactly the right number of hashes, and reach the trusted root.
}
// @end

// @step consistency
function consistencyProof(m: number, hs: string[]): string[] {
  const sub = (m: number, hs: string[], known: boolean): string[] => {
    if (m === hs.length) return known ? [] : [root(hs)]
    const k = split(hs.length)
    return m <= k ? [...sub(m, hs.slice(0, k), known), root(hs.slice(k))] : [...sub(m - k, hs.slice(k), false), root(hs.slice(0, k))] // @note The old tree is either the left part of the new one, or its left part plus something inside the right part.
  }
  return sub(m, hs, true)
}

function verifyConsistency(first: number, second: number, firstRoot: string, secondRoot: string, proof: string[]): boolean {
  if (!(first > 0 && first < second) || proof.length === 0) return false
  const path = (first & (first - 1)) === 0 ? [firstRoot, ...proof] : proof // @note When the old size is a power of two, the old root is itself one of the nodes.
  let fn = first - 1, sn = second - 1
  while (fn & 1) { fn >>= 1; sn >>= 1 }
  let fr = path[0], sr = path[0] // @note Rebuild BOTH roots from the same hashes: the old one and the new one.
  for (const c of path.slice(1)) {
    if (sn === 0) return false
    if (fn & 1 || fn === sn) {
      fr = nodeHash(c, fr); sr = nodeHash(c, sr)
      while (!(fn & 1) && fn !== 0) { fn >>= 1; sn >>= 1 }
    } else sr = nodeHash(sr, c)
    fn >>= 1; sn >>= 1
  }
  return fr === firstRoot && sr === secondRoot && sn === 0 // @note Both rebuilt roots must match the heads we hold, and the proof must be used up.
}
// @end

const leaves = TEXTS.map((t) => leafHash(Buffer.from(t)))
const head5 = root(leaves.slice(0, 5)) // @note A head is what we saved when the log had that many entries.
const head8 = root(leaves.slice(0, 8))
const head11 = root(leaves)
const word = (b: boolean) => (b ? "accepted" : "refused")
console.log("head at 5 entries  :", head5)
console.log("head at 8 entries  :", head8)
console.log("head at 11 entries :", head11)
const p2 = inclusionPath(2, leaves)
const p10 = inclusionPath(10, leaves)
console.log(`c.txt in 11 : proof length ${p2.length}, ${word(verifyInclusion(2, 11, leaves[2], p2, head11))}`)
console.log(`k.txt in 11 : proof length ${p10.length}, ${word(verifyInclusion(10, 11, leaves[10], p10, head11))}`)
const c58 = consistencyProof(5, leaves.slice(0, 8))
const c811 = consistencyProof(8, leaves)
console.log(`5 -> 8      : proof length ${c58.length}, ${word(verifyConsistency(5, 8, head5, head8, c58))}`)
console.log(`8 -> 11     : proof length ${c811.length}, ${word(verifyConsistency(8, 11, head8, head11, c811))}`)

// @step attacks
console.log("attacks")
const forged = leafHash(Buffer.from("charlie!"))
console.log("  edited file charlie!         :", word(verifyInclusion(2, 11, forged, p2, head11)))
console.log("  real file at index 3         :", word(verifyInclusion(3, 11, leaves[2], p2, head11)))
console.log("  index 11 in a log of 11      :", word(verifyInclusion(11, 11, leaves[10], p10, head11)))
console.log("  one hash cut from the proof  :", word(verifyInclusion(2, 11, leaves[2], p2.slice(1), head11)))
console.log("  one hash added to the proof  :", word(verifyInclusion(2, 11, leaves[2], [...p2, leaves[0]], head11)))
const inner = Buffer.concat([hexBytes(root(leaves.slice(0, 2))), hexBytes(root(leaves.slice(2, 4)))]) // @note 64 bytes: the two children of the node above leaves 0 to 3.
console.log("  two child hashes as a file   :", word(verifyInclusion(0, 11, leafHash(inner), [root(leaves.slice(4, 8)), root(leaves.slice(8))], head11)))
const evil = [...leaves]; evil[2] = leafHash(Buffer.from("evil"))
console.log("  evil.txt with its own root   :", word(verifyInclusion(2, 11, evil[2], inclusionPath(2, evil), head11))) // @note We check against OUR saved head. The root that arrives with the proof is never used.
const rewritten = [...leaves]; rewritten[0] = leafHash(Buffer.from("alpha!"))
console.log("  history rewritten (a.txt)    :", word(verifyConsistency(8, 11, head8, root(rewritten), consistencyProof(8, rewritten))))
console.log("  [a,b,c] and [a,b,c,c]        :", root(leaves.slice(0, 3)) === root([...leaves.slice(0, 3), leaves[2]]) ? "same root" : "different roots")
// @end
