# Given: the dot product on a clock from the last exercise.
def dot_mod(a, s, q):
    total = 0
    for i in range(len(a)):
        total += a[i] * s[i]
    return total % q
