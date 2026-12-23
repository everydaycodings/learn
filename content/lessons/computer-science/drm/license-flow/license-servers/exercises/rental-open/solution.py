# Return true while the rental can still be played: 30 days to start (from renting), then 48 hours (from the first play).
def rental_open(rented_at, first_play, now):
    if first_play is None:
        return now < rented_at + 30 * 86400
    return now < first_play + 48 * 3600
