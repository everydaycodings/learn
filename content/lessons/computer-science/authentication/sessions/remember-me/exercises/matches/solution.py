# The table holds only the hash of the validator. Say whether the validator that came in matches it.
def matches(stored_hash, offered):
    return same(sha256_hex(offered), stored_hash)
