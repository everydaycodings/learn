# records are "$s256$<salt hex>$<hash hex>". Try the guesses in order against each record with its own salt,
# stopping at the first hit, and return the total number of hashes computed. from_hex and salted_hash are given.
def hashes_needed(records, guesses):
    return 0  # replace this
