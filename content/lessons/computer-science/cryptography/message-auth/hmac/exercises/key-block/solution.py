# Return the key as exactly 64 bytes: hash it first if it is longer than 64, then add zero bytes at the end.
# sha256(bytes) is given to you and returns 32 bytes.
def key_block(key):
    k = sha256(key) if len(key) > 64 else key
    return k + [0] * (64 - len(k))
