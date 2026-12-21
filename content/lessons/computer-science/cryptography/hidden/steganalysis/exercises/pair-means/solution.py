# Values 2k and 2k+1 form a pair. counts[v] is how many times v occurs.
# Return, for each pair, the mean of its two counts.
def pair_means(counts):
    out = []
    for k in range(0, len(counts) - 1, 2):
        out.append((counts[k] + counts[k + 1]) / 2)
    return out
