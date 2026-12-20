# Put up to three bytes side by side as one 24-bit number. A missing byte counts as 0.
# << moves bits left: 1 << 8 is 256.
def join_bits(chunk):
    a, b, c = chunk + [0] * (3 - len(chunk))
    return (a << 16) | (b << 8) | c
