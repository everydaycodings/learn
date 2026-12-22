# Return the smallest nonce, counting up from 0, whose block hash starts with at least k zero bits.
# zero_bits and block_hash are given above.
def mine(prev, root, k):
    nonce = 0
    # not finished: keep adding 1 to nonce while the hash has fewer than k zero bits
    return nonce
