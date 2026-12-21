def make_shares(secret, coefs, n, p):
    return [[x, evaluate([secret] + coefs, x, p)] for x in range(1, n + 1)]
