def check_shares(shares, k, p):
    if k < 2:
        return "threshold below 2"
    if not shares:
        return "no shares"
    if len(shares) < k:
        return "too few shares"
    seen = set()
    for x, y in shares:
        if x == 0:
            return "x is zero"
        if x < 0 or x >= p:
            return "x out of range"
        if y < 0 or y >= p:
            return "y out of range"
        if x in seen:
            return "duplicate x"
        seen.add(x)
    return "ok"
