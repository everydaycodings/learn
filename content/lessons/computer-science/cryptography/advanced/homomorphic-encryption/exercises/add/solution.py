# Return a ciphertext holding the sum of the numbers inside c1 and c2.
def add(n, c1, c2):
    return c1 * c2 % (n * n)
