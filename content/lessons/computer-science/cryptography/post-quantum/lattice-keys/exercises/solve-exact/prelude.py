# Given: the inverse of a on the clock, the number that multiplies with a to give 1 (0 if there is none).
def inverse(a, q):
    return pow(a, -1, q) if a % q else 0
