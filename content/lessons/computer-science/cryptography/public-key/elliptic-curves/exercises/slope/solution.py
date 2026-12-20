# The slope of the line through p and q, each written [x, y], as a number from 0 to 16.
# inverse(a), P and A are given. If p and q are the same point, use the tangent.
def slope(p, q):
    (x1, y1), (x2, y2) = p, q
    if p == q:
        return (3 * x1 * x1 + A) * inverse(2 * y1) % P
    return (y2 - y1) * inverse(x2 - x1) % P
