def gf_mul(a, b):
    r = 0
    for _ in range(8):
        if b & 1:
            r ^= a
        top = a & 0x80
        a = (a << 1) & 0xFF
        if top:
            a ^= 0x1B
        b >>= 1
    return r
