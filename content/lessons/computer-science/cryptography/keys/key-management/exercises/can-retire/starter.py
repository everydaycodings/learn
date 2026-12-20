# Is it safe to retire (remove) a version? ring is {"primary": ..., "ids": [...]}. used lists the key version written in every stored record.
# Safe only if the ring holds that version, it is not the primary, and no record names it.
def can_retire(ring, id, used):
    return False  # replace this
