def rotl(x, n):
    v = int(x, 16)
    MASK = (1 << 64) - 1
    r = ((v << n) | (v >> (64 - n))) & MASK
    return format(r, "016x")
