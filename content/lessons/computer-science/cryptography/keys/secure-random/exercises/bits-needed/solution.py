# How many bits does it take to name one of n equally likely choices? The smallest b with 2^b >= n.
def bits_needed(n):
    bits = 0
    possibilities = 1
    while possibilities < n:
        possibilities *= 2
        bits += 1
    return bits
