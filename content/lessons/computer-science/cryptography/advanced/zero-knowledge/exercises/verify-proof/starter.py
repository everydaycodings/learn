# Return true when (t, c, s) is an accepted proof for the public key y.
def verify_proof(y, t, c, s):
    return False  # not finished: refuse out-of-range numbers first, then test g^s = t * y^c
