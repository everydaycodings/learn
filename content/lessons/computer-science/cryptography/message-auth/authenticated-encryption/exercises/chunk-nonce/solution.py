# The nonce for one chunk of a long file: the 7-byte prefix shared by the whole file, then the chunk number as
# 4 bytes (most significant first), then one byte that is 1 for the last chunk and 0 for every other. 12 bytes in all.
def chunk_nonce(prefix, index, last):
    return list(prefix) + list(index.to_bytes(4, "big")) + [1 if last else 0]
