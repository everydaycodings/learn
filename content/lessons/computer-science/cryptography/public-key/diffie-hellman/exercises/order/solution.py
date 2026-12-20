# The smallest k >= 1 with g to the power k equal to 1, on the clock of p.
def order(g, p):
    x, k = g % p, 1
    while x != 1:
        x = x * g % p
        k += 1
    return k
