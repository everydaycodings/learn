# known[i] is [has0, has1]: whether the attacker holds the secret for a 0 and for a 1 at position i.
# Return how many different digests they can now sign.
def signable(known):
    total = 1
    for a, b in known:
        total *= 2 if a and b else 1
    return total
