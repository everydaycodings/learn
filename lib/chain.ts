// A tiny blockchain, written to be read. Every number in the blockchain lesson comes from here.
// Part 1: a toy chain with SHA-256 over text. Part 2: the real Bitcoin genesis block header. Part 3: the attacker's chance.
import { fromHex, fromText, sha256, toHex, type Bytes } from "./sha256.ts"

export type Hex = string
export const sha = (text: string): Hex => toHex(sha256(fromText(text)))
export const ZERO: Hex = "0".repeat(64)
export const short = (h: Hex) => h.slice(0, 6)

// --- the toy chain --------------------------------------------------------------------------------------
/** The difficulty of the running example: a block hash must start with this many zero bits (2 hex zeros). */
export const K = 8

/** Leading zero bits of a hash written as hex text. */
export function zeroBits(hex: Hex): number {
  let n = 0
  for (const c of hex) {
    const v = parseInt(c, 16)
    if (v === 0) n += 4
    else return n + 4 - v.toString(2).length
  }
  return n
}

/** The Merkle root of a list of transactions: hash each one, then hash neighbours (as text) until one is left. A lone last hash is paired with itself. */
export function merkleRoot(txs: string[]): Hex {
  let level = txs.map(sha)
  if (level.length === 0) return sha("")
  while (level.length > 1) {
    const next: Hex[] = []
    for (let i = 0; i < level.length; i += 2) next.push(sha(level[i] + (level[i + 1] ?? level[i])))
    level = next
  }
  return level[0]
}

export type Block = { txs: string[]; prev: Hex; nonce: number }
/** The text that is hashed: previous block hash, Merkle root of this block's transactions, nonce. */
export const headerText = (b: Block) => `${b.prev}|${merkleRoot(b.txs)}|${b.nonce}`
export const blockHash = (b: Block): Hex => sha(headerText(b))
export const meetsWork = (hash: Hex, k: number) => zeroBits(hash) >= k

/** Try nonces 0, 1, 2 ... until the hash has k zero bits. `tries` counts every hash computed, including the winning one. */
export function mine(prev: Hex, txs: string[], k: number): { block: Block; hash: Hex; tries: number } {
  for (let nonce = 0; ; nonce++) {
    const block = { txs, prev, nonce }
    const hash = blockHash(block)
    if (meetsWork(hash, k)) return { block, hash, tries: nonce + 1 }
  }
}

/** Mine a list of blocks one after another. */
export function mineChain(lists: string[][], k: number): { blocks: Block[]; hashes: Hex[]; tries: number[] } {
  const blocks: Block[] = [], hashes: Hex[] = [], tries: number[] = []
  for (const txs of lists) {
    const m = mine(hashes.at(-1) ?? ZERO, txs, k)
    blocks.push(m.block); hashes.push(m.hash); tries.push(m.tries)
  }
  return { blocks, hashes, tries }
}

export type Verdict = { index: number; why: "link" | "work" } | null
/** The first block that fails: its stored prev is not the hash of the block before (link), or its own hash lacks k zero bits (work). Null when the chain is sound. */
export function firstBad(blocks: Block[], k: number): Verdict {
  for (let i = 0; i < blocks.length; i++) {
    if (i === 0 ? blocks[0].prev !== ZERO : blocks[i].prev !== blockHash(blocks[i - 1])) return { index: i, why: "link" }
    if (!meetsWork(blockHash(blocks[i]), k)) return { index: i, why: "work" }
  }
  return null
}

/** The running example: four blocks of small payments. */
export const TXS: string[][] = [
  ["alice pays bob 5", "bob pays carol 2"],
  ["carol pays dave 1"],
  ["dave pays alice 1", "alice pays erin 3"],
  ["erin pays bob 2"],
]
export const CHAIN = mineChain(TXS, K)
export const EDITED_TXS = ["carol pays dave 100"] // the changed second block

export type Mode = "none" | "relink" | "remine"
export type Row = { index: number; txs: string[]; prev: Hex; nonce: number; hash: Hex; root: Hex; linkOk: boolean; workOk: boolean; changed: boolean }

/** Change block `at` to `txs`, then optionally hide it: "relink" rewrites every later prev field, "remine" also finds new nonces for them. Returns what a checker sees, and the work the attacker did. */
export function tamper(at: number, txs: string[], mode: Mode, k: number = K): { rows: Row[]; tries: number } {
  const blocks: Block[] = CHAIN.blocks.map((b) => ({ ...b }))
  blocks[at] = { ...blocks[at], txs }
  let tries = 0
  if (mode === "remine") {
    for (let i = at; i < blocks.length; i++) {
      const m = mine(i === 0 ? ZERO : blockHash(blocks[i - 1]), blocks[i].txs, k)
      blocks[i] = m.block; tries += m.tries
    }
  } else if (mode === "relink") {
    for (let i = at + 1; i < blocks.length; i++) blocks[i] = { ...blocks[i], prev: blockHash(blocks[i - 1]) }
  }
  const rows = blocks.map((b, i): Row => {
    const hash = blockHash(b)
    return {
      index: i, txs: b.txs, prev: b.prev, nonce: b.nonce, hash, root: merkleRoot(b.txs),
      linkOk: i === 0 ? b.prev === ZERO : b.prev === blockHash(blocks[i - 1]),
      workOk: meetsWork(hash, k), changed: hash !== CHAIN.hashes[i],
    }
  })
  return { rows, tries }
}

// --- work and the chain rule ----------------------------------------------------------------------------
/** Expected number of hashes to find k zero bits: 2 to the power k. */
export const expectedTries = (k: number) => 2 ** k
/** Total work of a chain, one entry per block holding that block's difficulty in zero bits. */
export const chainWork = (ks: number[]) => ks.reduce((s, k) => s + 2 ** k, 0)
/** The chain with more total work wins, not the one with more blocks. */
export const heavier = (a: number[], b: number[]): "a" | "b" | "tie" => (chainWork(a) > chainWork(b) ? "a" : chainWork(a) < chainWork(b) ? "b" : "tie")

// --- the attacker's chance (Nakamoto, section 11) --------------------------------------------------------
/** Chance that an attacker holding share q of the hash power ever catches up from z blocks behind. Same formula as the C code in the Bitcoin paper. */
export function catchUp(q: number, z: number): number {
  const p = 1 - q, lambda = z * (q / p)
  let sum = 1
  for (let k = 0; k <= z; k++) {
    let poisson = Math.exp(-lambda)
    for (let i = 1; i <= k; i++) poisson *= lambda / i
    sum -= poisson * (1 - Math.pow(q / p, z - k))
  }
  return q >= p ? 1 : sum
}

// --- the real Bitcoin genesis block ---------------------------------------------------------------------
// Header fields as published (blockstream.info API for block 000000000019d668...: version, merkle_root, timestamp, bits, nonce).
export const GENESIS = {
  version: 1,
  prev: ZERO,
  merkleRoot: "4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b", // as people write it
  time: 1231006505,
  bits: 0x1d00ffff,
  nonce: 2083236893,
  published: "000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f",
}
export type Header = typeof GENESIS

export const reverseHex = (h: Hex): Hex => (h.match(/../g) ?? []).reverse().join("")
/** A number as 4 bytes, least significant byte first ("little-endian"), as hex text. */
export const le32 = (n: number): Hex => [0, 8, 16, 24].map((s) => ((n >>> s) & 255).toString(16).padStart(2, "0")).join("")

/** The 80 header bytes as hex: version, previous hash, Merkle root, time, bits, nonce. Hashes are written byte-reversed, as Bitcoin stores them. */
export const headerHex = (h: Header): Hex => le32(h.version) + reverseHex(h.prev) + reverseHex(h.merkleRoot) + le32(h.time) + le32(h.bits) + le32(h.nonce)
/** SHA-256 applied twice, as bytes in the order it comes out. */
export const doubleSha = (b: Bytes): Bytes => sha256(sha256(b))
/** The block hash as people write it: double SHA-256 of the 80 bytes, bytes reversed. */
export const blockId = (h: Header): Hex => reverseHex(toHex(doubleSha(fromHex(headerHex(h)))))
/** The target as 64 hex digits: the 3-byte mantissa followed by (exponent - 3) zero bytes. A valid hash, read the same way, is at most this. */
export function targetHex(bits: number): Hex {
  const exp = bits >>> 24, mant = (bits & 0xffffff).toString(16).padStart(6, "0")
  return (mant + "00".repeat(exp - 3)).padStart(64, "0")
}
/** Same length, lowercase hex, so comparing the text is comparing the numbers. */
export const belowTarget = (id: Hex, bits: number) => id <= targetHex(bits)
/** Average tries to meet the target: 2 to the power 256, divided by the target. For bits 0x1d00ffff that is 2^48 / 65535. */
export const expectedTriesFor = (bits: number) => 2 ** 256 / Number("0x" + targetHex(bits))

// --- how many tries each difficulty took, for one block ---------------------------------------------------
/** One pass over nonces 0, 1, 2 ... for a block: the first nonce whose hash has at least k zero bits, for every k up to maxK. Index = k. */
export function firstNonces(prev: Hex, txs: string[], maxK: number): number[] {
  const first: number[] = []
  for (let nonce = 0; first.length <= maxK; nonce++) {
    const bits = zeroBits(blockHash({ txs, prev, nonce }))
    while (first.length <= Math.min(bits, maxK)) first.push(nonce)
  }
  return first
}
