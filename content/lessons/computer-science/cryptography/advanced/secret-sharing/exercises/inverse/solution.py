def inverse(a, p):
    r = 1
    for _ in range(p - 2):
        r = r * a % p
    return r
