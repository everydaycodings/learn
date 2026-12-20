def rotl32(x, n):
    return ((x << n) | (x >> (32 - n))) & 0xFFFFFFFF
