# Return the number of the key period that `now` falls in, counting from 0 at `start`, or -1 before the stream starts.
def key_period(start, now, period):
    return -1 if now < start else (now - start) // period
