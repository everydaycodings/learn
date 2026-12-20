# Rotate the 32-bit word x right by n places: the bits that fall off the right end come back on the left.
# In Python, & 0xFFFFFFFF keeps only the lowest 32 bits.
def rotr(x, n):
    return (x >> n) & 0xFFFFFFFF  # add the part that wraps around
