# The database keeps {"hash", "expires", "used"} for a reset link. Given the token someone offers and the time now (in seconds),
# return "ok", "wrong token", "used" or "expired", checked in that order. sha256_hex is given above.
def redeem_token(stored, offered, now):
    if sha256_hex(offered) != stored["hash"]:
        return "wrong token"
    if stored["used"]:
        return "used"
    if now > stored["expires"]:
        return "expired"
    return "ok"
