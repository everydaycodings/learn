# Return true when (t, c, s) is an accepted proof for the public key y.
def verify_proof(y, t, c, s):
    if not (0 <= c < Q and 0 <= s < Q):
        return False
    if not (1 <= t < P and modpow(t, Q, P) == 1 and y != 1):
        return False
    return modpow(G, s, P) == t * modpow(y, c, P) % P
