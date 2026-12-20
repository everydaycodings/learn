# Return the hash of a pair: SHA-256 of the byte 1, the left hash's bytes, then the right hash's bytes, as hex.
# sha256, from_hex and to_hex are given above.
def node_hash(left, right):
    return to_hex(sha256([1] + from_hex(left) + from_hex(right)))
