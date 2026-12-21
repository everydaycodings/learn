def rebuild(shares, p):
    total = 0
    for i, (xi, yi) in enumerate(shares):
        num, den = 1, 1
        for j, (xj, _) in enumerate(shares):
            if i != j:
                num = num * xj % p
                den = den * (xj - xi) % p
        total = (total + yi * num * inverse(den, p)) % p
    return total
