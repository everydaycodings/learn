// A tiny blockchain: blocks linked by hashes, a Merkle root of transactions, proof of work, and a checker. Node built-ins only.
// Each block's hash is SHA-256 of "previous hash | Merkle root | nonce". A block counts only if its hash starts with K zero bits.
import { createHash } from "node:crypto"

const K = 8 // difficulty: the hash must start with 8 zero bits, two hex zeros
const ZERO = "0".repeat(64)
const TXS = [
  ["alice pays bob 5", "bob pays carol 2"],
  ["carol pays dave 1"],
  ["dave pays alice 1", "alice pays erin 3"],
  ["erin pays bob 2"],
]
type Block = [string, string[], number] // previous hash, transactions, nonce

// @step hash
const sha = (text: string) => createHash("sha256").update(text).digest("hex")

function zeroBits(h: string): number {
  let n = 0
  for (const c of h) {
    const v = parseInt(c, 16)
    if (v === 0) n += 4 // @note A hex zero is four zero bits.
    else return n + 4 - v.toString(2).length // @note Inside the first other digit, count the zeros in front of its first 1.
  }
  return n
}

function merkleRoot(txs: string[]): string {
  if (txs.length === 0) return sha("") // @note An empty block still has a root, so the checker never crashes on it.
  let level = txs.map(sha)
  while (level.length > 1) {
    if (level.length % 2) level.push(level[level.length - 1]) // @note A lone last hash is paired with itself.
    const next: string[] = []
    for (let i = 0; i < level.length; i += 2) next.push(sha(level[i] + level[i + 1]))
    level = next
  }
  return level[0]
}

const blockHash = (prev: string, txs: string[], nonce: number) => sha(`${prev}|${merkleRoot(txs)}|${nonce}`) // @note Three things go in: the link, the transactions (as one root) and the nonce.
// @end

// @step mine
function mine(prev: string, txs: string[], k: number): number {
  let nonce = 0
  while (zeroBits(blockHash(prev, txs, nonce)) < k) nonce++ // @note No shortcut exists: try the next number. On average 2 to the power k tries.
  return nonce
}
// @end

// @step verify
function firstBad(blocks: Block[], k: number): string {
  for (let i = 0; i < blocks.length; i++) {
    const [prev, txs, nonce] = blocks[i]
    const before = i === 0 ? ZERO : blockHash(...blocks[i - 1])
    if (prev !== before) return `block ${i + 1} (link)` // @note This block points at a hash that is not the block before it.
    if (zeroBits(blockHash(prev, txs, nonce)) < k) return `block ${i + 1} (work)` // @note The block's own hash does not start with k zero bits. k comes from the checker, never from the block.
  }
  return "none"
}
// @end

// @step run
const blocks: Block[] = []
const tries: number[] = []
let prev = ZERO
TXS.forEach((txs, i) => {
  const nonce = mine(prev, txs, K)
  blocks.push([prev, txs, nonce])
  prev = blockHash(prev, txs, nonce)
  tries.push(nonce + 1)
  console.log(`block ${i + 1}: nonce ${nonce}, hash ${prev.slice(0, 12)}, tries ${nonce + 1}`)
})
console.log("first bad block, as mined          :", firstBad(blocks, K))

const edited = ["carol pays dave 100"]
const forged: Block[] = [blocks[0], [blocks[1][0], edited, blocks[1][2]], ...blocks.slice(2)]
console.log("block 2 edited, nonce kept         :", firstBad(forged, K))

const first = blockHash(...blocks[0])
const alone: Block[] = [blocks[0], [first, edited, mine(first, edited, K)], ...blocks.slice(2)]
console.log("block 2 mined again, rest kept     :", firstBad(alone, K))

const relinked: Block[] = [blocks[0]] // fix every link but do no work
prev = first
for (const [txs, nonce] of [[edited, blocks[1][2]], ...blocks.slice(2).map((b) => [b[1], b[2]])] as [string[], number][]) {
  relinked.push([prev, txs, nonce])
  prev = blockHash(prev, txs, nonce)
}
console.log("links fixed, no work done          :", firstBad(relinked, K))
console.log("same chain, checker told K = 0     :", firstBad(relinked, 0), "(so never read K from the block)")

const redo: Block[] = [blocks[0]]
let spent = 0
prev = first
for (const txs of [edited, ...TXS.slice(2)]) {
  const nonce = mine(prev, txs, K)
  redo.push([prev, txs, nonce])
  prev = blockHash(prev, txs, nonce)
  spent += nonce + 1
}
console.log(`blocks 2 to 4 mined again          : ${firstBad(redo, K)}, ${spent} tries (the honest blocks 2 to 4 took ${tries.slice(1).reduce((a, b) => a + b, 0)})`)
console.log("empty list of blocks               :", firstBad([], K))
// @end
