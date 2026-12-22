# Return how many bits at the start of this hex text are zero. Each hex digit is 4 bits.
def zero_bits(h):
    n = 0
    for c in h:
        v = int(c, 16)
        if v == 0:
            n += 4
        # not finished: at the first digit that is not 0, how many of its 4 bits are zero before its first 1? Add them and stop.
    return n
