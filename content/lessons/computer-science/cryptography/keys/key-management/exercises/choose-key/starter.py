# The ring is {"primary": ..., "ids": [...]}: the version used for new work, and every version the ring holds.
# use is "write" (new records) or "read" (the record says which version it needs: id).
# Return the version to use, or -1 if there is none.
def choose_key(ring, use, id):
    return -1  # replace this
