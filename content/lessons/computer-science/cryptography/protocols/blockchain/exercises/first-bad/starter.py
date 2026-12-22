# Blocks are [prev, root, nonce]. Return the position (from 0) of the first bad block, or -1 when the chain is sound.
# A block is bad when prev is not the hash of the block before it (the first block must have 64 zeros), or when its own hash has fewer than k zero bits.
def first_bad(blocks, k):
    for i, (prev, root, nonce) in enumerate(blocks):
        # not finished: what should prev be here? Is the link right? Does the hash have k zero bits?
        pass
    return -1
