# From the last exercise.
def pair_means(counts):
    out = []
    for k in range(0, len(counts) - 1, 2):
        out.append((counts[k] + counts[k + 1]) / 2)
    return out
