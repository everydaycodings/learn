# The d with a*d leaving remainder 1 when divided by m, or -1 if there is none.
def mod_inverse(a, m):
    old_r, r = a, m
    old_x, x = 1, 0
    while r:
        q = old_r // r
        old_r, r = r, old_r - q * r
        old_x, x = x, old_x - q * x
    return old_x % m if old_r == 1 else -1
