# Return the new expiry: if more than a day has passed since the last push (ttl minus time left is over 86400), expire ttl seconds from now; otherwise keep the old expiry.
def slide_expiry(expires_at, now, ttl):
    return now + ttl  # not finished: should every request push the expiry?
