def evaluate(coefs, x, p):
    y = 0
    for c in reversed(coefs):
        y = (y * x + c) % p
    return y
