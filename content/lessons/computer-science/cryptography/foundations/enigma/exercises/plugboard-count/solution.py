# Return how many different plugboards you can make with k cables, each joining two of the 26 letters, no letter used twice.
def plugboard_count(k):
    result = 1
    for i in range(k):
        n = 26 - 2 * i
        result = result * (n * (n - 1) // 2) // (i + 1)
    return result
