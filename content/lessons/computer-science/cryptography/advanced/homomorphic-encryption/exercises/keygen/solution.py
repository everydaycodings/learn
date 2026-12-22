# Return [n, lam, mu]: n = p * q, lam = the least common multiple of p - 1 and q - 1, and mu = the number with lam * mu leaving remainder 1 when divided by n.
# gcd is given above.
def keygen(p, q):
    n = p * q
    lam = (p - 1) * (q - 1) // gcd(p - 1, q - 1)
    mu = 1
    while lam * mu % n != 1:
        mu += 1
    return [n, lam, mu]
