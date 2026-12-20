# records are "$s256$<salt hex>$<hash hex>". Try the guesses in order against each record with its own salt,
# stopping at the first hit, and return the total number of hashes computed. from_hex and salted_hash are given.
def hashes_needed(records, guesses):
    total = 0
    for record in records:
        _, _, salt_hex, hash = record.split("$")
        for guess in guesses:
            total += 1
            if salted_hash(from_hex(salt_hex), guess) == hash:
                break
    return total
