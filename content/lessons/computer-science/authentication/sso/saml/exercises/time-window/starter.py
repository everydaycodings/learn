# Return "ok", "not yet valid" or "expired". The slack is skew seconds each way, and not_on_or_after is the first moment it is no longer good.
def time_window(not_before, not_on_or_after, now, skew):
    if now >= not_on_or_after:
        return "expired"  # not finished: where does the slack go?
    return "not yet valid" if now < not_before else "ok"
