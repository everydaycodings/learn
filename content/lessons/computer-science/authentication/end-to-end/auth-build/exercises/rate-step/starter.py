# Fixed window: given the count and when the window began, decide whether this attempt is allowed and return [allowed, count, windowStart].
def rate_step(count, window_start, now, limit, window):
    if count == 0 or now - window_start >= window:
        return [True, 1, now]
    return [True, count + 1, window_start]  # not finished: what happens at the limit?
