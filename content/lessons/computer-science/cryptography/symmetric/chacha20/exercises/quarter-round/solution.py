# One ChaCha quarter-round on four 32-bit words. rotl32 is written for you.
def quarter_round(a, b, c, d):
    a = (a + b) & 0xFFFFFFFF  # add, and wrap at 32 bits
    d = rotl32(d ^ a, 16)  # xor, then rotate
    c = (c + d) & 0xFFFFFFFF
    b = rotl32(b ^ c, 12)
    a = (a + b) & 0xFFFFFFFF
    d = rotl32(d ^ a, 8)
    c = (c + d) & 0xFFFFFFFF
    b = rotl32(b ^ c, 7)
    return [a, b, c, d]
