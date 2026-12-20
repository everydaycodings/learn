# Rotate the 32-bit number x left by n places (0 < n < 32). Bits that fall off the left come back on the right.
# In Python: << shifts left, >> shifts right, | glues the halves together.
def rotl32(x, n):
    return ((x << n) | (x >> (32 - n))) & 0xFFFFFFFF
