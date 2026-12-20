# For each answer 0..m-1, how many of the 256 byte values give it when you take byte % m?
def byte_counts(m):
    counts = [0] * m
    for b in range(256):
        counts[b % m] += 1
    return counts
