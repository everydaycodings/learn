# Say whether a one-use token is "ok", "used" or "expired": it dies at expiresAt, and usedAt is null until it is spent.
def token_state(expires_at, used_at, now):
    if used_at is not None:
        return "used"
    return "ok" if expires_at >= now else "expired"  # not finished: is a token alive at the very second it expires?
