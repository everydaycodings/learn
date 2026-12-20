# Add two points, each [x, y] or None for the point at infinity. slope(p, q), P and A are given.
def add(p, q):
    if p is None:
        return q
    if q is None:
        return p
    if p[0] == q[0] and (p[1] + q[1]) % P == 0:
        return None
    m = slope(p, q)
    x = (m * m - p[0] - q[0]) % P
    return [x, (m * (p[0] - x) - p[1]) % P]
