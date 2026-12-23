# Count the other devices whose last heartbeat is less than 120 seconds old. The asking device never counts.
def streams_in_use(sessions, device, now):
    return len(sessions)  # not finished: skip the asking device and the silent ones
