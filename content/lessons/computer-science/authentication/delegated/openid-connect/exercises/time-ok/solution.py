# Check the clock claims. "expired" when exp is missing, not a whole number, or leeway seconds or more in the past. "issued in the future" when iat is missing, not a whole number, or more than leeway seconds ahead. Otherwise "ok".
def time_ok(claims, now, leeway):
    exp, iat = claims.get("exp"), claims.get("iat")
    if not isinstance(exp, int) or isinstance(exp, bool) or now >= exp + leeway:
        return "expired"
    if not isinstance(iat, int) or isinstance(iat, bool) or iat > now + leeway:
        return "issued in the future"
    return "ok"
