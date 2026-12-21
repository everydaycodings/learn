# counts[v] is how many times the value v occurs in `values`. All values are below `size`.
def histogram(values, size):
    counts = [0] * size
    for v in values:
        counts[v] += 0  # replace 0
    return counts
