# Return a ciphertext holding k times the number inside c.
# powmod is given above.
def scale(n, c, k):
    return powmod(c, k, n * n)
