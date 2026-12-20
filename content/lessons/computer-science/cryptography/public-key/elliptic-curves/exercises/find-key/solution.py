# Given the public point q = k·G, find k by adding G one hop at a time. add(p, q) is given.
def find_key(q):
    g = [5, 1]
    current = g
    k = 1
    while True:
        if current == q:
            return k
        current = add(current, g)
        k += 1
