# rows maps a selector to [user, hash of the validator, expires]. Return "ok", "malformed", "unknown", "theft" or "expired": the validator is checked before the expiry.
def decide(rows, cookie, now):
    p = parse_cookie(cookie)
    if p is None:
        return "malformed"
    row = rows.get(p[0])
    if row is None:
        return "unknown"
    if not same(sha256_hex(p[1]), row[1]):
        return "theft"
    if now >= row[2]:
        return "expired"
    return "ok"
