P, A, N = 17, 2, 19  # the clock of 17, the 2 in the curve's equation, and the order of G
G = [5, 1]
def inverse(a, m):
    for x in range(1, m):
        if a * x % m == 1:
            return x
def add(p, q):
    if p is None:
        return q
    if q is None:
        return p
    (x1, y1), (x2, y2) = p, q
    if x1 == x2 and (y1 + y2) % P == 0:
        return None
    if p == q:
        m = (3 * x1 * x1 + A) * inverse(2 * y1 % P, P) % P
    else:
        m = (y2 - y1) * inverse((x2 - x1) % P, P) % P
    x = (m * m - x1 - x2) % P
    return [x, (m * (x1 - x) - y1) % P]
def multiply(k, p):
    result = None
    for bit in bin(k)[2:]:
        result = add(result, result)
        if bit == "1":
            result = add(result, p)
    return result
