P, A = 17, 2  # the clock has 17 hours; A is the 2 in y^2 = x^3 + 2x + 2
def inverse(a):
    for x in range(1, P):
        if a * x % P == 1:
            return x
def slope(p, q):
    (x1, y1), (x2, y2) = p, q
    if p == q:
        return (3 * x1 * x1 + A) * inverse(2 * y1) % P
    return (y2 - y1) * inverse(x2 - x1) % P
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
