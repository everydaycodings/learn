# Which keys work at time now? A key works from its from time up to but not including its until time (null means it never ends), and not if it is revoked.
# Return the ids of the keys that work, in the order given.
def accepted_keys(keys, now):
    return []  # not finished: keep the keys that have started, have not ended and are not revoked
