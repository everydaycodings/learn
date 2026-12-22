# Blocks are [prev, root, nonce]. Return the position (from 0) of the first bad block, or -1 when the chain is sound.
# A block is bad when prev is not the hash of the block before it (the first block must have 64 zeros), or when its own hash has fewer than k zero bits.
def first_bad(blocks, k):
    for i, (prev, root, nonce) in enumerate(blocks):
        before = "0" * 64 if i == 0 else block_hash(*blocks[i - 1])
        if prev != before or zero_bits(block_hash(prev, root, nonce)) < k:
            return i
    return -1
