# pk[i] is the pair of public hashes (hex) for position i. sig is the list of revealed secrets (hex), one per bit.
# Return True only if every secret hashes to the public hash for its bit. sha256, from_hex and to_hex are given above.
def verify(pk, bits, sig):
    return len(sig) == len(bits) and all(to_hex(sha256(from_hex(s))) == pk[i][b] for i, (b, s) in enumerate(zip(bits, sig)))
