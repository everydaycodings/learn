# pk[i] is the pair of public hashes (hex) for position i. sig is the list of revealed secrets (hex), one per bit.
# Return True only if every secret hashes to the public hash for its bit. sha256, from_hex and to_hex are given above.
def verify(pk, bits, sig):
    return False  # replace this
