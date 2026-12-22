// Blocks are [prev, root, nonce]. Return the position (from 0) of the first bad block, or -1 when the chain is sound.
// A block is bad when prev is not the hash of the block before it (the first block must have 64 zeros), or when its own hash has fewer than k zero bits.
function firstBad(blocks: [string, string, number][], k: number): number {
  for (let i = 0; i < blocks.length; i++) {
    const [prev, root, nonce] = blocks[i]
    const before = i === 0 ? "0".repeat(64) : blockHash(...blocks[i - 1])
    if (prev !== before || zeroBits(blockHash(prev, root, nonce)) < k) return i
  }
  return -1
}
