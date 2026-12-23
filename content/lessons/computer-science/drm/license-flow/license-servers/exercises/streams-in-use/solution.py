# Count the other devices whose last heartbeat is less than 120 seconds old. The asking device never counts.
def streams_in_use(sessions, device, now):
    return sum(1 for d, last in sessions.items() if d != device and now - last < 120)
