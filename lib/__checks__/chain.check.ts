// Run: node lib/__checks__/chain.check.ts
// SHA-256 itself is checked in sha256.check. Here: the real Bitcoin genesis header against its published hash, and the attacker's
// chance against the table printed in the Bitcoin paper. The toy chain is checked against node:crypto and its own rules.
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import {
  CHAIN, EDITED_TXS, GENESIS, K, TXS, ZERO, belowTarget, blockHash, blockId, catchUp, chainWork, expectedTries, expectedTriesFor, firstBad, headerHex, heavier, firstNonces,
  merkleRoot, mine, mineChain, reverseHex, sha, tamper, targetHex, zeroBits,
} from "../chain.ts"

const node = (b: Buffer | string) => createHash("sha256").update(b).digest()

// --- real data: Bitcoin block 0 ---------------------------------------------------------------------------
// Header fields: https://blockstream.info/api/block/000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f
// (version 1, merkle_root 4a5e1e4b..., timestamp 1231006505, bits 486604799 = 0x1d00ffff, nonce 2083236893).
// Layout (80 bytes, hashes in internal byte order, the rest little-endian): https://developer.bitcoin.org/reference/block_chain.html#block-headers
assert.equal(GENESIS.bits, 486604799)
const header = Buffer.from(headerHex(GENESIS), "hex")
assert.equal(header.length, 80)
assert.equal(header.readUInt32LE(0), 1) // version
assert.equal(header.readUInt32LE(68), 1231006505) // time, at byte 68
assert.equal(header.readUInt32LE(72), 0x1d00ffff) // bits
assert.equal(header.readUInt32LE(76), 2083236893) // nonce
assert.equal(Buffer.from(header.subarray(36, 68)).reverse().toString("hex"), GENESIS.merkleRoot) // the root is stored reversed
const id = Buffer.from(node(node(header))).reverse().toString("hex") // double SHA-256 with node:crypto
assert.equal(id, GENESIS.published)
assert.equal(blockId(GENESIS), GENESIS.published)
assert.equal(targetHex(0x1d00ffff), "00000000ffff0000000000000000000000000000000000000000000000000000") // "difficulty 1" target
assert.ok(belowTarget(GENESIS.published, GENESIS.bits))
assert.ok(!belowTarget(blockId({ ...GENESIS, nonce: GENESIS.nonce + 1 }), GENESIS.bits)) // one nonce away fails
assert.notEqual(blockId({ ...GENESIS, nonce: GENESIS.nonce + 1 }), GENESIS.published)
assert.equal(zeroBits(GENESIS.published), 43) // counted from the published hash
assert.equal(Math.round(expectedTriesFor(GENESIS.bits)), 4295032833) // 2^48 / 65535
assert.equal(reverseHex("0102ff"), "ff0201")

// --- the Bitcoin paper's table (section 11), q = attacker share, z = blocks behind ------------------------------------
// https://bitcoin.org/bitcoin.pdf, "Running some results"
const PAPER: [number, number, string][] = [
  [0.1, 0, "1.0000000"], [0.1, 1, "0.2045873"], [0.1, 2, "0.0509779"], [0.1, 3, "0.0131722"], [0.1, 4, "0.0034552"], [0.1, 5, "0.0009137"],
  [0.1, 6, "0.0002428"], [0.1, 7, "0.0000647"], [0.1, 8, "0.0000173"], [0.1, 9, "0.0000046"], [0.1, 10, "0.0000012"],
  [0.3, 0, "1.0000000"], [0.3, 5, "0.1773523"], [0.3, 10, "0.0416605"], [0.3, 15, "0.0101008"], [0.3, 20, "0.0024804"], [0.3, 25, "0.0006132"],
  [0.3, 30, "0.0001522"], [0.3, 35, "0.0000379"], [0.3, 40, "0.0000095"], [0.3, 45, "0.0000024"], [0.3, 50, "0.0000006"],
]
for (const [q, z, p] of PAPER) assert.equal(catchUp(q, z).toFixed(7), p, `q=${q} z=${z}`)
assert.equal(catchUp(0.5, 6), 1) // with half the power the attacker always catches up (and the formula stops at q >= 0.5)
assert.equal(catchUp(0.6, 6), 1)
// "Solving for P less than 0.1%": smallest z with P < 0.001, as printed in the paper
for (const [q, z] of [[0.1, 5], [0.15, 8], [0.2, 11], [0.25, 15], [0.3, 24], [0.35, 41], [0.4, 89], [0.45, 340]] as [number, number][]) {
  assert.ok(catchUp(q, z) < 0.001 && catchUp(q, z - 1) >= 0.001, `q=${q}`)
}

// --- the toy chain ----------------------------------------------------------------------------------------
assert.equal(sha("abc"), node("abc").toString("hex"))
assert.equal(zeroBits("00ff"), 8); assert.equal(zeroBits("0fff"), 4); assert.equal(zeroBits("1fff"), 3); assert.equal(zeroBits("8000"), 0); assert.equal(zeroBits("0001"), 15)
assert.equal(zeroBits("00"), 8); assert.equal(zeroBits(""), 0)
assert.equal(merkleRoot(["a"]), sha("a"))
assert.equal(merkleRoot(["a", "b"]), sha(sha("a") + sha("b")))
assert.equal(merkleRoot(["a", "b", "c"]), sha(sha(sha("a") + sha("b")) + sha(sha("c") + sha("c")))) // the lone last one is paired with itself
assert.notEqual(merkleRoot(["a", "b"]), merkleRoot(["b", "a"]))

assert.equal(CHAIN.blocks.length, 4)
assert.deepEqual(CHAIN.tries, [40, 85, 164, 218]) // pinned: the lesson quotes these
assert.deepEqual(CHAIN.blocks.map((b) => b.nonce), [39, 84, 163, 217])
CHAIN.blocks.forEach((b, i) => {
  assert.ok(zeroBits(CHAIN.hashes[i]) >= K)
  assert.equal(b.prev, i === 0 ? ZERO : CHAIN.hashes[i - 1])
  assert.equal(blockHash(b), CHAIN.hashes[i])
  for (let n = 0; n < b.nonce; n++) assert.ok(zeroBits(blockHash({ ...b, nonce: n })) < K, "the mined nonce is the smallest one") // no earlier nonce works
})
assert.equal(firstBad(CHAIN.blocks, K), null)
assert.deepEqual(mineChain(TXS, K).hashes, CHAIN.hashes) // deterministic
assert.equal(mine(ZERO, TXS[0], 0).tries, 1) // zero bits needed: the first try wins

// editing block 2 (index 1), no cover-up: its own work fails; the next link would also fail
const t0 = tamper(1, EDITED_TXS, "none")
assert.deepEqual(t0.rows.map((r) => [r.linkOk, r.workOk]), [[true, true], [true, false], [false, true], [true, true]])
assert.deepEqual(firstBad(CHAIN.blocks.map((b, i) => (i === 1 ? { ...b, txs: EDITED_TXS } : b)), K), { index: 1, why: "work" })
// re-mine only block 2: now the link in block 3 is the first thing that fails
const alone = mine(CHAIN.hashes[0], EDITED_TXS, K)
assert.deepEqual(firstBad([CHAIN.blocks[0], alone.block, CHAIN.blocks[2], CHAIN.blocks[3]], K), { index: 2, why: "link" })
// rewrite all links but do no work: blocks 3 and 4 lose their work, all links hold
const t1 = tamper(1, EDITED_TXS, "relink")
assert.deepEqual(t1.rows.map((r) => [r.linkOk, r.workOk]), [[true, true], [true, false], [true, false], [true, false]])
// redo everything from block 2 on: valid again, and every later block's hash has changed
const t2 = tamper(1, EDITED_TXS, "remine")
assert.ok(t2.rows.every((r) => r.linkOk && r.workOk))
assert.deepEqual(t2.rows.map((r) => r.changed), [false, true, true, true])
assert.equal(t2.tries, 674) // pinned
assert.equal(t0.tries, 0)

// --- work and the chain rule ------------------------------------------------------------------------------
assert.equal(expectedTries(8), 256); assert.equal(expectedTries(20), 1048576)
assert.equal(chainWork([8, 8, 8]), 768)
assert.equal(chainWork([12, 12]), 8192)
assert.equal(heavier([8, 8, 8], [12, 12]), "b") // fewer blocks, more work
assert.equal(heavier([8, 8], [8, 8]), "tie")
assert.equal(heavier([9], [8, 8]), "tie") // one 9-bit block is the work of two 8-bit blocks
// on average k zero bits take 2^k tries: measure it over the chain's own blocks at a small k
const avg = (k: number) => { let s = 0; for (let i = 0; i < 64; i++) s += mine(ZERO, [`tx ${i}`], k).tries; return s / 64 }
assert.ok(avg(6) > 32 && avg(6) < 128, `average at k=6 was ${avg(6)}`) // expected 64
// one pass gives the first winning nonce for every k, and it agrees with mining each k on its own
const FN = firstNonces(CHAIN.hashes[0], TXS[1], 12) // block 2 of the running example
assert.deepEqual(FN, [0, 0, 1, 3, 33, 33, 33, 57, 84, 1369, 1369, 1369, 1478]) // pinned: the lesson's table of tries
for (let k = 0; k <= 10; k++) assert.equal(FN[k], mine(CHAIN.hashes[0], TXS[1], k).block.nonce, `k=${k}`)
assert.equal(FN[8], CHAIN.blocks[1].nonce)
console.log("chain: ok")
