# Return m: raise c to lam (mod n * n), apply L, multiply by mu, keep the remainder mod n.
# powmod is given above.
def decrypt(n, lam, mu, c):
    x = powmod(c, lam, n * n)
    return 0  # not finished: take 1 off x, divide by n, multiply by mu, keep the remainder mod n
