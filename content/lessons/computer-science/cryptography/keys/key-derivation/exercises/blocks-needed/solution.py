# How many HMAC calls does Expand make to give `length` bytes? One per 32 bytes, rounded up. Return -1 when HKDF would refuse: more than 255 blocks.
def blocks_needed(length):
    if length > 255 * 32:
        return -1
    return -(-length // 32)
