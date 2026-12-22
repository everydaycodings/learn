# Return how many bits at the start of this hex text are zero. Each hex digit is 4 bits.
def zero_bits(h):
    n = 0
    for c in h:
        v = int(c, 16)
        if v == 0:
            n += 4
        else:
            return n + 4 - v.bit_length()
    return n
