# Check the clock claims. "expired" when exp is missing, not a whole number, or leeway seconds or more in the past. "issued in the future" when iat is missing, not a whole number, or more than leeway seconds ahead. Otherwise "ok".
def time_ok(claims, now, leeway):
    exp = claims.get("exp")
    if not isinstance(exp, int) or isinstance(exp, bool) or now >= exp + leeway:
        return "expired"
    return "ok"  # not finished: iat can be wrong too
