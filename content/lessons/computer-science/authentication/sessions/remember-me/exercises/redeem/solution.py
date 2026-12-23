# Redeem a cookie. Give back [why, user, new cookie, hash now stored]. On "ok" the cookie is rotated: same selector, the fresh validator, and the table gets its hash.
# Anything else gives [why, null, null, null]: the row is gone or never existed. decide is given above, and fresh is the new validator to use.
def redeem(rows, cookie, now, fresh):
    why = decide(rows, cookie, now)
    if why != "ok":
        return [why, None, None, None]
    selector = cookie.split(":")[0]
    return ["ok", rows[selector][0], selector + ":" + fresh, sha256_hex(fresh)]
