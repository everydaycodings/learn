# Say whether a link has run out: it is dead from the second issued + ttl, so at that second it is already expired.
def expired(issued, now, ttl):
    return False  # not finished: when is a link dead, and is that second itself still allowed?
