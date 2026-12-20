# Return the leaf hash of a file: SHA-256 of the byte 0, then the text, as hex.
# sha256, utf8 and to_hex are given above.
def leaf_hash(text):
    return to_hex(sha256([0] + utf8(text)))
