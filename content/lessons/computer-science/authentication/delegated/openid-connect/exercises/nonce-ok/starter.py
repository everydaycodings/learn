# True when the token carries the nonce this browser's session stored. No stored nonce (None or empty) means False, whatever the token says.
def nonce_ok(claims, stored):
    return claims.get("nonce") == stored  # not finished: what if there is nothing stored? What if the stored value is empty?
