# What do the backup bits of the flags byte say? "device-bound" (BE 0, BS 0), "can sync, not yet" (BE 1, BS 0), "synced" (BE 1, BS 1) or "impossible" (BE 0, BS 1).
def backup_state(flags):
    be = (flags >> 3) & 1
    bs = (flags >> 4) & 1
    if bs and not be:
        return "impossible"
    return ("synced" if bs else "can sync, not yet") if be else "device-bound"
