# The table holds only the hash of the validator. Say whether the validator that came in matches it.
def matches(stored_hash, offered):
    return same(offered, stored_hash)  # not finished: the table holds a hash, so hash what came in first
