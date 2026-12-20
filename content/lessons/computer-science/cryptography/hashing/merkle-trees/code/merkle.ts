// A Merkle tree over eight small files: leaf hashes, pair hashes, the root, a proof for one file, and the check. Node built-ins only.
// Tree shape and tag bytes follow RFC 9162 section 2.1 (the same as RFC 6962). Hashes are written as hex text.
import { createHash } from "node:crypto"

const FILES = [["a.txt", "alpha"], ["b.txt", "bravo"], ["c.txt", "charlie"], ["d.txt", "delta"], ["e.txt", "echo"], ["f.txt", "foxtrot"], ["g.txt", "golf"], ["h.txt", "hotel"]]

// @step leaf
function leafHash(data: Buffer): string {
  return createHash("sha256").update(Buffer.from([0x00])).update(data).digest("hex") // @note The 00 tag goes in front, so a hashed file can never be mistaken for a hashed pair.
}
// @end

// @step node
function nodeHash(left: string, right: string): string {
  return createHash("sha256").update(Buffer.from([0x01])).update(Buffer.from(left, "hex")).update(Buffer.from(right, "hex")).digest("hex") // @note The 01 tag, then the two 32-byte hashes. Order matters: left first.
}
// @end

// @step root
function root(hashes: string[]): string {
  if (hashes.length === 1) return hashes[0] // @note One hash left: that is the root of a tree with one leaf.
  let k = 1
  while (k * 2 < hashes.length) k *= 2 // @note k is the largest power of two below the count. 8 leaves split 4 and 4, and 5 leaves split 4 and 1.
  return nodeHash(root(hashes.slice(0, k)), root(hashes.slice(k))) // @note Each side becomes one hash, and the two are paired.
}
// @end

// @step proof
type Step = { side: "left" | "right"; hash: string }
function proof(index: number, hashes: string[]): Step[] {
  if (hashes.length === 1) return [] // @note A single leaf needs no help: it is the root.
  let k = 1
  while (k * 2 < hashes.length) k *= 2
  return index < k
    ? [...proof(index, hashes.slice(0, k)), { side: "right", hash: root(hashes.slice(k)) }] // @note The leaf is in the left half, so the whole right half is folded into one hash and handed over.
    : [...proof(index - k, hashes.slice(k)), { side: "left", hash: root(hashes.slice(0, k)) }] // @note The leaf is in the right half, so the left half is handed over, and it sits on the left.
}
// @end

// @step verify
function verify(data: Buffer, steps: Step[], expected: string): boolean {
  let h = leafHash(data) // @note Start from the file itself, never from a hash the sender supplies.
  for (const s of steps) h = s.side === "left" ? nodeHash(s.hash, h) : nodeHash(h, s.hash) // @note Climb one level per step. The side says whether the sibling goes on the left or the right.
  return h === expected // @note The root must come from a place you trust, not from the sender of the proof.
}
// @end

const hashes = FILES.map(([, text]) => leafHash(Buffer.from(text)))
const top = root(hashes)
const yes = (b: boolean) => (b ? "accepted" : "rejected")
console.log("leaf c.txt       :", hashes[2])
console.log("pair a.txt+b.txt :", nodeHash(hashes[0], hashes[1]))
console.log("root of 8 files  :", top)
const steps = proof(2, hashes)
console.log(`proof for c.txt, index 2: ${steps.length} hashes, ${steps.length * 32} bytes`)
for (const s of steps) console.log(`  ${s.side.padEnd(5)} ${s.hash}`)
console.log("verify charlie   :", yes(verify(Buffer.from("charlie"), steps, top)))
console.log("verify charlie!  :", yes(verify(Buffer.from("charlie!"), steps, top)))
console.log("verify, sides swapped :", yes(verify(Buffer.from("charlie"), steps.map((s) => ({ ...s, side: s.side === "left" ? "right" : "left" })), top)))
console.log("root of 5 files  :", root(hashes.slice(0, 5)))
