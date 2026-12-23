# Return how many seconds the license lasts: a stream gets at most 21600 seconds, a download gets the whole time left.
def license_seconds(rented_at, first_play, now, offline):
    if offline and first_play is None:
        return rented_at + 30 * 86400 - now
    left = (now if first_play is None else first_play) + 48 * 3600 - now
    return left if offline else min(21600, left)
