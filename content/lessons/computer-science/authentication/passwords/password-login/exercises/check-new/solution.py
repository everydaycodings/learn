# "ok", or the reason a new password is refused: too short (under 15 characters), too long (over 128), or blocklist (known, in any capitals).
# BLOCKLIST is given above.
def check_new(password):
    n = len(password)
    if n < 15:
        return "too short"
    if n > 128:
        return "too long"
    if password.lower() in BLOCKLIST:
        return "blocklist"
    return "ok"
