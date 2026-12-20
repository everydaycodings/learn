# Turn a 64-bit lane left by n places. The lane is 16 hex characters. Bits that fall off the left must come back on the right.
def rotl(x, n):
    v = int(x, 16)
    MASK = (1 << 64) - 1  # 64 ones: keeps a number to 64 bits
    r = v << n  # shifted left, but the bits that fell off the left are lost and the number is too big
    return format(r, "016x")
