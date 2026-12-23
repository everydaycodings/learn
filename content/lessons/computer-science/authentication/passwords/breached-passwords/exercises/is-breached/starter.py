# True when the password's hash (40 hex characters) has a suffix seen at least min_count times in the reply for its own prefix.
def is_breached(hash, body, min_count):
    suffix = hash[5:]  # not finished: upper case? and what must the count be?
    return find_count(body, suffix) > 0
