# "ok", or the reason a new password is refused: too short (under 15 characters), too long (over 128), or blocklist (known, in any capitals).
# BLOCKLIST is given above.
def check_new(password):
    n = len(password)
    if n < 15:
        return "too short"
    return "ok"  # not finished: what else must be refused?
