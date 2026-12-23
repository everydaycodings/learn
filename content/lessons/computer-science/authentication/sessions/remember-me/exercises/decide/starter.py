# rows maps a selector to [user, hash of the validator, expires]. Return "ok", "malformed", "unknown", "theft" or "expired": the validator is checked before the expiry.
def decide(rows, cookie, now):
    p = parse_cookie(cookie)
    if p is None:
        return "malformed"
    row = rows.get(p[0])
    if row is None:
        return "unknown"
    return "ok"  # not finished: a validator that does not match is theft, and a row at or past its expiry is expired
