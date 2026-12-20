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


def chacha_state(key, counter, nonce):
    def le(b, i):
        return b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)

    return [0x61707865, 0x3320646E, 0x79622D32, 0x6B206574] + [le(key, 4 * i) for i in range(8)] + [counter] + [le(nonce, 4 * i) for i in range(3)]


# Your last exercise: one block of 64 keystream bytes for a key, a counter and a nonce.
def block(key, counter, nonce):
    state = chacha_state(key, counter, nonce)
    x = list(state)
    for _ in range(10):
        for a, b, c, d in [(0, 4, 8, 12), (1, 5, 9, 13), (2, 6, 10, 14), (3, 7, 11, 15), (0, 5, 10, 15), (1, 6, 11, 12), (2, 7, 8, 13), (3, 4, 9, 14)]:
            x[a], x[b], x[c], x[d] = quarter_round(x[a], x[b], x[c], x[d])
    out = []
    for i in range(16):
        w = (x[i] + state[i]) & 0xFFFFFFFF
        out += [w & 255, (w >> 8) & 255, (w >> 16) & 255, (w >> 24) & 255]
    return out
