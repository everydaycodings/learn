# pair_means (the last exercise) is written above.
# For each pair of values (2k, 2k+1) whose mean e is at least 4, add (counts[2k] - e)^2 / e.
# Return [that total times 1000 rounded down, how many pairs were used].
def pairs_statistic(counts):
    means = pair_means(counts)
    total = 0
    used = 0
    for k, e in enumerate(means):
        if e < 4:
            continue
        total += (counts[2 * k] - e) ** 2 / e
        used += 1
    return [int(total * 1000), used]
