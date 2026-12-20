def rotl32(x, n):
    return ((x << n) | (x >> (32 - n))) & 0xFFFFFFFF


def quarter_round(a, b, c, d):
    a = (a + b) & 0xFFFFFFFF
    d = rotl32(d ^ a, 16)
    c = (c + d) & 0xFFFFFFFF
    b = rotl32(b ^ c, 12)
    a = (a + b) & 0xFFFFFFFF
    d = rotl32(d ^ a, 8)
    c = (c + d) & 0xFFFFFFFF
    b = rotl32(b ^ c, 7)
    return [a, b, c, d]
