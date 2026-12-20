# Add two points, each [x, y] or None for the point at infinity. slope(p, q), P and A are given.
def add(p, q):
    # 1. None plus anything is the other one
    # 2. a point plus its mirror image (same x, y values adding to 0 on the clock) is None
    m = slope(p, q)
    # 3. x3 = m*m - x1 - x2, y3 = m*(x1 - x3) - y1, both on the clock
    return None
