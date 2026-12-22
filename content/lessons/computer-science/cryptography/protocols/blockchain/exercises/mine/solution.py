# Return the smallest nonce, counting up from 0, whose block hash starts with at least k zero bits.
# zero_bits and block_hash are given above.
def mine(prev, root, k):
    nonce = 0
    while zero_bits(block_hash(prev, root, nonce)) < k:
        nonce += 1
    return nonce
