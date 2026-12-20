# Add up a[i] * s[i], then bring the total back onto a clock with q positions.
def dot_mod(a, s, q):
    total = 0
    for i in range(len(a)):
        total += a[i] * s[i]
    return total % q
