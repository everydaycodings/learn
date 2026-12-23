# Return true while the token is still good: the request second `now` is before the token's end second `exp`.
def token_live(exp, now):
    return now < exp
