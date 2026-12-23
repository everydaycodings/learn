# The first sample's IV is given as 16 hex digits (8 bytes). Sample number i gets that number plus i, as an 8-byte value that wraps to 0 after 2^64 - 1. Return it as 16 hex digits.
def iv_for_sample(first, i):
    return format((int(first, 16) + i) % 2**64, "016x")
