# Check the claims of a token whose signature is already good: "bad exp", "expired", "wrong audience" or "ok", in that order.
# exp is the first second the token no longer works. It must be a whole number (a number in quotes is not one).
def check_claims(exp, aud, now, want):
    if type(exp) is not int:
        return "bad exp"
    if now >= exp:
        return "expired"
    if aud != want:
        return "wrong audience"
    return "ok"
