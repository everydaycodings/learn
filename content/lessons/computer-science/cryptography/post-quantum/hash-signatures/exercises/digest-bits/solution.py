# digest is a list of bytes (0 to 255). Return its first n bits as a list of 0s and 1s, leftmost bit first.
def digest_bits(digest, n):
    return [(digest[i // 8] >> (7 - i % 8)) & 1 for i in range(n)]
