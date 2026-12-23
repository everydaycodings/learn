# Return true while the rental can still be played: 30 days to start (from renting), then 48 hours (from the first play).
def rental_open(rented_at, first_play, now):
    return now < rented_at + 30 * 86400  # not finished: what changes once the film has been started?
