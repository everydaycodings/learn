# Each list holds the difficulty (zero bits) of every block in a chain. Return "a", "b" or "tie" for the chain with more total work.
# A block with k zero bits took on average 2 to the power k tries.
def heavier(a, b):
    work = lambda ks: sum(2 ** k for k in ks)
    return "a" if work(a) > work(b) else "b" if work(a) < work(b) else "tie"
