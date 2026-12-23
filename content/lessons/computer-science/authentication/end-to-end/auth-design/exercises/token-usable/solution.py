# Say whether an emailed token can be spent now: right purpose, not used yet (used_at is None), and now is before expires_at.
def token_usable(purpose, wanted, used_at, expires_at, now):
    return purpose == wanted and used_at is None and now < expires_at
