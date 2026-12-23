# True when the password's hash (40 hex characters) has a suffix seen at least min_count times in the reply for its own prefix.
def is_breached(hash, body, min_count):
    suffix = hash.upper()[5:]
    return find_count(body, suffix) >= max(1, min_count)
