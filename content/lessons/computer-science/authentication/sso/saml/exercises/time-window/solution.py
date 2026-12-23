# Return "ok", "not yet valid" or "expired". The slack is skew seconds each way, and not_on_or_after is the first moment it is no longer good.
def time_window(not_before, not_on_or_after, now, skew):
    if not_before > now + skew:
        return "not yet valid"
    if now - skew >= not_on_or_after:
        return "expired"
    return "ok"
