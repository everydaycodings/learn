# True when the token carries the nonce this browser's session stored. No stored nonce (None or empty) means False, whatever the token says.
def nonce_ok(claims, stored):
    return bool(stored) and claims.get("nonce") == stored
