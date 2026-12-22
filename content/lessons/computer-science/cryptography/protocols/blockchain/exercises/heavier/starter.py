# Each list holds the difficulty (zero bits) of every block in a chain. Return "a", "b" or "tie" for the chain with more total work.
# A block with k zero bits took on average 2 to the power k tries.
def heavier(a, b):
    # not finished: add up 2 ** k for every block of each chain, then compare the two totals
    return "tie"
